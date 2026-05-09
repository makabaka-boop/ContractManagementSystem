const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const schedule = require('node-schedule');
const moment = require('moment');

console.log('当前使用的模型:', 'gpt-4');

const app = express();
const PORT = 8023;

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

const db = require('./database/db');
const contractRoutes = require('./routes/contracts');
const approvalRoutes = require('./routes/approvals');
const reminderRoutes = require('./routes/reminders');
const logRoutes = require('./routes/logs');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/contracts', contractRoutes);
app.use('/api/approvals', approvalRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/logs', logRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: '合同管理系统后端运行正常' });
});

app.get('/api/stats', async (req, res) => {
  try {
    const stats = {
      totalContracts: 0,
      pendingApprovals: 0,
      expiredSoon: 0,
      totalArchives: 0
    };

    db.get('SELECT COUNT(*) as count FROM contracts', (err, row) => {
      if (err) throw err;
      stats.totalContracts = row.count;

      db.get('SELECT COUNT(*) as count FROM approval_records WHERE status = "pending"', (err, row) => {
        if (err) throw err;
        stats.pendingApprovals = row.count;

        const today = moment().format('YYYY-MM-DD');
        const inThirtyDays = moment().add(30, 'days').format('YYYY-MM-DD');
        
        db.get(
          'SELECT COUNT(*) as count FROM contracts WHERE end_date >= ? AND end_date <= ? AND status != "archived"',
          [today, inThirtyDays],
          (err, row) => {
            if (err) throw err;
            stats.expiredSoon = row.count;

            db.get('SELECT COUNT(*) as count FROM contracts WHERE status = "archived"', (err, row) => {
              if (err) throw err;
              stats.totalArchives = row.count;
              res.json(stats);
            });
          }
        );
      });
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

schedule.scheduleJob('0 9 * * *', () => {
  const today = moment().format('YYYY-MM-DD');
  const inThreeDays = moment().add(3, 'days').format('YYYY-MM-DD');
  
  db.all(
    'SELECT * FROM contracts WHERE end_date >= ? AND end_date <= ? AND status != "archived"',
    [today, inThreeDays],
    (err, rows) => {
      if (err) {
        console.error('检查到期合同失败:', err);
        return;
      }
      
      rows.forEach(contract => {
        const daysUntil = moment(contract.end_date).diff(moment(), 'days');
        
        db.run(
          'INSERT INTO reminder_tasks (contract_id, title, message, remind_date, type, status) VALUES (?, ?, ?, ?, ?, ?)',
          [
            contract.id,
            `合同即将到期提醒`,
            `合同"${contract.title}"将在${daysUntil}天后到期`,
            moment().format('YYYY-MM-DD'),
            'expiration',
            'active'
          ],
          function(err) {
            if (err) {
              console.error('创建提醒失败:', err);
            } else {
              console.log(`已创建合同到期提醒: ${contract.title}`);
            }
          }
        );
      });
    }
  );
});

app.listen(PORT, () => {
  console.log(`合同管理系统后端运行在 http://localhost:${PORT}`);
});

module.exports = app;
