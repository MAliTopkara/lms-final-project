// Script to initialize OMR tables
const db = require('./src/models');

async function initOMRTables() {
    try {
        console.log('Dropping existing OMR tables...');
        await db.sequelize.query('DROP TABLE IF EXISTS omr_results CASCADE;');
        await db.sequelize.query('DROP TABLE IF EXISTS omr_exams CASCADE;');

        console.log('Running database sync...');
        await db.sequelize.sync({ alter: true });

        console.log('✓ Database synced! OMR tables created successfully.');

        // Verify tables exist
        const [tables] = await db.sequelize.query(
            "SELECT table_name FROM information_schema.tables WHERE table_name LIKE 'omr_%'"
        );
        console.log('OMR tables:', tables.map(t => t.table_name));

        process.exit(0);
    } catch (error) {
        console.error('Error:', error.message);
        process.exit(1);
    }
}

initOMRTables();
