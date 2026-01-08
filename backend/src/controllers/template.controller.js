const db = require('../models');
const { Op } = require('sequelize');

/**
 * Get all templates (public + own)
 */
const getAllTemplates = async (req, res) => {
    try {
        const { search, category, isPublic } = req.query;

        const where = {
            [Op.or]: [
                { isPublic: true },
                { createdBy: req.userId }
            ]
        };

        if (search) {
            where.name = { [Op.iLike]: `%${search}%` };
        }

        if (category) {
            where.category = category;
        }

        if (isPublic !== undefined) {
            where.isPublic = isPublic === 'true';
        }

        const templates = await db.CourseTemplate.findAll({
            where,
            include: [
                {
                    model: db.User,
                    as: 'creator',
                    attributes: ['id', 'firstName', 'lastName', 'avatar']
                }
            ],
            order: [['usageCount', 'DESC'], ['createdAt', 'DESC']]
        });

        res.json({ templates });
    } catch (error) {
        console.error('Get templates error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * Get template by ID
 */
const getTemplateById = async (req, res) => {
    try {
        const { id } = req.params;

        const template = await db.CourseTemplate.findByPk(id, {
            include: [
                {
                    model: db.User,
                    as: 'creator',
                    attributes: ['id', 'firstName', 'lastName', 'avatar']
                }
            ]
        });

        if (!template) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Template not found'
            });
        }

        // Check access - public or owner
        if (!template.isPublic && template.createdBy !== req.userId) {
            return res.status(403).json({
                error: 'Forbidden',
                message: 'You do not have access to this template'
            });
        }

        res.json({ template });
    } catch (error) {
        console.error('Get template error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * Create a new template (from scratch or export from course)
 */
const createTemplate = async (req, res) => {
    try {
        const { name, description, category, thumbnail, structure, isPublic, tags, courseId, level } = req.body;

        let templateStructure = structure || { modules: [] };

        // If courseId is provided, export that course as a template
        if (courseId) {
            const course = await db.Course.findByPk(courseId, {
                include: [
                    {
                        model: db.Module,
                        as: 'modules',
                        include: [{ model: db.Content, as: 'contents' }]
                    }
                ]
            });

            if (!course) {
                return res.status(404).json({
                    error: 'Not Found',
                    message: 'Course not found'
                });
            }

            // Check ownership
            if (course.instructorId !== req.userId && !req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name))) {
                return res.status(403).json({
                    error: 'Forbidden',
                    message: 'You can only export your own courses as templates'
                });
            }

            // Convert course to template structure
            templateStructure = {
                modules: (course.modules || []).map(m => ({
                    title: m.title,
                    description: m.description,
                    orderIndex: m.orderIndex,
                    contents: (m.contents || []).map(c => ({
                        title: c.title,
                        description: c.description,
                        type: c.type,
                        orderIndex: c.orderIndex,
                        duration: c.duration,
                        requiresSubmission: c.requiresSubmission
                        // Note: URLs/files are NOT copied - template just stores structure
                    }))
                }))
            };
        }

        const template = await db.CourseTemplate.create({
            name,
            description,
            category,
            thumbnail,
            structure: templateStructure,
            level: level || 'beginner',
            isPublic: isPublic || false,
            createdBy: req.userId,
            tags: tags || []
        });

        res.status(201).json({
            message: 'Template created successfully',
            template
        });
    } catch (error) {
        console.error('Create template error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * Create a course from template
 */
const createCourseFromTemplate = async (req, res) => {
    const transaction = await db.sequelize.transaction();

    try {
        const { id } = req.params;
        const { title, slug } = req.body;

        const template = await db.CourseTemplate.findByPk(id);

        if (!template) {
            await transaction.rollback();
            return res.status(404).json({
                error: 'Not Found',
                message: 'Template not found'
            });
        }

        // Check access
        if (!template.isPublic && template.createdBy !== req.userId) {
            await transaction.rollback();
            return res.status(403).json({
                error: 'Forbidden',
                message: 'You do not have access to this template'
            });
        }

        // Generate unique slug
        const timestamp = Date.now();
        const courseSlug = slug || `course-from-template-${timestamp}`;
        const courseTitle = title || `New Course from ${template.name}`;

        // Create course
        const course = await db.Course.create({
            title: courseTitle,
            slug: courseSlug,
            description: template.description,
            thumbnail: template.thumbnail,
            instructorId: req.userId,
            level: template.level,
            isPublished: false,
            isFree: true,
            tags: template.tags
        }, { transaction });

        // Create modules and contents from template structure
        const structure = template.structure || { modules: [] };

        for (const moduleTemplate of structure.modules || []) {
            const module = await db.Module.create({
                courseId: course.id,
                title: moduleTemplate.title,
                description: moduleTemplate.description,
                orderIndex: moduleTemplate.orderIndex || 0,
                isPublished: false
            }, { transaction });

            for (const contentTemplate of moduleTemplate.contents || []) {
                await db.Content.create({
                    moduleId: module.id,
                    title: contentTemplate.title,
                    description: contentTemplate.description,
                    type: contentTemplate.type || 'text',
                    orderIndex: contentTemplate.orderIndex || 0,
                    duration: contentTemplate.duration || 0,
                    requiresSubmission: contentTemplate.requiresSubmission || false,
                    isPublished: false
                }, { transaction });
            }
        }

        // Increment usage count
        await template.update({ usageCount: template.usageCount + 1 }, { transaction });

        await transaction.commit();

        // Fetch created course with modules
        const createdCourse = await db.Course.findByPk(course.id, {
            include: [
                {
                    model: db.Module,
                    as: 'modules',
                    include: [{ model: db.Content, as: 'contents' }]
                }
            ]
        });

        res.status(201).json({
            message: 'Course created from template successfully',
            course: createdCourse
        });
    } catch (error) {
        await transaction.rollback();
        console.error('Create course from template error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * Update template
 */
const updateTemplate = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, description, category, thumbnail, structure, isPublic, tags, level } = req.body;

        const template = await db.CourseTemplate.findByPk(id);

        if (!template) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Template not found'
            });
        }

        // Check ownership
        if (template.createdBy !== req.userId && !req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name))) {
            return res.status(403).json({
                error: 'Forbidden',
                message: 'You can only update your own templates'
            });
        }

        await template.update({
            name: name || template.name,
            description: description !== undefined ? description : template.description,
            category: category || template.category,
            thumbnail: thumbnail || template.thumbnail,
            structure: structure || template.structure,
            level: level || template.level,
            isPublic: isPublic !== undefined ? isPublic : template.isPublic,
            tags: tags || template.tags
        });

        res.json({
            message: 'Template updated successfully',
            template
        });
    } catch (error) {
        console.error('Update template error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * Delete template
 */
const deleteTemplate = async (req, res) => {
    try {
        const { id } = req.params;

        const template = await db.CourseTemplate.findByPk(id);

        if (!template) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Template not found'
            });
        }

        // Check ownership
        if (template.createdBy !== req.userId && !req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name))) {
            return res.status(403).json({
                error: 'Forbidden',
                message: 'You can only delete your own templates'
            });
        }

        await template.destroy();

        res.json({
            message: 'Template deleted successfully'
        });
    } catch (error) {
        console.error('Delete template error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

module.exports = {
    getAllTemplates,
    getTemplateById,
    createTemplate,
    createCourseFromTemplate,
    updateTemplate,
    deleteTemplate
};
