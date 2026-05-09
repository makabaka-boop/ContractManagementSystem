const express = require('express');
const moment = require('moment');
const db = require('../database/db');
const { authenticateToken, requireRole, logOperation } = require('../middleware/auth');

const router = express.Router();

router.get('/pending', authenticateToken, (req, res) => {
  const { page = 1, pageSize = 10 } = req.query;
  const offset = (page - 1) * pageSize;
  
  let whereConditions = [];
  let params = [];
  
  whereConditions.push('ar.status = ?');
  params.push('pending');
  
  if (req.user.role === 'admin' || req.user.role === 'manager') {
    whereConditions.push(`(
      ar.approver_id = ? 
      OR (ar.approver_id IS NULL AND c.current_approval_level IN (
        SELECT level FROM approval_flow_settings 
        WHERE approver_role = ?
      ))
    )`);
    params.push(req.user.id, req.user.role);
  } else {
    whereConditions.push('ar.approver_id = ?');
    params.push(req.user.id);
  }
  
  const countQuery = `
    SELECT COUNT(*) as total 
    FROM approval_records ar
    LEFT JOIN contracts c ON ar.contract_id = c.id
    WHERE ${whereConditions.join(' AND ')}
  `;
  
  const dataQuery = `
    SELECT ar.*, c.title as contract_title, c.contract_no, c.amount,
           u.name as creator_name
    FROM approval_records ar
    LEFT JOIN contracts c ON ar.contract_id = c.id
    LEFT JOIN users u ON c.created_by = u.id
    WHERE ${whereConditions.join(' AND ')}
    ORDER BY ar.created_at DESC
    LIMIT ? OFFSET ?
  `;
  
  const dataParams = [...params, parseInt(pageSize), offset];
  
  db.get(countQuery, params, (err, countResult) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    db.all(dataQuery, dataParams, (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      res.json({
        data: rows,
        total: countResult.total,
        page: parseInt(page),
        pageSize: parseInt(pageSize)
      });
    });
  });
});

router.get('/history', authenticateToken, (req, res) => {
  const { page = 1, pageSize = 10 } = req.query;
  const offset = (page - 1) * pageSize;
  
  const query = `
    SELECT ar.*, c.title as contract_title, c.contract_no
    FROM approval_records ar
    LEFT JOIN contracts c ON ar.contract_id = c.id
    WHERE ar.approver_id = ? AND ar.status != 'pending'
    ORDER BY ar.approved_at DESC
    LIMIT ? OFFSET ?
  `;
  
  const countQuery = `
    SELECT COUNT(*) as total FROM approval_records 
    WHERE approver_id = ? AND status != 'pending'
  `;
  
  db.get(countQuery, [req.user.id], (err, countResult) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    db.all(query, [req.user.id, parseInt(pageSize), offset], (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      res.json({
        data: rows,
        total: countResult.total,
        page: parseInt(page),
        pageSize: parseInt(pageSize)
      });
    });
  });
});

router.post('/:id/approve', authenticateToken, logOperation('approve', 'approval'), (req, res) => {
  const { id } = req.params;
  const { comment } = req.body;
  
  db.get(`
    SELECT ar.*, c.amount, c.type, c.current_approval_level
    FROM approval_records ar
    LEFT JOIN contracts c ON ar.contract_id = c.id
    WHERE ar.id = ?
  `, [id], (err, approval) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!approval) {
      return res.status(404).json({ error: '审批记录不存在' });
    }
    
    if (approval.status !== 'pending') {
      return res.status(400).json({ error: '该审批已处理' });
    }
    
    if (approval.approver_id && approval.approver_id !== req.user.id) {
      return res.status(403).json({ error: '无权审批此记录' });
    }
    
    const now = moment().format('YYYY-MM-DD HH:mm:ss');
    
    db.run(`
      UPDATE approval_records 
      SET status = ?, comment = ?, opinion = ?, approved_at = ?
      WHERE id = ?
    `, ['approved', comment || '', '同意', now, id], (err) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      db.all(`
        SELECT * FROM approval_records 
        WHERE contract_id = ? AND approval_level = ? AND status = 'pending'
      `, [approval.contract_id, approval.approval_level], (err, pendingApprovals) => {
        if (err) {
          console.error('检查同级审批失败:', err);
        }
        
        if (pendingApprovals.length === 0) {
          db.all(`
            SELECT * FROM approval_flow_settings 
            WHERE (contract_type = ? OR contract_type = 'default')
            AND level > ?
            AND (min_amount <= ? AND (max_amount IS NULL OR max_amount >= ?))
            ORDER BY level
          `, [approval.type || 'default', approval.approval_level, approval.amount, approval.amount], (err, nextFlows) => {
            if (err) {
              console.error('获取下一级审批流失败:', err);
            }
            
            if (nextFlows && nextFlows.length > 0) {
              const nextFlow = nextFlows[0];
              
              db.run(`
                UPDATE contracts SET current_approval_level = ?, updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
              `, [nextFlow.level, approval.contract_id], (err) => {
                if (err) {
                  console.error('更新合同审批级别失败:', err);
                }
              });
              
              let approverQuery = 'SELECT id, name FROM users WHERE role = ?';
              let approverParams = [nextFlow.approver_role];
              
              if (nextFlow.approver_id) {
                approverQuery = 'SELECT id, name FROM users WHERE id = ?';
                approverParams = [nextFlow.approver_id];
              }
              
              db.all(approverQuery, approverParams, (err, approvers) => {
                if (err) {
                  console.error('获取审批人失败:', err);
                } else {
                  db.get('SELECT MAX(id) as max_id FROM contract_versions WHERE contract_id = ?', [approval.contract_id], (err, versionRow) => {
                    approvers.forEach(approver => {
                      db.run(`
                        INSERT INTO approval_records (
                          contract_id, contract_version_id, approval_level, 
                          approver_id, approver_name, status
                        ) VALUES (?, ?, ?, ?, ?, ?)
                      `, [
                        approval.contract_id, versionRow?.max_id || approval.contract_version_id, 
                        nextFlow.level, approver.id, approver.name, 'pending'
                      ], (err) => {
                        if (err) {
                          console.error('创建下一级审批记录失败:', err);
                        }
                      });
                    });
                  });
                }
              });
              
              res.json({ 
                message: '审批通过，已进入下一级审批',
                status: 'approved'
              });
            } else {
              db.run(`
                UPDATE contracts SET status = ?, current_approval_level = 0, updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
              `, ['approved', approval.contract_id], (err) => {
                if (err) {
                  console.error('更新合同状态失败:', err);
                }
              });
              
              res.json({ 
                message: '审批通过，合同已生效',
                status: 'approved'
              });
            }
          });
        } else {
          res.json({ 
            message: '审批通过，等待其他审批人',
            status: 'approved'
          });
        }
      });
    });
  });
});

