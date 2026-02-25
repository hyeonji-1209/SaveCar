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
      twilio_number VARCHAR(20) NOT NULL,
      qr_data VARCHAR(500) NOT NULL,
      label VARCHAR(50) DEFAULT '내 차',
      is_active BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS call_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      qr_id INT NOT NULL,
      caller_number VARCHAR(20) NOT NULL,
      location VARCHAR(255) DEFAULT NULL,
      called_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      memo TEXT DEFAULT NULL,
      FOREIGN KEY (qr_id) REFERENCES qr_codes(id) ON DELETE CASCADE
    )
  `);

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
      phone_number VARCHAR(20) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (qr_id) REFERENCES qr_codes(id) ON DELETE CASCADE,
      UNIQUE KEY unique_block (qr_id, phone_number)
    )
  `);

  console.log('Database initialized');
  return pool;
};

const getPool = () => pool;

module.exports = { initialize, getPool };
