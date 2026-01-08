const db = require('../models');
const { Op } = require('sequelize');

/**
 * Get gradebook for a course
 * Returns all enrolled students with custom columns and grades
 */
const getCourseGradebook = async (req, res) => {
    try {
        const { courseId } = req.params;

        // Verify course exists
        const course = await db.Course.findByPk(courseId);
        if (!course) {
            return res.status(404).json({ error: 'Course not found' });
        }

        // Check if user is instructor or admin
        const isInstructor = course.instructorId === req.userId;
        const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));
        if (!isInstructor && !isAdmin) {
            return res.status(403).json({ error: 'Access denied' });
        }

        // Get enrolled students
        const enrollments = await db.Enrollment.findAll({
            where: { courseId, status: { [Op.ne]: 'dropped' } },
            include: [{
                model: db.User,
                as: 'user',
                attributes: ['id', 'firstName', 'lastName', 'email', 'avatar']
            }],
            order: [[{ model: db.User, as: 'user' }, 'lastName', 'ASC']]
        });

        // Get custom columns for this course
        const columns = await db.GradebookColumn.findAll({
            where: { courseId },
            order: [['orderIndex', 'ASC']]
        });

        // Get all grades for this course's columns
        const columnIds = columns.map(c => c.id);
        const grades = columnIds.length > 0 ? await db.GradebookGrade.findAll({
            where: { columnId: { [Op.in]: columnIds } }
        }) : [];

        // Build grade lookup map: studentId -> columnId -> grade
        const gradeMap = {};
        grades.forEach(g => {
            if (!gradeMap[g.studentId]) gradeMap[g.studentId] = {};
            gradeMap[g.studentId][g.columnId] = g;
        });

        // Calculate total weights
        const totalWeight = columns.reduce((sum, col) => sum + parseFloat(col.weight || 0), 0);

        // Format response
        const students = enrollments.map(e => {
            const student = e.user;
            const studentGrades = {};
            let weightedSum = 0;
            let weightTotal = 0;

            columns.forEach(col => {
                const grade = gradeMap[student.id]?.[col.id];
                const score = grade ? parseFloat(grade.score) : null;
                studentGrades[col.id] = {
                    score,
                    maxScore: parseFloat(col.maxScore),
                    percentage: score !== null ? (score / parseFloat(col.maxScore)) * 100 : null
                };

                // Calculate weighted average
                if (score !== null) {
                    const percentage = (score / parseFloat(col.maxScore)) * 100;
                    const weight = parseFloat(col.weight);
                    weightedSum += (percentage * weight) / 100;
                    weightTotal += weight;
                }
            });

            // Calculate overall weighted average
            const weightedAverage = weightTotal > 0 ? (weightedSum / weightTotal) * 100 : null;

            return {
                id: student.id,
                firstName: student.firstName,
                lastName: student.lastName,
                email: student.email,
                avatar: student.avatar,
                enrolledAt: e.createdAt,
                grades: studentGrades,
                weightedAverage: weightedAverage !== null ? Math.round(weightedAverage * 100) / 100 : null
            };
        });

        res.json({
            course: {
                id: course.id,
                title: course.title
            },
            columns: columns.map(c => ({
                id: c.id,
                name: c.name,
                weight: parseFloat(c.weight),
                maxScore: parseFloat(c.maxScore),
                orderIndex: c.orderIndex
            })),
            students,
            totalWeight: Math.round(totalWeight * 100) / 100
        });
    } catch (error) {
        console.error('Get course gradebook error:', error);
        res.status(500).json({ error: 'Internal Server Error', message: error.message });
    }
};

/**
 * Add a new column to the gradebook
 */
const addColumn = async (req, res) => {
    try {
        const { courseId } = req.params;
        const { name, weight, maxScore = 100 } = req.body;

        if (!name || weight === undefined) {
            return res.status(400).json({ error: 'Name and weight are required' });
        }

        // Verify course and permission
        const course = await db.Course.findByPk(courseId);
        if (!course) {
            return res.status(404).json({ error: 'Course not found' });
        }

        const isInstructor = course.instructorId === req.userId;
        const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));
        if (!isInstructor && !isAdmin) {
            return res.status(403).json({ error: 'Access denied' });
        }

        // Get max order index
        const maxOrder = await db.GradebookColumn.max('orderIndex', { where: { courseId } }) || 0;

        const column = await db.GradebookColumn.create({
            courseId,
            name,
            weight: parseFloat(weight),
            maxScore: parseFloat(maxScore),
            orderIndex: maxOrder + 1,
            createdBy: req.userId
        });

        res.status(201).json({
            message: 'Column added successfully',
            column: {
                id: column.id,
                name: column.name,
                weight: parseFloat(column.weight),
                maxScore: parseFloat(column.maxScore),
                orderIndex: column.orderIndex
            }
        });
    } catch (error) {
        console.error('Add column error:', error);
        res.status(500).json({ error: 'Internal Server Error', message: error.message });
    }
};

