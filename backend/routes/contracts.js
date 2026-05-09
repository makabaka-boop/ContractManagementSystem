const express = require('express');
const moment = require('moment');
const db = require('../database/db');
const { authenticateToken, requireRole, logOperation } = require('../middleware/auth');

const router = express.Router();

function generateContractNo() {
  const dateStr = moment().format('YYYYMMDD');
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `HT-${dateStr}-${random}`;
}

router.get('/', authenticateToken, (req, res) => {
  const { page = 1, pageSize = 10, keyword, status, type, startDate, endDate } = req.query;
  const offset = (page - 1) * pageSize;
  
  let query = `
    SELECT c.*, u.name as creator_name 
    FROM contracts c 
    LEFT JOIN users u ON c.created_by = u.id 
    WHERE 1=1
  `;
  const params = [];
  
  if (keyword) {
    query += ' AND (c.title LIKE ? OR c.contract_no LIKE ? OR c.party_a LIKE ? OR c.party_b LIKE ?)';
    params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
  }
  
  if (status) {
    query += ' AND c.status = ?';
    params.push(status);
  }
  
  if (type) {
    query += ' AND c.type = ?';
    params.push(type);
  }
  
  if (startDate) {
    query += ' AND c.created_at >= ?';
    params.push(startDate);
  }
  
  if (endDate) {
    query += ' AND c.created_at <= ?';
    params.push(endDate + ' 23:59:59');
  }
  
  const countQuery = query.replace(
    'SELECT c.*, u.name as creator_name',
    'SELECT COUNT(*) as total'
  );
  
  db.get(countQuery, params, (err, countResult) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    query += ' ORDER BY c.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(pageSize), offset);
    
    db.all(query, params, (err, rows) => {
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

router.get('/:id', authenticateToken, (req, res) => {
  const { id } = req.params;
  
  db.get(`
    SELECT c.*, u.name as creator_name 
    FROM contracts c 
    LEFT JOIN users u ON c.created_by = u.id 
    WHERE c.id = ?
  `, [id], (err, contract) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!contract) {
      return res.status(404).json({ error: '合同不存在' });
    }
    
    db.all(`
      SELECT cv.*, u.name as creator_name 
      FROM contract_versions cv 
      LEFT JOIN users u ON cv.created_by = u.id 
      WHERE cv.contract_id = ? 
      ORDER BY cv.created_at DESC
    `, [id], (err, versions) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      db.all(`
        SELECT ar.*, u.name as approver_name 
        FROM approval_records ar 
        LEFT JOIN users u ON ar.approver_id = u.id 
        WHERE ar.contract_id = ? 
        ORDER BY ar.approval_level, ar.created_at
      `, [id], (err, approvals) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        
        db.all(`
          SELECT ar.*, u.name as uploader_name 
          FROM attachment_records ar 
          LEFT JOIN users u ON ar.uploaded_by = u.id 
          WHERE ar.contract_id = ? 
          ORDER BY ar.created_at DESC
        `, [id], (err, attachments) => {
          if (err) {
            return res.status(500).json({ error: err.message });
          }
          
          res.json({
            contract,
            versions,
            approvals,
            attachments
          });
        });
      });
    });
  });
});

router.post('/', authenticateToken, logOperation('create', 'contract'), (req, res) => {
  const { title, type, party_a, party_b, amount, start_date, end_date, content } = req.body;
  
  if (!title) {
    return res.status(400).json({ error: '合同标题不能为空' });
  }
  
  const contractNo = generateContractNo();
  
  db.run(`
    INSERT INTO contracts (
      contract_no, title, type, party_a, party_b, amount, 
      start_date, end_date, content, status, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    contractNo, title, type || '', party_a || '', party_b || '', amount || 0,
    start_date || null, end_date || null, content || '', 'draft', req.user.id
  ], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    const contractId = this.lastID;
    
    db.run(`
      INSERT INTO contract_versions (contract_id, version, title, content, created_by)
      VALUES (?, ?, ?, ?, ?)
    `, [contractId, 'V1.0', title, content || '', req.user.id], (err) => {
      if (err) {
        console.error('创建初始版本失败:', err);
      }
    });
    
    res.status(201).json({
      id: contractId,
      contract_no: contractNo,
      title,
      status: 'draft'
    });
  });
});

router.put('/:id', authenticateToken, logOperation('update', 'contract'), (req, res) => {
  const { id } = req.params;
  const { title, type, party_a, party_b, amount, start_date, end_date, content } = req.body;
  
  db.get('SELECT * FROM contracts WHERE id = ?', [id], (err, contract) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!contract) {
      return res.status(404).json({ error: '合同不存在' });
    }
    
    if (contract.status === 'archived') {
      return res.status(400).json({ error: '已归档的合同不能修改' });
    }
    
    if (contract.status !== 'draft' && contract.status !== 'rejected') {
      return res.status(400).json({ error: '只能修改草稿或被拒绝的合同' });
    }
    
    db.run(`
      UPDATE contracts SET 
        title = ?, type = ?, party_a = ?, party_b = ?, amount = ?,
        start_date = ?, end_date = ?, content = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [
      title || contract.title, type || contract.type, party_a || contract.party_a,
      party_b || contract.party_b, amount !== undefined ? amount : contract.amount,
      start_date || contract.start_date, end_date || contract.end_date,
      content !== undefined ? content : contract.content, id
    ], function(err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      db.get('SELECT MAX(version) as max_version FROM contract_versions WHERE contract_id = ?', [id], (err, row) => {
        if (err) {
          console.error('获取最大版本号失败:', err);
        } else {
          const nextVersion = row.max_version 
            ? 'V' + (parseFloat(row.max_version.substring(1)) + 0.1).toFixed(1)
            : 'V1.0';
          
          db.run(`
            INSERT INTO contract_versions (contract_id, version, title, content, created_by)
            VALUES (?, ?, ?, ?, ?)
          `, [id, nextVersion, title || contract.title, content || contract.content, req.user.id], (err) => {
            if (err) {
              console.error('创建新版本失败:', err);
            }
          });
        }
      });
      
      res.json({ message: '合同更新成功' });
    });
  });
});

