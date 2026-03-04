const express = require('express');
const twilio = require('twilio');
const crypto = require('crypto');
const { getPool } = require('../models/db');
const { decrypt } = require('../utils/crypto');

const AccessToken = twilio.jwt.AccessToken;
const VoiceGrant = AccessToken.VoiceGrant;

const router = express.Router();

// 방문자 실제 IP 저장 (identity → IP) - Twilio connect에서 사용
const visitorIPs = new Map();

// IP → 4자리 단축코드 (같은 IP = 같은 코드)
function ipToCode(ip) {
  const hash = crypto.createHash('md5').update(ip).digest('hex');
  return hash.substring(0, 4).toUpperCase();
}

// 한국 전화번호를 E.164 형식으로 변환
function toE164(phone) {
  if (!phone) return phone;
  if (phone.startsWith('+')) return phone;
  if (phone.startsWith('010') || phone.startsWith('011') || phone.startsWith('01')) {
    return '+82' + phone.substring(1);
  }
  return '+' + phone;
}

// GET /api/webrtc/token/:token - Generate Twilio access token for browser caller
router.get('/token/:token', async (req, res) => {
  try {
    const pool = getPool();
    const [rows] = await pool.execute(
      'SELECT id, label, user_id FROM qr_codes WHERE token = ? AND is_active = TRUE',
      [req.params.token]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'QR not found' });
    }

    const identity = `visitor-${crypto.randomUUID()}`;

    // 실제 방문자 IP 저장 (Twilio connect에서 사용하기 위해)
    const visitorIp = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip;
    visitorIPs.set(identity, visitorIp);
    // 1시간 후 자동 정리
    setTimeout(() => visitorIPs.delete(identity), 3600000);

    const accessToken = new AccessToken(
      process.env.TWILIO_ACCOUNT_SID,
      process.env.TWILIO_API_KEY,
      process.env.TWILIO_API_SECRET,
      { identity, ttl: 3600 }
    );

    const voiceGrant = new VoiceGrant({
      outgoingApplicationSid: process.env.TWILIO_TWIML_APP_SID,
      incomingAllow: false,
    });

    accessToken.addGrant(voiceGrant);

    res.json({
      accessToken: accessToken.toJwt(),
      identity,
      qrLabel: rows[0].label,
    });
  } catch (err) {
    console.error('WebRTC token error:', err);
    res.status(500).json({ error: 'Failed to generate token' });
  }
});

// POST /api/webrtc/connect - TwiML App voice URL (called by Twilio when browser calls out)
router.post('/connect', async (req, res) => {
  try {
    const token = req.body.token;
    // Twilio에서 전달하는 caller identity로 실제 방문자 IP 조회
    const caller = req.body.Caller || '';
    const identity = caller.replace('client:', '');
    const callerIp = visitorIPs.get(identity) || req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip;
    const pool = getPool();

    const twiml = new twilio.twiml.VoiceResponse();

    if (!token) {
      twiml.say({ language: 'ko-KR' }, '잘못된 요청입니다.');
      twiml.hangup();
      res.type('text/xml');
      return res.send(twiml.toString());
    }

    // Look up QR by token
    const [qrRows] = await pool.execute(
      `SELECT qr.id AS qr_id, qr.label, u.phone_number AS owner_phone
       FROM qr_codes qr
       JOIN users u ON qr.user_id = u.id
       WHERE qr.token = ? AND qr.is_active = TRUE`,
      [token]
    );

    if (qrRows.length === 0) {
      twiml.say({ language: 'ko-KR' }, '등록되지 않은 QR입니다.');
      twiml.hangup();
    } else {
      const { qr_id, label: qrLabel, owner_phone: rawPhone } = qrRows[0];
      const owner_phone = toE164(decrypt(rawPhone));

      // Check if IP is blocked
      const [blocked] = await pool.execute(
        'SELECT id FROM blocked_numbers WHERE qr_id = ? AND block_type = ? AND ip_address = ?',
        [qr_id, 'ip', callerIp]
      );

      if (blocked.length > 0) {
        twiml.say({ language: 'ko-KR' }, '연결할 수 없습니다.');
        twiml.hangup();
      } else {
        // Log the call with CallSid
        const callSid = req.body.CallSid || null;
        const callerCode = `웹 발신 #${ipToCode(callerIp)}`;
        await pool.execute(
          'INSERT INTO call_logs (qr_id, caller_number, caller_type, caller_ip, call_sid) VALUES (?, ?, ?, ?, ?)',
          [qr_id, callerCode, 'web', callerIp, callSid]
        );

        console.log(`[WEBRTC] 웹 통화 연결 - IP: ${callerIp} → ${owner_phone} (QR: ${qr_id})`);

        // Recording notice
        twiml.say({ language: 'ko-KR' }, '이 통화는 녹음됩니다.');

        // Dial the car owner with recording
        const baseUrl = process.env.BASE_URL || 'https://qring.co.kr';
        const dial = twiml.dial({
          callerId: process.env.TWILIO_SHARED_NUMBER,
          timeout: 30,
          record: 'record-from-answer',
          recordingStatusCallback: `${baseUrl}/webhook/twilio/recording`,
          recordingStatusCallbackEvent: 'completed',
        });
        dial.number({ url: `${baseUrl}/api/webrtc/whisper?label=${encodeURIComponent(qrLabel)}` }, owner_phone);
      }
    }

    res.type('text/xml');
    res.send(twiml.toString());
  } catch (err) {
    console.error('WebRTC connect error:', err);
    const twiml = new twilio.twiml.VoiceResponse();
    twiml.say({ language: 'ko-KR' }, '일시적인 오류가 발생했습니다.');
    twiml.hangup();
    res.type('text/xml');
    res.send(twiml.toString());
  }
});

// POST /api/webrtc/whisper - Played to the car owner when they answer
router.post('/whisper', (req, res) => {
  const label = req.query.label;
  console.log(`[WHISPER] label=${label}`);
  const twiml = new twilio.twiml.VoiceResponse();
  twiml.pause({ length: 1 });
  if (label) {
    twiml.say({ language: 'ko-KR' }, `큐링. ${label}에서 연결된 전화입니다.`);
  } else {
    twiml.say({ language: 'ko-KR' }, '큐링을 통해 연결된 전화입니다.');
  }
  res.type('text/xml');
  res.send(twiml.toString());
});

module.exports = router;
