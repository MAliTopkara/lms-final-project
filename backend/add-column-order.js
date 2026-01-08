const db = require('./src/models');

async function addColumn() {
    try {
        await db.sequelize.authenticate();
        console.log('Database connected.');

        const queryInterface = db.sequelize.getQueryInterface();

        // Check if column exists first
        const tableInfo = await queryInterface.describeTable('quiz_questions');
        if (tableInfo.order_index) {
            console.log('Column order_index already exists.');
        } else {
            console.log('Adding order_index column...');
            await queryInterface.addColumn('quiz_questions', 'order_index', {
                type: db.Sequelize.INTEGER,
                defaultValue: 0,
                allowNull: false
            });
            console.log('Column added successfully.');
        }

        process.exit(0);
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

addColumn();