router.delete('/:id', authenticateToken, logOperation('delete', 'contract'), (req, res) => {
  const { id } = req.params;
  
  db.get('SELECT * FROM contracts WHERE id = ?', [id], (err, contract) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!contract) {
      return res.status(404).json({ error: '合同不存在' });
    }
    
    if (contract.status !== 'draft' && req.user.role !== 'admin') {
      return res.status(403).json({ error: '只能删除草稿状态的合同' });
    }
    
    db.run('DELETE FROM contracts WHERE id = ?', [id], function(err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      res.json({ message: '合同删除成功' });
    });
  });
});

router.post('/:id/submit', authenticateToken, logOperation('submit', 'contract'), (req, res) => {
  const { id } = req.params;
  
  db.get('SELECT * FROM contracts WHERE id = ?', [id], (err, contract) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!contract) {
      return res.status(404).json({ error: '合同不存在' });
    }
    
    if (contract.status !== 'draft' && contract.status !== 'rejected') {
      return res.status(400).json({ error: '只有草稿或被拒绝的合同才能提交审批' });
    }
    
    const amount = contract.amount || 0;
    
    db.all(`
      SELECT * FROM approval_flow_settings 
      WHERE contract_type = ? OR contract_type = 'default'
      ORDER BY level
    `, [contract.type || 'default'], (err, flows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      const applicableFlows = flows.filter(flow => {
        const meetsMin = amount >= flow.min_amount;
        const meetsMax = flow.max_amount === null || amount <= flow.max_amount;
        return meetsMin && meetsMax;
      });
      
      db.run('DELETE FROM approval_records WHERE contract_id = ?', [id], (err) => {
        if (err) {
          console.error('清理旧审批记录失败:', err);
        }
        
        if (applicableFlows.length === 0) {
          db.run(`
            UPDATE contracts SET status = ?, current_approval_level = 0, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `, ['approved', id], (err) => {
            if (err) {
              return res.status(500).json({ error: err.message });
            }
            res.json({ message: '合同自动通过（无需审批）', status: 'approved' });
          });
          return;
        }
        
        const firstFlow = applicableFlows[0];
        
        db.run(`
          UPDATE contracts SET status = ?, current_approval_level = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `, ['pending', firstFlow.level, id], (err) => {
          if (err) {
            return res.status(500).json({ error: err.message });
          }
          
          db.get('SELECT MAX(id) as max_id FROM contract_versions WHERE contract_id = ?', [id], (err, versionRow) => {
            if (err) {
              console.error('获取版本ID失败:', err);
            }
            
            let approverQuery = 'SELECT id, name FROM users WHERE role = ?';
            let approverParams = [firstFlow.approver_role];
            
            if (firstFlow.approver_id) {
              approverQuery = 'SELECT id, name FROM users WHERE id = ?';
              approverParams = [firstFlow.approver_id];
            }
            
            db.all(approverQuery, approverParams, (err, approvers) => {
              if (err) {
                console.error('获取审批人失败:', err);
              } else {
                approvers.forEach(approver => {
                  db.run(`
                    INSERT INTO approval_records (
                      contract_id, contract_version_id, approval_level, 
                      approver_id, approver_name, status
                    ) VALUES (?, ?, ?, ?, ?, ?)
                  `, [
                    id, versionRow?.max_id || null, firstFlow.level,
                    approver.id, approver.name, 'pending'
                  ], (err) => {
                    if (err) {
                      console.error('创建审批记录失败:', err);
                    }
                  });
                });
              }
            });
          });
          
          res.json({ message: '合同已提交审批', status: 'pending' });
        });
      });
    });
  });
});

