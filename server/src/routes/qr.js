const express = require('express');
const { authenticate } = require('../middlewares/auth');
const { getPool } = require('../models/db');
const { purchaseNumber } = require('../services/twilio');

const router = express.Router();

// POST /api/qr/create - Generate QR code with Twilio number
router.post('/create', authenticate, async (req, res) => {
  try {
    const { label } = req.body;
    const pool = getPool();

    // Check if user has active subscription (skip in dev mode)
    if (process.env.NODE_ENV !== 'development') {
      const [subs] = await pool.execute(
        'SELECT id FROM subscriptions WHERE user_id = ? AND status = "active"',
        [req.userId]
      );

      if (subs.length === 0) {
        return res.status(403).json({ error: 'Active subscription required' });
      }
    }

    // In dev mode, use a dummy number. In production, purchase from Twilio.
    let twilioNumber;
    if (process.env.NODE_ENV === 'development') {
      const suffix = Date.now().toString().slice(-6);
      twilioNumber = `+820${suffix}`;
    } else {
      twilioNumber = await purchaseNumber();
    }

    const qrData = `tel:${twilioNumber}`;
    const qrLabel = label || '내 차';

    const [result] = await pool.execute(
      'INSERT INTO qr_codes (user_id, twilio_number, qr_data, label) VALUES (?, ?, ?, ?)',
      [req.userId, twilioNumber, qrData, qrLabel]
    );

    res.status(201).json({
      id: result.insertId,
      qr_data: qrData,
      twilio_number: twilioNumber,
      label: qrLabel,
    });
  } catch (err) {
    console.error('QR create error:', err);
    res.status(500).json({ error: 'Failed to create QR code' });
  }
});

// GET /api/qr/mine - Get all my active QR codes
router.get('/mine', authenticate, async (req, res) => {
  try {
    const pool = getPool();
    const [rows] = await pool.execute(
      'SELECT id, twilio_number, qr_data, label, created_at FROM qr_codes WHERE user_id = ? AND is_active = TRUE ORDER BY created_at ASC',
      [req.userId]
    );

    res.json({ qrs: rows });
  } catch (err) {
    console.error('QR fetch error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/qr/:id/label - Update QR label
router.put('/:id/label', authenticate, async (req, res) => {
  try {
    const { label } = req.body;
    const pool = getPool();

    await pool.execute(
      'UPDATE qr_codes SET label = ? WHERE id = ? AND user_id = ?',
      [label, req.params.id, req.userId]
    );

    res.json({ success: true });
  } catch (err) {
    console.error('QR label update error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/qr/:id/regenerate - Change QR number (keeps label & history)
router.post('/:id/regenerate', authenticate, async (req, res) => {
  try {
    const pool = getPool();

    // Verify ownership
    const [rows] = await pool.execute(
      'SELECT id, label FROM qr_codes WHERE id = ? AND user_id = ? AND is_active = TRUE',
      [req.params.id, req.userId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'QR not found' });
    }

    // Get new number
    let twilioNumber;
    if (process.env.NODE_ENV === 'development') {
      const suffix = Date.now().toString().slice(-6);
      twilioNumber = `+820${suffix}`;
    } else {
      twilioNumber = await purchaseNumber();
    }

    const qrData = `tel:${twilioNumber}`;

    await pool.execute(
      'UPDATE qr_codes SET twilio_number = ?, qr_data = ? WHERE id = ?',
      [twilioNumber, qrData, req.params.id]
    );

    res.json({
      id: rows[0].id,
      twilio_number: twilioNumber,
      qr_data: qrData,
      label: rows[0].label,
    });
  } catch (err) {
    console.error('QR regenerate error:', err);
    res.status(500).json({ error: 'Failed to regenerate QR code' });
  }
});

// DELETE /api/qr/:id - Deactivate a QR code
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const pool = getPool();

    await pool.execute(
      'UPDATE qr_codes SET is_active = FALSE WHERE id = ? AND user_id = ?',
      [req.params.id, req.userId]
    );

    res.json({ success: true });
  } catch (err) {
    console.error('QR delete error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
