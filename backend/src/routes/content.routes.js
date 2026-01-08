const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { authenticate, authorize, optionalAuth } = require('../middleware/auth.middleware');
const contentController = require('../controllers/content.controller');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../uploads/content');
    // Create directory if it doesn't exist
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Generate unique filename with original extension
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1E9)}`;
    const ext = path.extname(file.originalname);
    cb(null, `${uniqueSuffix}${ext}`);
  }
});

// File filter for allowed types
const fileFilter = (req, file, cb) => {
  // Allowed mime types
  const allowedMimeTypes = [
    // Videos
    'video/mp4',
    'video/webm',
    'video/ogg',
    'video/quicktime',
    'video/x-msvideo',
    'video/x-ms-wmv',
    // Documents
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    // Archives (for SCORM)
    'application/zip',
    'application/x-zip-compressed',
    // Images
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    // Audio
    'audio/mpeg',
    'audio/wav',
    'audio/ogg',
    // Text
    'text/plain',
    'text/html',
    'application/json'
  ];

  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`File type not allowed: ${file.mimetype}`), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 500 * 1024 * 1024 // 500MB max file size
  }
});

// Error handler for multer
const handleMulterError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'File size exceeds the maximum limit of 500MB'
      });
    }
    return res.status(400).json({
      error: 'Bad Request',
      message: err.message
    });
  } else if (err) {
    return res.status(400).json({
      error: 'Bad Request',
      message: err.message
    });
  }
  next();
};

// ==================== PUBLIC ROUTES ====================

/**
 * @route   GET /api/contents/types
 * @desc    Get available content types
 * @access  Public
 */
router.get('/types', contentController.getContentTypes);

// ==================== AUTHENTICATED ROUTES ====================

/**
 * @route   GET /api/contents
 * @desc    Get all contents with filtering
 * @access  Private (requires authentication)
 */
router.get('/', authenticate, contentController.getContents);

/**
 * @route   GET /api/contents/:id
 * @desc    Get content by ID
 * @access  Private (requires authentication or free content)
 */
router.get('/:id', optionalAuth, contentController.getContentById);

/**
 * @route   POST /api/contents
 * @desc    Create new content
 * @access  Private (instructor, admin, super_admin)
 */
router.post(
  '/',
  authenticate,
  authorize('instructor', 'admin', 'super_admin'),
  contentController.createContent
);

/**
 * @route   PUT /api/contents/:id
 * @desc    Update content
 * @access  Private (instructor, admin, super_admin)
 */
router.put(
  '/:id',
  authenticate,
  authorize('instructor', 'admin', 'super_admin'),
  contentController.updateContent
);

/**
 * @route   DELETE /api/contents/:id
 * @desc    Delete content
 * @access  Private (instructor, admin, super_admin)
 */
router.delete(
  '/:id',
  authenticate,
  authorize('instructor', 'admin', 'super_admin'),
  contentController.deleteContent
);

/**
 * @route   POST /api/contents/upload
 * @desc    Upload content file
 * @access  Private (instructor, admin, super_admin)
 */
router.post(
  '/upload',
  authenticate,
  authorize('instructor', 'admin', 'super_admin'),
  upload.single('file'),
  handleMulterError,
  contentController.uploadContentFile
);

/**
 * @route   POST /api/contents/:id/progress
 * @desc    Update content progress for current user
 * @access  Private (requires authentication)
 */
router.post('/:id/progress', authenticate, contentController.updateProgress);

/**
 * @route   GET /api/contents/course/:courseId/progress
 * @desc    Get user's progress for all content in a course
 * @access  Private (requires authentication)
 */
router.get('/course/:courseId/progress', authenticate, contentController.getCourseProgress);

/**
 * @route   POST /api/contents/module/:moduleId/reorder
 * @desc    Reorder contents within a module
 * @access  Private (instructor, admin, super_admin)
 */
router.post(
  '/module/:moduleId/reorder',
  authenticate,
  authorize('instructor', 'admin', 'super_admin'),
  contentController.reorderContents
);

/**
 * @route   POST /api/contents/:id/submit
 * @desc    Submit student response for content
 * @access  Private (student)
 */
router.post('/:id/submit', authenticate, contentController.submitContentResponse);

/**
 * @route   GET /api/contents/:id/submissions
 * @desc    Get all submissions for content (instructor only)
 * @access  Private (instructor, admin, super_admin)
 */
router.get(
  '/:id/submissions',
  authenticate,
  authorize('instructor', 'admin', 'super_admin'),
  contentController.getContentSubmissions
);

/**
 * @route   POST /api/contents/submissions/:submissionId/grade
 * @desc    Mark a submission as graded
 * @access  Private (instructor, admin, super_admin)
 */
router.post(
  '/submissions/:submissionId/grade',
  authenticate,
  authorize('instructor', 'admin', 'super_admin'),
  contentController.gradeSubmission
);

module.exports = router;
