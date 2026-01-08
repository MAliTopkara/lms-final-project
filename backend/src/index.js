const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Security Middleware
const {
  apiRateLimit,
  authRateLimit,
  xssProtection,
  sqlInjectionProtection,
  securityHeaders,
  securityAuditLog
} = require('./middleware/security.middleware');

// Apply security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "http://localhost:*", "https://*"],
      "frame-ancestors": ["'self'", "http://localhost:3000", "http://localhost:3001"]
    }
  },
  crossOriginEmbedderPolicy: false
}));

app.use(securityHeaders);
app.use(securityAuditLog);

// CORS configuration
app.use(cors({
  origin: process.env.CORS_ORIGINS?.split(',') || [
    'http://localhost:3000',
    'http://localhost:3001',
    'http://localhost:8081',
    'http://localhost:19006'
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-CSRF-Token']
}));

// Body parsing
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Apply XSS and SQL injection protection
app.use(xssProtection);
app.use(sqlInjectionProtection);

// Apply general rate limiting
app.use('/api', apiRateLimit);

// Request logging
app.use((req, res, next) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.path}`);
  next();
});

// Database connection
const db = require('./models');

// Import routes
const authRoutes = require('./routes/auth.routes');
const userRoutes = require('./routes/user.routes');
const courseRoutes = require('./routes/course.routes');
const quizRoutes = require('./routes/quiz.routes');
const enrollmentRoutes = require('./routes/enrollment.routes');
const contentRoutes = require('./routes/content.routes');
const questionRoutes = require('./routes/question.routes');
const examRoutes = require('./routes/exam.routes');
const reportRoutes = require('./routes/report.routes');
const assignmentRoutes = require('./routes/assignment.routes');
const uploadRoutes = require('./routes/upload.routes');
const path = require('path');

// Apply stricter rate limiting to auth routes
app.use('/api/auth/login', authRateLimit);
app.use('/api/auth/register', authRateLimit);

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/quizzes', quizRoutes);
app.use('/api/enrollments', enrollmentRoutes);
app.use('/api/contents', contentRoutes);
app.use('/api/questions', questionRoutes);
app.use('/api/exams', examRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/assignments', assignmentRoutes);
app.use('/api/uploads', uploadRoutes);

// SCORM routes
const scormRoutes = require('./routes/scorm.routes');
app.use('/api/scorm', scormRoutes);

// Template routes
const templateRoutes = require('./routes/template.routes');
app.use('/api/templates', templateRoutes);

// Rubric routes
const rubricRoutes = require('./routes/rubric.routes');
app.use('/api/rubrics', rubricRoutes);

// Gradebook routes
const gradebookRoutes = require('./routes/gradebook.routes');
app.use('/api/gradebook', gradebookRoutes);

// Plagiarism routes
const plagiarismRoutes = require('./routes/plagiarism.routes');
app.use('/api/plagiarism', plagiarismRoutes);

// OMR (Optical Mark Recognition) routes
const omrRoutes = require('./routes/omr.routes');
app.use('/api/omr', omrRoutes);

// Serve uploaded files statically with CORS headers
app.use('/uploads', (req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  res.header('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
}, express.static(path.join(__dirname, '../uploads')));

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    uptime: process.uptime()
  });
});

// API documentation endpoint
app.get('/api', (req, res) => {
  res.json({
    name: 'LMS API',
    version: '1.0.0',
    endpoints: {
      auth: {
        'POST /api/auth/register': 'Register new user',
        'POST /api/auth/login': 'Login user',
        'POST /api/auth/refresh-token': 'Refresh access token',
        'GET /api/auth/me': 'Get current user',
        'POST /api/auth/logout': 'Logout user'
      },
      users: {
        'GET /api/users': 'Get all users (admin)',
        'GET /api/users/:id': 'Get user by ID',
        'POST /api/users': 'Create user (admin)',
        'PUT /api/users/:id': 'Update user',
        'DELETE /api/users/:id': 'Delete user (admin)',
        'GET /api/users/profile': 'Get own profile',
        'PUT /api/users/profile': 'Update own profile'
      },
      courses: {
        'GET /api/courses': 'Get all courses',
        'GET /api/courses/:id': 'Get course by ID',
        'POST /api/courses': 'Create course (instructor)',
        'PUT /api/courses/:id': 'Update course',
        'DELETE /api/courses/:id': 'Delete course (admin)',
        'POST /api/courses/:courseId/modules': 'Create module',
        'POST /api/courses/modules/:moduleId/contents': 'Create content'
      },
      quizzes: {
        'GET /api/quizzes': 'Get all quizzes',
        'GET /api/quizzes/:id': 'Get quiz by ID',
        'POST /api/quizzes': 'Create quiz (instructor)',
        'POST /api/quizzes/:id/attempt': 'Start quiz attempt',
        'POST /api/quizzes/attempt/:attemptId/submit': 'Submit quiz'
      },
      questions: {
        'GET /api/questions': 'Get question bank',
        'GET /api/questions/types': 'Get question types',
        'POST /api/questions': 'Create question',
        'POST /api/questions/bulk': 'Bulk create questions',
        'POST /api/questions/import': 'Import questions'
      },
      exams: {
        'GET /api/exams': 'Get all exams',
        'GET /api/exams/:id': 'Get exam by ID',
        'POST /api/exams': 'Create exam (instructor)',
        'POST /api/exams/:examId/verify-seb': 'Verify SEB browser',
        'GET /api/exams/:id/seb-config': 'Get SEB configuration',
        'POST /api/exams/:id/start': 'Start exam attempt',
        'POST /api/exams/attempt/:attemptId/submit': 'Submit exam'
      },
      enrollments: {
        'POST /api/enrollments/enroll/:courseId': 'Enroll in course',
        'POST /api/enrollments/unenroll/:courseId': 'Unenroll from course',
        'GET /api/enrollments/my-courses': 'Get enrolled courses',
        'POST /api/enrollments/progress/:contentId': 'Update progress',
        'GET /api/enrollments/certificate/:courseId': 'Get certificate'
      }
    }
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.path} not found`
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Error:', err);

  // Handle specific error types
  if (err.name === 'SequelizeValidationError') {
    return res.status(400).json({
      error: 'Validation Error',
      message: err.errors.map(e => e.message).join(', ')
    });
  }

  if (err.name === 'SequelizeUniqueConstraintError') {
    return res.status(409).json({
      error: 'Conflict',
      message: 'A record with this value already exists'
    });
  }

  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid token'
    });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Token expired'
    });
  }

  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

// Database sync and server start
const startServer = async () => {
  try {
    // Sync database
    await db.sequelize.sync({ alter: process.env.NODE_ENV === 'development' });
    console.log('Database synced successfully');

    // Start server
    app.listen(PORT, () => {
      console.log('========================================');
      console.log('  LMS Backend Server');
      console.log('========================================');
      console.log(`  Server running on port ${PORT}`);
      console.log(`  Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`  API: http://localhost:${PORT}/api`);
      console.log(`  Health: http://localhost:${PORT}/health`);
      console.log('========================================');
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, closing server...');
  await db.sequelize.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, closing server...');
  await db.sequelize.close();
  process.exit(0);
});

module.exports = app;
