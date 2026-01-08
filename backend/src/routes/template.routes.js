const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth.middleware');
const templateController = require('../controllers/template.controller');

// All routes require authentication and instructor/admin role
router.use(authenticate);
router.use(authorize('instructor', 'admin', 'super_admin'));

// Template CRUD
router.get('/', templateController.getAllTemplates);
router.get('/:id', templateController.getTemplateById);
router.post('/', templateController.createTemplate);
router.put('/:id', templateController.updateTemplate);
router.delete('/:id', templateController.deleteTemplate);

// Create course from template
router.post('/:id/use', templateController.createCourseFromTemplate);

module.exports = router;
