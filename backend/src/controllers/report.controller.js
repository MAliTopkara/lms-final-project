const db = require('../models');
const { Op } = require('sequelize');

// Get enrollment report
exports.getEnrollmentReport = async (req, res) => {
  try {
    const {
      startDate,
      endDate,
      courseId,
      status,
      groupBy = 'day' // day, week, month
    } = req.query;

    const whereClause = {};

    if (startDate || endDate) {
      whereClause.enrolledAt = {};
      if (startDate) whereClause.enrolledAt[Op.gte] = new Date(startDate);
      if (endDate) whereClause.enrolledAt[Op.lte] = new Date(endDate);
    }

    if (courseId) whereClause.courseId = courseId;
    if (status) whereClause.status = status;

    // Get all enrollments
    const enrollments = await db.Enrollment.findAll({
      where: whereClause,
      include: [
        {
          model: db.Course,
          as: 'course',
          attributes: ['id', 'title', 'level']
        },
        {
          model: db.User,
          as: 'student',
          attributes: ['id', 'firstName', 'lastName', 'email']
        }
      ],
      order: [['enrolledAt', 'ASC']]
    });

    // Group by time period
    const grouped = {};
    enrollments.forEach(enrollment => {
      const date = new Date(enrollment.enrolledAt);
      let key;

      if (groupBy === 'day') {
        key = date.toISOString().split('T')[0];
      } else if (groupBy === 'week') {
        const weekStart = new Date(date);
        weekStart.setDate(date.getDate() - date.getDay());
        key = weekStart.toISOString().split('T')[0];
      } else if (groupBy === 'month') {
        key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      }

      if (!grouped[key]) {
        grouped[key] = {
          period: key,
          count: 0,
          enrollments: []
        };
      }

      grouped[key].count++;
      grouped[key].enrollments.push({
        id: enrollment.id,
        studentName: `${enrollment.student.firstName} ${enrollment.student.lastName}`,
        courseName: enrollment.course.title,
        status: enrollment.status,
        progress: enrollment.progress,
        enrolledAt: enrollment.enrolledAt
      });
    });

    // Statistics
    const stats = {
      total: enrollments.length,
      active: enrollments.filter(e => e.status === 'active').length,
      completed: enrollments.filter(e => e.status === 'completed').length,
      averageProgress: enrollments.reduce((sum, e) => sum + (e.progress || 0), 0) / enrollments.length || 0
    };

    res.json({
      success: true,
      data: {
        stats,
        timeline: Object.values(grouped).sort((a, b) => a.period.localeCompare(b.period)),
        enrollments: enrollments.slice(0, 100) // Limit for performance
      }
    });
  } catch (error) {
    console.error('Enrollment report error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate enrollment report',
      message: error.message
    });
  }
};

// Get quiz/exam report
exports.getQuizReport = async (req, res) => {
  try {
    const { startDate, endDate, courseId, quizId } = req.query;

    const whereClause = {};

    if (startDate || endDate) {
      whereClause.completedAt = {};
      if (startDate) whereClause.completedAt[Op.gte] = new Date(startDate);
      if (endDate) whereClause.completedAt[Op.lte] = new Date(endDate);
    }

    if (quizId) whereClause.quizId = quizId;

    // Include course filter if provided
    const includeOptions = [
      {
        model: db.Quiz,
        as: 'quiz',
        attributes: ['id', 'title', 'passingScore', 'totalPoints'],
        ...(courseId && {
          where: { courseId },
          required: true
        })
      },
      {
        model: db.User,
        as: 'student',
        attributes: ['id', 'firstName', 'lastName', 'email']
      }
    ];

    const attempts = await db.QuizAttempt.findAll({
      where: whereClause,
      include: includeOptions,
      order: [['completedAt', 'DESC']]
    });

    // Calculate statistics
    const stats = {
      totalAttempts: attempts.length,
      completed: attempts.filter(a => a.completedAt).length,
      averageScore: attempts.reduce((sum, a) => sum + (a.score || 0), 0) / attempts.length || 0,
      passRate: (attempts.filter(a => a.isPassed).length / attempts.length * 100) || 0,
      averageTimeSpent: attempts.reduce((sum, a) => sum + (a.timeSpent || 0), 0) / attempts.length || 0
    };

    // Group by quiz
    const byQuiz = {};
    attempts.forEach(attempt => {
      const quizId = attempt.quiz.id;
      if (!byQuiz[quizId]) {
        byQuiz[quizId] = {
          quizId,
          quizTitle: attempt.quiz.title,
          totalPoints: attempt.quiz.totalPoints,
          passingScore: attempt.quiz.passingScore,
          attempts: 0,
          averageScore: 0,
          passRate: 0,
          scores: []
        };
      }

      byQuiz[quizId].attempts++;
      byQuiz[quizId].scores.push(attempt.score || 0);
    });

    // Calculate quiz-specific stats
    Object.values(byQuiz).forEach(quiz => {
      quiz.averageScore = quiz.scores.reduce((a, b) => a + b, 0) / quiz.scores.length;
      quiz.passRate = (quiz.scores.filter(s => s >= quiz.passingScore).length / quiz.scores.length * 100);
      delete quiz.scores; // Remove raw scores from response
    });

    res.json({
      success: true,
      data: {
        stats,
        byQuiz: Object.values(byQuiz),
        recentAttempts: attempts.slice(0, 50).map(a => ({
          id: a.id,
          studentName: `${a.student.firstName} ${a.student.lastName}`,
          quizTitle: a.quiz.title,
          score: a.score,
          maxScore: a.maxScore,
          isPassed: a.isPassed,
          timeSpent: a.timeSpent,
          completedAt: a.completedAt
        }))
      }
    });
  } catch (error) {
    console.error('Quiz report error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate quiz report',
      message: error.message
    });
  }
};

