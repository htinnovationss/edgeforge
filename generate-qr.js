const QRCode = require('qrcode');

const demoUrl = 'https://edgeforge.works/checkout.html';

QRCode.toFile('qr-code.png', demoUrl, {
  color: {
    dark: '#000000',
    light: '#ffffff'
  },
  width: 512
}, function (err) {
  if (err) {
    console.error('Error generating QR code:', err);
    process.exit(1);
  }
  console.log('QR code saved as qr-code.png');
});
