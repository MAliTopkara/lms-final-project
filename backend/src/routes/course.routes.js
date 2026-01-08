const express = require('express');
const router = express.Router();
const { authenticate, authorize, optionalAuth } = require('../middleware/auth.middleware');
const courseController = require('../controllers/course.controller');

// Public routes (with optional auth for enrollment check)
router.get('/', courseController.getAllCourses);
router.get('/categories', courseController.getAllCategories);
router.get('/:id', optionalAuth, courseController.getCourseById);

// Instructor routes
router.get('/instructor/my-courses', authenticate, authorize('instructor', 'admin', 'super_admin'), courseController.getInstructorCourses);
router.post('/', authenticate, authorize('instructor', 'admin', 'super_admin'), courseController.createCourse);
router.put('/:id', authenticate, courseController.updateCourse);
router.delete('/:id', authenticate, authorize('instructor', 'admin', 'super_admin'), courseController.deleteCourse);
router.post('/:id/publish', authenticate, courseController.togglePublish);
router.post('/:id/duplicate', authenticate, authorize('instructor', 'admin', 'super_admin'), courseController.duplicateCourse);

// Module routes
router.post('/:courseId/modules', authenticate, courseController.createModule);
router.put('/modules/:moduleId', authenticate, courseController.updateModule);
router.delete('/modules/:moduleId', authenticate, courseController.deleteModule);
router.post('/:courseId/modules/reorder', authenticate, courseController.reorderModules);

// Content routes
router.post('/modules/:moduleId/contents', authenticate, courseController.createContent);
router.put('/contents/:contentId', authenticate, courseController.updateContent);
router.delete('/contents/:contentId', authenticate, courseController.deleteContent);

module.exports = router;
