const express = require('express');
const router = express.Router();
const omrController = require('../controllers/omr.controller');
const { authenticate } = require('../middleware/auth.middleware');

// All routes require authentication
router.use(authenticate);

// Role check middleware - only instructor and admin
const requireInstructorOrAdmin = (req, res, next) => {
    // Get role names from req.user.roles (set by authenticate middleware)
    const userRoles = req.user?.roles?.map(role => role.name) || [];

    if (!userRoles.includes('instructor') && !userRoles.includes('admin')) {
        return res.status(403).json({
            error: 'Forbidden',
            message: 'Only instructors and admins can access OMR features'
        });
    }
    next();
};

router.use(requireInstructorOrAdmin);

// OMR Scan
router.post('/scan', omrController.scanForm);

// Exams CRUD
router.post('/exams', omrController.createExam);
router.get('/exams', omrController.getExams);
router.get('/exams/:id', omrController.getExam);
router.put('/exams/:id', omrController.updateExam);
router.delete('/exams/:id', omrController.deleteExam);

// Exam Results
router.get('/exams/:id/results', omrController.getExamResults);

// Results
router.post('/results', omrController.saveResult);
router.get('/results/:id', omrController.getResult);
router.delete('/results/:id', omrController.deleteResult);

// Students list for exam
router.get('/students', omrController.getStudents);

module.exports = router;
