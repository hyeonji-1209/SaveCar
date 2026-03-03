const { getPool } = require('../models/db');

// POST /webhook/twilio/recording
// Called by Twilio when a call recording is completed
module.exports = async (req, res) => {
  try {
    const { CallSid, RecordingUrl, RecordingDuration, RecordingSid } = req.body;

    if (!CallSid || !RecordingUrl) {
      return res.status(200).send('OK');
    }

    const pool = getPool();

    // Store the .mp3 version URL
    const mp3Url = `${RecordingUrl}.mp3`;
    const duration = parseInt(RecordingDuration, 10) || 0;

    const [result] = await pool.execute(
      'UPDATE call_logs SET recording_url = ?, recording_duration = ? WHERE call_sid = ?',
      [mp3Url, duration, CallSid]
    );

    console.log(`[RECORDING] ${result.affectedRows > 0 ? '저장' : '매칭 실패'} - CallSid: ${CallSid}, Duration: ${duration}s, SID: ${RecordingSid}`);

    res.status(200).send('OK');
  } catch (err) {
    console.error('Recording webhook error:', err);
    res.status(200).send('OK');
  }
};
