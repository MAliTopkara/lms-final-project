const db = require('../models');
const { Op } = require('sequelize');

/**
 * Get all quizzes with pagination and filtering
 */
const getAllQuizzes = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      courseId,
      moduleId,
      isPublished,
      search
    } = req.query;

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const where = {};

    if (courseId) where.courseId = courseId;
    if (moduleId) where.moduleId = moduleId;
    if (isPublished !== undefined) where.isPublished = isPublished === 'true';
    if (search) {
      where.title = { [Op.iLike]: `%${search}%` };
    }

    const { count, rows: quizzes } = await db.Quiz.findAndCountAll({
      where,
      include: [
        {
          model: db.Course,
          as: 'course',
          attributes: ['id', 'title', 'slug']
        },
        {
          model: db.Question,
          as: 'questions',
          attributes: ['id', 'type', 'points', 'difficulty'],
          through: { attributes: ['order_index'] }
        }
      ],
      order: [['created_at', 'DESC']],
      limit: parseInt(limit),
      offset,
      distinct: true
    });

    const totalPages = Math.ceil(count / parseInt(limit));

    res.json({
      quizzes: quizzes.map(q => ({
        ...q.toJSON(),
        questionCount: q.questions?.length || 0,
        totalPoints: q.questions?.reduce((sum, qu) => sum + parseFloat(qu.points || 0), 0) || 0
      })),
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalItems: count,
        itemsPerPage: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get all quizzes error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Get quiz by ID
 */
const getQuizById = async (req, res) => {
  try {
    const { id } = req.params;
    const { includeAnswers = false } = req.query;

    const quiz = await db.Quiz.findByPk(id, {
      include: [
        {
          model: db.Course,
          as: 'course',
          attributes: ['id', 'title', 'slug', 'instructorId']
        },
        {
          model: db.Question,
          as: 'questions',
          attributes: includeAnswers === 'true'
            ? undefined
            : { exclude: ['correctAnswer', 'explanation'] },
          through: { attributes: [['order_index', 'orderIndex']] },
          order: [[db.sequelize.literal('"quiz_questions"."order_index"'), 'ASC']]
        }
      ]
    });

    if (!quiz) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Quiz not found'
      });
    }

    // Check if user is instructor or admin for answer visibility
    const isInstructor = quiz.course?.instructorId === req.userId;
    const isAdmin = req.user?.roles?.some(r => ['admin', 'super_admin'].includes(r.name));

    if (includeAnswers === 'true' && !isInstructor && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You cannot view quiz answers'
      });
    }

    // Get user's attempts
    let attempts = [];
    if (req.userId) {
      attempts = await db.QuizAttempt.findAll({
        where: {
          quizId: id,
          userId: req.userId
        },
        order: [['created_at', 'DESC']],
        limit: 5
      });
    }

    res.json({
      quiz: {
        ...quiz.toJSON(),
        questionCount: quiz.questions?.length || 0,
        totalPoints: quiz.questions?.reduce((sum, q) => sum + parseFloat(q.points || 0), 0) || 0
      },
      attempts
    });
  } catch (error) {
    console.error('Get quiz by ID error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Create quiz
 */
const createQuiz = async (req, res) => {
  try {
    const {
      title,
      description,
      courseId,
      moduleId,
      timeLimit,
      passingScore = 60,
      maxAttempts,
      shuffleQuestions = false,
      shuffleAnswers = false,
      showCorrectAnswers = true,
      showScore = true,
      availableFrom,
      availableUntil,
      instructions
    } = req.body;

    if (!title || !courseId) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Title and courseId are required'
      });
    }

    // Verify course exists and user has permission
    const course = await db.Course.findByPk(courseId);

    if (!course) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Course not found'
      });
    }

    const isOwner = course.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only create quizzes for your own courses'
      });
    }

    const quiz = await db.Quiz.create({
      title,
      description,
      courseId,
      moduleId,
      timeLimit,
      passingScore,
      maxAttempts,
      shuffleQuestions,
      shuffleAnswers,
      showCorrectAnswers,
      showScore,
      availableFrom,
      availableUntil,
      instructions,
      createdBy: req.userId,
      isPublished: false
    });

    // Create a Content item for this quiz
    const maxOrder = await db.Content.max('orderIndex', {
      where: { moduleId }
    });
    const orderIndex = (maxOrder || 0) + 1;

    await db.Content.create({
      moduleId,
      quizId: quiz.id,
      title: quiz.title,
      type: 'quiz',
      orderIndex,
      isPublished: false
    });

    res.status(201).json({
      message: 'Quiz created successfully',
      quiz
    });
  } catch (error) {
    console.error('Create quiz error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Update quiz
 */
const updateQuiz = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const quiz = await db.Quiz.findByPk(id, {
      include: [{
        model: db.Course,
        as: 'course'
      }]
    });

    if (!quiz) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Quiz not found'
      });
    }

    // Check ownership
    const isOwner = quiz.course?.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only modify your own quizzes'
      });
    }

    delete updateData.id;
    delete updateData.courseId;
    delete updateData.createdBy;

    await quiz.update(updateData);

    res.json({
      message: 'Quiz updated successfully',
      quiz
    });
  } catch (error) {
    console.error('Update quiz error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Delete quiz
 */
const deleteQuiz = async (req, res) => {
  try {
    const { id } = req.params;

    const quiz = await db.Quiz.findByPk(id, {
      include: [{
        model: db.Course,
        as: 'course'
      }]
    });

    if (!quiz) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Quiz not found'
      });
    }

    // Check ownership
    const isOwner = quiz.course?.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only delete your own quizzes'
      });
    }

    // Check for attempts
    const attemptCount = await db.QuizAttempt.count({
      where: { quizId: id }
    });

    if (attemptCount > 0) {
      await quiz.update({ isPublished: false });
      return res.json({
        message: 'Quiz has been unpublished due to existing attempts'
      });
    }

    await quiz.destroy();

    res.json({
      message: 'Quiz deleted successfully'
    });
  } catch (error) {
    console.error('Delete quiz error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Add questions to quiz
 */
const addQuestionsToQuiz = async (req, res) => {
  try {
    const { id } = req.params;
    const { questionIds } = req.body;

    if (!questionIds || !Array.isArray(questionIds) || questionIds.length === 0) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'questionIds array is required'
      });
    }

    const quiz = await db.Quiz.findByPk(id, {
      include: [{
        model: db.Course,
        as: 'course'
      }]
    });

    if (!quiz) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Quiz not found'
      });
    }

    // Check ownership
    const isOwner = quiz.course?.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only modify your own quizzes'
      });
    }

    // Get current max order index
    const currentQuestions = await quiz.getQuestions();
    let orderIndex = currentQuestions.length;

    // Add questions with order index
    for (const questionId of questionIds) {
      const question = await db.Question.findByPk(questionId);
      if (question) {
        await quiz.addQuestion(question, {
          through: { order_index: orderIndex++ }
        });
        // Update question usage count
        await question.increment('usageCount');
      }
    }

    const updatedQuiz = await db.Quiz.findByPk(id, {
      include: [{
        model: db.Question,
        as: 'questions',
        through: { attributes: ['orderIndex'] }
      }]
    });

    res.json({
      message: 'Questions added successfully',
      quiz: updatedQuiz
    });
  } catch (error) {
    console.error('Add questions to quiz error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Remove question from quiz
 */
const removeQuestionFromQuiz = async (req, res) => {
  try {
    const { id, questionId } = req.params;

    const quiz = await db.Quiz.findByPk(id, {
      include: [{
        model: db.Course,
        as: 'course'
      }]
    });

    if (!quiz) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Quiz not found'
      });
    }

    // Check ownership
    const isOwner = quiz.course?.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only modify your own quizzes'
      });
    }

    await quiz.removeQuestion(questionId);

    res.json({
      message: 'Question removed from quiz successfully'
    });
  } catch (error) {
    console.error('Remove question from quiz error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Start quiz attempt
 */
const startQuizAttempt = async (req, res) => {
  try {
    const { id } = req.params;

    const quiz = await db.Quiz.findByPk(id, {
      include: [{
        model: db.Question,
        as: 'questions',
        attributes: { exclude: ['correctAnswer', 'explanation'] },
        through: { attributes: ['orderIndex'] }
      }]
    });

    if (!quiz) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Quiz not found'
      });
    }

    if (!quiz.isPublished) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Quiz is not published'
      });
    }

    // Check availability window
    const now = new Date();
    if (quiz.availableFrom && new Date(quiz.availableFrom) > now) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Quiz is not available yet'
      });
    }

    if (quiz.availableUntil && new Date(quiz.availableUntil) < now) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Quiz availability has ended'
      });
    }

    // Check max attempts
    if (quiz.maxAttempts) {
      const attemptCount = await db.QuizAttempt.count({
        where: {
          quizId: id,
          userId: req.userId
        }
      });

      if (attemptCount >= quiz.maxAttempts) {
        return res.status(403).json({
          error: 'Forbidden',
          message: 'Maximum attempts reached'
        });
      }
    }

    // Check for in-progress attempt
    const existingAttempt = await db.QuizAttempt.findOne({
      where: {
        quizId: id,
        userId: req.userId,
        status: 'in_progress'
      }
    });

    if (existingAttempt) {
      // Resume existing attempt
      const timeRemaining = quiz.timeLimit
        ? Math.max(0, quiz.timeLimit * 60 - Math.floor((now - existingAttempt.startedAt) / 1000))
        : null;

      return res.json({
        message: 'Resuming existing attempt',
        attempt: existingAttempt,
        quiz: {
          ...quiz.toJSON(),
          questions: shuffleArray(quiz.questions, quiz.shuffleQuestions)
        },
        timeRemaining
      });
    }

    // Create new attempt
    const attempt = await db.QuizAttempt.create({
      quizId: id,
      userId: req.userId,
      status: 'in_progress',
      startedAt: now,
      answers: {}
    });

    // Shuffle questions if needed
    let questions = quiz.questions;
    if (quiz.shuffleQuestions) {
      questions = shuffleArray([...questions], true);
    }

    // Shuffle answers if needed
    if (quiz.shuffleAnswers) {
      questions = questions.map(q => ({
        ...q.toJSON(),
        options: q.options ? shuffleArray([...q.options], true) : q.options
      }));
    }

    res.status(201).json({
      message: 'Quiz attempt started',
      attempt,
      quiz: {
        id: quiz.id,
        title: quiz.title,
        description: quiz.description,
        timeLimit: quiz.timeLimit,
        instructions: quiz.instructions,
        questions
      },
      timeRemaining: quiz.timeLimit ? quiz.timeLimit * 60 : null
    });
  } catch (error) {
    console.error('Start quiz attempt error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Save answer (auto-save during quiz)
 */
const saveAnswer = async (req, res) => {
  try {
    const { attemptId } = req.params;
    const { questionId, answer } = req.body;

    const attempt = await db.QuizAttempt.findByPk(attemptId);

    if (!attempt) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Attempt not found'
      });
    }

    if (attempt.userId !== req.userId) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'This is not your attempt'
      });
    }

    if (attempt.status !== 'in_progress') {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'This attempt has already been submitted'
      });
    }

    // Update answers
    const answers = attempt.answers || {};
    answers[questionId] = answer;

    await attempt.update({ answers });

    res.json({
      message: 'Answer saved',
      savedAt: new Date()
    });
  } catch (error) {
    console.error('Save answer error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Submit quiz attempt
 */
const submitQuizAttempt = async (req, res) => {
  try {
    const { attemptId } = req.params;
    const { answers: submittedAnswers } = req.body;

    const attempt = await db.QuizAttempt.findByPk(attemptId, {
      include: [{
        model: db.Quiz,
        as: 'quiz',
        include: [{
          model: db.Question,
          as: 'questions'
        }]
      }]
    });

    if (!attempt) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Attempt not found'
      });
    }

    if (attempt.userId !== req.userId) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'This is not your attempt'
      });
    }

    if (attempt.status === 'completed') {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'This attempt has already been submitted'
      });
    }

    // Merge submitted answers with saved answers
    const finalAnswers = { ...attempt.answers, ...submittedAnswers };

    // Calculate score
    let totalPoints = 0;
    let earnedPoints = 0;
    const results = [];

    for (const question of attempt.quiz.questions) {
      totalPoints += parseFloat(question.points || 1);
      const userAnswer = finalAnswers[question.id];
      const isCorrect = gradeQuestion(question, userAnswer);

      if (isCorrect === true) {
        earnedPoints += parseFloat(question.points || 1);
      } else if (typeof isCorrect === 'number') {
        earnedPoints += isCorrect; // Partial credit
      }

      results.push({
        questionId: question.id,
        type: question.type,
        userAnswer,
        isCorrect,
        points: question.points,
        earnedPoints: isCorrect === true ? question.points : (typeof isCorrect === 'number' ? isCorrect : 0),
        ...(attempt.quiz.showCorrectAnswers && { correctAnswer: question.correctAnswer }),
        ...(attempt.quiz.showCorrectAnswers && { explanation: question.explanation })
      });
    }

    const score = totalPoints > 0 ? (earnedPoints / totalPoints) * 100 : 0;
    const passed = score >= (attempt.quiz.passingScore || 60);

    // Update attempt
    await attempt.update({
      answers: finalAnswers,
      score,
      totalPoints,
      earnedPoints,
      status: 'graded',
      submittedAt: new Date(),
      passed
    });

    // Save individual answers for reporting
    for (const result of results) {
      await db.Answer.create({
        attemptId: attempt.id,
        questionId: result.questionId,
        answer: result.userAnswer,
        isCorrect: result.isCorrect === true,
        pointsEarned: result.earnedPoints,
        feedback: result.isCorrect ? 'Correct!' : 'Incorrect'
      });
    }

    // Create grade record
    await db.Grade.create({
      userId: req.userId,
      courseId: attempt.quiz.courseId,
      quizId: attempt.quiz.id,
      attemptId: attempt.id,
      grade: score,
      maxGrade: 100,
      gradeType: 'quiz',
      passed,
      feedback: passed ? 'Congratulations! You passed.' : 'Keep studying and try again.'
    });

    res.json({
      message: 'Quiz submitted successfully',
      attempt: {
        id: attempt.id,
        score,
        totalPoints,
        earnedPoints,
        passed,
        submittedAt: attempt.submittedAt
      },
      ...(attempt.quiz.showScore && { score }),
      ...(attempt.quiz.showCorrectAnswers && { results })
    });
  } catch (error) {
    console.error('Submit quiz attempt error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Get attempt details
 */
const getAttemptDetails = async (req, res) => {
  try {
    const { attemptId } = req.params;

    const attempt = await db.QuizAttempt.findByPk(attemptId, {
      include: [
        {
          model: db.Quiz,
          as: 'quiz',
          include: [{
            model: db.Question,
            as: 'questions'
          }]
        },
        {
          model: db.Answer,
          as: 'attemptAnswers',
          include: [{
            model: db.Question,
            as: 'question'
          }]
        },
        {
          model: db.User,
          as: 'user',
          attributes: ['id', 'firstName', 'lastName', 'email']
        }
      ]
    });

    if (!attempt) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Attempt not found'
      });
    }

    // Check access
    const isOwner = attempt.userId === req.userId;
    const isInstructor = attempt.quiz.course?.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isInstructor && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You cannot view this attempt'
      });
    }

    res.json({ attempt });
  } catch (error) {
    console.error('Get attempt details error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Get quiz statistics (for instructors)
 */
const getQuizStatistics = async (req, res) => {
  try {
    const { id } = req.params;

    const quiz = await db.Quiz.findByPk(id, {
      include: [{
        model: db.Course,
        as: 'course'
      }]
    });

    if (!quiz) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Quiz not found'
      });
    }

    // Check ownership
    const isOwner = quiz.course?.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only view statistics for your own quizzes'
      });
    }

    // Get attempt statistics
    const attempts = await db.QuizAttempt.findAll({
      where: {
        quizId: id,
        status: 'completed'
      },
      attributes: ['score', 'passed', 'submittedAt']
    });

    const totalAttempts = attempts.length;
    const passedAttempts = attempts.filter(a => a.passed).length;
    const scores = attempts.map(a => parseFloat(a.score || 0));

    const averageScore = scores.length > 0
      ? scores.reduce((sum, s) => sum + s, 0) / scores.length
      : 0;

    const highestScore = scores.length > 0 ? Math.max(...scores) : 0;
    const lowestScore = scores.length > 0 ? Math.min(...scores) : 0;

    // Score distribution
    const distribution = {
      '0-20': scores.filter(s => s >= 0 && s < 20).length,
      '20-40': scores.filter(s => s >= 20 && s < 40).length,
      '40-60': scores.filter(s => s >= 40 && s < 60).length,
      '60-80': scores.filter(s => s >= 60 && s < 80).length,
      '80-100': scores.filter(s => s >= 80 && s <= 100).length
    };

    res.json({
      statistics: {
        totalAttempts,
        passedAttempts,
        passRate: totalAttempts > 0 ? (passedAttempts / totalAttempts) * 100 : 0,
        averageScore,
        highestScore,
        lowestScore,
        distribution
      }
    });
  } catch (error) {
    console.error('Get quiz statistics error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

// ==================== HELPER FUNCTIONS ====================

/**
 * Grade a question based on type
 */
function gradeQuestion(question, userAnswer) {
  if (userAnswer === undefined || userAnswer === null) {
    return false;
  }

  const correctAnswer = question.correctAnswer;

  switch (question.type) {
    case 'multiple_choice':
    case 'true_false':
      return userAnswer === correctAnswer ||
        (typeof correctAnswer === 'string' && userAnswer.toString() === correctAnswer);

    case 'multiple_select':
      if (!Array.isArray(userAnswer) || !Array.isArray(correctAnswer)) {
        return false;
      }
      const sortedUser = [...userAnswer].sort();
      const sortedCorrect = [...correctAnswer].sort();
      return JSON.stringify(sortedUser) === JSON.stringify(sortedCorrect);

    case 'matching':
      if (typeof userAnswer !== 'object' || typeof correctAnswer !== 'object') {
        return false;
      }
      let matchCount = 0;
      const totalMatches = Object.keys(correctAnswer).length;
      for (const key in correctAnswer) {
        if (userAnswer[key] === correctAnswer[key]) {
          matchCount++;
        }
      }
      return matchCount === totalMatches ? true : (matchCount / totalMatches) * parseFloat(question.points);

    case 'ordering':
      if (!Array.isArray(userAnswer) || !Array.isArray(correctAnswer)) {
        return false;
      }
      return JSON.stringify(userAnswer) === JSON.stringify(correctAnswer);

    case 'fill_blank':
      const userAnswerLower = userAnswer.toString().toLowerCase().trim();
      if (Array.isArray(correctAnswer)) {
        return correctAnswer.some(ans => ans.toLowerCase().trim() === userAnswerLower);
      }
      return userAnswerLower === correctAnswer.toString().toLowerCase().trim();

    case 'short_answer':
      // Check for keyword matching
      if (Array.isArray(correctAnswer)) {
        const userWords = userAnswer.toLowerCase().split(/\s+/);
        const matchedKeywords = correctAnswer.filter(keyword =>
          userWords.includes(keyword.toLowerCase())
        );
        return matchedKeywords.length / correctAnswer.length;
      }
      return userAnswer.toLowerCase().includes(correctAnswer.toLowerCase());

    case 'calculation':
      const numAnswer = parseFloat(userAnswer);
      const numCorrect = parseFloat(correctAnswer);
      const tolerance = question.metadata?.tolerance || 0.01;
      return Math.abs(numAnswer - numCorrect) <= tolerance;

    case 'essay':
    case 'file_upload':
      // These require manual grading
      return 'pending';

    case 'code_runner':
      // Would need actual code execution - mark for manual review
      return 'pending';

    case 'hotspot':
      if (!userAnswer?.x || !userAnswer?.y || !correctAnswer?.x || !correctAnswer?.y) {
        return false;
      }
      const radius = correctAnswer.radius || 20;
      const distance = Math.sqrt(
        Math.pow(userAnswer.x - correctAnswer.x, 2) +
        Math.pow(userAnswer.y - correctAnswer.y, 2)
      );
      return distance <= radius;

    default:
      return userAnswer === correctAnswer;
  }
}

/**
 * Shuffle array using Fisher-Yates algorithm
 */
function shuffleArray(array, shouldShuffle) {
  if (!shouldShuffle) return array;

  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * Add random questions from question bank to quiz
 * Allows selecting N questions with optional filters (category, difficulty, type)
 */
const addRandomQuestionsFromPool = async (req, res) => {
  try {
    const { id } = req.params;
    const { count, categoryId, difficulty, type, excludeQuestionIds = [] } = req.body;

    if (!count || count < 1) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'count must be a positive number'
      });
    }

    const quiz = await db.Quiz.findByPk(id, {
      include: [{
        model: db.Course,
        as: 'course'
      }]
    });

    if (!quiz) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Quiz not found'
      });
    }

    // Check ownership
    const isOwner = quiz.course?.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only modify your own quizzes'
      });
    }

    // Get existing question IDs in quiz
    const existingQuestions = await quiz.getQuestions({ attributes: ['id'] });
    const existingIds = existingQuestions.map(q => q.id);

    // Build where clause for filtering
    const where = {
      isPublished: true,
      id: {
        [db.Sequelize.Op.notIn]: [...existingIds, ...excludeQuestionIds]
      }
    };

    if (categoryId) {
      where.categoryId = categoryId;
    }

    if (difficulty) {
      where.difficulty = difficulty;
    }

    if (type) {
      where.type = type;
    }

    // Get all matching questions
    const availableQuestions = await db.Question.findAll({
      where,
      attributes: ['id', 'questionText', 'type', 'difficulty', 'points']
    });

    if (availableQuestions.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'No questions available matching the criteria'
      });
    }

    if (availableQuestions.length < count) {
      return res.status(400).json({
        error: 'Bad Request',
        message: `Only ${availableQuestions.length} questions available, but ${count} requested`
      });
    }

    // Randomly select N questions using Fisher-Yates shuffle
    const shuffled = [...availableQuestions];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const selectedQuestions = shuffled.slice(0, count);

    // Get current max order index
    let orderIndex = existingIds.length;

    // Add selected questions to quiz
    for (const question of selectedQuestions) {
      await quiz.addQuestion(question, {
        through: { order_index: orderIndex++ }
      });
      // Update question usage count
      await db.Question.increment('usageCount', { where: { id: question.id } });
    }

    const updatedQuiz = await db.Quiz.findByPk(id, {
      include: [{
        model: db.Question,
        as: 'questions',
        through: { attributes: ['orderIndex'] }
      }]
    });

    res.json({
      message: `${selectedQuestions.length} random questions added successfully`,
      addedQuestions: selectedQuestions,
      quiz: updatedQuiz
    });
  } catch (error) {
    console.error('Add random questions error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

module.exports = {
  getAllQuizzes,
  getQuizById,
  createQuiz,
  updateQuiz,
  deleteQuiz,
  addQuestionsToQuiz,
  removeQuestionFromQuiz,
  startQuizAttempt,
  saveAnswer,
  submitQuizAttempt,
  getAttemptDetails,
  getQuizStatistics,
  addRandomQuestionsFromPool
};
