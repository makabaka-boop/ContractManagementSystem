const express = require('express');
const moment = require('moment');
const db = require('../database/db');
const { authenticateToken, logOperation } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticateToken, (req, res) => {
  const { page = 1, pageSize = 10, status, type } = req.query;
  const offset = (page - 1) * pageSize;
  
  let query = `
    SELECT rt.*, c.title as contract_title, c.contract_no, c.end_date
    FROM reminder_tasks rt
    LEFT JOIN contracts c ON rt.contract_id = c.id
    WHERE 1=1
  `;
  const params = [];
  
  if (req.user.role !== 'admin') {
    query += ' AND (rt.user_id = ? OR rt.user_id IS NULL)';
    params.push(req.user.id);
  }
  
  if (status) {
    query += ' AND rt.status = ?';
    params.push(status);
  }
  
  if (type) {
    query += ' AND rt.type = ?';
    params.push(type);
  }
  
  const countQuery = query.replace(
    'SELECT rt.*, c.title as contract_title, c.contract_no, c.end_date',
    'SELECT COUNT(*) as total'
  );
  
  db.get(countQuery, params, (err, countResult) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    query += ' ORDER BY rt.created_at DESC LIMIT ? OFFSET ?';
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

router.get('/unread-count', authenticateToken, (req, res) => {
  let query = `
    SELECT COUNT(*) as count 
    FROM reminder_tasks 
    WHERE status = 'active' AND (read_at IS NULL OR read_at = '')
  `;
  const params = [];
  
  if (req.user.role !== 'admin') {
    query += ' AND (user_id = ? OR user_id IS NULL)';
    params.push(req.user.id);
  }
  
  db.get(query, params, (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    res.json({ count: row.count });
  });
});

router.get('/expiring-soon', authenticateToken, (req, res) => {
  const today = moment().format('YYYY-MM-DD');
  const inThirtyDays = moment().add(30, 'days').format('YYYY-MM-DD');
  
  let query = `
    SELECT c.*, u.name as creator_name,
           julianday(c.end_date) - julianday(?) as days_remaining
    FROM contracts c
    LEFT JOIN users u ON c.created_by = u.id
    WHERE c.end_date >= ? AND c.end_date <= ?
  `;
  const params = [today, today, inThirtyDays];
  
  if (req.user.role !== 'admin') {
    query += ' AND c.created_by = ?';
    params.push(req.user.id);
  }
  
  query += ' ORDER BY c.end_date ASC';
  
  db.all(query, params, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    res.json(rows);
  });
});

router.post('/:id/read', authenticateToken, logOperation('read', 'reminder'), (req, res) => {
  const { id } = req.params;
  const now = moment().format('YYYY-MM-DD HH:mm:ss');
  
  db.run(`
    UPDATE reminder_tasks 
    SET read_at = ?, status = 'read'
    WHERE id = ?
  `, [now, id], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (this.changes === 0) {
      return res.status(404).json({ error: '提醒任务不存在' });
    }
    
    res.json({ message: '提醒已标记为已读' });
  });
});

router.post('/batch-read', authenticateToken, logOperation('batch_read', 'reminder'), (req, res) => {
  const { ids } = req.body;
  const now = moment().format('YYYY-MM-DD HH:mm:ss');
  
  if (!ids || !Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: '请选择要标记的提醒' });
  }
  
  const placeholders = ids.map(() => '?').join(',');
  
  db.run(`
    UPDATE reminder_tasks 
    SET read_at = ?, status = 'read'
    WHERE id IN (${placeholders})
  `, [now, ...ids], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    res.json({ 
      message: `已标记 ${this.changes} 条提醒为已读`,
      count: this.changes
    });
  });
});

router.post('/create', authenticateToken, requireRole(['admin', 'manager']), logOperation('create', 'reminder'), (req, res) => {
  const { contract_id, title, message, remind_date, type, user_id } = req.body;
  
  if (!title || !message) {
    return res.status(400).json({ error: '标题和消息不能为空' });
  }
  
  db.run(`
    INSERT INTO reminder_tasks (
      contract_id, title, message, remind_date, type, status, user_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `, [
    contract_id || null, title, message, remind_date || moment().format('YYYY-MM-DD'),
    type || 'custom', 'active', user_id || null
  ], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    res.status(201).json({
      id: this.lastID,
      title,
      status: 'active'
    });
  });
});

router.delete('/:id', authenticateToken, requireRole(['admin']), logOperation('delete', 'reminder'), (req, res) => {
  const { id } = req.params;
  
  db.run('DELETE FROM reminder_tasks WHERE id = ?', [id], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (this.changes === 0) {
      return res.status(404).json({ error: '提醒任务不存在' });
    }
    
    res.json({ message: '提醒已删除' });
  });
});

function requireRole(roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: '未授权访问' });
    }
    
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: '权限不足' });
    }
    
    next();
  };
}

module.exports = router;