/**
 * Update a column
 */
const updateColumn = async (req, res) => {
    try {
        const { columnId } = req.params;
        const { name, weight, maxScore } = req.body;

        const column = await db.GradebookColumn.findByPk(columnId, {
            include: [{ model: db.Course, as: 'course' }]
        });

        if (!column) {
            return res.status(404).json({ error: 'Column not found' });
        }

        // Check permission
        const isInstructor = column.course.instructorId === req.userId;
        const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));
        if (!isInstructor && !isAdmin) {
            return res.status(403).json({ error: 'Access denied' });
        }

        await column.update({
            name: name !== undefined ? name : column.name,
            weight: weight !== undefined ? parseFloat(weight) : column.weight,
            maxScore: maxScore !== undefined ? parseFloat(maxScore) : column.maxScore
        });

        res.json({
            message: 'Column updated successfully',
            column: {
                id: column.id,
                name: column.name,
                weight: parseFloat(column.weight),
                maxScore: parseFloat(column.maxScore)
            }
        });
    } catch (error) {
        console.error('Update column error:', error);
        res.status(500).json({ error: 'Internal Server Error', message: error.message });
    }
};

/**
 * Delete a column
 */
const deleteColumn = async (req, res) => {
    try {
        const { columnId } = req.params;

        const column = await db.GradebookColumn.findByPk(columnId, {
            include: [{ model: db.Course, as: 'course' }]
        });

        if (!column) {
            return res.status(404).json({ error: 'Column not found' });
        }

        // Check permission
        const isInstructor = column.course.instructorId === req.userId;
        const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));
        if (!isInstructor && !isAdmin) {
            return res.status(403).json({ error: 'Access denied' });
        }

        await column.destroy();

        res.json({ message: 'Column deleted successfully' });
    } catch (error) {
        console.error('Delete column error:', error);
        res.status(500).json({ error: 'Internal Server Error', message: error.message });
    }
};

/**
 * Update a grade for a student
 */
const updateGrade = async (req, res) => {
    try {
        const { columnId, studentId } = req.params;
        const { score } = req.body;

        const column = await db.GradebookColumn.findByPk(columnId, {
            include: [{ model: db.Course, as: 'course' }]
        });

        if (!column) {
            return res.status(404).json({ error: 'Column not found' });
        }

        // Check permission
        const isInstructor = column.course.instructorId === req.userId;
        const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));
        if (!isInstructor && !isAdmin) {
            return res.status(403).json({ error: 'Access denied' });
        }

        // Upsert grade
        const [grade, created] = await db.GradebookGrade.findOrCreate({
            where: { columnId, studentId },
            defaults: {
                score: score !== null && score !== '' ? parseFloat(score) : null,
                gradedBy: req.userId,
                gradedAt: new Date()
            }
        });

        if (!created) {
            await grade.update({
                score: score !== null && score !== '' ? parseFloat(score) : null,
                gradedBy: req.userId,
                gradedAt: new Date()
            });
        }

        res.json({
            message: 'Grade updated successfully',
            grade: {
                id: grade.id,
                columnId: grade.columnId,
                studentId: grade.studentId,
                score: grade.score !== null ? parseFloat(grade.score) : null
            }
        });
    } catch (error) {
        console.error('Update grade error:', error);
        res.status(500).json({ error: 'Internal Server Error', message: error.message });
    }
};

/**
 * Export gradebook as CSV
 */
