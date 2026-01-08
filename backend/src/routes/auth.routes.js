const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const twoFactorController = require('../controllers/twoFactor.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { getPasswordRules } = require('../utils/password-policy.util');

// Public routes
router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/refresh-token', authController.refreshToken);
router.post('/forgot-password', authController.forgotPassword);
router.post('/reset-password', authController.resetPassword);

// Password policy rules (for frontend validation)
router.get('/password-rules', (req, res) => {
    res.json({ rules: getPasswordRules() });
});

// Protected routes
router.get('/me', authenticate, authController.getCurrentUser);
router.post('/logout', authenticate, authController.logout);

// 2FA routes (all protected)
router.get('/2fa/status', authenticate, twoFactorController.get2FAStatus);
router.post('/2fa/setup', authenticate, twoFactorController.setup2FA);
router.post('/2fa/verify', authenticate, twoFactorController.verify2FA);
router.post('/2fa/disable', authenticate, twoFactorController.disable2FA);

module.exports = router;
