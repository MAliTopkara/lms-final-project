const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth.middleware');
const quizController = require('../controllers/quiz.controller');

// Quiz CRUD
router.get('/', authenticate, quizController.getAllQuizzes);
router.get('/:id', authenticate, quizController.getQuizById);
router.post('/', authenticate, authorize('instructor', 'admin', 'super_admin'), quizController.createQuiz);
router.put('/:id', authenticate, quizController.updateQuiz);
router.delete('/:id', authenticate, quizController.deleteQuiz);

// Quiz questions management
router.post('/:id/questions', authenticate, quizController.addQuestionsToQuiz);
router.post('/:id/questions/random', authenticate, authorize('instructor', 'admin', 'super_admin'), quizController.addRandomQuestionsFromPool);
router.delete('/:id/questions/:questionId', authenticate, quizController.removeQuestionFromQuiz);

// Quiz statistics (for instructors)
router.get('/:id/statistics', authenticate, quizController.getQuizStatistics);

// Quiz attempt routes
router.post('/:id/attempt', authenticate, quizController.startQuizAttempt);
router.post('/attempt/:attemptId/save', authenticate, quizController.saveAnswer);
router.post('/attempt/:attemptId/submit', authenticate, quizController.submitQuizAttempt);
router.get('/attempt/:attemptId', authenticate, quizController.getAttemptDetails);

module.exports = router;
