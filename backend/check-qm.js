const db = require('./src/models');

async function check() {
    try {
        await db.sequelize.authenticate();
        console.log('Database connected.');

        // Get table description
        const columns = await db.sequelize.getQueryInterface().describeTable('quiz_questions');
        console.log('Columns in quiz_questions:', Object.keys(columns));
        console.log('Column Details:', JSON.stringify(columns, null, 2));

        process.exit(0);
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

check();
