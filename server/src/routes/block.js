const express = require('express');
const { authenticate } = require('../middlewares/auth');
const { getPool } = require('../models/db');

const router = express.Router();

// GET /api/block?qr_id= - Get blocked numbers for a QR
router.get('/', authenticate, async (req, res) => {
  try {
    const pool = getPool();
    const qrId = req.query.qr_id;

    let query = `
      SELECT bn.id, bn.phone_number, bn.block_type, bn.ip_address, bn.qr_id, bn.created_at
      FROM blocked_numbers bn
      JOIN qr_codes qr ON bn.qr_id = qr.id
      WHERE qr.user_id = ?`;
    const params = [req.userId];

    if (qrId) {
      query += ' AND bn.qr_id = ?';
      params.push(qrId);
    }

    query += ' ORDER BY bn.created_at DESC';

    const [rows] = await pool.execute(query, params);
    res.json({ blocked: rows });
  } catch (err) {
    console.error('Block list error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/block - Block a number or IP
router.post('/', authenticate, async (req, res) => {
  try {
    const { qr_id, phone_number, ip_address, block_type } = req.body;
    const pool = getPool();

    // Verify QR belongs to user
    const [qrs] = await pool.execute(
      'SELECT id FROM qr_codes WHERE id = ? AND user_id = ? AND is_active = TRUE',
      [qr_id, req.userId]
    );
    if (qrs.length === 0) {
      return res.status(404).json({ error: 'QR not found' });
    }

    if (block_type === 'ip' && ip_address) {
      await pool.execute(
        'INSERT IGNORE INTO blocked_numbers (qr_id, block_type, ip_address) VALUES (?, ?, ?)',
        [qr_id, 'ip', ip_address]
      );
    } else if (phone_number) {
      await pool.execute(
        'INSERT IGNORE INTO blocked_numbers (qr_id, phone_number) VALUES (?, ?)',
        [qr_id, phone_number]
      );
    } else {
      return res.status(400).json({ error: 'phone_number or ip_address required' });
    }

    res.status(201).json({ success: true });
  } catch (err) {
    console.error('Block error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/block/:id - Unblock a number
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const pool = getPool();

    // Verify ownership
    const [rows] = await pool.execute(
      `SELECT bn.id FROM blocked_numbers bn
       JOIN qr_codes qr ON bn.qr_id = qr.id
       WHERE bn.id = ? AND qr.user_id = ?`,
      [req.params.id, req.userId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Not found' });
    }

    await pool.execute('DELETE FROM blocked_numbers WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error('Unblock error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
