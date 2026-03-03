const { getPool } = require('../models/db');
const twilio = require('twilio');
const { decrypt } = require('../utils/crypto');

// POST /webhook/twilio/voice
// Called by Twilio when someone dials the virtual number
module.exports = async (req, res) => {
  try {
    const { To: twilioNumber, From: callerNumber } = req.body;
    console.log(`[CALL] 수신 전화 - From: ${callerNumber} → To: ${twilioNumber} | ${new Date().toLocaleString('ko-KR')}`);
    const pool = getPool();

    // Find the QR code associated with this Twilio number
    const [qrRows] = await pool.execute(
      `SELECT qr.id AS qr_id, qr.label, u.phone_number AS owner_phone
       FROM qr_codes qr
       JOIN users u ON qr.user_id = u.id
       WHERE qr.twilio_number = ? AND qr.is_active = TRUE`,
      [twilioNumber]
    );

    const twiml = new twilio.twiml.VoiceResponse();

    if (qrRows.length === 0) {
      twiml.say({ language: 'ko-KR' }, '등록되지 않은 번호입니다.');
      twiml.hangup();
    } else {
      const { qr_id, label: qrLabel, owner_phone: encryptedPhone } = qrRows[0];
      const owner_phone = decrypt(encryptedPhone);

      // Check if caller is blocked
      const [blocked] = await pool.execute(
        'SELECT id FROM blocked_numbers WHERE qr_id = ? AND phone_number = ?',
        [qr_id, callerNumber]
      );

      if (blocked.length > 0) {
        console.log(`[CALL] 차단된 번호 - ${callerNumber} (QR: ${qr_id})`);
        twiml.reject({ reason: 'busy' });
      } else {
        // Log the call with CallSid
        const callSid = req.body.CallSid || null;
        await pool.execute(
          'INSERT INTO call_logs (qr_id, caller_number, call_sid) VALUES (?, ?, ?)',
          [qr_id, callerNumber, callSid]
        );
        console.log(`[CALL] 콜 로그 저장 완료 - ${callerNumber} → ${owner_phone} (QR: ${qr_id})`);

        // Recording notice
        twiml.say({ language: 'ko-KR' }, '이 통화는 녹음됩니다.');

        // Forward to car owner with recording
        const baseUrl = process.env.BASE_URL || 'https://qring.co.kr';
        const dial = twiml.dial({
          callerId: callerNumber,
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
    console.error('Twilio webhook error:', err);
    const twiml = new twilio.twiml.VoiceResponse();
    twiml.say({ language: 'ko-KR' }, '일시적인 오류가 발생했습니다.');
    twiml.hangup();
    res.type('text/xml');
    res.send(twiml.toString());
  }
};
