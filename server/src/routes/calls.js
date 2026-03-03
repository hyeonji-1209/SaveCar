const express = require('express');
const multer = require('multer');
const path = require('path');
const { authenticate } = require('../middlewares/auth');
const { getPool } = require('../models/db');

const storage = multer.diskStorage({
  destination: path.join(__dirname, '..', '..', 'uploads'),
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, unique + path.extname(file.originalname));
  },
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

const router = express.Router();

// GET /api/calls - Get call history (optional ?qr_id= filter)
router.get('/', authenticate, async (req, res) => {
  try {
    const pool = getPool();
    const qrId = req.query.qr_id;

    let query = `SELECT cl.id, cl.caller_number, cl.caller_type, cl.caller_ip, cl.location, cl.called_at, cl.memo, cl.qr_id, qr.label AS qr_label, cl.recording_url, cl.recording_duration
       FROM call_logs cl
       JOIN qr_codes qr ON cl.qr_id = qr.id
       WHERE qr.user_id = ? AND qr.is_active = TRUE`;
    const params = [req.userId];

    if (qrId) {
      query += ' AND cl.qr_id = ?';
      params.push(qrId);
    }

    query += ' ORDER BY cl.called_at DESC LIMIT 100';

    const [rows] = await pool.execute(query, params);

    // Fetch images for each call
    const callIds = rows.map((r) => r.id);
    let images = [];
    if (callIds.length > 0) {
      const placeholders = callIds.map(() => '?').join(',');
      const [imgRows] = await pool.execute(
        `SELECT id, call_id, filename FROM call_images WHERE call_id IN (${placeholders})`,
        callIds
      );
      images = imgRows;
    }

    const calls = rows.map((call) => ({
      ...call,
      images: images
        .filter((img) => img.call_id === call.id)
        .map((img) => ({ id: img.id, url: `/uploads/${img.filename}` })),
    }));

    res.json({ calls });
  } catch (err) {
    console.error('Calls fetch error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/calls/:id/memo - Update memo for a call
router.put('/:id/memo', authenticate, async (req, res) => {
  try {
    const { memo } = req.body;
    const pool = getPool();

    // Verify the call belongs to this user
    const [rows] = await pool.execute(
      `SELECT cl.id
       FROM call_logs cl
       JOIN qr_codes qr ON cl.qr_id = qr.id
       WHERE cl.id = ? AND qr.user_id = ?`,
      [req.params.id, req.userId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Call not found' });
    }

    await pool.execute(
      'UPDATE call_logs SET memo = ? WHERE id = ?',
      [memo, req.params.id]
    );

    res.json({ success: true });
  } catch (err) {
    console.error('Memo update error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/calls/:id/images - Upload images for a call (max 5)
router.post('/:id/images', authenticate, upload.array('images', 5), async (req, res) => {
  try {
    const pool = getPool();

    // Verify the call belongs to this user
    const [rows] = await pool.execute(
      `SELECT cl.id
       FROM call_logs cl
       JOIN qr_codes qr ON cl.qr_id = qr.id
       WHERE cl.id = ? AND qr.user_id = ?`,
      [req.params.id, req.userId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Call not found' });
    }

    const inserted = [];
    for (const file of req.files) {
      const [result] = await pool.execute(
        'INSERT INTO call_images (call_id, filename) VALUES (?, ?)',
        [req.params.id, file.filename]
      );
      inserted.push({ id: result.insertId, url: `/uploads/${file.filename}` });
    }

    res.status(201).json({ images: inserted });
  } catch (err) {
    console.error('Image upload error:', err);
    res.status(500).json({ error: 'Failed to upload images' });
  }
});

// DELETE /api/calls/:id/memo - Delete memo
router.delete('/:id/memo', authenticate, async (req, res) => {
  try {
    const pool = getPool();
    const [rows] = await pool.execute(
      `SELECT cl.id FROM call_logs cl
       JOIN qr_codes qr ON cl.qr_id = qr.id
       WHERE cl.id = ? AND qr.user_id = ?`,
      [req.params.id, req.userId]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Call not found' });

    await pool.execute('UPDATE call_logs SET memo = NULL WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error('Memo delete error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/calls/images/:imageId - Delete a single image
router.delete('/images/:imageId', authenticate, async (req, res) => {
  try {
    const pool = getPool();
    const fs = require('fs');

    // Verify the image belongs to this user
    const [rows] = await pool.execute(
      `SELECT ci.id, ci.filename FROM call_images ci
       JOIN call_logs cl ON ci.call_id = cl.id
       JOIN qr_codes qr ON cl.qr_id = qr.id
       WHERE ci.id = ? AND qr.user_id = ?`,
      [req.params.imageId, req.userId]
    );

    if (rows.length === 0) return res.status(404).json({ error: 'Image not found' });

    // Delete file from disk
    const filePath = path.join(__dirname, '..', '..', 'uploads', rows[0].filename);
    fs.unlink(filePath, () => {});

    // Delete from DB
    await pool.execute('DELETE FROM call_images WHERE id = ?', [req.params.imageId]);
    res.json({ success: true });
  } catch (err) {
    console.error('Image delete error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/calls/:id/recording - Proxy recording audio from Twilio
router.get('/:id/recording', authenticate, async (req, res) => {
  try {
    const pool = getPool();
    const [rows] = await pool.execute(
      `SELECT cl.recording_url FROM call_logs cl
       JOIN qr_codes qr ON cl.qr_id = qr.id
       WHERE cl.id = ? AND qr.user_id = ?`,
      [req.params.id, req.userId]
    );

    if (rows.length === 0 || !rows[0].recording_url) {
      return res.status(404).json({ error: 'Recording not found' });
    }

    // Proxy the audio from Twilio
    const twilioUrl = rows[0].recording_url;
    const response = await fetch(twilioUrl, {
      headers: {
        Authorization: 'Basic ' + Buffer.from(
          `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`
        ).toString('base64'),
      },
    });

    if (!response.ok) {
      return res.status(502).json({ error: 'Failed to fetch recording' });
    }

    res.set('Content-Type', response.headers.get('content-type') || 'audio/mpeg');
    res.set('Cache-Control', 'private, max-age=3600');
    const buffer = await response.arrayBuffer();
    res.send(Buffer.from(buffer));
  } catch (err) {
    console.error('Recording proxy error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