// Get student progress report
exports.getStudentProgressReport = async (req, res) => {
  try {
    const { studentId, courseId } = req.query;

    if (!studentId) {
      return res.status(400).json({
        success: false,
        error: 'Student ID is required'
      });
    }

    // Get student info
    const student = await db.User.findByPk(studentId, {
      attributes: ['id', 'firstName', 'lastName', 'email', 'createdAt']
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        error: 'Student not found'
      });
    }

    // Get enrollments
    const whereClause = { studentId };
    if (courseId) whereClause.courseId = courseId;

    const enrollments = await db.Enrollment.findAll({
      where: whereClause,
      include: [
        {
          model: db.Course,
          as: 'course',
          attributes: ['id', 'title', 'description', 'level']
        }
      ]
    });

    // Get quiz attempts
    const quizAttempts = await db.QuizAttempt.findAll({
      where: { studentId },
      include: [
        {
          model: db.Quiz,
          as: 'quiz',
          attributes: ['id', 'title', 'courseId'],
          ...(courseId && {
            where: { courseId },
            required: true
          })
        }
      ],
      order: [['completedAt', 'DESC']]
    });

    // Get progress records
    const progressRecords = await db.Progress.findAll({
      where: { studentId },
      include: [
        {
          model: db.Content,
          as: 'content',
          attributes: ['id', 'title', 'type', 'moduleId'],
          include: [
            {
              model: db.Module,
              as: 'module',
              attributes: ['id', 'title', 'courseId'],
              ...(courseId && {
                where: { courseId },
                required: true
              })
            }
          ]
        }
      ]
    });

    // Calculate statistics
    const stats = {
      enrolledCourses: enrollments.length,
      completedCourses: enrollments.filter(e => e.status === 'completed').length,
      averageProgress: enrollments.reduce((sum, e) => sum + (e.progress || 0), 0) / enrollments.length || 0,
      totalQuizzesTaken: quizAttempts.length,
      averageQuizScore: quizAttempts.reduce((sum, a) => sum + (a.score || 0), 0) / quizAttempts.length || 0,
      quizPassRate: (quizAttempts.filter(a => a.isPassed).length / quizAttempts.length * 100) || 0,
      totalLearningTime: progressRecords.reduce((sum, p) => sum + (p.timeSpent || 0), 0)
    };

    res.json({
      success: true,
      data: {
        student: {
          id: student.id,
          name: `${student.firstName} ${student.lastName}`,
          email: student.email,
          memberSince: student.createdAt
        },
        stats,
        enrollments: enrollments.map(e => ({
          id: e.id,
          courseId: e.courseId,
          courseTitle: e.course.title,
          status: e.status,
          progress: e.progress,
          enrolledAt: e.enrolledAt,
          completedAt: e.completedAt
        })),
        quizAttempts: quizAttempts.slice(0, 20).map(a => ({
          id: a.id,
          quizId: a.quizId,
          quizTitle: a.quiz.title,
          score: a.score,
          maxScore: a.maxScore,
          isPassed: a.isPassed,
          completedAt: a.completedAt
        })),
        contentProgress: progressRecords.slice(0, 20).map(p => ({
          contentId: p.contentId,
          contentTitle: p.content.title,
          contentType: p.content.type,
          completed: p.completed,
          progress: p.progress,
          timeSpent: p.timeSpent,
          lastAccessedAt: p.lastAccessedAt
        }))
      }
    });
  } catch (error) {
    console.error('Student progress report error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate student progress report',
      message: error.message
    });
  }
};

