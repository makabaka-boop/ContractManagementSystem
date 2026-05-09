const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const db = require('../database/db');
const { JWT_SECRET, authenticateToken } = require('../middleware/auth');

const router = express.Router();

router.post('/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: '用户名和密码不能为空' });
  }

  db.get('SELECT * FROM users WHERE username = ?', [username], (err, user) => {
    if (err) {
      return res.status(500).json({ error: '服务器内部错误' });
    }

    if (!user) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }

    bcrypt.compare(password, user.password, (err, isMatch) => {
      if (err) {
        return res.status(500).json({ error: '服务器内部错误' });
      }

      if (!isMatch) {
        return res.status(401).json({ error: '用户名或密码错误' });
      }

      const token = jwt.sign(
        { userId: user.id, username: user.username, role: user.role },
        JWT_SECRET,
        { expiresIn: '24h' }
      );

      res.json({
        message: '登录成功',
        token,
        user: {
          id: user.id,
          username: user.username,
          name: user.name,
          role: user.role,
          department: user.department
        }
      });
    });
  });
});

router.post('/register', (req, res) => {
  const { username, password, name, role, department } = req.body;

  if (!username || !password || !name) {
    return res.status(400).json({ error: '用户名、密码和姓名不能为空' });
  }

  db.get('SELECT id FROM users WHERE username = ?', [username], (err, existingUser) => {
    if (err) {
      return res.status(500).json({ error: '服务器内部错误' });
    }

    if (existingUser) {
      return res.status(400).json({ error: '用户名已存在' });
    }

    bcrypt.hash(password, 10, (err, hashedPassword) => {
      if (err) {
        return res.status(500).json({ error: '服务器内部错误' });
      }

      db.run(
        'INSERT INTO users (username, password, name, role, department) VALUES (?, ?, ?, ?, ?)',
        [username, hashedPassword, name, role || 'user', department || ''],
        function(err) {
          if (err) {
            return res.status(500).json({ error: '注册失败' });
          }

          res.status(201).json({
            message: '注册成功',
            userId: this.lastID
          });
        }
      );
    });
  });
});

router.get('/me', authenticateToken, (req, res) => {
  res.json({
    user: req.user
  });
});

router.post('/change-password', authenticateToken, (req, res) => {
  const { oldPassword, newPassword } = req.body;

  if (!oldPassword || !newPassword) {
    return res.status(400).json({ error: '旧密码和新密码不能为空' });
  }

  db.get('SELECT * FROM users WHERE id = ?', [req.user.id], (err, user) => {
    if (err) {
      return res.status(500).json({ error: '服务器内部错误' });
    }

    bcrypt.compare(oldPassword, user.password, (err, isMatch) => {
      if (err) {
        return res.status(500).json({ error: '服务器内部错误' });
      }

      if (!isMatch) {
        return res.status(400).json({ error: '旧密码错误' });
      }

      bcrypt.hash(newPassword, 10, (err, hashedPassword) => {
        if (err) {
          return res.status(500).json({ error: '服务器内部错误' });
        }

        db.run(
          'UPDATE users SET password = ? WHERE id = ?',
          [hashedPassword, req.user.id],
          (err) => {
            if (err) {
              return res.status(500).json({ error: '修改密码失败' });
            }

            res.json({ message: '密码修改成功' });
          }
        );
      });
    });
  });
});

module.exports = router;
