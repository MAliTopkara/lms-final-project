const db = require('../models');
const { Op } = require('sequelize');
const path = require('path');
const fs = require('fs');

/**
 * Get all contents with pagination and filtering
 */
const getContents = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      moduleId,
      courseId,
      type,
      isPublished,
      sortBy = 'orderIndex',
      sortOrder = 'ASC'
    } = req.query;

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const where = {};

    // Module filter
    if (moduleId) {
      where.moduleId = moduleId;
    }

    // Type filter
    if (type) {
      where.type = type;
    }

    // Published filter
    if (isPublished !== undefined) {
      where.isPublished = isPublished === 'true';
    }

    // If filtering by course, we need to include module join
    let moduleWhere = {};
    if (courseId) {
      moduleWhere.courseId = courseId;
    }

    const { count, rows: contents } = await db.Content.findAndCountAll({
      where,
      include: [
        {
          model: db.Module,
          as: 'module',
          where: Object.keys(moduleWhere).length > 0 ? moduleWhere : undefined,
          required: Object.keys(moduleWhere).length > 0,
          attributes: ['id', 'title', 'courseId'],
          include: [
            {
              model: db.Course,
              as: 'course',
              attributes: ['id', 'title', 'instructorId']
            }
          ]
        },
        {
          model: db.Quiz,
          as: 'quiz',
          attributes: ['id', 'title', 'isPublished']
        }
      ],
      order: [[sortBy, sortOrder.toUpperCase()]],
      limit: parseInt(limit),
      offset,
      distinct: true
    });

    const totalPages = Math.ceil(count / parseInt(limit));

    res.json({
      contents,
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
    console.error('Get contents error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Get content by ID with full details
 */
const getContentById = async (req, res) => {
  try {
    const { id } = req.params;

    const content = await db.Content.findByPk(id, {
      include: [
        {
          model: db.Module,
          as: 'module',
          attributes: ['id', 'title', 'courseId'],
          include: [
            {
              model: db.Course,
              as: 'course',
              attributes: ['id', 'title', 'instructorId']
            }
          ]
        },
        {
          model: db.Quiz,
          as: 'quiz'
        }
      ]
    });

    if (!content) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Content not found'
      });
    }

    // Check access permissions
    const isInstructor = content.module?.course?.instructorId === req.userId;
    const isAdmin = req.user?.roles?.some(r => ['admin', 'super_admin'].includes(r.name));

    // If content is not published and user is not instructor/admin, deny access
    if (!content.isPublished && !isInstructor && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'This content is not published'
      });
    }

    // Check if user has access (enrolled or free content)
    let hasAccess = content.isFree || isInstructor || isAdmin;

    if (!hasAccess && req.userId) {
      const enrollment = await db.Enrollment.findOne({
        where: {
          userId: req.userId,
          courseId: content.module.courseId,
          status: 'active'
        }
      });
      hasAccess = !!enrollment;
    }

    // Get user's progress for this content
    let userProgress = null;
    let userSubmission = null;
    if (req.userId) {
      userProgress = await db.Progress.findOne({
        where: {
          userId: req.userId,
          contentId: id
        }
      });

      if (content.requiresSubmission) {
        userSubmission = await db.ContentSubmission.findOne({
          where: {
            contentId: id,
            userId: req.userId
          }
        });
      }
    }

    res.json({
      content,
      hasAccess,
      userProgress,
      userSubmission
    });
  } catch (error) {
    console.error('Get content by ID error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Create new content
 */
const createContent = async (req, res) => {
  try {
    const {
      moduleId,
      title,
      description,
      type,
      url,
      fileSize,
      duration,
      orderIndex,
      isDownloadable = false,
      isFree = false,
      isPublished = false,
      metadata = {},
      transcription,
      subtitles,
      quizId
    } = req.body;

    // Validation
    if (!moduleId || !title || !type) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Module ID, title, and type are required'
      });
    }

    // Validate content type
    const validTypes = ['video', 'pdf', 'document', 'scorm', 'h5p', 'quiz', 'assignment', 'url', 'text'];
    if (!validTypes.includes(type)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: `Invalid content type. Must be one of: ${validTypes.join(', ')}`
      });
    }

    // Verify module exists and user has permission
    const module = await db.Module.findByPk(moduleId, {
      include: [{
        model: db.Course,
        as: 'course'
      }]
    });

    if (!module) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Module not found'
      });
    }

    // Check ownership or admin permission
    const isOwner = module.course.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only add content to your own courses'
      });
    }

    // Auto-calculate orderIndex if not provided
    let finalOrderIndex = orderIndex;
    if (finalOrderIndex === undefined) {
      const maxOrder = await db.Content.max('orderIndex', {
        where: { moduleId }
      });
      finalOrderIndex = (maxOrder || 0) + 1;
    }

    const content = await db.Content.create({
      moduleId,
      title,
      description,
      type,
      url,
      fileSize,
      duration,
      orderIndex: finalOrderIndex,
      isDownloadable,
      isFree,
      isPublished,
      metadata,
      transcription,
      metadata,
      transcription,
      subtitles,
      quizId
    });

    res.status(201).json({
      message: 'Content created successfully',
      content
    });
  } catch (error) {
    console.error('Create content error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Update content
 */
const updateContent = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const content = await db.Content.findByPk(id, {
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

    // Check ownership or admin permission
    const isOwner = content.module.course.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only update your own content'
      });
    }

    // Remove fields that shouldn't be updated directly
    delete updateData.id;
    delete updateData.moduleId;
    delete updateData.createdAt;
    delete updateData.createdAt;
    delete updateData.updatedAt;
    // quizId can be updated

    await content.update(updateData);

    const updatedContent = await db.Content.findByPk(id, {
      include: [{
        model: db.Module,
        as: 'module',
        attributes: ['id', 'title', 'courseId']
      }]
    });

    res.json({
      message: 'Content updated successfully',
      content: updatedContent
    });
  } catch (error) {
    console.error('Update content error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Delete content
 */
const deleteContent = async (req, res) => {
  try {
    const { id } = req.params;

    const content = await db.Content.findByPk(id, {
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

    // Check ownership or admin permission
    const isOwner = content.module.course.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only delete your own content'
      });
    }

    // Delete associated progress records
    await db.Progress.destroy({
      where: { contentId: id }
    });

    // If there's an uploaded file, delete it
    if (content.url && content.url.startsWith('/uploads/')) {
      const filePath = path.join(__dirname, '../../..', content.url);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    await content.destroy();

    res.json({
      message: 'Content deleted successfully'
    });
  } catch (error) {
    console.error('Delete content error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Upload content file
 */
const uploadContentFile = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'No file uploaded'
      });
    }

    const { moduleId } = req.body;

    // Verify module exists and user has permission (if moduleId provided)
    if (moduleId) {
      const module = await db.Module.findByPk(moduleId, {
        include: [{
          model: db.Course,
          as: 'course'
        }]
      });

      if (!module) {
        // Delete uploaded file
        if (req.file.path && fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }
        return res.status(404).json({
          error: 'Not Found',
          message: 'Module not found'
        });
      }

      const isOwner = module.course.instructorId === req.userId;
      const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

      if (!isOwner && !isAdmin) {
        // Delete uploaded file
        if (req.file.path && fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }
        return res.status(403).json({
          error: 'Forbidden',
          message: 'You can only upload files to your own courses'
        });
      }
    }

    // Determine content type from file mimetype
    let contentType = 'document';
    const mimetype = req.file.mimetype;

    if (mimetype.startsWith('video/')) {
      contentType = 'video';
    } else if (mimetype === 'application/pdf') {
      contentType = 'pdf';
    } else if (mimetype.includes('scorm')) {
      contentType = 'scorm';
    }

    // Build the file URL
    const fileUrl = `/uploads/content/${req.file.filename}`;

    res.json({
      message: 'File uploaded successfully',
      file: {
        url: fileUrl,
        filename: req.file.filename,
        originalName: req.file.originalname,
        mimetype: req.file.mimetype,
        size: req.file.size,
        suggestedType: contentType
      }
    });
  } catch (error) {
    console.error('Upload content file error:', error);
    // Clean up uploaded file on error
    if (req.file?.path && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Update content progress
 */
const updateProgress = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      progress,
      timeSpent,
      lastPosition,
      status,
      metadata
    } = req.body;

    // Verify content exists
    const content = await db.Content.findByPk(id, {
      include: [{
        model: db.Module,
        as: 'module'
      }]
    });

    if (!content) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Content not found'
      });
    }

    // Get enrollment for later use (if exists)
    const enrollment = await db.Enrollment.findOne({
      where: {
        userId: req.userId,
        courseId: content.module.courseId,
        status: 'active'
      }
    });

    // Any authenticated user can track progress (no strict enrollment check)

    // Find or create progress record
    let progressRecord = await db.Progress.findOne({
      where: {
        userId: req.userId,
        contentId: id
      }
    });

    const updateData = {};

    if (progress !== undefined) {
      updateData.progress = Math.min(100, Math.max(0, progress));
    }

    if (timeSpent !== undefined) {
      updateData.timeSpent = progressRecord
        ? (progressRecord.timeSpent || 0) + timeSpent
        : timeSpent;
    }

    if (lastPosition !== undefined) {
      updateData.lastPosition = lastPosition;
    }

    if (status !== undefined) {
      updateData.status = status;
    }

    if (metadata !== undefined) {
      updateData.metadata = progressRecord
        ? { ...progressRecord.metadata, ...metadata }
        : metadata;
    }

    // Mark as completed if progress is 100%
    if (updateData.progress >= 100 || status === 'completed') {
      updateData.status = 'completed';
      updateData.completedAt = new Date();
      updateData.progress = 100;
    } else if (updateData.progress > 0 || status === 'in_progress') {
      updateData.status = 'in_progress';
    }

    if (progressRecord) {
      await progressRecord.update(updateData);
    } else {
      progressRecord = await db.Progress.create({
        userId: req.userId,
        contentId: id,
        ...updateData
      });
    }

    // Update enrollment progress
    if (enrollment) {
      await updateEnrollmentProgress(enrollment.id, content.module.courseId);
    }

    res.json({
      message: 'Progress updated successfully',
      progress: progressRecord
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
 * Helper function to update overall enrollment progress
 */
const updateEnrollmentProgress = async (enrollmentId, courseId) => {
  try {
    // Get total content count for the course
    const totalContentCount = await db.Content.count({
      include: [{
        model: db.Module,
        as: 'module',
        where: { courseId },
        required: true
      }]
    });

    if (totalContentCount === 0) return;

    // Get enrollment to find userId
    const enrollment = await db.Enrollment.findByPk(enrollmentId);
    if (!enrollment) return;

    // Get completed content count for the user
    const completedContentCount = await db.Progress.count({
      where: {
        userId: enrollment.userId,
        status: 'completed'
      },
      include: [{
        model: db.Content,
        as: 'content',
        required: true,
        include: [{
          model: db.Module,
          as: 'module',
          where: { courseId },
          required: true
        }]
      }]
    });

    const progressPercentage = Math.round((completedContentCount / totalContentCount) * 100);

    await enrollment.update({
      progress: progressPercentage,
      status: progressPercentage >= 100 ? 'completed' : 'active',
      completedAt: progressPercentage >= 100 ? new Date() : null
    });
  } catch (error) {
    console.error('Update enrollment progress error:', error);
  }
};

/**
 * Get user progress for a course
 */
const getCourseProgress = async (req, res) => {
  try {
    const { courseId } = req.params;

    // Verify course exists
    const course = await db.Course.findByPk(courseId);
    if (!course) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Course not found'
      });
    }

    // Get all content for the course
    const contents = await db.Content.findAll({
      include: [{
        model: db.Module,
        as: 'module',
        where: { courseId },
        required: true,
        attributes: ['id', 'title', 'orderIndex']
      }],
      order: [
        [{ model: db.Module, as: 'module' }, 'orderIndex', 'ASC'],
        ['orderIndex', 'ASC']
      ]
    });

    // Get user's progress for all content
    const progressRecords = await db.Progress.findAll({
      where: {
        userId: req.userId,
        contentId: { [Op.in]: contents.map(c => c.id) }
      }
    });

    const progressMap = new Map(progressRecords.map(p => [p.contentId, p]));

    // Build progress response
    const contentProgress = contents.map(content => ({
      contentId: content.id,
      title: content.title,
      type: content.type,
      moduleId: content.moduleId,
      moduleTitle: content.module.title,
      progress: progressMap.get(content.id)?.progress || 0,
      status: progressMap.get(content.id)?.status || 'not_started',
      timeSpent: progressMap.get(content.id)?.timeSpent || 0,
      lastPosition: progressMap.get(content.id)?.lastPosition,
      completedAt: progressMap.get(content.id)?.completedAt
    }));

    // Calculate overall progress
    const totalContents = contents.length;
    const completedContents = progressRecords.filter(p => p.status === 'completed').length;
    const overallProgress = totalContents > 0 ? Math.round((completedContents / totalContents) * 100) : 0;

    res.json({
      courseId,
      overallProgress,
      totalContents,
      completedContents,
      inProgressContents: progressRecords.filter(p => p.status === 'in_progress').length,
      totalTimeSpent: progressRecords.reduce((sum, p) => sum + (p.timeSpent || 0), 0),
      contentProgress
    });
  } catch (error) {
    console.error('Get course progress error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Reorder contents within a module
 */
const reorderContents = async (req, res) => {
  try {
    const { moduleId } = req.params;
    const { contentOrders } = req.body; // Array of { id, orderIndex }

    if (!contentOrders || !Array.isArray(contentOrders)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'contentOrders array is required'
      });
    }

    // Verify module exists and user has permission
    const module = await db.Module.findByPk(moduleId, {
      include: [{
        model: db.Course,
        as: 'course'
      }]
    });

    if (!module) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Module not found'
      });
    }

    const isOwner = module.course.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'You can only modify your own modules'
      });
    }

    // Update order for each content
    await Promise.all(
      contentOrders.map(({ id, orderIndex }) =>
        db.Content.update({ orderIndex }, { where: { id, moduleId } })
      )
    );

    res.json({
      message: 'Contents reordered successfully'
    });
  } catch (error) {
    console.error('Reorder contents error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Get content types
 */
const getContentTypes = async (req, res) => {
  try {
    const types = [
      { value: 'video', label: 'Video', icon: 'video', description: 'Video content (MP4, WebM, etc.)' },
      { value: 'pdf', label: 'PDF Document', icon: 'file-text', description: 'PDF documents for reading' },
      { value: 'document', label: 'Document', icon: 'file', description: 'Word, Excel, PowerPoint files' },
      { value: 'scorm', label: 'SCORM Package', icon: 'package', description: 'SCORM-compliant learning modules' },
      { value: 'h5p', label: 'H5P Content', icon: 'box', description: 'Interactive H5P content' },
      { value: 'quiz', label: 'Quiz', icon: 'clipboard-check', description: 'Assessment quiz' },
      { value: 'assignment', label: 'Assignment', icon: 'edit', description: 'Student assignment submission' },
      { value: 'url', label: 'External URL', icon: 'link', description: 'Link to external resource' },
      { value: 'text', label: 'Text/HTML', icon: 'type', description: 'Rich text or HTML content' }
    ];

    res.json({ types });
  } catch (error) {
    console.error('Get content types error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Submit student response for content
 */
const submitContentResponse = async (req, res) => {
  try {
    const { id } = req.params;
    const { fileUrl, textResponse, submittedAt } = req.body;

    // Verify content exists
    const content = await db.Content.findByPk(id, {
      include: [{
        model: db.Module,
        as: 'module'
      }]
    });

    if (!content) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Content not found'
      });
    }

    // Get enrollment for later use (if exists)
    const enrollment = await db.Enrollment.findOne({
      where: {
        userId: req.userId,
        courseId: content.module.courseId,
        status: 'active'
      }
    });

    // Any authenticated user who can view the page can submit
    // No strict enrollment check - if they see the content, they can submit

    // Check if submission already exists
    let submission = await db.ContentSubmission.findOne({
      where: {
        contentId: id,
        userId: req.userId
      }
    });

    if (submission) {
      // Update existing submission
      await submission.update({
        fileUrl,
        textResponse,
        submittedAt: submittedAt || new Date(),
        status: 'submitted'
      });
    } else {
      // Create new submission
      submission = await db.ContentSubmission.create({
        contentId: id,
        userId: req.userId,
        fileUrl,
        textResponse,
        submittedAt: submittedAt || new Date(),
        status: 'submitted'
      });
    }

    // Mark content as complete in progress
    let progressRecord = await db.Progress.findOne({
      where: {
        userId: req.userId,
        contentId: id
      }
    });

    if (progressRecord) {
      await progressRecord.update({
        progress: 100,
        status: 'completed',
        completedAt: new Date()
      });
    } else {
      await db.Progress.create({
        userId: req.userId,
        contentId: id,
        progress: 100,
        status: 'completed',
        completedAt: new Date()
      });
    }

    // Update enrollment progress only if enrolled
    if (enrollment) {
      await updateEnrollmentProgress(enrollment.id, content.module.courseId);
    }

    res.status(201).json({
      message: 'Response submitted successfully',
      submission
    });
  } catch (error) {
    console.error('Submit content response error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

/**
 * Get all submissions for content (instructor only)
 */
const getContentSubmissions = async (req, res) => {
  try {
    const { id } = req.params;

    // Verify content exists
    const content = await db.Content.findByPk(id, {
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

    // Verify user is instructor or admin
    const isInstructor = content.module.course.instructorId === req.userId;
    const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isInstructor && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Only instructors can view submissions'
      });
    }

    // Get all submissions for this content
    const submissions = await db.ContentSubmission.findAll({
      where: { contentId: id },
      include: [{
        model: db.User,
        as: 'user',
        attributes: ['id', 'firstName', 'lastName', 'email', 'avatar']
      }],
      order: [['submittedAt', 'DESC']]
    });

    res.json({
      content: {
        id: content.id,
        title: content.title,
        type: content.type
      },
      submissions,
      totalSubmissions: submissions.length
    });
  } catch (error) {
    console.error('Get content submissions error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};
/**
 * Grade a submission (mark as evaluated)
 */
const gradeSubmission = async (req, res) => {
  try {
    const { submissionId } = req.params;

    const submission = await db.ContentSubmission.findByPk(submissionId, {
      include: [{
        model: db.Content,
        as: 'content',
        include: [{
          model: db.Module,
          as: 'module',
          include: [{
            model: db.Course,
            as: 'course'
          }]
        }]
      }]
    });

    if (!submission) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Submission not found'
      });
    }

    // Check if user is instructor or admin
    const course = submission.content.module.course;
    const isInstructor = course.instructorId === req.userId;
    const isAdmin = req.user?.roles?.some(r => ['admin', 'super_admin'].includes(r.name));

    if (!isInstructor && !isAdmin) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Only instructors can grade submissions'
      });
    }

    await submission.update({
      status: 'graded',
      gradedAt: new Date(),
      gradedBy: req.userId
    });

    res.json({
      message: 'Submission marked as graded',
      submission
    });
  } catch (error) {
    console.error('Grade submission error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
};

module.exports = {
  getContents,
  getContentById,
  createContent,
  updateContent,
  deleteContent,
  uploadContentFile,
  updateProgress,
  getCourseProgress,
  reorderContents,
  getContentTypes,
  submitContentResponse,
  getContentSubmissions,
  gradeSubmission
};
