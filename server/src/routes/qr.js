const express = require('express');
const crypto = require('crypto');
const { authenticate } = require('../middlewares/auth');
const { getPool } = require('../models/db');
const { verifySubscription } = require('../services/revenuecat');

const router = express.Router();

const BASE_URL = process.env.BASE_URL || 'https://qring.co.kr';

// POST /api/qr/create - Generate QR code with URL token
router.post('/create', authenticate, async (req, res) => {
  try {
    const { label, rc_user_id } = req.body;
    const pool = getPool();

    // RevenueCat REST API로 구독 직접 검증 (웹훅 지연 무관)
    if (process.env.NODE_ENV !== 'development' && rc_user_id) {
      let result = await verifySubscription(rc_user_id);

      // pending/unknown이면 2초 후 재시도 (결제 직후 타이밍 갭)
      if (!result.verified && (result.status === 'pending' || result.status === 'unknown')) {
        await new Promise(r => setTimeout(r, 2000));
        result = await verifySubscription(rc_user_id);
      }

      if (!result.verified) {
        if (result.status === 'expired') {
          return res.status(403).json({
            error: 'Active subscription required',
            subscription_status: result.status,
          });
        }
        // pending/unknown은 fail-open
        console.warn(`RevenueCat verify: status=${result.status} for user ${req.userId}, proceeding (fail-open)`);
      }
    }

    const token = crypto.randomBytes(16).toString('hex');
    const twilioNumber = process.env.TWILIO_SHARED_NUMBER || '+19404279342';
    const qrData = `${BASE_URL}/q/${token}`;
    const qrLabel = label || '내 차';

    const [result] = await pool.execute(
      'INSERT INTO qr_codes (user_id, twilio_number, qr_data, token, label) VALUES (?, ?, ?, ?, ?)',
      [req.userId, twilioNumber, qrData, token, qrLabel]
    );

    res.status(201).json({
      id: result.insertId,
      qr_data: qrData,
      token,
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
      'SELECT id, qr_data, token, label, qr_color, center_text, created_at FROM qr_codes WHERE user_id = ? AND is_active = TRUE ORDER BY created_at ASC',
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

// PUT /api/qr/:id/style - Update QR color and center text
router.put('/:id/style', authenticate, async (req, res) => {
  try {
    const { qr_color, center_text } = req.body;
    const pool = getPool();

    await pool.execute(
      'UPDATE qr_codes SET qr_color = ?, center_text = ? WHERE id = ? AND user_id = ?',
      [qr_color || '#000000', center_text || null, req.params.id, req.userId]
    );

    res.json({ success: true });
  } catch (err) {
    console.error('QR style update error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/qr/:id/regenerate - Generate new QR token (keeps label & history)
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

    const token = crypto.randomBytes(16).toString('hex');
    const qrData = `${BASE_URL}/q/${token}`;

    await pool.execute(
      'UPDATE qr_codes SET token = ?, qr_data = ? WHERE id = ?',
      [token, qrData, req.params.id]
    );

    res.json({
      id: rows[0].id,
      token,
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
