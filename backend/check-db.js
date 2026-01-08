// Check content URLs in database
const { Sequelize } = require('sequelize');
require('dotenv').config();

const sequelize = new Sequelize(
    process.env.DB_NAME || 'lms_db',
    process.env.DB_USER || 'postgres',
    process.env.DB_PASSWORD || 'postgres',
    {
        host: process.env.DB_HOST || 'localhost',
        port: process.env.DB_PORT || 5432,
        dialect: 'postgres',
        logging: false
    }
);

async function checkUrls() {
    try {
        await sequelize.authenticate();
        console.log('Connected!\n');

        const [results] = await sequelize.query(`
      SELECT title, type, url, requires_submission 
      FROM contents 
      ORDER BY created_at DESC 
      LIMIT 5
    `);

        console.log('Latest 5 contents with URLs:');
        results.forEach((r, i) => {
            console.log(`${i + 1}. "${r.title}" (${r.type})`);
            console.log(`   URL: ${r.url || 'NULL/EMPTY'}`);
            console.log(`   requires_submission: ${r.requires_submission}`);
            console.log('');
        });

        process.exit(0);
    } catch (error) {
        console.error('Error:', error.message);
        process.exit(1);
    }
}

checkUrls();
