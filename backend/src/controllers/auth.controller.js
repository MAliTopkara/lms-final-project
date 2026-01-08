const db = require('../models');
const { hashPassword, comparePassword } = require('../utils/password.util');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken } = require('../utils/jwt.util');
const { validatePassword, getPasswordRules } = require('../utils/password-policy.util');
const { TOTP } = require('otpauth');
const crypto = require('crypto');
const { sendPasswordResetEmail } = require('../utils/email.util');
const { Op } = require('sequelize');

const register = async (req, res) => {
  try {
    const { email, username, password, firstName, lastName, phoneNumber } = req.body;

    // Validation
    if (!email || !username || !password || !firstName || !lastName) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Missing required fields'
      });
    }

    // Validate password against policy
    const passwordValidation = validatePassword(password);
    if (!passwordValidation.valid) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Şifre güvenlik gereksinimlerini karşılamıyor',
        passwordErrors: passwordValidation.errors
      });
    }

    // Check if user exists
    const existingUser = await db.User.findOne({
      where: {
        [db.Sequelize.Op.or]: [{ email }, { username }]
      }
    });

    if (existingUser) {
      return res.status(409).json({
        error: 'Conflict',
        message: 'User with this email or username already exists'
      });
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Create user
    const user = await db.User.create({
      email,
      username,
      password: hashedPassword,
      firstName,
      lastName,
      phoneNumber
    });

    // Assign default student role
    const studentRole = await db.Role.findOne({ where: { name: 'student' } });
    if (studentRole) {
      await user.addRole(studentRole);
    }

    // Generate tokens
    const accessToken = generateAccessToken({ userId: user.id, email: user.email });
    const refreshToken = generateRefreshToken({ userId: user.id });

    res.status(201).json({
      message: 'User registered successfully',
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName
      },
      tokens: {
        accessToken,
        refreshToken
      }
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Email and password are required'
      });
    }

    // Find user
    const user = await db.User.findOne({
      where: { email },
      include: [{
        model: db.Role,
        as: 'roles',
        attributes: ['id', 'name', 'displayName']
      }]
    });

    if (!user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid credentials'
      });
    }

    // Check password
    const isPasswordValid = await comparePassword(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid credentials'
      });
    }

    // Check if account is active
    if (!user.isActive) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Account is deactivated'
      });
    }

    // Check if 2FA is enabled
    if (user.twoFactorEnabled) {
      const { twoFactorToken } = req.body;

      if (!twoFactorToken) {
        // Return early to request 2FA token
        return res.status(200).json({
          requiresTwoFactor: true,
          message: 'İki faktörlü doğrulama gerekli',
          userId: user.id
        });
      }

      // Verify 2FA token
      const totp = new TOTP({
        secret: user.twoFactorSecret,
        algorithm: 'SHA1',
        digits: 6,
        period: 30
      });

      const isValidToken = totp.validate({ token: twoFactorToken, window: 1 }) !== null;

      if (!isValidToken) {
        return res.status(401).json({
          error: 'Unauthorized',
          message: 'Geçersiz doğrulama kodu'
        });
      }
    }

    // Update last login
    await user.update({ lastLogin: new Date() });

    // Generate tokens
    const accessToken = generateAccessToken({
      userId: user.id,
      email: user.email,
      roles: user.roles.map(r => r.name)
    });
    const refreshToken = generateRefreshToken({ userId: user.id });

    res.json({
      message: 'Login successful',
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName,
        avatar: user.avatar,
        twoFactorEnabled: user.twoFactorEnabled,
        roles: user.roles.map(r => ({ id: r.id, name: r.name, displayName: r.displayName }))
      },
      tokens: {
        accessToken,
        refreshToken
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

const refreshToken = async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Refresh token is required'
      });
    }

    const decoded = verifyRefreshToken(refreshToken);

    const user = await db.User.findByPk(decoded.userId, {
      include: [{
        model: db.Role,
        as: 'roles',
        attributes: ['id', 'name']
      }]
    });

    if (!user || !user.isActive) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid refresh token'
      });
    }

    const newAccessToken = generateAccessToken({
      userId: user.id,
      email: user.email,
      roles: user.roles.map(r => r.name)
    });
    const newRefreshToken = generateRefreshToken({ userId: user.id });

    res.json({
      tokens: {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken
      }
    });
  } catch (error) {
    console.error('Refresh token error:', error);
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid or expired refresh token'
    });
  }
};

const getCurrentUser = async (req, res) => {
  try {
    const user = await db.User.findByPk(req.userId, {
      include: [{
        model: db.Role,
        as: 'roles',
        attributes: ['id', 'name', 'displayName', 'permissions']
      }],
      attributes: { exclude: ['password', 'twoFactorSecret', 'passwordResetToken'] }
    });

    if (!user) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'User not found'
      });
    }

    res.json({ user });
  } catch (error) {
    console.error('Get current user error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

const logout = async (req, res) => {
  res.json({ message: 'Logout successful' });
};

const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Email is required'
      });
    }

    const user = await db.User.findOne({ where: { email } });

    if (!user) {
      // Don't reveal user existence
      return res.status(200).json({
        message: 'If an account with that email exists, we have sent a password reset link.'
      });
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    const passwordResetToken = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');

    // Token expires in 1 hour
    const passwordResetExpires = Date.now() + 60 * 60 * 1000;

    await user.update({
      passwordResetToken,
      passwordResetExpires
    });

    // Valid only for localhost dev env as per user context usually
    // In prod this should be env var
    const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password?token=${resetToken}`;

    try {
      await sendPasswordResetEmail(user.email, resetUrl, user.firstName);

      res.status(200).json({
        message: 'If an account with that email exists, we have sent a password reset link.'
      });
    } catch (err) {
      // Clean up fields on error
      await user.update({
        passwordResetToken: null,
        passwordResetExpires: null
      });
      throw err;
    }
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'There was an error sending the email. Try again later.'
    });
  }
};

const resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;

    if (!token || !password) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Token and new password are required'
      });
    }

    // Hash token to compare with DB
    const hashedToken = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    const user = await db.User.findOne({
      where: {
        passwordResetToken: hashedToken,
        passwordResetExpires: { [Op.gt]: Date.now() }
      }
    });

    if (!user) {
      return res.status(400).json({
        error: 'Invalid Token',
        message: 'Token is invalid or has expired'
      });
    }

    // Check new password policy
    const passwordValidation = validatePassword(password);
    if (!passwordValidation.valid) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Password does not meet security requirements',
        passwordErrors: passwordValidation.errors
      });
    }

    // Set new password
    const hashedPassword = await hashPassword(password);
    await user.update({
      password: hashedPassword,
      passwordResetToken: null,
      passwordResetExpires: null
    });

    res.status(200).json({
      message: 'Password reset successful. Please login with your new password.'
    });

  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

module.exports = {
  register,
  login,
  refreshToken,
  getCurrentUser,
  logout,
  forgotPassword,
  resetPassword
};
