const db = require('../models');
const { Op } = require('sequelize');
const path = require('path');
const fs = require('fs');

// ==================== ASSIGNMENT CRUD ====================

/**
 * Get all assignments with filtering
 */
const getAllAssignments = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      courseId,
      moduleId,
      isPublished,
      search,
      sortBy = 'created_at',
      sortOrder = 'DESC'
    } = req.query;

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const where = {};

    if (courseId) where.courseId = courseId;
    if (moduleId) where.moduleId = moduleId;
    if (isPublished !== undefined) where.isPublished = isPublished === 'true';
    if (search) {
      where[Op.or] = [
        { title: { [Op.iLike]: `%${search}%` } },
        { description: { [Op.iLike]: `%${search}%` } }
      ];
    }

    const { count, rows: assignments } = await db.Assignment.findAndCountAll({
      where,
      include: [
        {
          model: db.Course,
          as: 'course',
          attributes: ['id', 'title', 'instructorId']
        },
        {
          model: db.Module,
          as: 'module',
          attributes: ['id', 'title']
        }
      ],
      order: [[sortBy, sortOrder.toUpperCase()]],
      limit: parseInt(limit),
      offset,
      distinct: true
    });

    const totalPages = Math.ceil(count / parseInt(limit));

    res.json({
      assignments,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalItems: count,
        itemsPerPage: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get all assignments error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Get assignment by ID
 */
const getAssignmentById = async (req, res) => {
  try {
    const { id } = req.params;

    const assignment = await db.Assignment.findByPk(id, {
      include: [
        {
          model: db.Course,
          as: 'course',
          attributes: ['id', 'title', 'instructorId'],
          include: [{
            model: db.User,
            as: 'instructor',
            attributes: ['id', 'firstName', 'lastName']
          }]
        },
        {
          model: db.Module,
          as: 'module',
          attributes: ['id', 'title']
        }
      ]
    });

    if (!assignment) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Assignment not found'
      });
    }

    // Get submission count
    const submissionCount = await db.AssignmentSubmission.count({
      where: { assignmentId: id, status: { [Op.ne]: 'draft' } }
    });

    // Get graded count
    const gradedCount = await db.AssignmentSubmission.count({
      where: { assignmentId: id, status: 'graded' }
    });

    // Check if user has a submission
    let userSubmission = null;
    if (req.userId) {
      userSubmission = await db.AssignmentSubmission.findOne({
        where: { assignmentId: id, userId: req.userId },
        order: [['attemptNumber', 'DESC']]
      });
    }

    res.json({
      assignment: {
        ...assignment.toJSON(),
        submissionCount,
        gradedCount
      },
      userSubmission
    });
  } catch (error) {
    console.error('Get assignment by ID error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Create assignment
 */
const createAssignment = async (req, res) => {
  try {
    const {
      moduleId,
      courseId,
      title,
      description,
      instructions,
      dueDate,
      maxPoints = 100,
      passingPoints = 60,
      allowLateSubmission = false,
      latePenaltyPercent = 10,
      maxAttempts = 1,
      submissionType = 'both',
      allowedFileTypes = ['pdf', 'doc', 'docx', 'txt', 'jpg', 'jpeg', 'png'],
      maxFileSize = 10485760,
      maxFiles = 5,
      rubric,
      isPublished = false,
      orderIndex
    } = req.body;

    // Validation
    if (!moduleId || !courseId || !title) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Module ID, Course ID, and title are required'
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
        message: 'You can only create assignments in your own courses'
      });
    }

    // Verify module exists and belongs to course
    const module = await db.Module.findOne({
      where: { id: moduleId, courseId }
    });

    if (!module) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Module not found or does not belong to this course'
      });
    }

    // Auto-calculate orderIndex if not provided
    let finalOrderIndex = orderIndex;
    if (finalOrderIndex === undefined) {
      const maxOrder = await db.Assignment.max('orderIndex', {
        where: { moduleId }
      });
      finalOrderIndex = (maxOrder || 0) + 1;
    }

    const assignment = await db.Assignment.create({
      moduleId,
      courseId,
      title,
      description,
      instructions,
      dueDate,
      maxPoints,
      passingPoints,
      allowLateSubmission,
      latePenaltyPercent,
      maxAttempts,
      submissionType,
      allowedFileTypes,
      maxFileSize,
      maxFiles,
      rubric,
      isPublished,
      publishedAt: isPublished ? new Date() : null,
      orderIndex: finalOrderIndex
    });

    res.status(201).json({
      message: 'Assignment created successfully',
      assignment
    });
  } catch (error) {
    console.error('Create assignment error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Update assignment
 */
const updateAssignment = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const assignment = await db.Assignment.findByPk(id, {
      include: [{
        model: db.Course,
        as: 'course'
      }]
    });

    if (!assignment) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Assignment not found'
      });
    }

    // Check ownership
    const isOwner = assignment.course.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only update your own assignments'
      });
    }

    // Remove fields that shouldn't be updated
    delete updateData.id;
    delete updateData.courseId;
    delete updateData.moduleId;
    delete updateData.createdAt;
    delete updateData.updatedAt;

    // Track publish status change
    if (updateData.isPublished && !assignment.isPublished) {
      updateData.publishedAt = new Date();
    }

    await assignment.update(updateData);

    const updatedAssignment = await db.Assignment.findByPk(id, {
      include: [
        { model: db.Course, as: 'course', attributes: ['id', 'title'] },
        { model: db.Module, as: 'module', attributes: ['id', 'title'] }
      ]
    });

    res.json({
      message: 'Assignment updated successfully',
      assignment: updatedAssignment
    });
  } catch (error) {
    console.error('Update assignment error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Delete assignment
 */
const deleteAssignment = async (req, res) => {
  try {
    const { id } = req.params;

    const assignment = await db.Assignment.findByPk(id, {
      include: [{
        model: db.Course,
        as: 'course'
      }]
    });

    if (!assignment) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Assignment not found'
      });
    }

    // Check ownership
    const isOwner = assignment.course.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only delete your own assignments'
      });
    }

    // Check if assignment has submissions
    const submissionCount = await db.AssignmentSubmission.count({
      where: { assignmentId: id }
    });

    if (submissionCount > 0) {
      // Soft delete - unpublish
      await assignment.update({ isPublished: false });
      return res.json({
        message: 'Assignment unpublished due to existing submissions'
      });
    }

    await assignment.destroy();

    res.json({
      message: 'Assignment deleted successfully'
    });
  } catch (error) {
    console.error('Delete assignment error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Toggle publish status
 */
const togglePublish = async (req, res) => {
  try {
    const { id } = req.params;

    const assignment = await db.Assignment.findByPk(id, {
      include: [{
        model: db.Course,
        as: 'course'
      }]
    });

    if (!assignment) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Assignment not found'
      });
    }

    // Check ownership
    const isOwner = assignment.course.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only modify your own assignments'
      });
    }

    const isPublished = !assignment.isPublished;
    await assignment.update({
      isPublished,
      publishedAt: isPublished && !assignment.publishedAt ? new Date() : assignment.publishedAt
    });

    res.json({
      message: `Assignment ${isPublished ? 'published' : 'unpublished'} successfully`,
      isPublished
    });
  } catch (error) {
    console.error('Toggle publish error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

// ==================== SUBMISSION MANAGEMENT ====================

/**
 * Create or update submission (student side)
 */
const submitAssignment = async (req, res) => {
  try {
    const { id } = req.params;
    const { textContent, files = [], isDraft = false } = req.body;

    const assignment = await db.Assignment.findByPk(id, {
      include: [{
        model: db.Course,
        as: 'course'
      }]
    });

    if (!assignment) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Assignment not found'
      });
    }

    if (!assignment.isPublished) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Assignment is not published'
      });
    }

    // Check if user is enrolled
    const enrollment = await db.Enrollment.findOne({
      where: {
        userId: req.userId,
        courseId: assignment.courseId,
        status: 'active'
      }
    });

    if (!enrollment) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You must be enrolled in the course to submit'
      });
    }

    // Check submission type requirements
    if (assignment.submissionType === 'file' && (!files || files.length === 0)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'File submission is required'
      });
    }

    if (assignment.submissionType === 'text' && !textContent) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Text submission is required'
      });
    }

    // Get existing submissions count
    const existingSubmissions = await db.AssignmentSubmission.count({
      where: {
        assignmentId: id,
        userId: req.userId,
        status: { [Op.ne]: 'draft' }
      }
    });

    // Check max attempts
    if (!isDraft && existingSubmissions >= assignment.maxAttempts) {
      return res.status(403).json({
        error: 'Forbidden',
        message: `Maximum attempts (${assignment.maxAttempts}) reached`
      });
    }

    // Check for existing draft
    let submission = await db.AssignmentSubmission.findOne({
      where: {
        assignmentId: id,
        userId: req.userId,
        status: 'draft'
      }
    });

    // Check if late
    const isLate = assignment.dueDate && new Date() > new Date(assignment.dueDate);
    if (isLate && !assignment.allowLateSubmission && !isDraft) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Late submissions are not allowed'
      });
    }

    if (submission) {
      // Update existing draft
      await submission.update({
        textContent,
        files,
        status: isDraft ? 'draft' : 'submitted',
        submittedAt: isDraft ? null : new Date(),
        isLate: isDraft ? false : isLate,
        attemptNumber: existingSubmissions + 1
      });
    } else {
      // Create new submission
      submission = await db.AssignmentSubmission.create({
        assignmentId: id,
        userId: req.userId,
        textContent,
        files,
        status: isDraft ? 'draft' : 'submitted',
        submittedAt: isDraft ? null : new Date(),
        isLate: isDraft ? false : isLate,
        attemptNumber: existingSubmissions + 1
      });
    }

    res.status(201).json({
      message: isDraft ? 'Draft saved' : 'Assignment submitted successfully',
      submission
    });
  } catch (error) {
    console.error('Submit assignment error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Get user's submission for an assignment
 */
const getMySubmission = async (req, res) => {
  try {
    const { id } = req.params;

    const submissions = await db.AssignmentSubmission.findAll({
      where: {
        assignmentId: id,
        userId: req.userId
      },
      order: [['attemptNumber', 'DESC']],
      include: [{
        model: db.Assignment,
        as: 'assignment',
        attributes: ['id', 'title', 'maxPoints', 'dueDate']
      }]
    });

    res.json({ submissions });
  } catch (error) {
    console.error('Get my submission error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Get all submissions for an assignment (instructor)
 */
const getAssignmentSubmissions = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      page = 1,
      limit = 20,
      status,
      search,
      sortBy = 'submitted_at',
      sortOrder = 'DESC'
    } = req.query;

    const assignment = await db.Assignment.findByPk(id, {
      include: [{
        model: db.Course,
        as: 'course'
      }]
    });

    if (!assignment) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Assignment not found'
      });
    }

    // Check ownership
    const isOwner = assignment.course.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only view submissions for your own assignments'
      });
    }

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const where = { assignmentId: id, status: { [Op.ne]: 'draft' } };

    if (status) where.status = status;

    // Build user search conditions
    let userWhere = {};
    if (search) {
      userWhere = {
        [Op.or]: [
          { firstName: { [Op.iLike]: `%${search}%` } },
          { lastName: { [Op.iLike]: `%${search}%` } },
          { email: { [Op.iLike]: `%${search}%` } }
        ]
      };
    }

    const { count, rows: submissions } = await db.AssignmentSubmission.findAndCountAll({
      where,
      include: [{
        model: db.User,
        as: 'student',
        attributes: ['id', 'firstName', 'lastName', 'email', 'avatar'],
        where: Object.keys(userWhere).length > 0 ? userWhere : undefined
      }],
      order: [[sortBy, sortOrder.toUpperCase()]],
      limit: parseInt(limit),
      offset,
      distinct: true
    });

    const totalPages = Math.ceil(count / parseInt(limit));

    res.json({
      submissions,
      assignment: {
        id: assignment.id,
        title: assignment.title,
        maxPoints: assignment.maxPoints,
        dueDate: assignment.dueDate
      },
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalItems: count,
        itemsPerPage: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get assignment submissions error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Get submission details (instructor)
 */
const getSubmissionDetails = async (req, res) => {
  try {
    const { submissionId } = req.params;

    const submission = await db.AssignmentSubmission.findByPk(submissionId, {
      include: [
        {
          model: db.Assignment,
          as: 'assignment',
          include: [{
            model: db.Course,
            as: 'course'
          }]
        },
        {
          model: db.User,
          as: 'student',
          attributes: ['id', 'firstName', 'lastName', 'email', 'avatar']
        },
        {
          model: db.User,
          as: 'grader',
          attributes: ['id', 'firstName', 'lastName']
        }
      ]
    });

    if (!submission) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Submission not found'
      });
    }

    // Check access
    const isStudent = submission.userId === req.userId;
    const isOwner = submission.assignment.course.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isStudent && !isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You cannot view this submission'
      });
    }

    res.json({ submission });
  } catch (error) {
    console.error('Get submission details error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Grade submission (instructor)
 */
const gradeSubmission = async (req, res) => {
  try {
    const { submissionId } = req.params;
    const { score, feedback, rubricScores, status = 'graded' } = req.body;

    const submission = await db.AssignmentSubmission.findByPk(submissionId, {
      include: [{
        model: db.Assignment,
        as: 'assignment',
        include: [{
          model: db.Course,
          as: 'course'
        }]
      }]
    });

    if (!submission) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Submission not found'
      });
    }

    // Check ownership
    const isOwner = submission.assignment.course.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only grade submissions for your own assignments'
      });
    }

    // Validate score
    if (score !== undefined) {
      const maxPoints = parseFloat(submission.assignment.maxPoints);
      if (score < 0 || score > maxPoints) {
        return res.status(400).json({
          error: 'Bad Request',
          message: `Score must be between 0 and ${maxPoints}`
        });
      }
    }

    await submission.update({
      score,
      feedback,
      rubricScores,
      status,
      gradedBy: req.userId,
      gradedAt: new Date()
    });

    // Update grade in grades table
    if (status === 'graded' && score !== undefined) {
      const percentage = (score / submission.assignment.maxPoints) * 100;

      await db.Grade.upsert({
        userId: submission.userId,
        courseId: submission.assignment.courseId,
        assignmentId: submission.assignmentId,
        type: 'assignment',
        grade: score,
        percentage,
        gradedBy: req.userId,
        gradedAt: new Date()
      });
    }

    const updatedSubmission = await db.AssignmentSubmission.findByPk(submissionId, {
      include: [
        { model: db.User, as: 'student', attributes: ['id', 'firstName', 'lastName', 'email'] },
        { model: db.User, as: 'grader', attributes: ['id', 'firstName', 'lastName'] }
      ]
    });

    res.json({
      message: 'Submission graded successfully',
      submission: updatedSubmission
    });
  } catch (error) {
    console.error('Grade submission error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Request resubmission (instructor)
 */
const requestResubmission = async (req, res) => {
  try {
    const { submissionId } = req.params;
    const { feedback } = req.body;

    const submission = await db.AssignmentSubmission.findByPk(submissionId, {
      include: [{
        model: db.Assignment,
        as: 'assignment',
        include: [{
          model: db.Course,
          as: 'course'
        }]
      }]
    });

    if (!submission) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Submission not found'
      });
    }

    // Check ownership
    const isOwner = submission.assignment.course.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only manage submissions for your own assignments'
      });
    }

    await submission.update({
      status: 'resubmit_requested',
      feedback,
      gradedBy: req.userId,
      gradedAt: new Date()
    });

    res.json({
      message: 'Resubmission requested',
      submission
    });
  } catch (error) {
    console.error('Request resubmission error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Upload submission file
 */
const uploadSubmissionFile = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'No file uploaded'
      });
    }

    const { assignmentId } = req.body;

    if (assignmentId) {
      const assignment = await db.Assignment.findByPk(assignmentId);

      if (!assignment) {
        if (req.file.path && fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }
        return res.status(404).json({
          error: 'Not Found',
          message: 'Assignment not found'
        });
      }

      // Validate file type
      const fileExt = path.extname(req.file.originalname).toLowerCase().slice(1);
      if (!assignment.allowedFileTypes.includes(fileExt)) {
        if (req.file.path && fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }
        return res.status(400).json({
          error: 'Bad Request',
          message: `File type .${fileExt} is not allowed. Allowed types: ${assignment.allowedFileTypes.join(', ')}`
        });
      }

      // Validate file size
      if (req.file.size > assignment.maxFileSize) {
        if (req.file.path && fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }
        return res.status(400).json({
          error: 'Bad Request',
          message: `File size exceeds maximum allowed (${Math.round(assignment.maxFileSize / 1048576)}MB)`
        });
      }
    }

    const fileUrl = `/uploads/assignments/${req.file.filename}`;

    res.json({
      message: 'File uploaded successfully',
      file: {
        url: fileUrl,
        filename: req.file.filename,
        originalName: req.file.originalname,
        mimetype: req.file.mimetype,
        size: req.file.size,
        uploadedAt: new Date()
      }
    });
  } catch (error) {
    console.error('Upload submission file error:', error);
    if (req.file?.path && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

module.exports = {
  getAllAssignments,
  getAssignmentById,
  createAssignment,
  updateAssignment,
  deleteAssignment,
  togglePublish,
  submitAssignment,
  getMySubmission,
  getAssignmentSubmissions,
  getSubmissionDetails,
  gradeSubmission,
  requestResubmission,
  uploadSubmissionFile
};
