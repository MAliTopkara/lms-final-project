const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth.middleware');
const reportController = require('../controllers/report.controller');

// All report routes require authentication and admin/instructor role
router.use(authenticate);
router.use(authorize('admin', 'super_admin', 'instructor'));

// Enrollment reports
router.get('/enrollments', reportController.getEnrollmentReport);

// Quiz/Exam reports
router.get('/quizzes', reportController.getQuizReport);

// Student progress reports
router.get('/students/progress', reportController.getStudentProgressReport);

// Instructor reports
router.get('/instructors', reportController.getInstructorReport);

// Export reports
router.get('/export/csv', reportController.exportReportCSV);
router.get('/export/pdf', reportController.exportReportPDF);

module.exports = router;
