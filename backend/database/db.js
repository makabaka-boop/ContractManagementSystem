const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'contracts.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT DEFAULT 'user',
    department TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS contracts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contract_no TEXT UNIQUE,
    title TEXT NOT NULL,
    type TEXT,
    party_a TEXT,
    party_b TEXT,
    amount REAL,
    start_date DATE,
    end_date DATE,
    content TEXT,
    status TEXT DEFAULT 'draft',
    current_approval_level INTEGER DEFAULT 0,
    created_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS contract_versions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contract_id INTEGER,
    version TEXT NOT NULL,
    title TEXT,
    content TEXT,
    created_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (contract_id) REFERENCES contracts(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS approval_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contract_id INTEGER,
    contract_version_id INTEGER,
    approval_level INTEGER,
    approver_id INTEGER,
    approver_name TEXT,
    opinion TEXT,
    status TEXT DEFAULT 'pending',
    comment TEXT,
    approved_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (contract_id) REFERENCES contracts(id),
    FOREIGN KEY (contract_version_id) REFERENCES contract_versions(id),
    FOREIGN KEY (approver_id) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS attachment_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contract_id INTEGER,
    filename TEXT,
    file_path TEXT,
    file_type TEXT,
    file_size INTEGER,
    uploaded_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (contract_id) REFERENCES contracts(id),
    FOREIGN KEY (uploaded_by) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS reminder_tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contract_id INTEGER,
    title TEXT,
    message TEXT,
    remind_date DATE,
    type TEXT DEFAULT 'expiration',
    status TEXT DEFAULT 'active',
    user_id INTEGER,
    read_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (contract_id) REFERENCES contracts(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS operation_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    user_name TEXT,
    action TEXT,
    target_type TEXT,
    target_id INTEGER,
    details TEXT,
    ip_address TEXT,
    user_agent TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS approval_flow_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contract_type TEXT,
    level INTEGER,
    approver_role TEXT,
    approver_id INTEGER,
    min_amount REAL DEFAULT 0,
    max_amount REAL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  const bcrypt = require('bcryptjs');
  const defaultPassword = bcrypt.hashSync('admin123', 10);
  
  db.get('SELECT COUNT(*) as count FROM users', (err, row) => {
    if (err) {
      console.error('检查用户表失败:', err);
      return;
    }
    
    if (row.count === 0) {
      db.run(
        'INSERT INTO users (username, password, name, role, department) VALUES (?, ?, ?, ?, ?)',
        ['admin', defaultPassword, '系统管理员', 'admin', '综合部'],
        (err) => {
          if (err) {
            console.error('创建默认管理员失败:', err);
          } else {
            console.log('默认管理员已创建: admin / admin123');
          }
        }
      );
      
      db.run(
        'INSERT INTO users (username, password, name, role, department) VALUES (?, ?, ?, ?, ?)',
        ['manager', defaultPassword, '部门经理', 'manager', '业务部'],
        (err) => {
          if (err) {
            console.error('创建默认经理失败:', err);
          }
        }
      );
      
      db.run(
        'INSERT INTO users (username, password, name, role, department) VALUES (?, ?, ?, ?, ?)',
        ['user', defaultPassword, '普通用户', 'user', '业务部'],
        (err) => {
          if (err) {
            console.error('创建默认用户失败:', err);
          }
        }
      );
    }
  });

  db.get('SELECT COUNT(*) as count FROM approval_flow_settings', (err, row) => {
    if (err) {
      console.error('检查审批流设置表失败:', err);
      return;
    }
    
    if (row.count === 0) {
      const defaultFlows = [
        { contract_type: 'default', level: 1, approver_role: 'manager', min_amount: 0, max_amount: 100000 },
        { contract_type: 'default', level: 2, approver_role: 'admin', min_amount: 100000, max_amount: null }
      ];
      
      defaultFlows.forEach(flow => {
        db.run(
          'INSERT INTO approval_flow_settings (contract_type, level, approver_role, min_amount, max_amount) VALUES (?, ?, ?, ?, ?)',
          [flow.contract_type, flow.level, flow.approver_role, flow.min_amount, flow.max_amount],
          (err) => {
            if (err) {
              console.error('创建默认审批流失败:', err);
            }
          }
        );
      });
      
      console.log('默认审批流程已创建');
    }
  });
});

module.exports = db;
