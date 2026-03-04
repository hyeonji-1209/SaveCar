const express = require('express');
const router = express.Router();
const { authenticate: auth } = require('../middlewares/auth');
const db = require('../models/db');

// 무료 태그 잔여 확인
router.get('/free-status', auth, async (req, res) => {
  try {
    const pool = db.getPool();
    const [orders] = await pool.execute(
      'SELECT id FROM sticker_orders WHERE user_id = ? AND is_free = TRUE',
      [req.userId]
    );
    res.json({ has_free_available: orders.length === 0 });
  } catch (err) {
    console.error('Free status error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// 내 주문 목록
router.get('/orders', auth, async (req, res) => {
  try {
    const pool = db.getPool();
    const [orders] = await pool.execute(
      `SELECT so.*,
        (SELECT SUM(quantity) FROM sticker_order_items WHERE order_id = so.id) as total_stickers,
        (SELECT SUM(CASE WHEN so.is_free = TRUE THEN quantity ELSE 0 END) FROM sticker_order_items WHERE order_id = so.id) as free_stickers
       FROM sticker_orders so
       WHERE so.user_id = ?
       ORDER BY so.created_at DESC`,
      [req.userId]
    );

    // 각 주문의 아이템 목록 조회
    for (const order of orders) {
      const [items] = await pool.execute(
        `SELECT soi.qr_id, soi.size, soi.quantity, qr.label AS qr_label
         FROM sticker_order_items soi
         LEFT JOIN qr_codes qr ON soi.qr_id = qr.id
         WHERE soi.order_id = ?`,
        [order.id]
      );
      order.items = items;
    }

    res.json({ orders });
  } catch (err) {
    console.error('Get orders error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// 주문 생성
router.post('/order', auth, async (req, res) => {
  const { items, shipping } = req.body;

  if (!items || !items.length || !shipping) {
    return res.status(400).json({ error: 'Missing order data' });
  }

  const { recipient_name, recipient_phone, zip_code, address, address_detail } = shipping;
  if (!recipient_name || !recipient_phone || !zip_code || !address) {
    return res.status(400).json({ error: 'Missing shipping info' });
  }

  try {
    const pool = db.getPool();

    // 무료 여부 확인
    const [freeOrders] = await pool.execute(
      'SELECT id FROM sticker_orders WHERE user_id = ? AND is_free = TRUE',
      [req.userId]
    );
    const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
    const isFree = freeOrders.length === 0 && totalCount === 1;

    // 주문 생성
    const [result] = await pool.execute(
      `INSERT INTO sticker_orders (user_id, package_id, total_count, total_price, is_free, recipient_name, recipient_phone, zip_code, address, address_detail)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.userId,
        req.body.package_id || null,
        totalCount,
        isFree ? 0 : (req.body.total_price || 0),
        isFree,
        recipient_name,
        recipient_phone,
        zip_code,
        address,
        address_detail || null,
      ]
    );

    const orderId = result.insertId;

    // 주문 아이템 생성
    for (const item of items) {
      await pool.execute(
        'INSERT INTO sticker_order_items (order_id, qr_id, size, quantity) VALUES (?, ?, ?, ?)',
        [orderId, item.qr_id, item.size, item.quantity]
      );
    }

    res.json({ success: true, order_id: orderId });
  } catch (err) {
    console.error('Create order error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
