const db = require('../models');
const { Op } = require('sequelize');

/**
 * Enroll in a course
 */
const enrollInCourse = async (req, res) => {
  try {
    const { courseId } = req.params;
    const { enrollmentPassword } = req.body;

    const course = await db.Course.findByPk(courseId);

    if (!course) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Course not found'
      });
    }

    if (!course.isPublished) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Course is not available for enrollment'
      });
    }

    // Check enrollment type
    if (course.enrollmentType === 'invite_only') {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'This course is invite-only'
      });
    }

    // Check password if required
    if (course.enrollmentType === 'password') {
      if (!enrollmentPassword || enrollmentPassword !== course.enrollmentPassword) {
        return res.status(403).json({
          error: 'Forbidden',
          message: 'Invalid enrollment password'
        });
      }
    }

    // Check if already enrolled
    const existingEnrollment = await db.Enrollment.findOne({
      where: {
        userId: req.userId,
        courseId
      }
    });

    if (existingEnrollment) {
      // If pending, return current status
      if (existingEnrollment.status === 'pending') {
        return res.status(409).json({
          error: 'Conflict',
          message: 'Your enrollment request is pending approval',
          enrollment: existingEnrollment
        });
      }
      return res.status(409).json({
        error: 'Conflict',
        message: 'You are already enrolled in this course',
        enrollment: existingEnrollment
      });
    }

    // Check prerequisites
    if (course.prerequisites && course.prerequisites.length > 0) {
      const completedCourses = await db.Enrollment.findAll({
        where: {
          userId: req.userId,
          status: 'completed',
          courseId: { [Op.in]: course.prerequisites }
        }
      });

      if (completedCourses.length < course.prerequisites.length) {
        return res.status(403).json({
          error: 'Forbidden',
          message: 'You must complete prerequisite courses first',
          prerequisites: course.prerequisites
        });
      }
    }

    // Check enrollment limit
    if (course.maxStudents) {
      const enrollmentCount = await db.Enrollment.count({
        where: { courseId, status: { [Op.ne]: 'dropped' } }
      });

      if (enrollmentCount >= course.maxStudents) {
        return res.status(403).json({
          error: 'Forbidden',
          message: 'Course enrollment limit reached'
        });
      }
    }

    // Determine initial status based on enrollment type
    const initialStatus = course.enrollmentType === 'approval' ? 'pending' : 'active';

    // Create enrollment
    const enrollment = await db.Enrollment.create({
      userId: req.userId,
      courseId,
      status: initialStatus,
      enrolledAt: initialStatus === 'active' ? new Date() : null,
      progress: 0
    });

    const message = initialStatus === 'pending'
      ? 'Enrollment request submitted. Waiting for instructor approval.'
      : 'Successfully enrolled in course';

    res.status(201).json({
      message,
      enrollment,
      requiresApproval: initialStatus === 'pending'
    });
  } catch (error) {
    console.error('Enroll in course error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Unenroll from a course
 */
const unenrollFromCourse = async (req, res) => {
  try {
    const { courseId } = req.params;

    const enrollment = await db.Enrollment.findOne({
      where: {
        userId: req.userId,
        courseId
      }
    });

    if (!enrollment) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Enrollment not found'
      });
    }

    // Instead of deleting, mark as dropped
    await enrollment.update({
      status: 'dropped',
      droppedAt: new Date()
    });

    res.json({
      message: 'Successfully unenrolled from course'
    });
  } catch (error) {
    console.error('Unenroll from course error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Get user's enrolled courses
 */
const getMyEnrollments = async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;

    const where = { userId: req.userId };
    if (status) {
      where.status = status;
    } else {
      where.status = { [Op.ne]: 'dropped' };
    }

    const offset = (parseInt(page) - 1) * parseInt(limit);

    const { count, rows: enrollments } = await db.Enrollment.findAndCountAll({
      where,
      include: [{
        model: db.Course,
        as: 'course',
        include: [
          {
            model: db.User,
            as: 'instructor',
            attributes: ['id', 'firstName', 'lastName', 'avatar']
          },
          {
            model: db.Category,
            as: 'category',
            attributes: ['id', 'name', 'slug']
          },
          {
            model: db.Module,
            as: 'modules',
            attributes: ['id', 'title'],
            include: [{
              model: db.Content,
              as: 'contents',
              attributes: ['id', 'title']
            }]
          }
        ]
      }],
      order: [['enrolledAt', 'DESC']],
      limit: parseInt(limit),
      offset
    });

    const totalPages = Math.ceil(count / parseInt(limit));

    // Add completedContents for each enrollment
    const enrichedEnrollments = await Promise.all(
      enrollments.map(async (enrollment) => {
        const enrollmentData = enrollment.toJSON();

        // Get all content IDs for this course
        const courseContents = await db.Content.findAll({
          attributes: ['id'],
          include: [{
            model: db.Module,
            as: 'module',
            where: { courseId: enrollment.courseId },
            attributes: []
          }]
        });
        const contentIds = courseContents.map(c => c.id);

        // Get completed content IDs for this user
        const completedProgress = await db.Progress.findAll({
          where: {
            userId: req.userId,
            contentId: contentIds,
            status: 'completed'
          },
          attributes: ['contentId']
        });

        enrollmentData.completedContents = completedProgress.map(p => p.contentId);
        return enrollmentData;
      })
    );

    res.json({
      enrollments: enrichedEnrollments,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalItems: count,
        itemsPerPage: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get my enrollments error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Get enrollment details
 */
const getEnrollmentDetails = async (req, res) => {
  try {
    const { enrollmentId } = req.params;

    const enrollment = await db.Enrollment.findByPk(enrollmentId, {
      include: [
        {
          model: db.Course,
          as: 'course',
          include: [
            {
              model: db.Module,
              as: 'modules',
              include: [{
                model: db.Content,
                as: 'contents'
              }]
            },
            {
              model: db.User,
              as: 'instructor',
              attributes: ['id', 'firstName', 'lastName', 'avatar']
            }
          ]
        },
        {
          model: db.User,
          as: 'user',
          attributes: ['id', 'firstName', 'lastName', 'email']
        }
      ]
    });

    if (!enrollment) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Enrollment not found'
      });
    }

    // Check access
    const isOwner = enrollment.userId === req.userId;
    const isInstructor = enrollment.course?.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isInstructor && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You cannot view this enrollment'
      });
    }

    // Get progress details
    const progressRecords = await db.Progress.findAll({
      where: {
        userId: enrollment.userId,
        courseId: enrollment.courseId
      }
    });

    // Get grades
    const grades = await db.Grade.findAll({
      where: {
        userId: enrollment.userId,
        courseId: enrollment.courseId
      },
      order: [['created_at', 'DESC']]
    });

    res.json({
      enrollment,
      progress: progressRecords,
      grades
    });
  } catch (error) {
    console.error('Get enrollment details error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Update enrollment progress
 */
const updateProgress = async (req, res) => {
  try {
    const { contentId } = req.params;
    const { completed = false, progress = 0, duration = 0 } = req.body;

    const content = await db.Content.findByPk(contentId, {
      include: [{
        model: db.Module,
        as: 'module',
        include: [{
          model: db.Course,
          as: 'course'
        }]
      }]
    });

    if (!content) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Content not found'
      });
    }

    const courseId = content.module.course.id;

    // Get enrollment for later use (if exists) - no strict check
    const enrollment = await db.Enrollment.findOne({
      where: {
        userId: req.userId,
        courseId,
        status: 'active'
      }
    });

    // Any authenticated user can track progress (no strict enrollment check)

    // Update or create progress record
    const [progressRecord, created] = await db.Progress.findOrCreate({
      where: {
        userId: req.userId,
        contentId
      },
      defaults: {
        progress,
        status: completed ? 'completed' : 'in_progress',
        timeSpent: duration,
        completedAt: completed ? new Date() : null
      }
    });

    if (!created) {
      await progressRecord.update({
        progress: Math.max(progressRecord.progress || 0, progress),
        status: completed ? 'completed' : progressRecord.status,
        timeSpent: (progressRecord.timeSpent || 0) + duration,
        ...(completed && !progressRecord.completedAt && { completedAt: new Date() })
      });
    }

    // Calculate overall course progress
    const totalContents = await db.Content.count({
      include: [{
        model: db.Module,
        as: 'module',
        where: { courseId }
      }]
    });

    // Count completed contents for this course by this user
    // Get all content IDs in this course first
    const courseContents = await db.Content.findAll({
      attributes: ['id'],
      include: [{
        model: db.Module,
        as: 'module',
        where: { courseId },
        attributes: []
      }]
    });
    const contentIds = courseContents.map(c => c.id);

    const completedContents = await db.Progress.count({
      where: {
        userId: req.userId,
        contentId: contentIds,
        status: 'completed'
      }
    });

    const overallProgress = totalContents > 0
      ? Math.round((completedContents / totalContents) * 100)
      : 0;

    // Update enrollment progress (only if enrollment exists)
    if (enrollment) {
      await enrollment.update({
        progress: overallProgress,
        lastAccessedAt: new Date(),
        ...(overallProgress === 100 && { completedAt: new Date(), status: 'completed' })
      });
    }

    res.json({
      message: 'Progress updated',
      contentProgress: progressRecord,
      courseProgress: overallProgress,
      isCompleted: overallProgress === 100
    });
  } catch (error) {
    console.error('Update progress error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Get course students (for instructors)
 */
const getCourseStudents = async (req, res) => {
  try {
    const { courseId } = req.params;
    const { status, page = 1, limit = 20 } = req.query;

    const course = await db.Course.findByPk(courseId);

    if (!course) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Course not found'
      });
    }

    // Check ownership
    const isOwner = course.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only view students of your own courses'
      });
    }

    const where = { courseId };
    if (status) {
      where.status = status;
    }

    const offset = (parseInt(page) - 1) * parseInt(limit);

    const { count, rows: enrollments } = await db.Enrollment.findAndCountAll({
      where,
      include: [{
        model: db.User,
        as: 'user',
        attributes: ['id', 'firstName', 'lastName', 'email', 'avatar']
      }],
      order: [['enrolledAt', 'DESC']],
      limit: parseInt(limit),
      offset
    });

    const totalPages = Math.ceil(count / parseInt(limit));

    res.json({
      students: enrollments,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalItems: count,
        itemsPerPage: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get course students error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Get course completion certificate
 */
const getCompletionCertificate = async (req, res) => {
  try {
    const { courseId } = req.params;

    const enrollment = await db.Enrollment.findOne({
      where: {
        userId: req.userId,
        courseId,
        status: 'completed'
      },
      include: [{
        model: db.Course,
        as: 'course',
        include: [{
          model: db.User,
          as: 'instructor',
          attributes: ['firstName', 'lastName']
        }]
      }]
    });

    if (!enrollment) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Course not completed or enrollment not found'
      });
    }

    // Get average grade
    const grades = await db.Grade.findAll({
      where: {
        userId: req.userId,
        courseId
      },
      attributes: ['grade']
    });

    const averageGrade = grades.length > 0
      ? grades.reduce((sum, g) => sum + parseFloat(g.grade), 0) / grades.length
      : null;

    // Get user info
    const user = await db.User.findByPk(req.userId, {
      attributes: ['firstName', 'lastName', 'email']
    });

    const certificate = {
      certificateId: `CERT-${enrollment.id.slice(0, 8).toUpperCase()}`,
      studentName: `${user.firstName} ${user.lastName}`,
      courseName: enrollment.course.title,
      instructorName: `${enrollment.course.instructor.firstName} ${enrollment.course.instructor.lastName}`,
      completedAt: enrollment.completedAt,
      averageGrade: averageGrade ? averageGrade.toFixed(1) : 'N/A',
      hoursCompleted: Math.round(enrollment.course.duration / 60) || 'N/A',
      issuedAt: new Date()
    };

    res.json({ certificate });
  } catch (error) {
    console.error('Get completion certificate error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Bulk enroll students in a course (instructor/admin)
 */
const bulkEnrollStudents = async (req, res) => {
  try {
    const { courseId } = req.params;
    const { userIds, emails } = req.body;

    const course = await db.Course.findByPk(courseId);

    if (!course) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Course not found'
      });
    }

    // Check ownership
    const isOwner = course.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only enroll students in your own courses'
      });
    }

    // Get users by IDs or emails
    let usersToEnroll = [];

    if (userIds && userIds.length > 0) {
      usersToEnroll = await db.User.findAll({
        where: { id: { [Op.in]: userIds } },
        attributes: ['id', 'firstName', 'lastName', 'email']
      });
    } else if (emails && emails.length > 0) {
      usersToEnroll = await db.User.findAll({
        where: { email: { [Op.in]: emails.map(e => e.toLowerCase()) } },
        attributes: ['id', 'firstName', 'lastName', 'email']
      });
    }

    if (usersToEnroll.length === 0) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'No valid users found to enroll'
      });
    }

    // Get existing enrollments
    const existingEnrollments = await db.Enrollment.findAll({
      where: {
        courseId,
        userId: { [Op.in]: usersToEnroll.map(u => u.id) }
      }
    });

    const existingUserIds = new Set(existingEnrollments.map(e => e.userId));

    // Filter out already enrolled users
    const newUsers = usersToEnroll.filter(u => !existingUserIds.has(u.id));

    // Check enrollment limit
    if (course.maxStudents) {
      const currentCount = await db.Enrollment.count({
        where: { courseId, status: { [Op.ne]: 'dropped' } }
      });

      if (currentCount + newUsers.length > course.maxStudents) {
        return res.status(403).json({
          error: 'Forbidden',
          message: `Cannot enroll ${newUsers.length} students. Only ${course.maxStudents - currentCount} spots available.`
        });
      }
    }

    // Create enrollments
    const enrollments = await db.Enrollment.bulkCreate(
      newUsers.map(user => ({
        userId: user.id,
        courseId,
        status: 'active',
        enrolledAt: new Date(),
        progress: 0
      }))
    );

    res.status(201).json({
      message: `Successfully enrolled ${enrollments.length} students`,
      enrolled: enrollments.length,
      alreadyEnrolled: existingUserIds.size,
      notFound: (userIds?.length || emails?.length || 0) - usersToEnroll.length
    });
  } catch (error) {
    console.error('Bulk enroll students error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Approve enrollment request (instructor/admin)
 */
const approveEnrollment = async (req, res) => {
  try {
    const { enrollmentId } = req.params;

    const enrollment = await db.Enrollment.findByPk(enrollmentId, {
      include: [{
        model: db.Course,
        as: 'course'
      }]
    });

    if (!enrollment) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Enrollment not found'
      });
    }

    // Check ownership
    const isOwner = enrollment.course.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only approve enrollments for your own courses'
      });
    }

    if (enrollment.status !== 'pending') {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Enrollment is not pending approval'
      });
    }

    await enrollment.update({
      status: 'active',
      enrolledAt: new Date()
    });

    res.json({
      message: 'Enrollment approved successfully',
      enrollment
    });
  } catch (error) {
    console.error('Approve enrollment error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Reject enrollment request (instructor/admin)
 */
const rejectEnrollment = async (req, res) => {
  try {
    const { enrollmentId } = req.params;
    const { reason } = req.body;

    const enrollment = await db.Enrollment.findByPk(enrollmentId, {
      include: [{
        model: db.Course,
        as: 'course'
      }]
    });

    if (!enrollment) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Enrollment not found'
      });
    }

    // Check ownership
    const isOwner = enrollment.course.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only reject enrollments for your own courses'
      });
    }

    if (enrollment.status !== 'pending') {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Enrollment is not pending approval'
      });
    }

    await enrollment.update({
      status: 'rejected'
    });

    res.json({
      message: 'Enrollment rejected',
      enrollment
    });
  } catch (error) {
    console.error('Reject enrollment error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Bulk approve enrollment requests (instructor/admin)
 */
const bulkApproveEnrollments = async (req, res) => {
  try {
    const { courseId } = req.params;
    const { enrollmentIds } = req.body;

    const course = await db.Course.findByPk(courseId);

    if (!course) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Course not found'
      });
    }

    // Check ownership
    const isOwner = course.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only approve enrollments for your own courses'
      });
    }

    const result = await db.Enrollment.update(
      {
        status: 'active',
        enrolledAt: new Date()
      },
      {
        where: {
          id: { [Op.in]: enrollmentIds },
          courseId,
          status: 'pending'
        }
      }
    );

    res.json({
      message: `Approved ${result[0]} enrollment(s)`,
      approved: result[0]
    });
  } catch (error) {
    console.error('Bulk approve enrollments error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Remove student from course (instructor/admin)
 */
const removeStudent = async (req, res) => {
  try {
    const { enrollmentId } = req.params;

    const enrollment = await db.Enrollment.findByPk(enrollmentId, {
      include: [{
        model: db.Course,
        as: 'course'
      }]
    });

    if (!enrollment) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Enrollment not found'
      });
    }

    // Check ownership
    const isOwner = enrollment.course.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only remove students from your own courses'
      });
    }

    await enrollment.update({
      status: 'dropped'
    });

    res.json({
      message: 'Student removed from course'
    });
  } catch (error) {
    console.error('Remove student error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Get pending enrollment requests for a course (instructor/admin)
 */
const getPendingEnrollments = async (req, res) => {
  try {
    const { courseId } = req.params;
    const { page = 1, limit = 20 } = req.query;

    const course = await db.Course.findByPk(courseId);

    if (!course) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Course not found'
      });
    }

    // Check ownership
    const isOwner = course.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only view enrollments for your own courses'
      });
    }

    const offset = (parseInt(page) - 1) * parseInt(limit);

    const { count, rows: enrollments } = await db.Enrollment.findAndCountAll({
      where: { courseId, status: 'pending' },
      include: [{
        model: db.User,
        as: 'user',
        attributes: ['id', 'firstName', 'lastName', 'email', 'avatar']
      }],
      order: [['created_at', 'ASC']],
      limit: parseInt(limit),
      offset
    });

    const totalPages = Math.ceil(count / parseInt(limit));

    res.json({
      enrollments,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalItems: count,
        itemsPerPage: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get pending enrollments error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Search users for enrollment (instructor/admin)
 */
const searchUsersForEnrollment = async (req, res) => {
  try {
    const { courseId } = req.params;
    const { search, page = 1, limit = 20 } = req.query;

    const course = await db.Course.findByPk(courseId);

    if (!course) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Course not found'
      });
    }

    // Check ownership
    const isOwner = course.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only search users for your own courses'
      });
    }

    const offset = (parseInt(page) - 1) * parseInt(limit);

    // Get already enrolled user IDs
    const enrolledUserIds = await db.Enrollment.findAll({
      where: { courseId, status: { [Op.ne]: 'dropped' } },
      attributes: ['userId']
    }).then(enrollments => enrollments.map(e => e.userId));

    // Build search condition
    let where = {};
    if (search) {
      where = {
        [Op.or]: [
          { firstName: { [Op.iLike]: `%${search}%` } },
          { lastName: { [Op.iLike]: `%${search}%` } },
          { email: { [Op.iLike]: `%${search}%` } },
          { username: { [Op.iLike]: `%${search}%` } }
        ]
      };
    }

    // Exclude already enrolled users
    if (enrolledUserIds.length > 0) {
      where.id = { [Op.notIn]: enrolledUserIds };
    }

    const { count, rows: users } = await db.User.findAndCountAll({
      where,
      attributes: ['id', 'firstName', 'lastName', 'email', 'avatar'],
      order: [['lastName', 'ASC'], ['firstName', 'ASC']],
      limit: parseInt(limit),
      offset
    });

    const totalPages = Math.ceil(count / parseInt(limit));

    res.json({
      users,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalItems: count,
        itemsPerPage: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Search users for enrollment error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

module.exports = {
  enrollInCourse,
  unenrollFromCourse,
  getMyEnrollments,
  getEnrollmentDetails,
  updateProgress,
  getCourseStudents,
  getCompletionCertificate,
  bulkEnrollStudents,
  approveEnrollment,
  rejectEnrollment,
  bulkApproveEnrollments,
  removeStudent,
  getPendingEnrollments,
  searchUsersForEnrollment
};
