// Fix for passed values in exam_attempts
// Recalculates ALL passed values using exam's passing_score
require('dotenv').config();
const db = require('./src/models');

async function fix() {
    try {
        // Recalculate passed for ALL completed attempts using exam's passing score
        const [results] = await db.sequelize.query(`
            UPDATE exam_attempts ea
            SET passed = (ea.percentage >= COALESCE(e.passing_score, 60))
            FROM exams e
            WHERE ea.exam_id = e.id
              AND ea.status IN ('submitted', 'graded', 'completed')
        `);

        console.log('✅ Fixed! All passed values recalculated based on exam passing scores.');
    } catch (err) {
        console.error('❌ Error:', err.message);
    } finally {
        await db.sequelize.close();
    }
}

fix();
