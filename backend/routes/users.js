const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../database/db');
const { authenticateToken, requireRole, logOperation } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticateToken, requireRole(['admin']), (req, res) => {
  const { page = 1, pageSize = 10, keyword, role } = req.query;
  const offset = (page - 1) * pageSize;
  
  let query = 'SELECT id, username, name, role, department, created_at FROM users WHERE 1=1';
  const params = [];
  
  if (keyword) {
    query += ' AND (username LIKE ? OR name LIKE ?)';
    params.push(`%${keyword}%`, `%${keyword}%`);
  }
  
  if (role) {
    query += ' AND role = ?';
    params.push(role);
  }
  
  const countQuery = query.replace('SELECT id, username, name, role, department, created_at', 'SELECT COUNT(*) as total');
  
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

router.get('/:id', authenticateToken, (req, res) => {
  const { id } = req.params;
  
  if (req.user.role !== 'admin' && req.user.id !== parseInt(id)) {
    return res.status(403).json({ error: '权限不足' });
  }
  
  db.get('SELECT id, username, name, role, department, created_at FROM users WHERE id = ?', [id], (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!row) {
      return res.status(404).json({ error: '用户不存在' });
    }
    
    res.json(row);
  });
});

router.post('/', authenticateToken, requireRole(['admin']), logOperation('create', 'user'), (req, res) => {
  const { username, password, name, role, department } = req.body;
  
  if (!username || !password || !name) {
    return res.status(400).json({ error: '用户名、密码和姓名不能为空' });
  }
  
  db.get('SELECT id FROM users WHERE username = ?', [username], (err, existingUser) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (existingUser) {
      return res.status(400).json({ error: '用户名已存在' });
    }
    
    bcrypt.hash(password, 10, (err, hashedPassword) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      db.run(
        'INSERT INTO users (username, password, name, role, department) VALUES (?, ?, ?, ?, ?)',
        [username, hashedPassword, name, role || 'user', department || ''],
        function(err) {
          if (err) {
            return res.status(500).json({ error: err.message });
          }
          
          res.status(201).json({
            id: this.lastID,
            username,
            name,
            role: role || 'user',
            department: department || ''
          });
        }
      );
    });
  });
});

router.put('/:id', authenticateToken, logOperation('update', 'user'), (req, res) => {
  const { id } = req.params;
  const { name, role, department, password } = req.body;
  
  if (req.user.role !== 'admin' && req.user.id !== parseInt(id)) {
    return res.status(403).json({ error: '权限不足' });
  }
  
  if (req.user.role !== 'admin' && (role || role === '')) {
    return res.status(403).json({ error: '只有管理员可以修改角色' });
  }
  
  let query = 'UPDATE users SET name = ?, updated_at = CURRENT_TIMESTAMP';
  const params = [name];
  
  if (role && req.user.role === 'admin') {
    query += ', role = ?';
    params.push(role);
  }
  
  if (department !== undefined) {
    query += ', department = ?';
    params.push(department);
  }
  
  if (password) {
    const hashedPassword = bcrypt.hashSync(password, 10);
    query += ', password = ?';
    params.push(hashedPassword);
  }
  
  query += ' WHERE id = ?';
  params.push(id);
  
  db.run(query, params, function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (this.changes === 0) {
      return res.status(404).json({ error: '用户不存在' });
    }
    
    res.json({ message: '用户更新成功' });
  });
});

router.delete('/:id', authenticateToken, requireRole(['admin']), logOperation('delete', 'user'), (req, res) => {
  const { id } = req.params;
  
  if (req.user.id === parseInt(id)) {
    return res.status(400).json({ error: '不能删除自己的账号' });
  }
  
  db.run('DELETE FROM users WHERE id = ?', [id], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (this.changes === 0) {
      return res.status(404).json({ error: '用户不存在' });
    }
    
    res.json({ message: '用户删除成功' });
  });
});

router.get('/list/approvers', authenticateToken, (req, res) => {
  db.all('SELECT id, name, role, department FROM users WHERE role IN (?, ?) ORDER BY role, name', 
    ['manager', 'admin'], 
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(rows);
    }
  );
});

module.exports = router;