// Get instructor report
exports.getInstructorReport = async (req, res) => {
  try {
    const { instructorId } = req.query;

    if (!instructorId) {
      return res.status(400).json({
        success: false,
        error: 'Instructor ID is required'
      });
    }

    // Get instructor info
    const instructor = await db.User.findByPk(instructorId, {
      attributes: ['id', 'firstName', 'lastName', 'email']
    });

    if (!instructor) {
      return res.status(404).json({
        success: false,
        error: 'Instructor not found'
      });
    }

    // Get courses taught by instructor
    const courses = await db.Course.findAll({
      where: { instructorId },
      include: [
        {
          model: db.Enrollment,
          as: 'enrollments',
          attributes: ['id', 'status', 'progress']
        }
      ]
    });

    // Get quizzes for instructor's courses
    const courseIds = courses.map(c => c.id);
    const quizzes = await db.Quiz.findAll({
      where: { courseId: courseIds },
      include: [
        {
          model: db.QuizAttempt,
          as: 'attempts',
          attributes: ['id', 'score', 'isPassed', 'completedAt']
        }
      ]
    });

    // Calculate statistics
    const totalEnrollments = courses.reduce((sum, c) => sum + c.enrollments.length, 0);
    const activeEnrollments = courses.reduce((sum, c) =>
      sum + c.enrollments.filter(e => e.status === 'active').length, 0
    );

    const allAttempts = quizzes.flatMap(q => q.attempts);
    const averageQuizScore = allAttempts.reduce((sum, a) => sum + (a.score || 0), 0) / allAttempts.length || 0;

    const stats = {
      totalCourses: courses.length,
      publishedCourses: courses.filter(c => c.isPublished).length,
      totalEnrollments,
      activeEnrollments,
      averageStudentsPerCourse: totalEnrollments / courses.length || 0,
      totalQuizzes: quizzes.length,
      totalQuizAttempts: allAttempts.length,
      averageQuizScore,
      averageCourseRating: courses.reduce((sum, c) => sum + (c.averageRating || 0), 0) / courses.length || 0
    };

    res.json({
      success: true,
      data: {
        instructor: {
          id: instructor.id,
          name: `${instructor.firstName} ${instructor.lastName}`,
          email: instructor.email
        },
        stats,
        courses: courses.map(c => ({
          id: c.id,
          title: c.title,
          isPublished: c.isPublished,
          enrollments: c.enrollments.length,
          activeEnrollments: c.enrollments.filter(e => e.status === 'active').length,
          averageProgress: c.enrollments.reduce((sum, e) => sum + (e.progress || 0), 0) / c.enrollments.length || 0,
          rating: c.averageRating
        }))
      }
    });
  } catch (error) {
    console.error('Instructor report error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate instructor report',
      message: error.message
    });
  }
};

// Export report as CSV
exports.exportReportCSV = async (req, res) => {
  try {
    const { type, ...params } = req.query;

    let data;
    let filename;
    let headers;

    // Get data based on report type
    switch (type) {
      case 'enrollments':
        const enrollments = await db.Enrollment.findAll({
          include: [
            { model: db.Course, as: 'course', attributes: ['title'] },
            { model: db.User, as: 'student', attributes: ['firstName', 'lastName', 'email'] }
          ]
        });

        headers = ['ID', 'Student Name', 'Email', 'Course', 'Status', 'Progress', 'Enrolled At'];
        data = enrollments.map(e => [
          e.id,
          `${e.student.firstName} ${e.student.lastName}`,
          e.student.email,
          e.course.title,
          e.status,
          e.progress,
          e.enrolledAt
        ]);
        filename = 'enrollments_report.csv';
        break;

      case 'quizzes':
        const attempts = await db.QuizAttempt.findAll({
          include: [
            { model: db.Quiz, as: 'quiz', attributes: ['title'] },
            { model: db.User, as: 'student', attributes: ['firstName', 'lastName', 'email'] }
          ]
        });

        headers = ['ID', 'Student Name', 'Email', 'Quiz', 'Score', 'Max Score', 'Passed', 'Completed At'];
        data = attempts.map(a => [
          a.id,
          `${a.student.firstName} ${a.student.lastName}`,
          a.student.email,
          a.quiz.title,
          a.score,
          a.maxScore,
          a.isPassed ? 'Yes' : 'No',
          a.completedAt
        ]);
        filename = 'quiz_attempts_report.csv';
        break;

      default:
        return res.status(400).json({
          success: false,
          error: 'Invalid report type'
        });
    }

    // Generate CSV
    const csv = [
      headers.join(','),
      ...data.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  } catch (error) {
    console.error('Export CSV error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to export report',
      message: error.message
    });
  }
};

// Export report as PDF (placeholder - requires pdf library)
exports.exportReportPDF = async (req, res) => {
  try {
    // This is a placeholder - actual implementation would require a PDF library like pdfkit
    res.status(501).json({
      success: false,
      error: 'PDF export not yet implemented',
      message: 'Please use CSV export or implement PDF generation using pdfkit library'
    });
  } catch (error) {
    console.error('Export PDF error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to export report',
      message: error.message
    });
  }
};
