const express = require('express');
const db = require('../database/db');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticateToken, (req, res) => {
  const { page = 1, pageSize = 10, user_id, userId, action, target_type, startDate, endDate } = req.query;
  const offset = (page - 1) * pageSize;
  
  let query = 'SELECT * FROM operation_logs WHERE 1=1';
  const params = [];
  
  const targetUserId = user_id || userId;
  if (targetUserId) {
    if (req.user.role !== 'admin' && parseInt(targetUserId) !== req.user.id) {
      return res.status(403).json({ error: '无权查看其他用户的操作日志' });
    }
    query += ' AND user_id = ?';
    params.push(targetUserId);
  } else if (req.user.role !== 'admin') {
    query += ' AND user_id = ?';
    params.push(req.user.id);
  }
  
  if (action) {
    query += ' AND action = ?';
    params.push(action);
  }
  
  if (target_type) {
    query += ' AND target_type = ?';
    params.push(target_type);
  }
  
  if (startDate) {
    query += ' AND created_at >= ?';
    params.push(startDate);
  }
  
  if (endDate) {
    query += ' AND created_at <= ?';
    params.push(endDate + ' 23:59:59');
  }
  
  const countQuery = query.replace('SELECT *', 'SELECT COUNT(*) as total');
  
  db.get(countQuery, params, (err, countResult) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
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

router.get('/actions', authenticateToken, (req, res) => {
  const actions = [
    { value: 'login', label: '登录' },
    { value: 'create', label: '创建' },
    { value: 'update', label: '更新' },
    { value: 'delete', label: '删除' },
    { value: 'submit', label: '提交' },
    { value: 'approve', label: '审批通过' },
    { value: 'reject', label: '审批拒绝' },
    { value: 'archive', label: '归档' },
    { value: 'read', label: '读取' },
    { value: 'export', label: '导出' }
  ];
  
  res.json(actions);
});

router.get('/target-types', authenticateToken, (req, res) => {
  const targetTypes = [
    { value: 'user', label: '用户' },
    { value: 'contract', label: '合同' },
    { value: 'approval', label: '审批' },
    { value: 'reminder', label: '提醒' },
    { value: 'flow_setting', label: '审批流设置' },
    { value: 'attachment', label: '附件' }
  ];
  
  res.json(targetTypes);
});

router.get('/:id', authenticateToken, requireRole(['admin']), (req, res) => {
  const { id } = req.params;
  
  db.get('SELECT * FROM operation_logs WHERE id = ?', [id], (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!row) {
      return res.status(404).json({ error: '日志记录不存在' });
    }
    
    try {
      if (row.details) {
        row.details = JSON.parse(row.details);
      }
    } catch (e) {
      console.error('解析日志详情失败:', e);
    }
    
    res.json(row);
  });
});

module.exports = router;
