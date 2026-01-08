const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth.middleware');
const enrollmentController = require('../controllers/enrollment.controller');

// Student enrollment routes
router.post('/enroll/:courseId', authenticate, enrollmentController.enrollInCourse);
router.post('/unenroll/:courseId', authenticate, enrollmentController.unenrollFromCourse);
router.get('/my-courses', authenticate, enrollmentController.getMyEnrollments);
router.get('/:enrollmentId', authenticate, enrollmentController.getEnrollmentDetails);

// Progress tracking
router.post('/progress/:contentId', authenticate, enrollmentController.updateProgress);

// Certificate
router.get('/certificate/:courseId', authenticate, enrollmentController.getCompletionCertificate);

// Instructor routes - Course Students Management
router.get('/course/:courseId/students', authenticate, authorize('instructor', 'admin', 'super_admin'), enrollmentController.getCourseStudents);
router.get('/course/:courseId/pending', authenticate, authorize('instructor', 'admin', 'super_admin'), enrollmentController.getPendingEnrollments);
router.get('/course/:courseId/search-users', authenticate, authorize('instructor', 'admin', 'super_admin'), enrollmentController.searchUsersForEnrollment);

// Bulk enrollment
router.post('/course/:courseId/bulk-enroll', authenticate, authorize('instructor', 'admin', 'super_admin'), enrollmentController.bulkEnrollStudents);
router.post('/course/:courseId/bulk-approve', authenticate, authorize('instructor', 'admin', 'super_admin'), enrollmentController.bulkApproveEnrollments);

// Single enrollment management
router.post('/:enrollmentId/approve', authenticate, authorize('instructor', 'admin', 'super_admin'), enrollmentController.approveEnrollment);
router.post('/:enrollmentId/reject', authenticate, authorize('instructor', 'admin', 'super_admin'), enrollmentController.rejectEnrollment);
router.delete('/:enrollmentId/remove', authenticate, authorize('instructor', 'admin', 'super_admin'), enrollmentController.removeStudent);

module.exports = router;
