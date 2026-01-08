/**
 * Security Middleware for LMS Backend
 * Implements rate limiting, XSS protection, CSRF protection, and input sanitization
 */

// Simple in-memory rate limiter (use Redis in production)
const rateLimitStore = new Map();

/**
 * Rate limiter middleware
 * @param {Object} options - Configuration options
 * @param {number} options.windowMs - Time window in milliseconds
 * @param {number} options.max - Maximum requests per window
 * @param {string} options.message - Error message
 */
const rateLimit = (options = {}) => {
  const {
    windowMs = 15 * 60 * 1000, // 15 minutes
    max = 100, // 100 requests per window
    message = 'Too many requests, please try again later.',
    keyGenerator = (req) => req.ip || req.connection.remoteAddress,
    skipFailedRequests = false,
    skipSuccessfulRequests = false
  } = options;

  return (req, res, next) => {
    const key = keyGenerator(req);
    const now = Date.now();

    // Clean up old entries
    if (Math.random() < 0.01) { // 1% chance to clean up
      for (const [k, v] of rateLimitStore.entries()) {
        if (now - v.startTime > windowMs) {
          rateLimitStore.delete(k);
        }
      }
    }

    // Get or create rate limit entry
    let entry = rateLimitStore.get(key);

    if (!entry || now - entry.startTime > windowMs) {
      entry = { count: 0, startTime: now };
      rateLimitStore.set(key, entry);
    }

    entry.count++;

    // Set rate limit headers
    const remaining = Math.max(0, max - entry.count);
    const resetTime = new Date(entry.startTime + windowMs);

    res.setHeader('X-RateLimit-Limit', max);
    res.setHeader('X-RateLimit-Remaining', remaining);
    res.setHeader('X-RateLimit-Reset', resetTime.toISOString());

    if (entry.count > max) {
      res.setHeader('Retry-After', Math.ceil((entry.startTime + windowMs - now) / 1000));
      return res.status(429).json({
        error: 'Too Many Requests',
        message,
        retryAfter: Math.ceil((entry.startTime + windowMs - now) / 1000)
      });
    }

    // Track response for skipFailedRequests/skipSuccessfulRequests
    if (skipFailedRequests || skipSuccessfulRequests) {
      const originalEnd = res.end;
      res.end = function (...args) {
        if ((skipFailedRequests && res.statusCode >= 400) ||
          (skipSuccessfulRequests && res.statusCode < 400)) {
          entry.count--;
        }
        return originalEnd.apply(this, args);
      };
    }

    next();
  };
};

/**
 * Authentication rate limiter (stricter limits)
 */
const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts
  message: 'Too many login attempts. Please try again after 15 minutes.',
  keyGenerator: (req) => {
    // Use email + IP for more granular limiting
    const email = req.body?.email || '';
    const ip = req.ip || req.connection.remoteAddress;
    return `auth:${email}:${ip}`;
  },
  skipSuccessfulRequests: true
});

/**
 * API rate limiter (general)
 */
const apiRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 60, // 60 requests per minute
  message: 'Too many requests. Please slow down.'
});

/**
 * XSS Protection - Sanitize input
 */
