const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth.middleware');
const assignmentController = require('../controllers/assignment.controller');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configure multer for file uploads
const uploadDir = path.join(__dirname, '../../uploads/assignments');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB max
  fileFilter: (req, file, cb) => {
    // Allow common document and image types
    const allowedTypes = /pdf|doc|docx|txt|rtf|odt|xls|xlsx|ppt|pptx|jpg|jpeg|png|gif|zip|rar/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype) ||
      file.mimetype.includes('application/') ||
      file.mimetype.includes('image/');

    if (extname || mimetype) {
      return cb(null, true);
    }
    cb(new Error('Invalid file type'));
  }
});

// ==================== ASSIGNMENT ROUTES ====================

// Get all assignments (with filters)
router.get('/', authenticate, assignmentController.getAllAssignments);

// Get assignment by ID
router.get('/:id', authenticate, assignmentController.getAssignmentById);

// Create assignment (instructor/admin only)
router.post('/', authenticate, authorize('instructor', 'admin', 'super_admin'), assignmentController.createAssignment);

// Update assignment
router.put('/:id', authenticate, authorize('instructor', 'admin', 'super_admin'), assignmentController.updateAssignment);

// Delete assignment
router.delete('/:id', authenticate, authorize('instructor', 'admin', 'super_admin'), assignmentController.deleteAssignment);

// Toggle publish status
router.post('/:id/publish', authenticate, authorize('instructor', 'admin', 'super_admin'), assignmentController.togglePublish);

// ==================== SUBMISSION ROUTES ====================

// Submit assignment (student)
router.post('/:id/submit', authenticate, assignmentController.submitAssignment);

// Get my submission for an assignment
router.get('/:id/my-submission', authenticate, assignmentController.getMySubmission);

// Get all submissions for an assignment (instructor)
router.get('/:id/submissions', authenticate, authorize('instructor', 'admin', 'super_admin'), assignmentController.getAssignmentSubmissions);

// Get submission details
router.get('/submission/:submissionId', authenticate, assignmentController.getSubmissionDetails);

// Grade submission (instructor)
router.post('/submission/:submissionId/grade', authenticate, authorize('instructor', 'admin', 'super_admin'), assignmentController.gradeSubmission);

// Request resubmission (instructor)
router.post('/submission/:submissionId/resubmit', authenticate, authorize('instructor', 'admin', 'super_admin'), assignmentController.requestResubmission);

// Upload submission file
router.post('/upload', authenticate, upload.single('file'), assignmentController.uploadSubmissionFile);

module.exports = router;
