/**
 * Two-Factor Authentication Controller
 * Handles 2FA setup, verification, and management
 */

const db = require('../models');
const { TOTP, Secret } = require('otpauth');
const QRCode = require('qrcode');

/**
 * Generate 2FA secret and QR code for setup
 */
const setup2FA = async (req, res) => {
    try {
        const userId = req.userId;

        const user = await db.User.findByPk(userId);
        if (!user) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Kullanıcı bulunamadı'
            });
        }

        // Check if 2FA is already enabled
        if (user.twoFactorEnabled) {
            return res.status(400).json({
                error: 'Bad Request',
                message: '2FA zaten aktif. Önce devre dışı bırakın.'
            });
        }

        // Generate new secret
        const secret = new Secret({ size: 20 });

        // Create TOTP instance
        const totp = new TOTP({
            issuer: 'LMS Platform',
            label: user.email,
            algorithm: 'SHA1',
            digits: 6,
            period: 30,
            secret: secret
        });

        // Generate QR code as data URL
        const otpauthUrl = totp.toString();
        const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl);

        // Store secret temporarily (will be confirmed on verify)
        await user.update({ twoFactorSecret: secret.base32 });

        res.json({
            message: '2FA kurulumu başlatıldı',
            secret: secret.base32,
            qrCode: qrCodeDataUrl,
            otpauthUrl: otpauthUrl
        });
    } catch (error) {
        console.error('2FA setup error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * Verify 2FA token and enable 2FA
 */
const verify2FA = async (req, res) => {
    try {
        const userId = req.userId;
        const { token } = req.body;

        if (!token) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'Doğrulama kodu gerekli'
            });
        }

        const user = await db.User.findByPk(userId);
        if (!user) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Kullanıcı bulunamadı'
            });
        }

        if (!user.twoFactorSecret) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'Önce 2FA kurulumunu başlatın'
            });
        }

        // Verify the token
        const totp = new TOTP({
            secret: Secret.fromBase32(user.twoFactorSecret),
            algorithm: 'SHA1',
            digits: 6,
            period: 30
        });

        const delta = totp.validate({ token: token, window: 1 });

        if (delta === null) {
            return res.status(401).json({
                error: 'Unauthorized',
                message: 'Geçersiz doğrulama kodu'
            });
        }

        // Enable 2FA
        await user.update({ twoFactorEnabled: true });

        res.json({
            message: '2FA başarıyla etkinleştirildi',
            twoFactorEnabled: true
        });
    } catch (error) {
        console.error('2FA verify error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * Disable 2FA
 */
const disable2FA = async (req, res) => {
    try {
        const userId = req.userId;
        const { password, token } = req.body;

        const user = await db.User.findByPk(userId);
        if (!user) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Kullanıcı bulunamadı'
            });
        }

        if (!user.twoFactorEnabled) {
            return res.status(400).json({
                error: 'Bad Request',
                message: '2FA zaten devre dışı'
            });
        }

        // Verify current 2FA token
        if (token) {
            const totp = new TOTP({
                secret: Secret.fromBase32(user.twoFactorSecret),
                algorithm: 'SHA1',
                digits: 6,
                period: 30
            });

            const delta = totp.validate({ token: token, window: 1 });
            if (delta === null) {
                return res.status(401).json({
                    error: 'Unauthorized',
                    message: 'Geçersiz doğrulama kodu'
                });
            }
        } else {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'Mevcut 2FA kodu gerekli'
            });
        }

        // Disable 2FA
        await user.update({
            twoFactorEnabled: false,
            twoFactorSecret: null
        });

        res.json({
            message: '2FA devre dışı bırakıldı',
            twoFactorEnabled: false
        });
    } catch (error) {
        console.error('2FA disable error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * Get 2FA status
 */
const get2FAStatus = async (req, res) => {
    try {
        const userId = req.userId;

        const user = await db.User.findByPk(userId, {
            attributes: ['id', 'twoFactorEnabled']
        });

        if (!user) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Kullanıcı bulunamadı'
            });
        }

        res.json({
            twoFactorEnabled: user.twoFactorEnabled || false
        });
    } catch (error) {
        console.error('Get 2FA status error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

module.exports = {
    setup2FA,
    verify2FA,
    disable2FA,
    get2FAStatus
};