const sanitizeInput = (obj) => {
  if (typeof obj === 'string') {
    return obj
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;')
      .replace(/\//g, '&#x2F;')
      .replace(/\\/g, '&#x5C;')
      .replace(/`/g, '&#96;');
  }

  if (Array.isArray(obj)) {
    return obj.map(sanitizeInput);
  }

  if (obj && typeof obj === 'object') {
    const sanitized = {};
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        // Skip sanitization for specific fields (like passwords, HTML content)
        const skipFields = ['password', 'questionHtml', 'contentHtml', 'description'];
        if (skipFields.includes(key)) {
          sanitized[key] = obj[key];
        } else {
          sanitized[key] = sanitizeInput(obj[key]);
        }
      }
    }
    return sanitized;
  }

  return obj;
};

const xssProtection = (req, res, next) => {
  if (req.body) {
    req.body = sanitizeInput(req.body);
  }
  if (req.query) {
    req.query = sanitizeInput(req.query);
  }
  if (req.params) {
    req.params = sanitizeInput(req.params);
  }
  next();
};

/**
 * SQL Injection Protection
 * Note: Sequelize with parameterized queries handles this, but we add extra protection
 * These patterns are more specific to avoid false positives with normal text
 */
const sqlInjectionPatterns = [
  /'\s*;\s*--/i, // Actual SQL injection: ' ;--
  /'\s*or\s+\d+\s*=\s*\d+/i, // ' or 1=1
  /'\s*or\s+'[^']*'\s*=\s*'[^']*'/i, // ' or 'a'='a'
  /union\s+(all\s+)?select/i, // UNION SELECT
  /exec\s+(sp_|xp_)\w+/i, // exec sp_/xp_
  /insert\s+into\s+\w+\s*\(/i, // INSERT INTO table(
  /delete\s+from\s+\w+\s+where/i, // DELETE FROM table WHERE
  /drop\s+(table|database)\s+/i, // DROP TABLE/DATABASE
  /update\s+\w+\s+set\s+\w+\s*=/i // UPDATE table SET col=
];

const checkSqlInjection = (value) => {
  if (typeof value !== 'string') return false;
  return sqlInjectionPatterns.some(pattern => pattern.test(value));
};

const sqlInjectionProtection = (req, res, next) => {
  const checkObject = (obj, path = '') => {
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        const value = obj[key];
        const currentPath = path ? `${path}.${key}` : key;

        if (typeof value === 'string' && checkSqlInjection(value)) {
          console.warn(`Potential SQL injection attempt detected at ${currentPath}:`, value);
          return true;
        }

        if (value && typeof value === 'object') {
          if (checkObject(value, currentPath)) return true;
        }
      }
    }
    return false;
  };

  if (checkObject(req.body) || checkObject(req.query) || checkObject(req.params)) {
    return res.status(400).json({
      error: 'Bad Request',
      message: 'Invalid characters detected in request'
    });
  }

  next();
};

/**
 * CSRF Token Generation and Validation
 */
const crypto = require('crypto');
const csrfTokens = new Map();

const generateCsrfToken = (req, res, next) => {
  if (!req.session) {
    req.session = {};
  }

  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
    csrfTokens.set(req.session.csrfToken, {
      createdAt: Date.now(),
      userId: req.userId
    });
  }

  res.locals.csrfToken = req.session.csrfToken;
  next();
};

const validateCsrfToken = (req, res, next) => {
  // Skip for GET, HEAD, OPTIONS requests
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }

  // Skip for API calls with Bearer token (JWT handles security)
  if (req.headers.authorization?.startsWith('Bearer ')) {
    return next();
  }

  const token = req.body._csrf ||
    req.query._csrf ||
    req.headers['x-csrf-token'] ||
    req.headers['x-xsrf-token'];

  if (!token || !csrfTokens.has(token)) {
    return res.status(403).json({
      error: 'Forbidden',
      message: 'Invalid or missing CSRF token'
    });
  }

  const tokenData = csrfTokens.get(token);

  // Token expires after 1 hour
  if (Date.now() - tokenData.createdAt > 3600000) {
    csrfTokens.delete(token);
    return res.status(403).json({
      error: 'Forbidden',
      message: 'CSRF token expired'
    });
  }

  next();
};

/**
 * Request validation middleware
 */
const validateRequest = (schema) => {
  return (req, res, next) => {
    const { error } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      const errors = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message
      }));

      return res.status(400).json({
        error: 'Validation Error',
        message: 'Request validation failed',
        errors
      });
    }

    next();
  };
};

/**
 * File upload security
 */
const allowedMimeTypes = {
  image: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
  video: ['video/mp4', 'video/webm', 'video/ogg'],
  document: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  archive: ['application/zip', 'application/x-rar-compressed']
};

const validateFileUpload = (options = {}) => {
  const {
    maxSize = 50 * 1024 * 1024, // 50MB
    allowedTypes = [...allowedMimeTypes.image, ...allowedMimeTypes.document],
    required = false
  } = options;

  return (req, res, next) => {
    if (!req.file && !req.files) {
      if (required) {
        return res.status(400).json({
          error: 'Bad Request',
          message: 'File upload is required'
        });
      }
      return next();
    }

    const files = req.files || [req.file];

    for (const file of files) {
      // Check file size
      if (file.size > maxSize) {
        return res.status(400).json({
          error: 'Bad Request',
          message: `File ${file.originalname} exceeds maximum size of ${maxSize / 1024 / 1024}MB`
        });
      }

      // Check mime type
      if (!allowedTypes.includes(file.mimetype)) {
        return res.status(400).json({
          error: 'Bad Request',
          message: `File type ${file.mimetype} is not allowed`
        });
      }

      // Check for dangerous file extensions
      const dangerousExtensions = ['.exe', '.bat', '.cmd', '.sh', '.php', '.js', '.vbs'];
      const ext = file.originalname.toLowerCase().slice(file.originalname.lastIndexOf('.'));
      if (dangerousExtensions.includes(ext)) {
        return res.status(400).json({
          error: 'Bad Request',
          message: 'File extension not allowed'
        });
      }
    }

    next();
  };
};

/**
 * Security headers middleware
 */
const securityHeaders = (req, res, next) => {
  // Additional headers beyond helmet
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');

  // Remove server information
  res.removeHeader('X-Powered-By');

  next();
};

/**
 * IP Whitelist/Blacklist
 */
const ipBlacklist = new Set();
const ipWhitelist = new Set();

const ipFilter = (options = {}) => {
  const { mode = 'blacklist' } = options;

  return (req, res, next) => {
    const ip = req.ip || req.connection.remoteAddress;

    if (mode === 'blacklist' && ipBlacklist.has(ip)) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Access denied'
      });
    }

    if (mode === 'whitelist' && !ipWhitelist.has(ip)) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Access denied'
      });
    }

    next();
  };
};

// Functions to manage IP lists
const addToBlacklist = (ip) => ipBlacklist.add(ip);
const removeFromBlacklist = (ip) => ipBlacklist.delete(ip);
const addToWhitelist = (ip) => ipWhitelist.add(ip);
const removeFromWhitelist = (ip) => ipWhitelist.delete(ip);

/**
 * Request logging for security audit
 */
const securityAuditLog = (req, res, next) => {
  const start = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - start;
    const logData = {
      timestamp: new Date().toISOString(),
      method: req.method,
      path: req.path,
      ip: req.ip || req.connection.remoteAddress,
      userAgent: req.headers['user-agent'],
      userId: req.userId || 'anonymous',
      statusCode: res.statusCode,
      duration: `${duration}ms`
    };

    // Log security-relevant requests
    if (req.path.includes('/auth') ||
      req.path.includes('/admin') ||
      res.statusCode >= 400) {
      console.log('[SECURITY]', JSON.stringify(logData));
    }
  });

  next();
};

module.exports = {
  rateLimit,
  authRateLimit,
  apiRateLimit,
  xssProtection,
  sqlInjectionProtection,
  generateCsrfToken,
  validateCsrfToken,
  validateRequest,
  validateFileUpload,
  securityHeaders,
  ipFilter,
  addToBlacklist,
  removeFromBlacklist,
  addToWhitelist,
  removeFromWhitelist,
  securityAuditLog,
  allowedMimeTypes
};
