// Extract token from URL: /q/{token}
var pathParts = window.location.pathname.replace(/\/$/, '').split('/');
var token = pathParts.pop();
if (token === 'q' || !token) token = null;

var device = null;
var activeCall = null;
var timerInterval = null;
var seconds = 0;

// Screen management
function showScreen(name) {
  document.querySelectorAll('.screen').forEach(function(s) { s.style.display = 'none'; });
  var el = document.getElementById('screen-' + name);
  if (el) el.style.display = 'block';
}

// Timer
function startTimer() {
  seconds = 0;
  updateTimerDisplay();
  timerInterval = setInterval(function() {
    seconds++;
    updateTimerDisplay();
  }, 1000);
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function updateTimerDisplay() {
  var m = Math.floor(seconds / 60).toString().padStart(2, '0');
  var s = (seconds % 60).toString().padStart(2, '0');
  var el = document.getElementById('timer');
  if (el) el.textContent = m + ':' + s;
}

// Fetch access token from server
function getAccessToken() {
  return fetch('/api/webrtc/token/' + token).then(function(res) {
    if (res.status === 404) throw new Error('NOT_FOUND');
    if (!res.ok) throw new Error('SERVER_ERROR');
    return res.json();
  });
}

// Initialize
function init() {
  if (!token) {
    showScreen('inactive');
    return;
  }

  if (typeof Twilio === 'undefined' || typeof Twilio.Device === 'undefined') {
    setTimeout(init, 500);
    return;
  }

  getAccessToken().then(function(data) {
    document.getElementById('qr-label').textContent = data.qrLabel || '차량';

    device = new Twilio.Device(data.accessToken, {
      codecPreferences: ['opus', 'pcmu'],
    });

    device.on('error', function(error) {
      document.getElementById('error-message').textContent = '연결 오류가 발생했습니다';
      showScreen('error');
    });

    showScreen('ready');
  }).catch(function(err) {
    if (err.message === 'NOT_FOUND') {
      showScreen('inactive');
    } else {
      document.getElementById('error-message').textContent = '서버에 연결할 수 없습니다';
      showScreen('error');
    }
  });
}

// Connect call
function startCall() {
  if (!device) return;

  var btn = document.getElementById('btn-connect');
  btn.disabled = true;
  showScreen('connecting');

  device.connect({ params: { token: token } }).then(function(call) {
    activeCall = call;

    call.on('ringing', function() {});

    call.on('accept', function() {
      showScreen('connected');
      startTimer();
    });

    call.on('disconnect', function() {
      stopTimer();
      activeCall = null;
      showScreen('ready');
      btn.disabled = false;
    });

    call.on('cancel', function() {
      stopTimer();
      activeCall = null;
      showScreen('ready');
      btn.disabled = false;
    });

    call.on('error', function(error) {
      stopTimer();
      activeCall = null;
      showScreen('ready');
      btn.disabled = false;
    });

  }).catch(function(err) {
    document.getElementById('error-message').textContent =
      err.name === 'NotAllowedError'
        ? '마이크 접근이 거부되었습니다'
        : '연결 오류가 발생했습니다';
    showScreen('error');
    btn.disabled = false;
  });
}

// Hang up
function hangup() {
  if (activeCall) activeCall.disconnect();
  if (device) device.disconnectAll();
  stopTimer();
  activeCall = null;
  showScreen('ready');
  var btn = document.getElementById('btn-connect');
  if (btn) btn.disabled = false;
}

// Retry
function retry() {
  init();
}

// Bind event listeners (CSP blocks inline onclick)
document.getElementById('btn-connect').addEventListener('click', startCall);
document.getElementById('btn-cancel').addEventListener('click', hangup);
document.getElementById('btn-hangup').addEventListener('click', hangup);
document.getElementById('btn-retry').addEventListener('click', retry);

// Start
init();