const exportGradebook = async (req, res) => {
    try {
        const { courseId } = req.params;

        // Get course info
        const course = await db.Course.findByPk(courseId);
        if (!course) {
            return res.status(404).json({ error: 'Course not found' });
        }

        // Check permission
        const isInstructor = course.instructorId === req.userId;
        const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r.name));
        if (!isInstructor && !isAdmin) {
            return res.status(403).json({ error: 'Access denied' });
        }

        // Get columns
        const columns = await db.GradebookColumn.findAll({
            where: { courseId },
            order: [['orderIndex', 'ASC']]
        });

        // Get enrolled students
        const enrollments = await db.Enrollment.findAll({
            where: { courseId, status: { [Op.ne]: 'dropped' } },
            include: [{
                model: db.User,
                as: 'user',
                attributes: ['id', 'firstName', 'lastName', 'email']
            }],
            order: [[{ model: db.User, as: 'user' }, 'lastName', 'ASC']]
        });

        // Get grades
        const columnIds = columns.map(c => c.id);
        const grades = columnIds.length > 0 ? await db.GradebookGrade.findAll({
            where: { columnId: { [Op.in]: columnIds } }
        }) : [];

        // Build grade map
        const gradeMap = {};
        grades.forEach(g => {
            if (!gradeMap[g.studentId]) gradeMap[g.studentId] = {};
            gradeMap[g.studentId][g.columnId] = g.score;
        });

        // CSV helper
        const escapeCSV = (value) => {
            if (value === null || value === undefined) return '';
            const str = String(value);
            if (str.includes(',') || str.includes('"') || str.includes('\n')) {
                return `"${str.replace(/"/g, '""')}"`;
            }
            return str;
        };

        // Build CSV
        const headers = ['Student Name', 'Email', ...columns.map(c => `${c.name} (${c.weight}%)`), 'Weighted Average'];
        const rows = enrollments.map(e => {
            const student = e.user;
            let weightedSum = 0;
            let weightTotal = 0;

            const scores = columns.map(col => {
                const score = gradeMap[student.id]?.[col.id];
                if (score !== null && score !== undefined) {
                    const percentage = (parseFloat(score) / parseFloat(col.maxScore)) * 100;
                    weightedSum += (percentage * parseFloat(col.weight)) / 100;
                    weightTotal += parseFloat(col.weight);
                }
                return score !== null && score !== undefined ? score : '';
            });

            const weightedAverage = weightTotal > 0 ? (weightedSum / weightTotal) * 100 : '';

            return [
                `${student.firstName} ${student.lastName}`,
                student.email,
                ...scores,
                weightedAverage !== '' ? Math.round(weightedAverage * 100) / 100 : ''
            ];
        });

        const csv = [
            headers.map(escapeCSV).join(','),
            ...rows.map(row => row.map(escapeCSV).join(','))
        ].join('\n');

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="gradebook-${courseId}.csv"`);
        res.send(csv);
    } catch (error) {
        console.error('Export gradebook error:', error);
        res.status(500).json({ error: 'Internal Server Error', message: error.message });
    }
};

/**
 * Get student's own grades for a course (Student view - read-only)
 */
const getStudentGrades = async (req, res) => {
    try {
        const { courseId } = req.params;
        const studentId = req.userId;

        // Verify student is enrolled
        const enrollment = await db.Enrollment.findOne({
            where: { courseId, userId: studentId, status: { [Op.ne]: 'dropped' } }
        });

        if (!enrollment) {
            return res.status(403).json({ error: 'You are not enrolled in this course' });
        }

        // Get course info
        const course = await db.Course.findByPk(courseId, {
            attributes: ['id', 'title'],
            include: [{
                model: db.User,
                as: 'instructor',
                attributes: ['id', 'firstName', 'lastName']
            }]
        });

        if (!course) {
            return res.status(404).json({ error: 'Course not found' });
        }

        // Get columns for this course
        const columns = await db.GradebookColumn.findAll({
            where: { courseId },
            order: [['orderIndex', 'ASC']]
        });

        // Get student's grades
        const columnIds = columns.map(c => c.id);
        const grades = columnIds.length > 0 ? await db.GradebookGrade.findAll({
            where: { columnId: { [Op.in]: columnIds }, studentId }
        }) : [];

        // Build grade map
        const gradeMap = {};
        grades.forEach(g => {
            gradeMap[g.columnId] = g;
        });

        // Calculate total weights
        const totalWeight = columns.reduce((sum, col) => sum + parseFloat(col.weight || 0), 0);

        // Format grades with weighted average
        let weightedSum = 0;
        let weightTotal = 0;

        const gradesList = columns.map(col => {
            const grade = gradeMap[col.id];
            const score = grade ? parseFloat(grade.score) : null;
            const maxScore = parseFloat(col.maxScore);
            const percentage = score !== null ? (score / maxScore) * 100 : null;

            // Calculate weighted sum
            if (score !== null) {
                const weight = parseFloat(col.weight);
                weightedSum += (percentage * weight) / 100;
                weightTotal += weight;
            }

            return {
                columnId: col.id,
                name: col.name,
                weight: parseFloat(col.weight),
                maxScore,
                score,
                percentage: percentage !== null ? Math.round(percentage * 100) / 100 : null
            };
        });

        const weightedAverage = weightTotal > 0 ? (weightedSum / weightTotal) * 100 : null;

        res.json({
            course: {
                id: course.id,
                title: course.title,
                instructor: course.instructor ? `${course.instructor.firstName} ${course.instructor.lastName}` : null
            },
            grades: gradesList,
            summary: {
                totalWeight,
                weightedAverage: weightedAverage !== null ? Math.round(weightedAverage * 100) / 100 : null
            }
        });
    } catch (error) {
        console.error('Get student grades error:', error);
        res.status(500).json({ error: 'Internal Server Error', message: error.message });
    }
};

module.exports = {
    getCourseGradebook,
    addColumn,
    updateColumn,
    deleteColumn,
    updateGrade,
    exportGradebook,
    getStudentGrades
};
