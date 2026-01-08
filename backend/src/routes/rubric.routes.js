const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth.middleware');
const rubricController = require('../controllers/rubric.controller');

// All routes require authentication
router.use(authenticate);

// Rubric CRUD (instructor/admin only for create/update/delete)
router.get('/', rubricController.getAllRubrics);
router.get('/:id', rubricController.getRubricById);
router.post('/', authorize('instructor', 'admin', 'super_admin'), rubricController.createRubric);
router.put('/:id', authorize('instructor', 'admin', 'super_admin'), rubricController.updateRubric);
router.delete('/:id', authorize('instructor', 'admin', 'super_admin'), rubricController.deleteRubric);

// Apply rubric to grade
router.post('/:id/apply', authorize('instructor', 'admin', 'super_admin'), rubricController.applyRubric);

module.exports = router;