router.post('/:id/archive', authenticateToken, requireRole(['admin', 'manager']), logOperation('archive', 'contract'), (req, res) => {
  const { id } = req.params;
  
  db.get('SELECT * FROM contracts WHERE id = ?', [id], (err, contract) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!contract) {
      return res.status(404).json({ error: '合同不存在' });
    }
    
    if (contract.status !== 'approved') {
      return res.status(400).json({ error: '只能归档已审批通过的合同' });
    }
    
    db.run(`
      UPDATE contracts SET status = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, ['archived', id], (err) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      res.json({ message: '合同已归档', status: 'archived' });
    });
  });
});

router.get('/export/data', authenticateToken, (req, res) => {
  const { keyword, status, type, startDate, endDate, ids } = req.query;
  
  let query = `
    SELECT c.*, u.name as creator_name 
    FROM contracts c 
    LEFT JOIN users u ON c.created_by = u.id 
    WHERE 1=1
  `;
  const params = [];
  
  if (ids) {
    const idArray = ids.split(',').map(id => parseInt(id));
    query += ` AND c.id IN (${idArray.map(() => '?').join(',')})`;
    params.push(...idArray);
  }
  
  if (keyword && !ids) {
    query += ' AND (c.title LIKE ? OR c.contract_no LIKE ? OR c.party_a LIKE ? OR c.party_b LIKE ?)';
    params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
  }
  
  if (status && !ids) {
    query += ' AND c.status = ?';
    params.push(status);
  }
  
  if (type && !ids) {
    query += ' AND c.type = ?';
    params.push(type);
  }
  
  if (startDate && !ids) {
    query += ' AND c.created_at >= ?';
    params.push(startDate);
  }
  
  if (endDate && !ids) {
    query += ' AND c.created_at <= ?';
    params.push(endDate + ' 23:59:59');
  }
  
  query += ' ORDER BY c.created_at DESC';
  
  db.all(query, params, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    res.json(rows);
  });
});

module.exports = router;
