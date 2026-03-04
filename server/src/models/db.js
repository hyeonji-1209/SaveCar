const mysql = require('mysql2/promise');

let pool;

const initialize = async () => {
  pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
  });

  // Create tables if not exist
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      phone_number VARCHAR(20) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      retention_months INT DEFAULT 6,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS qr_codes (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      twilio_number VARCHAR(20) DEFAULT NULL,
      qr_data VARCHAR(500) NOT NULL,
      token VARCHAR(32) DEFAULT NULL,
      label VARCHAR(50) DEFAULT '내 차',
      is_active BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE KEY unique_token (token)
    )
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS call_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      qr_id INT NOT NULL,
      caller_number VARCHAR(50) DEFAULT NULL,
      caller_type ENUM('phone', 'web') DEFAULT 'phone',
      caller_ip VARCHAR(45) DEFAULT NULL,
      location VARCHAR(255) DEFAULT NULL,
      called_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      memo TEXT DEFAULT NULL,
      call_sid VARCHAR(64) DEFAULT NULL,
      recording_url VARCHAR(500) DEFAULT NULL,
      recording_duration INT DEFAULT NULL,
      FOREIGN KEY (qr_id) REFERENCES qr_codes(id) ON DELETE CASCADE
    )
  `);

  // Add recording columns if they don't exist (migration for existing DBs)
  try {
    await pool.execute('ALTER TABLE call_logs ADD COLUMN call_sid VARCHAR(64) DEFAULT NULL');
  } catch (e) { /* column already exists */ }
  try {
    await pool.execute('ALTER TABLE call_logs ADD COLUMN recording_url VARCHAR(500) DEFAULT NULL');
  } catch (e) { /* column already exists */ }
  try {
    await pool.execute('ALTER TABLE call_logs ADD COLUMN recording_duration INT DEFAULT NULL');
  } catch (e) { /* column already exists */ }

  // QR customization columns
  try {
    await pool.execute("ALTER TABLE qr_codes ADD COLUMN qr_color VARCHAR(7) DEFAULT '#000000'");
  } catch (e) { /* column already exists */ }
  try {
    await pool.execute("ALTER TABLE qr_codes ADD COLUMN center_text VARCHAR(4) DEFAULT NULL");
  } catch (e) { /* column already exists */ }

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS subscriptions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL UNIQUE,
      status ENUM('active', 'expired', 'cancelled') DEFAULT 'active',
      platform ENUM('ios', 'android') NOT NULL,
      revenuecat_id VARCHAR(255) DEFAULT NULL,
      expires_at TIMESTAMP NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS call_images (
      id INT AUTO_INCREMENT PRIMARY KEY,
      call_id INT NOT NULL,
      filename VARCHAR(255) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (call_id) REFERENCES call_logs(id) ON DELETE CASCADE
    )
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS blocked_numbers (
      id INT AUTO_INCREMENT PRIMARY KEY,
      qr_id INT NOT NULL,
      phone_number VARCHAR(20) DEFAULT NULL,
      block_type ENUM('phone', 'ip') DEFAULT 'phone',
      ip_address VARCHAR(45) DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (qr_id) REFERENCES qr_codes(id) ON DELETE CASCADE,
      UNIQUE KEY unique_block (qr_id, phone_number)
    )
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS sticker_orders (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      status ENUM('pending', 'confirmed', 'shipping', 'delivered') DEFAULT 'pending',
      package_id VARCHAR(20) DEFAULT NULL,
      total_count INT DEFAULT 0,
      total_price INT DEFAULT 0,
      is_free BOOLEAN DEFAULT FALSE,
      recipient_name VARCHAR(50) NOT NULL,
      recipient_phone VARCHAR(20) NOT NULL,
      zip_code VARCHAR(10) NOT NULL,
      address VARCHAR(255) NOT NULL,
      address_detail VARCHAR(255) DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // QR 다운로드 추적 컬럼
  try {
    await pool.execute('ALTER TABLE sticker_orders ADD COLUMN qr_downloaded_at TIMESTAMP NULL DEFAULT NULL');
  } catch (e) { /* column already exists */ }

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS sticker_order_items (
      id INT AUTO_INCREMENT PRIMARY KEY,
      order_id INT NOT NULL,
      qr_id INT NOT NULL,
      size ENUM('small', 'medium', 'large') DEFAULT 'medium',
      quantity INT DEFAULT 1,
      FOREIGN KEY (order_id) REFERENCES sticker_orders(id) ON DELETE CASCADE,
      FOREIGN KEY (qr_id) REFERENCES qr_codes(id) ON DELETE CASCADE
    )
  `);

  console.log('Database initialized');
  return pool;
};

const getPool = () => pool;

module.exports = { initialize, getPool };
