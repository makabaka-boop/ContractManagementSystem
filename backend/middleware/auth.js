const jwt = require('jsonwebtoken');
const db = require('../database/db');

const JWT_SECRET = 'contract-management-secret-key-2024';

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: '未提供认证令牌' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({ error: '登录已过期，请重新登录' });
      }
      return res.status(401).json({ error: '令牌无效' });
    }

    db.get('SELECT id, username, name, role, department FROM users WHERE id = ?', [user.userId], (err, row) => {
      if (err || !row) {
        return res.status(401).json({ error: '用户不存在' });
      }
      req.user = row;
      next();
    });
  });
};

const requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: '未授权访问' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: '权限不足' });
    }

    next();
  };
};

const logOperation = (action, targetType) => {
  return (req, res, next) => {
    const originalJson = res.json;
    res.json = function(data) {
      if (req.user) {
        const targetId = req.params.id || req.body.id || null;
        const details = JSON.stringify({
          method: req.method,
          url: req.originalUrl,
          body: req.body,
          params: req.params
        });

        db.run(
          'INSERT INTO operation_logs (user_id, user_name, action, target_type, target_id, details, ip_address, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [req.user.id, req.user.name, action, targetType, targetId, details, req.ip, req.get('User-Agent')],
          (err) => {
            if (err) {
              console.error('记录操作日志失败:', err);
            }
          }
        );
      }
      originalJson.call(this, data);
    };
    next();
  };
};

module.exports = {
  authenticateToken,
  requireRole,
  logOperation,
  JWT_SECRET
};
