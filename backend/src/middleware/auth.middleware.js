const { verifyAccessToken } = require('../utils/jwt.util');
const db = require('../models');

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'No token provided'
      });
    }

    const token = authHeader.substring(7);

    const decoded = verifyAccessToken(token);

    const user = await db.User.findByPk(decoded.userId, {
      include: [{
        model: db.Role,
        as: 'roles',
        attributes: ['id', 'name', 'displayName', 'permissions']
      }],
      attributes: { exclude: ['password', 'twoFactorSecret', 'passwordResetToken'] }
    });

    if (!user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'User not found'
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Account is deactivated'
      });
    }

    req.user = user;
    req.userId = user.id;
    next();
  } catch (error) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: error.message || 'Invalid token'
    });
  }
};

const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required'
      });
    }

    const userRoles = req.user.roles.map(role => role.name);

    const hasPermission = allowedRoles.some(role => userRoles.includes(role));

    if (!hasPermission) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Insufficient permissions'
      });
    }

    next();
  };
};

const checkPermission = (permission) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required'
      });
    }

    const hasPermission = req.user.roles.some(role => {
      const permissions = role.permissions || {};
      return permissions[permission] === true;
    });

    if (!hasPermission) {
      return res.status(403).json({
        error: 'Forbidden',
        message: `Permission denied: ${permission}`
      });
    }

    next();
  };
};

/**
 * Optional authentication middleware
 * Sets user if token is valid, but doesn't require authentication
 */
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      // No token provided, continue without user
      return next();
    }

    const token = authHeader.substring(7);

    try {
      const decoded = verifyAccessToken(token);

      const user = await db.User.findByPk(decoded.userId, {
        include: [{
          model: db.Role,
          as: 'roles',
          attributes: ['id', 'name', 'displayName', 'permissions']
        }],
        attributes: { exclude: ['password', 'twoFactorSecret', 'passwordResetToken'] }
      });

      if (user && user.isActive) {
        req.user = user;
        req.userId = user.id;
      }
    } catch (tokenError) {
      // Invalid token, continue without user
    }

    next();
  } catch (error) {
    // Error during auth check, continue without user
    next();
  }
};

module.exports = {
  authenticate,
  authorize,
  checkPermission,
  optionalAuth
};
