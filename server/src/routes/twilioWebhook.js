const { getPool } = require('../models/db');
const twilio = require('twilio');

// POST /webhook/twilio/voice
// Called by Twilio when someone dials the virtual number
module.exports = async (req, res) => {
  try {
    const { To: twilioNumber, From: callerNumber } = req.body;
    const pool = getPool();

    // Find the QR code associated with this Twilio number
    const [qrRows] = await pool.execute(
      `SELECT qr.id AS qr_id, u.phone_number AS owner_phone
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
      const { qr_id, owner_phone } = qrRows[0];

      // Check if caller is blocked
      const [blocked] = await pool.execute(
        'SELECT id FROM blocked_numbers WHERE qr_id = ? AND phone_number = ?',
        [qr_id, callerNumber]
      );

      if (blocked.length > 0) {
        twiml.reject({ reason: 'busy' });
      } else {
        // Log the call
        await pool.execute(
          'INSERT INTO call_logs (qr_id, caller_number) VALUES (?, ?)',
          [qr_id, callerNumber]
        );

        // Forward to car owner (caller ID shows the caller's real number)
        twiml.dial({ callerId: callerNumber }, owner_phone);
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
