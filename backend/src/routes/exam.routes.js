const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth.middleware');
const examController = require('../controllers/exam.controller');

// Exam CRUD
router.get('/', authenticate, examController.getAllExams);
router.get('/my-exams', authenticate, examController.getUserExams);
router.get('/:id', authenticate, examController.getExamById);
router.post('/', authenticate, authorize('instructor', 'admin', 'super_admin'), examController.createExam);
router.put('/:id', authenticate, examController.updateExam);
router.delete('/:id', authenticate, examController.deleteExam);

// Safe Exam Browser
router.post('/:examId/verify-seb', authenticate, examController.verifySEBBrowser);
router.get('/:id/seb-config', authenticate, examController.generateSEBConfig);

// Exam attempt routes
router.post('/:id/start', authenticate, examController.startExamAttempt);
router.get('/attempt/:attemptId/active', authenticate, examController.getActiveAttempt); // For students to resume exam
router.post('/attempt/:attemptId/proctoring', authenticate, examController.submitProctoringData);
router.post('/attempt/:attemptId/violation', authenticate, examController.reportViolation);
router.post('/attempt/:attemptId/save-answers', authenticate, examController.saveAnswers);
router.post('/attempt/:attemptId/submit', authenticate, examController.submitExamAttempt);

// Review routes (for instructors)
router.get('/attempt/:attemptId', authenticate, authorize('instructor', 'admin', 'super_admin'), examController.getAttemptDetails);
router.get('/attempt/:attemptId/review', authenticate, examController.getAttemptReview);
router.get('/attempt/:attemptId/snapshots', authenticate, examController.getProctoringSnapshots);

// Results routes (for instructors)
router.get('/:id/results', authenticate, authorize('instructor', 'admin', 'super_admin'), examController.getExamResults);
router.get('/:id/export-results', authenticate, authorize('instructor', 'admin', 'super_admin'), examController.exportExamResults);
router.patch('/attempt/:attemptId/grade', authenticate, authorize('instructor', 'admin', 'super_admin'), examController.manualGradeAttempt);

module.exports = router;
