const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth.middleware');
const gradebookController = require('../controllers/gradebook.controller');

// All routes require authentication
router.use(authenticate);

// Get gradebook for a course
router.get('/course/:courseId', gradebookController.getCourseGradebook);

// Export gradebook as CSV
router.get('/course/:courseId/export', authorize('instructor', 'admin', 'super_admin'), gradebookController.exportGradebook);

// Column management
router.post('/course/:courseId/columns', authorize('instructor', 'admin', 'super_admin'), gradebookController.addColumn);
router.put('/columns/:columnId', authorize('instructor', 'admin', 'super_admin'), gradebookController.updateColumn);
router.delete('/columns/:columnId', authorize('instructor', 'admin', 'super_admin'), gradebookController.deleteColumn);

// Grade management
router.put('/columns/:columnId/student/:studentId', authorize('instructor', 'admin', 'super_admin'), gradebookController.updateGrade);

// Student view - get own grades for a course (no instructor role required)
router.get('/student/course/:courseId', gradebookController.getStudentGrades);

module.exports = router;
