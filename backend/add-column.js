// Script to add requires_submission column to contents table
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
        logging: console.log
    }
);

async function addColumn() {
    try {
        await sequelize.authenticate();
        console.log('Database connected!');

        // Check if column exists
        const [results] = await sequelize.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'contents' AND column_name = 'requires_submission'
    `);

        if (results.length === 0) {
            console.log('Adding requires_submission column...');
            await sequelize.query(`
        ALTER TABLE contents 
        ADD COLUMN requires_submission BOOLEAN DEFAULT false
      `);
            console.log('Column added successfully!');
        } else {
            console.log('Column already exists!');
        }

        // Also check content_submissions table
        const [tableCheck] = await sequelize.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_name = 'content_submissions'
    `);

        if (tableCheck.length === 0) {
            console.log('Creating content_submissions table...');
            await sequelize.query(`
        CREATE TABLE content_submissions (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          content_id UUID NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          file_url VARCHAR(255),
          text_response TEXT,
          status VARCHAR(20) DEFAULT 'submitted',
          grade FLOAT,
          feedback TEXT,
          graded_at TIMESTAMP WITH TIME ZONE,
          graded_by UUID REFERENCES users(id) ON DELETE SET NULL,
          submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          metadata JSONB DEFAULT '{}',
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          UNIQUE(content_id, user_id)
        )
      `);
            console.log('Table created successfully!');
        } else {
            console.log('content_submissions table already exists!');
        }

        console.log('Done!');
        process.exit(0);
    } catch (error) {
        console.error('Error:', error.message);
        process.exit(1);
    }
}

addColumn();
