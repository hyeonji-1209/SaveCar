const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const db = require('../models/db');

const ADMIN_TOKEN_SECRET = process.env.ADMIN_PASSWORD || 'admin123';

// 고정 토큰 (서버 재시작해도 유지)
const ADMIN_TOKEN = crypto.createHmac('sha256', 'qring-admin').update(ADMIN_TOKEN_SECRET).digest('hex');

// Admin 인증 미들웨어
const adminAuth = (req, res, next) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (token !== ADMIN_TOKEN) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
};

// 로그인
router.post('/login', (req, res) => {
  const { password } = req.body;
  if (password !== ADMIN_TOKEN_SECRET) {
    return res.status(401).json({ error: 'Invalid password' });
  }
  res.json({ token: ADMIN_TOKEN });
});

// 전체 주문 목록
router.get('/orders', adminAuth, async (req, res) => {
  try {
    const pool = db.getPool();
    const [orders] = await pool.execute(`
      SELECT so.*,
        u.phone_number as user_phone,
        GROUP_CONCAT(
          CONCAT(qc.label, ':', soi.size, ':', soi.quantity, ':', COALESCE(qc.token,''), ':', COALESCE(qc.qr_color,'#000000'), ':', COALESCE(qc.center_text,''))
          SEPARATOR '|'
        ) as items_summary
      FROM sticker_orders so
      JOIN users u ON so.user_id = u.id
      LEFT JOIN sticker_order_items soi ON soi.order_id = so.id
      LEFT JOIN qr_codes qc ON soi.qr_id = qc.id
      GROUP BY so.id
      ORDER BY so.created_at DESC
    `);
    res.json({ orders });
  } catch (err) {
    console.error('Admin orders error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// 상태 변경
router.put('/orders/:id/status', adminAuth, async (req, res) => {
  const { status } = req.body;
  const validStatuses = ['pending', 'confirmed', 'shipping', 'delivered'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }

  try {
    const pool = db.getPool();
    await pool.execute(
      'UPDATE sticker_orders SET status = ? WHERE id = ?',
      [status, req.params.id]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('Update status error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// QR 다운로드 기록
router.post('/orders/:id/qr-downloaded', adminAuth, async (req, res) => {
  try {
    const pool = db.getPool();
    await pool.execute(
      'UPDATE sticker_orders SET qr_downloaded_at = NOW() WHERE id = ?',
      [req.params.id]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('QR download log error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
