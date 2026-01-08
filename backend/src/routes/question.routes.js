const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth.middleware');
const questionController = require('../controllers/question.controller');

// Get question types (public - for reference)
router.get('/types', questionController.getQuestionTypes);

// Question Bank CRUD
router.get('/', authenticate, questionController.getAllQuestions);
router.get('/:id', authenticate, questionController.getQuestionById);
router.post('/', authenticate, authorize('instructor', 'admin', 'super_admin'), questionController.createQuestion);
router.put('/:id', authenticate, questionController.updateQuestion);
router.delete('/:id', authenticate, questionController.deleteQuestion);

// Bulk operations
router.post('/bulk', authenticate, authorize('instructor', 'admin', 'super_admin'), questionController.bulkCreateQuestions);
router.post('/import', authenticate, authorize('instructor', 'admin', 'super_admin'), questionController.importQuestions);

// Duplicate question
router.post('/:id/duplicate', authenticate, questionController.duplicateQuestion);

module.exports = router;
