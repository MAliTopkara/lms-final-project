const db = require('../models');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const multer = require('multer');

// Configure multer for image uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = path.join(__dirname, '../../uploads/omr');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, `omr-${uniqueSuffix}${path.extname(file.originalname)}`);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|gif|webp/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        if (mimetype && extname) {
            return cb(null, true);
        }
        cb(new Error('Only image files are allowed'));
    }
}).single('image');

/**
 * Scan OMR form image
 * POST /api/omr/scan
 */
const scanForm = async (req, res) => {
    upload(req, res, async (err) => {
        if (err) {
            return res.status(400).json({
                error: 'Upload Error',
                message: err.message
            });
        }

        if (!req.file) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'Image file is required'
            });
        }

        const startTime = Date.now();

        try {
            // Get optional config from request body
            const config = req.body.config ? JSON.parse(req.body.config) : {};

            // Call Python OMR processor (simplified version for custom forms)
            const pythonPath = process.env.PYTHON_PATH || 'python';
            const scriptPath = path.join(__dirname, '../../python/omr_processor.py');
            const imagePath = req.file.path;

            // Run the processor with config
            const configStr = JSON.stringify({
                question_count: config.question_count || 25,
                options_per_question: config.options_per_question || 5,
                options: config.options || ['A', 'B', 'C', 'D', 'E']
            });

            const result = await new Promise((resolve, reject) => {
                const python = spawn(pythonPath, [scriptPath, imagePath, configStr]);
                let stdout = '';
                let stderr = '';

                python.stdout.on('data', (data) => { stdout += data.toString(); });
                python.stderr.on('data', (data) => { stderr += data.toString(); });

                python.on('close', (code) => {
                    if (code !== 0) {
                        reject(new Error(stderr || `Python exited with code ${code}`));
                        return;
                    }
                    try {
                        const res = JSON.parse(stdout);
                        resolve(res);
                    } catch (e) {
                        reject(new Error('Failed to parse OMR result'));
                    }
                });

                python.on('error', reject);
            });

            // Add image URL and timing
            result.processingTime = Date.now() - startTime;
            result.imageUrl = `/uploads/omr/${req.file.filename}`;

            res.json(result);
        } catch (error) {
            console.error('OMR Scan error:', error);
            res.status(500).json({
                error: 'Processing Error',
                message: error.message
            });
        }
    });
};

/**
 * Run Python OMR worker (friend's advanced code)
 */
const runPythonWorker = (pythonPath, workerPath, imagePath, templatePath, outputDir) => {
    return new Promise((resolve, reject) => {
        const args = [workerPath, imagePath, templatePath, outputDir];

        const python = spawn(pythonPath, args);
        let stdout = '';
        let stderr = '';

        python.stdout.on('data', (data) => {
            stdout += data.toString();
        });

        python.stderr.on('data', (data) => {
            stderr += data.toString();
        });

        python.on('close', (code) => {
            if (code !== 0) {
                reject(new Error(stderr || `Python process exited with code ${code}`));
                return;
            }

            try {
                const result = JSON.parse(stdout);
                if (result.success) {
                    resolve(result);
                } else {
                    reject(new Error(result.error || 'OMR processing failed'));
                }
            } catch (e) {
                reject(new Error('Failed to parse OMR result: ' + stdout));
            }
        });

        python.on('error', (error) => {
            reject(error);
        });
    });
};

/**
 * Create new OMR exam
 * POST /api/omr/exams
 */
