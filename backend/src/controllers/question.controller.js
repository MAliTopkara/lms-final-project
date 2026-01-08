const db = require('../models');
const { Op } = require('sequelize');

/**
 * Get all questions with pagination and filtering (Question Bank)
 */
const getAllQuestions = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      search,
      type,
      difficulty,
      categoryId,
      tags,
      createdBy,
      isPublished,
      sortBy = 'created_at',
      sortOrder = 'DESC'
    } = req.query;

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const where = {};

    // Search filter
    if (search) {
      where.questionText = { [Op.iLike]: `%${search}%` };
    }

    // Type filter
    if (type) {
      where.type = type;
    }

    // Difficulty filter
    if (difficulty) {
      where.difficulty = difficulty;
    }

    // Category filter
    if (categoryId) {
      where.categoryId = categoryId;
    }

    // Tags filter
    if (tags) {
      const tagArray = tags.split(',').map(t => t.trim().toLowerCase());
      where.tags = { [Op.overlap]: tagArray };
    }

    // Creator filter
    if (createdBy) {
      where.createdBy = createdBy;
    }

    // Published filter
    if (isPublished !== undefined) {
      where.isPublished = isPublished === 'true';
    }

    const { count, rows: questions } = await db.Question.findAndCountAll({
      where,
      include: [
        {
          model: db.Category,
          as: 'category',
          attributes: ['id', 'name', 'slug']
        },
        {
          model: db.User,
          as: 'creator',
          attributes: ['id', 'firstName', 'lastName']
        }
      ],
      attributes: { exclude: ['correctAnswer'] }, // Hide correct answers in list
      order: [[sortBy, sortOrder.toUpperCase()]],
      limit: parseInt(limit),
      offset,
      distinct: true
    });

    const totalPages = Math.ceil(count / parseInt(limit));

    res.json({
      questions,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalItems: count,
        itemsPerPage: parseInt(limit),
        hasNextPage: parseInt(page) < totalPages,
        hasPrevPage: parseInt(page) > 1
      }
    });
  } catch (error) {
    console.error('Get all questions error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Get question by ID
 */
const getQuestionById = async (req, res) => {
  try {
    const { id } = req.params;
    const { includeAnswer = false } = req.query;

    const question = await db.Question.findByPk(id, {
      include: [
        {
          model: db.Category,
          as: 'category',
          attributes: ['id', 'name', 'slug']
        },
        {
          model: db.User,
          as: 'creator',
          attributes: ['id', 'firstName', 'lastName']
        }
      ]
    });

    if (!question) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Question not found'
      });
    }

    // Only show correct answer to creator or admin
    const isCreator = question.createdBy === req.userId;
    const isAdmin = req.user?.roles?.some(r => ['admin', 'super_admin', 'instructor'].includes(r.name));

    let responseQuestion = question.toJSON();
    if (!includeAnswer || (!isCreator && !isAdmin)) {
      delete responseQuestion.correctAnswer;
      delete responseQuestion.explanation;
    }

    res.json({ question: responseQuestion });
  } catch (error) {
    console.error('Get question by ID error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Create question
 */
const createQuestion = async (req, res) => {
  try {
    const {
      type,
      questionText,
      questionHtml,
      categoryId,
      difficulty = 'medium',
      points = 1,
      options,
      correctAnswer,
      explanation,
      hints = [],
      attachments = [],
      tags = [],
      metadata = {}
    } = req.body;

    // Validation
    if (!type || !questionText) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Type and questionText are required'
      });
    }

    // Validate question type
    const validTypes = [
      'multiple_choice', 'multiple_select', 'true_false',
      'matching', 'ordering', 'fill_blank',
      'short_answer', 'essay', 'file_upload',
      'calculation', 'hotspot', 'code_runner'
    ];

    if (!validTypes.includes(type)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: `Invalid question type. Valid types: ${validTypes.join(', ')}`
      });
    }

    // Type-specific validation
    const validationError = validateQuestionByType(type, options, correctAnswer);
    if (validationError) {
      return res.status(400).json({
        error: 'Bad Request',
        message: validationError
      });
    }

    const question = await db.Question.create({
      type,
      questionText,
      questionHtml,
      categoryId,
      difficulty,
      points,
      options,
      correctAnswer,
      explanation,
      hints,
      attachments,
      tags: tags.map(t => t.toLowerCase()),
      createdBy: req.userId,
      isPublished: true,
      metadata
    });

    res.status(201).json({
      message: 'Question created successfully',
      question
    });
  } catch (error) {
    console.error('Create question error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Update question
 */
const updateQuestion = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const question = await db.Question.findByPk(id);

    if (!question) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Question not found'
      });
    }

    // Check ownership
    const isCreator = question.createdBy === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isCreator && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only modify your own questions'
      });
    }

    // Validate if type-specific fields are being updated
    if (updateData.options || updateData.correctAnswer) {
      const type = updateData.type || question.type;
      const options = updateData.options || question.options;
      const correctAnswer = updateData.correctAnswer || question.correctAnswer;

      const validationError = validateQuestionByType(type, options, correctAnswer);
      if (validationError) {
        return res.status(400).json({
          error: 'Bad Request',
          message: validationError
        });
      }
    }

    delete updateData.id;
    delete updateData.createdBy;

    // Normalize tags
    if (updateData.tags) {
      updateData.tags = updateData.tags.map(t => t.toLowerCase());
    }

    await question.update(updateData);

    res.json({
      message: 'Question updated successfully',
      question
    });
  } catch (error) {
    console.error('Update question error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Delete question
 */
const deleteQuestion = async (req, res) => {
  try {
    const { id } = req.params;

    const question = await db.Question.findByPk(id);

    if (!question) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Question not found'
      });
    }

    // Check ownership
    const isCreator = question.createdBy === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isCreator && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only delete your own questions'
      });
    }

    // Check if question is used in any quiz
    const quizCount = await question.countQuizzes();
    if (quizCount > 0) {
      // Soft delete - unpublish
      await question.update({ isPublished: false });
      return res.json({
        message: 'Question unpublished due to usage in quizzes'
      });
    }

    await question.destroy();

    res.json({
      message: 'Question deleted successfully'
    });
  } catch (error) {
    console.error('Delete question error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Bulk create questions
 */
const bulkCreateQuestions = async (req, res) => {
  try {
    const { questions } = req.body;

    if (!questions || !Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Questions array is required'
      });
    }

    // Validate each question
    const errors = [];
    const validQuestions = [];

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];

      if (!q.type || !q.questionText) {
        errors.push({ index: i, error: 'Type and questionText are required' });
        continue;
      }

      const validationError = validateQuestionByType(q.type, q.options, q.correctAnswer);
      if (validationError) {
        errors.push({ index: i, error: validationError });
        continue;
      }

      validQuestions.push({
        ...q,
        tags: q.tags?.map(t => t.toLowerCase()) || [],
        createdBy: req.userId,
        isPublished: true
      });
    }

    if (validQuestions.length === 0) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'No valid questions to create',
        errors
      });
    }

    const createdQuestions = await db.Question.bulkCreate(validQuestions);

    res.status(201).json({
      message: `Created ${createdQuestions.length} questions`,
      questions: createdQuestions,
      errors: errors.length > 0 ? errors : undefined
    });
  } catch (error) {
    console.error('Bulk create questions error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Get question types with examples
 */
const getQuestionTypes = async (req, res) => {
  try {
    const questionTypes = [
      {
        type: 'multiple_choice',
        name: 'Multiple Choice',
        description: 'Single correct answer from multiple options',
        example: {
          options: [
            { id: 'a', text: 'Option A' },
            { id: 'b', text: 'Option B' },
            { id: 'c', text: 'Option C' },
            { id: 'd', text: 'Option D' }
          ],
          correctAnswer: 'a'
        }
      },
      {
        type: 'multiple_select',
        name: 'Multiple Select',
        description: 'Multiple correct answers from multiple options',
        example: {
          options: [
            { id: 'a', text: 'Option A' },
            { id: 'b', text: 'Option B' },
            { id: 'c', text: 'Option C' }
          ],
          correctAnswer: ['a', 'c']
        }
      },
      {
        type: 'true_false',
        name: 'True/False',
        description: 'Simple true or false question',
        example: {
          correctAnswer: true
        }
      },
      {
        type: 'matching',
        name: 'Matching',
        description: 'Match items from two columns',
        example: {
          options: {
            left: ['Item 1', 'Item 2', 'Item 3'],
            right: ['Match A', 'Match B', 'Match C']
          },
          correctAnswer: { 'Item 1': 'Match A', 'Item 2': 'Match B', 'Item 3': 'Match C' }
        }
      },
      {
        type: 'ordering',
        name: 'Ordering',
        description: 'Arrange items in correct order',
        example: {
          options: ['First', 'Second', 'Third', 'Fourth'],
          correctAnswer: ['First', 'Second', 'Third', 'Fourth']
        }
      },
      {
        type: 'fill_blank',
        name: 'Fill in the Blank',
        description: 'Complete the sentence with correct word(s)',
        example: {
          questionText: 'The capital of France is ___.',
          correctAnswer: ['Paris', 'paris'] // Multiple accepted answers
        }
      },
      {
        type: 'short_answer',
        name: 'Short Answer',
        description: 'Brief text response',
        example: {
          correctAnswer: ['keyword1', 'keyword2'] // Keywords to check
        }
      },
      {
        type: 'essay',
        name: 'Essay',
        description: 'Long-form text response (manual grading)',
        example: {
          metadata: { minWords: 100, maxWords: 500 }
        }
      },
      {
        type: 'file_upload',
        name: 'File Upload',
        description: 'Submit a file as answer',
        example: {
          metadata: { allowedTypes: ['pdf', 'doc', 'docx'], maxSize: '10MB' }
        }
      },
      {
        type: 'calculation',
        name: 'Calculation',
        description: 'Numerical answer with tolerance',
        example: {
          correctAnswer: 42,
          metadata: { tolerance: 0.1, formula: '6 * 7' }
        }
      },
      {
        type: 'hotspot',
        name: 'Hotspot',
        description: 'Click on correct area of an image',
        example: {
          attachments: [{ type: 'image', url: 'https://example.com/image.png' }],
          correctAnswer: { x: 150, y: 200, radius: 30 }
        }
      },
      {
        type: 'code_runner',
        name: 'Code Runner',
        description: 'Write and execute code',
        example: {
          metadata: {
            language: 'javascript',
            template: 'function solution() {\n  // Your code here\n}',
            testCases: [
              { input: [1, 2], expected: 3 },
              { input: [5, 5], expected: 10 }
            ]
          }
        }
      }
    ];

    res.json({ questionTypes });
  } catch (error) {
    console.error('Get question types error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Import questions from JSON
 */
const importQuestions = async (req, res) => {
  try {
    const { questions, categoryId } = req.body;

    if (!questions || !Array.isArray(questions)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Questions array is required'
      });
    }

    const createdQuestions = [];
    const errors = [];

    for (let i = 0; i < questions.length; i++) {
      try {
        const q = questions[i];

        const question = await db.Question.create({
          type: q.type || 'multiple_choice',
          questionText: q.questionText || q.question || q.text,
          questionHtml: q.questionHtml,
          categoryId: q.categoryId || categoryId,
          difficulty: q.difficulty || 'medium',
          points: q.points || 1,
          options: q.options || q.choices,
          correctAnswer: q.correctAnswer || q.answer,
          explanation: q.explanation,
          tags: q.tags || [],
          createdBy: req.userId,
          isPublished: true
        });

        createdQuestions.push(question);
      } catch (err) {
        errors.push({ index: i, error: err.message });
      }
    }

    res.status(201).json({
      message: `Imported ${createdQuestions.length} questions`,
      imported: createdQuestions.length,
      failed: errors.length,
      errors: errors.length > 0 ? errors : undefined
    });
  } catch (error) {
    console.error('Import questions error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Duplicate question
 */
const duplicateQuestion = async (req, res) => {
  try {
    const { id } = req.params;

    const originalQuestion = await db.Question.findByPk(id);

    if (!originalQuestion) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Question not found'
      });
    }

    const questionData = originalQuestion.toJSON();
    delete questionData.id;
    delete questionData.createdAt;
    delete questionData.updatedAt;
    questionData.createdBy = req.userId;
    questionData.usageCount = 0;
    questionData.questionText = `[Copy] ${questionData.questionText}`;

    const newQuestion = await db.Question.create(questionData);

    res.status(201).json({
      message: 'Question duplicated successfully',
      question: newQuestion
    });
  } catch (error) {
    console.error('Duplicate question error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

// ==================== HELPER FUNCTIONS ====================

/**
 * Validate question based on type
 */
function validateQuestionByType(type, options, correctAnswer) {
  switch (type) {
    case 'multiple_choice':
      if (!options || !Array.isArray(options) || options.length < 2) {
        return 'Multiple choice questions require at least 2 options';
      }
      if (!correctAnswer) {
        return 'Correct answer is required';
      }
      break;

    case 'multiple_select':
      if (!options || !Array.isArray(options) || options.length < 2) {
        return 'Multiple select questions require at least 2 options';
      }
      if (!correctAnswer || !Array.isArray(correctAnswer) || correctAnswer.length === 0) {
        return 'Correct answer must be an array with at least one item';
      }
      break;

    case 'true_false':
      if (correctAnswer === undefined || (correctAnswer !== true && correctAnswer !== false)) {
        return 'Correct answer must be true or false';
      }
      break;

    case 'matching':
      if (!options || !options.left || !options.right) {
        return 'Matching questions require left and right options';
      }
      if (!correctAnswer || typeof correctAnswer !== 'object') {
        return 'Correct answer must be an object mapping left to right items';
      }
      break;

    case 'ordering':
      if (!options || !Array.isArray(options) || options.length < 2) {
        return 'Ordering questions require at least 2 items';
      }
      if (!correctAnswer || !Array.isArray(correctAnswer)) {
        return 'Correct answer must be an array with correct order';
      }
      break;

    case 'fill_blank':
    case 'short_answer':
      if (!correctAnswer) {
        return 'Correct answer is required';
      }
      break;

    case 'calculation':
      if (correctAnswer === undefined || isNaN(parseFloat(correctAnswer))) {
        return 'Correct answer must be a number';
      }
      break;

    case 'hotspot':
      if (!correctAnswer || !correctAnswer.x || !correctAnswer.y) {
        return 'Hotspot answer must include x and y coordinates';
      }
      break;

    case 'essay':
    case 'file_upload':
    case 'code_runner':
      // These don't require correctAnswer as they need manual grading
      break;

    default:
      return `Unknown question type: ${type}`;
  }

  return null; // No error
}

module.exports = {
  getAllQuestions,
  getQuestionById,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  bulkCreateQuestions,
  getQuestionTypes,
  importQuestions,
  duplicateQuestion
};
