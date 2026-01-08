const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.SMTP_EMAIL || 'your-email@gmail.com', // Replace with env var
        pass: process.env.SMTP_PASSWORD || 'your-app-password' // Replace with env var
    }
});

/**
 * Send email
 * @param {string} to - Recipient email
 * @param {string} subject - Email subject
 * @param {string} html - Email body (HTML)
 */
const sendEmail = async (to, subject, html) => {
    try {
        const info = await transporter.sendMail({
            from: process.env.SMTP_EMAIL || 'LMS Platform <noreply@lms.com>',
            to,
            subject,
            html
        });
        console.log('Email sent: %s', info.messageId);
        return info;
    } catch (error) {
        console.error('Error sending email:', error);
        throw error;
    }
};

/**
 * Send password reset email
 * @param {string} to - Recipient email
 * @param {string} resetLink - Password reset URL
 * @param {string} username - User's name
 */
const sendPasswordResetEmail = async (to, resetLink, username) => {
    const subject = 'LMS Şifre Sıfırlama İsteği';
    const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #333;">Şifre Sıfırlama</h2>
      <p>Merhaba ${username},</p>
      <p>Hesabınız için şifre sıfırlama talebinde bulundunuz.</p>
      <p>Şifrenizi sıfırlamak için aşağıdaki butona tıklayın:</p>
      <div style="text-align: center; margin: 30px 0;">
        <a href="${resetLink}" style="background-color: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; font-weight: bold;">Şifremi Sıfırla</a>
      </div>
      <p>Veya şu linki tarayıcınıza yapıştırın:</p>
      <p style="word-break: break-all; color: #666;">${resetLink}</p>
      <p>Bu bağlantı 1 saat süreyle geçerlidir.</p>
      <p>Eğer bu talebi siz yapmadıysanız, bu e-postayı görmezden gelebilirsiniz.</p>
      <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
      <p style="font-size: 12px; color: #999;">LMS Platform</p>
    </div>
  `;

    return sendEmail(to, subject, html);
};

module.exports = {
    sendEmail,
    sendPasswordResetEmail
};
