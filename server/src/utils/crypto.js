const crypto = require('crypto');

const ALGORITHM = 'aes-256-cbc';
const KEY = Buffer.from((process.env.PHONE_ENCRYPT_KEY || '').padEnd(32, '0').slice(0, 32));

function encrypt(text) {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, KEY, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return iv.toString('hex') + ':' + encrypted;
}

function decrypt(text) {
  if (!text) return text;
  // Plain text fallback (not encrypted)
  if (!text.includes(':') || text.length < 34) return text;
  try {
    const [ivHex, encrypted] = text.split(':');
    if (ivHex.length !== 32) return text;
    const iv = Buffer.from(ivHex, 'hex');
    const decipher = crypto.createDecipheriv(ALGORITHM, KEY, iv);
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch {
    // If decryption fails, assume plain text
    return text;
  }
}

module.exports = { encrypt, decrypt };
