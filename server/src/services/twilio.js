const twilio = require('twilio');

let client;

const getClient = () => {
  if (!client) {
    client = twilio(
      process.env.TWILIO_ACCOUNT_SID,
      process.env.TWILIO_AUTH_TOKEN
    );
  }
  return client;
};

// Purchase a new phone number for a user's QR code
const purchaseNumber = async (countryCode = 'KR') => {
  const twilioClient = getClient();

  // Search for available numbers
  const numbers = await twilioClient.availablePhoneNumbers(countryCode)
    .local.list({ limit: 1 });

  if (numbers.length === 0) {
    throw new Error('No available phone numbers');
  }

  // Purchase the number
  const purchased = await twilioClient.incomingPhoneNumbers.create({
    phoneNumber: numbers[0].phoneNumber,
    voiceUrl: `${process.env.SERVER_URL || 'https://your-server.com'}/webhook/twilio/voice`,
    voiceMethod: 'POST',
  });

  return purchased.phoneNumber;
};

// Release a phone number when subscription ends
const releaseNumber = async (phoneNumber) => {
  const twilioClient = getClient();
  const numbers = await twilioClient.incomingPhoneNumbers.list({
    phoneNumber,
  });

  if (numbers.length > 0) {
    await numbers[0].remove();
  }
};

module.exports = { getClient, purchaseNumber, releaseNumber };
