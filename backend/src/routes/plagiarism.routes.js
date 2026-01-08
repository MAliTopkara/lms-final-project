const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth.middleware');
const plagiarismController = require('../controllers/plagiarism.controller');

// All routes require authentication and instructor/admin role
router.use(authenticate);
router.use(authorize('instructor', 'admin', 'super_admin'));

// Check single submission for plagiarism
router.get('/check/:submissionType/:submissionId', plagiarismController.checkPlagiarism);

// Batch check all submissions for an assignment
router.get('/batch/:type/:itemId', plagiarismController.batchCheckPlagiarism);

module.exports = router;
