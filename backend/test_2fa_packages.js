
try {
    const OTPAuth = require('otpauth');
    const QRCode = require('qrcode');

    console.log('Modules loaded successfully');

    const secret = new OTPAuth.Secret();
    console.log('Secret generated:', secret.base32);

    const totp = new OTPAuth.TOTP({
        secret: secret,
        algorithm: 'SHA1',
        digits: 6,
        period: 30
    });

    const token = totp.generate();
    console.log('Token generated:', token);

    QRCode.toDataURL('test', (err, url) => {
        if (err) console.error('QRCode error:', err);
        else console.log('QRCode generated successfully');
    });

} catch (error) {
    console.error('Error:', error);
}
