const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getPool } = require('../models/db');
const { authenticate } = require('../middlewares/auth');

const router = express.Router();

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { phone_number, password } = req.body;
    if (!phone_number || !password) {
      return res.status(400).json({ error: 'Phone number and password required' });
    }

    const pool = getPool();
    const [existing] = await pool.execute(
      'SELECT id FROM users WHERE phone_number = ?',
      [phone_number]
    );

    if (existing.length > 0) {
      return res.status(409).json({ error: 'Phone number already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const [result] = await pool.execute(
      'INSERT INTO users (phone_number, password_hash) VALUES (?, ?)',
      [phone_number, passwordHash]
    );

    const token = jwt.sign(
      { userId: result.insertId },
      process.env.JWT_SECRET,
      { expiresIn: '30d' }
    );

    res.status(201).json({ token, userId: result.insertId });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { phone_number, password } = req.body;
    if (!phone_number || !password) {
      return res.status(400).json({ error: 'Phone number and password required' });
    }

    const pool = getPool();
    const [rows] = await pool.execute(
      'SELECT id, password_hash FROM users WHERE phone_number = ?',
      [phone_number]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { userId: user.id },
      process.env.JWT_SECRET,
      { expiresIn: '30d' }
    );

    res.json({ token, userId: user.id });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/auth/profile
router.get('/profile', authenticate, async (req, res) => {
  try {
    const pool = getPool();
    const [rows] = await pool.execute(
      'SELECT id, phone_number, retention_months, created_at FROM users WHERE id = ?',
      [req.userId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json({ user: rows[0] });
  } catch (err) {
    console.error('Profile error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/auth/retention
router.put('/retention', authenticate, async (req, res) => {
  try {
    const { months } = req.body;
    if (months !== 6 && months !== 12) {
      return res.status(400).json({ error: 'Invalid retention period. Must be 6 or 12.' });
    }

    const pool = getPool();
    await pool.execute(
      'UPDATE users SET retention_months = ? WHERE id = ?',
      [months, req.userId]
    );
    res.json({ success: true, retention_months: months });
  } catch (err) {
    console.error('Retention update error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/auth/account
router.delete('/account', authenticate, async (req, res) => {
  try {
    const pool = getPool();
    // CASCADE 설정으로 qr_codes, call_logs, blocked_numbers 등 모두 삭제됨
    await pool.execute('DELETE FROM users WHERE id = ?', [req.userId]);
    res.json({ success: true });
  } catch (err) {
    console.error('Account delete error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