const createExam = async (req, res) => {
    try {
        const { examName, questionCount, optionsPerQuestion, answerKey } = req.body;

        if (!examName || !questionCount) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'Exam name and question count are required'
            });
        }

        const exam = await db.OMRExam.create({
            instructorId: req.userId,
            examName,
            questionCount,
            optionsPerQuestion: optionsPerQuestion || 4,
            answerKey: answerKey || null
        });

        res.status(201).json({
            message: 'Exam created successfully',
            exam
        });
    } catch (error) {
        console.error('Create OMR Exam error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * Get instructor's OMR exams
 * GET /api/omr/exams
 */
const getExams = async (req, res) => {
    try {
        const exams = await db.OMRExam.findAll({
            where: { instructorId: req.userId },
            include: [{
                model: db.OMRResult,
                as: 'results',
                attributes: ['id']
            }],
            order: [['created_at', 'DESC']]
        });

        // Add result count to each exam
        const examsWithCount = exams.map(exam => ({
            ...exam.toJSON(),
            resultCount: exam.results?.length || 0
        }));

        res.json({ exams: examsWithCount });
    } catch (error) {
        console.error('Get OMR Exams error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * Get single OMR exam
 * GET /api/omr/exams/:id
 */
const getExam = async (req, res) => {
    try {
        const exam = await db.OMRExam.findOne({
            where: {
                id: req.params.id,
                instructorId: req.userId
            },
            include: [{
                model: db.User,
                as: 'instructor',
                attributes: ['id', 'firstName', 'lastName', 'email']
            }]
        });

        if (!exam) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Exam not found'
            });
        }

        res.json({ exam });
    } catch (error) {
        console.error('Get OMR Exam error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * Update OMR exam answer key
 * PUT /api/omr/exams/:id
 */
const updateExam = async (req, res) => {
    try {
        const exam = await db.OMRExam.findOne({
            where: {
                id: req.params.id,
                instructorId: req.userId
            }
        });

        if (!exam) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Exam not found'
            });
        }

        const { examName, answerKey, questionCount, optionsPerQuestion } = req.body;

        await exam.update({
            examName: examName || exam.examName,
            answerKey: answerKey !== undefined ? answerKey : exam.answerKey,
            questionCount: questionCount || exam.questionCount,
            optionsPerQuestion: optionsPerQuestion || exam.optionsPerQuestion
        });

        res.json({
            message: 'Exam updated successfully',
            exam
        });
    } catch (error) {
        console.error('Update OMR Exam error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * Delete OMR exam
 * DELETE /api/omr/exams/:id
 */
const deleteExam = async (req, res) => {
    try {
        const exam = await db.OMRExam.findOne({
            where: {
                id: req.params.id,
                instructorId: req.userId
            }
        });

        if (!exam) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Exam not found'
            });
        }

        // Delete associated results first
        await db.OMRResult.destroy({ where: { examId: exam.id } });
        await exam.destroy();

        res.json({ message: 'Exam deleted successfully' });
    } catch (error) {
        console.error('Delete OMR Exam error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * Get exam results
 * GET /api/omr/exams/:id/results
 */
const getExamResults = async (req, res) => {
    try {
        const exam = await db.OMRExam.findOne({
            where: {
                id: req.params.id,
                instructorId: req.userId
            }
        });

        if (!exam) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Exam not found'
            });
        }

        const results = await db.OMRResult.findAll({
            where: { examId: exam.id },
            include: [{
                model: db.User,
                as: 'student',
                attributes: ['id', 'firstName', 'lastName', 'email', 'username']
            }],
            order: [['scannedAt', 'DESC']]
        });

        res.json({ exam, results });
    } catch (error) {
        console.error('Get Exam Results error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * Save scan result
 * POST /api/omr/results
 */
const saveResult = async (req, res) => {
    try {
        const { examId, studentId, answers, scannedImageUrl, processingTimeMs } = req.body;

        if (!examId || !studentId || !answers) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'Exam ID, student ID, and answers are required'
            });
        }

        // Verify exam exists and belongs to instructor
        const exam = await db.OMRExam.findOne({
            where: {
                id: examId,
                instructorId: req.userId
            }
        });

        if (!exam) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Exam not found'
            });
        }

        // Calculate score if answer key exists
        let correctCount = 0;
        let wrongCount = 0;
        let emptyCount = 0;

        if (exam.answerKey) {
            const answerKey = exam.answerKey;
            for (let i = 1; i <= exam.questionCount; i++) {
                const studentAnswer = answers[i.toString()];
                const correctAnswer = answerKey[i.toString()];

                if (!studentAnswer) {
                    emptyCount++;
                } else if (studentAnswer === correctAnswer) {
                    correctCount++;
                } else {
                    wrongCount++;
                }
            }
        } else {
            // No answer key, just count answered vs empty
            for (let i = 1; i <= exam.questionCount; i++) {
                if (!answers[i.toString()]) {
                    emptyCount++;
                }
            }
        }

        const score = exam.answerKey
            ? (correctCount / exam.questionCount) * 100
            : null;

        const result = await db.OMRResult.create({
            examId,
            studentId,
            answers,
            correctCount: exam.answerKey ? correctCount : null,
            wrongCount: exam.answerKey ? wrongCount : null,
            emptyCount,
            score,
            scannedImageUrl,
            processingTimeMs,
            scannedAt: new Date()
        });

        res.status(201).json({
            message: 'Result saved successfully',
            result: {
                ...result.toJSON(),
                correctCount,
                wrongCount,
                emptyCount,
                score
            }
        });
    } catch (error) {
        console.error('Save OMR Result error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * Get single result
 * GET /api/omr/results/:id
 */
const getResult = async (req, res) => {
    try {
        const result = await db.OMRResult.findByPk(req.params.id, {
            include: [
                {
                    model: db.OMRExam,
                    as: 'exam',
                    include: [{
                        model: db.User,
                        as: 'instructor',
                        attributes: ['id', 'firstName', 'lastName']
                    }]
                },
                {
                    model: db.User,
                    as: 'student',
                    attributes: ['id', 'firstName', 'lastName', 'email', 'username']
                }
            ]
        });

        if (!result) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Result not found'
            });
        }

        // Check if user is the instructor of the exam
        if (result.exam.instructorId !== req.userId) {
            return res.status(403).json({
                error: 'Forbidden',
                message: 'You do not have permission to view this result'
            });
        }

        res.json({ result });
    } catch (error) {
        console.error('Get OMR Result error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * Delete result
 * DELETE /api/omr/results/:id
 */
const deleteResult = async (req, res) => {
    try {
        const result = await db.OMRResult.findByPk(req.params.id, {
            include: [{
                model: db.OMRExam,
                as: 'exam'
            }]
        });

        if (!result) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Result not found'
            });
        }

        // Check if user is the instructor of the exam
        if (result.exam.instructorId !== req.userId) {
            return res.status(403).json({
                error: 'Forbidden',
                message: 'You do not have permission to delete this result'
            });
        }

        await result.destroy();
        res.json({ message: 'Result deleted successfully' });
    } catch (error) {
        console.error('Delete OMR Result error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * Get students for exam (enrolled students of instructor's courses)
 * GET /api/omr/students
 */
const getStudents = async (req, res) => {
    try {
        // Get students enrolled in instructor's courses
        const students = await db.User.findAll({
            include: [
                {
                    model: db.Role,
                    as: 'roles',
                    where: { name: 'student' },
                    attributes: []
                },
                {
                    model: db.Course,
                    as: 'enrolledCourses',
                    where: { instructorId: req.userId },
                    attributes: [],
                    through: { attributes: [] }
                }
            ],
            attributes: ['id', 'firstName', 'lastName', 'email', 'username']
        });

        res.json({ students });
    } catch (error) {
        console.error('Get Students error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

module.exports = {
    scanForm,
    createExam,
    getExams,
    getExam,
    updateExam,
    deleteExam,
    getExamResults,
    saveResult,
    getResult,
    deleteResult,
    getStudents
};
