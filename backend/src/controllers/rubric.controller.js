const db = require('../models');
const { Op } = require('sequelize');

/**
 * Get all rubrics (own + public)
 */
const getAllRubrics = async (req, res) => {
    try {
        const { courseId, search } = req.query;

        const where = {
            [Op.or]: [
                { isPublic: true },
                { createdBy: req.userId }
            ]
        };

        if (courseId) {
            where.courseId = courseId;
        }

        if (search) {
            where.name = { [Op.iLike]: `%${search}%` };
        }

        const rubrics = await db.Rubric.findAll({
            where,
            include: [
                {
                    model: db.User,
                    as: 'creator',
                    attributes: ['id', 'firstName', 'lastName']
                }
            ],
            order: [['createdAt', 'DESC']]
        });

        res.json({ rubrics });
    } catch (error) {
        console.error('Get rubrics error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * Get rubric by ID
 */
const getRubricById = async (req, res) => {
    try {
        const { id } = req.params;

        const rubric = await db.Rubric.findByPk(id, {
            include: [
                {
                    model: db.User,
                    as: 'creator',
                    attributes: ['id', 'firstName', 'lastName']
                }
            ]
        });

        if (!rubric) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Rubric not found'
            });
        }

        // Check access
        if (!rubric.isPublic && rubric.createdBy !== req.userId) {
            return res.status(403).json({
                error: 'Forbidden',
                message: 'You do not have access to this rubric'
            });
        }

        res.json({ rubric });
    } catch (error) {
        console.error('Get rubric error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * Create rubric
 */
const createRubric = async (req, res) => {
    try {
        const { name, description, courseId, criteria, maxScore, isPublic } = req.body;

        if (!name || !criteria || !Array.isArray(criteria)) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'name and criteria array are required'
            });
        }

        // Validate criteria weights sum to 100
        const totalWeight = criteria.reduce((sum, c) => sum + (c.weight || 0), 0);
        if (totalWeight !== 100) {
            return res.status(400).json({
                error: 'Bad Request',
                message: `Criteria weights must sum to 100, current total: ${totalWeight}`
            });
        }

        const rubric = await db.Rubric.create({
            name,
            description,
            courseId,
            criteria,
            maxScore: maxScore || 100,
            isPublic: isPublic || false,
            createdBy: req.userId
        });

        res.status(201).json({
            message: 'Rubric created successfully',
            rubric
        });
    } catch (error) {
        console.error('Create rubric error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * Update rubric
 */
const updateRubric = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, description, criteria, maxScore, isPublic } = req.body;

        const rubric = await db.Rubric.findByPk(id);

        if (!rubric) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Rubric not found'
            });
        }

        // Check ownership
        if (rubric.createdBy !== req.userId && !req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name))) {
            return res.status(403).json({
                error: 'Forbidden',
                message: 'You can only update your own rubrics'
            });
        }

        // Validate criteria weights if provided
        if (criteria && Array.isArray(criteria)) {
            const totalWeight = criteria.reduce((sum, c) => sum + (c.weight || 0), 0);
            if (totalWeight !== 100) {
                return res.status(400).json({
                    error: 'Bad Request',
                    message: `Criteria weights must sum to 100, current total: ${totalWeight}`
                });
            }
        }

        await rubric.update({
            name: name || rubric.name,
            description: description !== undefined ? description : rubric.description,
            criteria: criteria || rubric.criteria,
            maxScore: maxScore || rubric.maxScore,
            isPublic: isPublic !== undefined ? isPublic : rubric.isPublic
        });

        res.json({
            message: 'Rubric updated successfully',
            rubric
        });
    } catch (error) {
        console.error('Update rubric error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * Delete rubric
 */
const deleteRubric = async (req, res) => {
    try {
        const { id } = req.params;

        const rubric = await db.Rubric.findByPk(id);

        if (!rubric) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Rubric not found'
            });
        }

        // Check ownership
        if (rubric.createdBy !== req.userId && !req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name))) {
            return res.status(403).json({
                error: 'Forbidden',
                message: 'You can only delete your own rubrics'
            });
        }

        await rubric.destroy();

        res.json({
            message: 'Rubric deleted successfully'
        });
    } catch (error) {
        console.error('Delete rubric error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

/**
 * Apply rubric to grade a submission
 * Calculates weighted score based on criteria evaluations
 */
const applyRubric = async (req, res) => {
    try {
        const { id } = req.params;
        const { submissionId, submissionType, evaluations, feedback } = req.body;

        // evaluations: [{ criterionId: "...", selectedLevel: 3, comment: "..." }]

        const rubric = await db.Rubric.findByPk(id);

        if (!rubric) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Rubric not found'
            });
        }

        if (!evaluations || !Array.isArray(evaluations)) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'evaluations array is required'
            });
        }

        // Calculate weighted score
        let totalScore = 0;
        const criteriaResults = [];

        for (const criterion of rubric.criteria) {
            const evaluation = evaluations.find(e => e.criterionId === criterion.id);

            if (evaluation) {
                const level = criterion.levels.find(l => l.score === evaluation.selectedLevel);
                const maxLevelScore = Math.max(...criterion.levels.map(l => l.score));

                // Calculate weighted score for this criterion
                const criterionScore = (evaluation.selectedLevel / maxLevelScore) * criterion.weight;
                totalScore += criterionScore;

                criteriaResults.push({
                    criterionId: criterion.id,
                    criterionName: criterion.name,
                    selectedLevel: evaluation.selectedLevel,
                    levelLabel: level?.label || 'Unknown',
                    weight: criterion.weight,
                    weightedScore: criterionScore,
                    comment: evaluation.comment
                });
            }
        }

        // Convert percentage to actual score
        const finalScore = (totalScore / 100) * rubric.maxScore;

        // Create or update grade record
        const gradeData = {
            score: finalScore,
            maxScore: rubric.maxScore,
            percentage: totalScore,
            feedback,
            gradedBy: req.userId,
            gradedAt: new Date(),
            metadata: {
                rubricId: id,
                rubricName: rubric.name,
                criteriaResults
            }
        };

        // Update the appropriate submission based on type
        if (submissionType === 'assignment' && submissionId) {
            await db.AssignmentSubmission.update(
                {
                    grade: finalScore,
                    feedback,
                    status: 'graded',
                    gradedBy: req.userId,
                    gradedAt: new Date()
                },
                { where: { id: submissionId } }
            );
        }

        // Increment rubric usage
        await rubric.increment('usageCount');

        res.json({
            message: 'Rubric applied successfully',
            grading: {
                totalPercentage: totalScore,
                finalScore,
                maxScore: rubric.maxScore,
                criteriaResults
            }
        });
    } catch (error) {
        console.error('Apply rubric error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
};

module.exports = {
    getAllRubrics,
    getRubricById,
    createRubric,
    updateRubric,
    deleteRubric,
    applyRubric
};
