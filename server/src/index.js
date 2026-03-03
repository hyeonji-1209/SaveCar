require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const db = require('./models/db');
const authRoutes = require('./routes/auth');
const qrRoutes = require('./routes/qr');
const callRoutes = require('./routes/calls');
const subscriptionRoutes = require('./routes/subscription');
const blockRoutes = require('./routes/block');
const webrtcRoutes = require('./routes/webrtc');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      connectSrc: ["'self'", "wss://*.twilio.com", "https://*.twilio.com", "https://*.twiliocdn.com"],
      mediaSrc: ["'self'", "blob:", "mediastream:"],
      workerSrc: ["'self'", "blob:"],
      styleSrc: ["'self'", "'unsafe-inline'"],
    },
  },
}));
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/qr', qrRoutes);
app.use('/api/calls', callRoutes);
app.use('/api/subscription', subscriptionRoutes);
app.use('/api/block', blockRoutes);
app.use('/api/webrtc', webrtcRoutes);

// Twilio webhooks (no auth needed)
app.post('/webhook/twilio/voice', require('./routes/twilioWebhook'));
app.post('/webhook/twilio/recording', require('./routes/recordingWebhook'));

// Visitor caller page: /q/:token
app.use('/q', express.static(path.join(__dirname, '..', 'public', 'caller'), { maxAge: 0 }));
app.get('/q/:token', (req, res) => {
  res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.sendFile(path.join(__dirname, '..', 'public', 'caller', 'index.html'));
});

// Serve uploaded images
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Initialize DB and start server
async function start() {
  try {
    await db.initialize();
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
