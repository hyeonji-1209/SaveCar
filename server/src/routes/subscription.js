const express = require('express');
const { authenticate } = require('../middlewares/auth');
const { getPool } = require('../models/db');
const { releaseNumber } = require('../services/twilio');

const router = express.Router();

// GET /api/subscription/status - Check subscription status
router.get('/status', authenticate, async (req, res) => {
  try {
    const pool = getPool();
    const [rows] = await pool.execute(
      'SELECT status, platform, expires_at FROM subscriptions WHERE user_id = ?',
      [req.userId]
    );

    if (rows.length === 0) {
      return res.json({ subscription: null });
    }

    res.json({ subscription: rows[0] });
  } catch (err) {
    console.error('Subscription status error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/subscription/webhook - RevenueCat webhook
router.post('/webhook', async (req, res) => {
  try {
    // Verify webhook secret
    const secret = req.headers['authorization'];
    if (secret !== `Bearer ${process.env.REVENUECAT_WEBHOOK_SECRET}`) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { event } = req.body;
    const pool = getPool();

    // RevenueCat app_user_id = our user id
    const userId = parseInt(event.app_user_id, 10);
    if (!userId) {
      return res.status(400).json({ error: 'Invalid user id' });
    }

    switch (event.type) {
      case 'INITIAL_PURCHASE':
      case 'RENEWAL': {
        const platform = event.store === 'APP_STORE' ? 'ios' : 'android';
        const expiresAt = event.expiration_at_ms
          ? new Date(event.expiration_at_ms)
          : null;

        await pool.execute(
          `INSERT INTO subscriptions (user_id, status, platform, revenuecat_id, expires_at)
           VALUES (?, 'active', ?, ?, ?)
           ON DUPLICATE KEY UPDATE status = 'active', expires_at = ?, revenuecat_id = ?`,
          [userId, platform, event.id, expiresAt, expiresAt, event.id]
        );
        break;
      }

      case 'CANCELLATION':
      case 'EXPIRATION': {
        await pool.execute(
          'UPDATE subscriptions SET status = "expired" WHERE user_id = ?',
          [userId]
        );

        // Deactivate QR and release Twilio number
        const [qrs] = await pool.execute(
          'SELECT id, twilio_number FROM qr_codes WHERE user_id = ? AND is_active = TRUE',
          [userId]
        );

        for (const qr of qrs) {
          await releaseNumber(qr.twilio_number);
          await pool.execute(
            'UPDATE qr_codes SET is_active = FALSE WHERE id = ?',
            [qr.id]
          );
        }
        break;
      }
    }

    res.json({ success: true });
  } catch (err) {
    console.error('Subscription webhook error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