router.post('/:id/reject', authenticateToken, logOperation('reject', 'approval'), (req, res) => {
  const { id } = req.params;
  const { comment } = req.body;
  
  if (!comment) {
    return res.status(400).json({ error: '拒绝原因不能为空' });
  }
  
  db.get(`
    SELECT ar.*, c.contract_id
    FROM approval_records ar
    LEFT JOIN contracts c ON ar.contract_id = c.id
    WHERE ar.id = ?
  `, [id], (err, approval) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!approval) {
      return res.status(404).json({ error: '审批记录不存在' });
    }
    
    if (approval.status !== 'pending') {
      return res.status(400).json({ error: '该审批已处理' });
    }
    
    if (approval.approver_id && approval.approver_id !== req.user.id) {
      return res.status(403).json({ error: '无权审批此记录' });
    }
    
    const now = moment().format('YYYY-MM-DD HH:mm:ss');
    
    db.run(`
      UPDATE approval_records 
      SET status = ?, comment = ?, opinion = ?, approved_at = ?
      WHERE id = ?
    `, ['rejected', comment, '拒绝', now, id], (err) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      db.run(`
        UPDATE contracts SET status = ?, current_approval_level = 0, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, ['rejected', approval.contract_id], (err) => {
        if (err) {
          console.error('更新合同状态失败:', err);
        }
        
        db.run(`
          UPDATE approval_records 
          SET status = ?
          WHERE contract_id = ? AND status = 'pending' AND id != ?
        `, ['cancelled', approval.contract_id, id], (err) => {
          if (err) {
            console.error('取消其他审批失败:', err);
          }
          
          res.json({ 
            message: '审批拒绝，合同已退回',
            status: 'rejected'
          });
        });
      });
    });
  });
});

router.get('/flow/settings', authenticateToken, requireRole(['admin']), (req, res) => {
  db.all(`
    SELECT afs.*, u.name as approver_name
    FROM approval_flow_settings afs
    LEFT JOIN users u ON afs.approver_id = u.id
    ORDER BY afs.contract_type, afs.level
  `, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

router.post('/flow/settings', authenticateToken, requireRole(['admin']), logOperation('create', 'flow_setting'), (req, res) => {
  const { contract_type, level, approver_role, approver_id, min_amount, max_amount } = req.body;
  
  if (!level || !approver_role) {
    return res.status(400).json({ error: '审批级别和审批角色不能为空' });
  }
  
  db.run(`
    INSERT INTO approval_flow_settings (
      contract_type, level, approver_role, approver_id, min_amount, max_amount
    ) VALUES (?, ?, ?, ?, ?, ?)
  `, [
    contract_type || 'default', level, approver_role, approver_id || null,
    min_amount || 0, max_amount || null
  ], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    res.status(201).json({
      id: this.lastID,
      contract_type: contract_type || 'default',
      level
    });
  });
});

router.delete('/flow/settings/:id', authenticateToken, requireRole(['admin']), logOperation('delete', 'flow_setting'), (req, res) => {
  const { id } = req.params;
  
  db.run('DELETE FROM approval_flow_settings WHERE id = ?', [id], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (this.changes === 0) {
      return res.status(404).json({ error: '审批流设置不存在' });
    }
    
    res.json({ message: '审批流设置已删除' });
  });
});

module.exports = router;
