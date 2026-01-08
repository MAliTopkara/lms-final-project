const { Sequelize } = require('sequelize');
const config = require('../config/database.config');

const env = process.env.NODE_ENV || 'development';
const dbConfig = config[env];

const sequelize = new Sequelize(
  dbConfig.database,
  dbConfig.username,
  dbConfig.password,
  {
    host: dbConfig.host,
    port: dbConfig.port,
    dialect: dbConfig.dialect,
    logging: dbConfig.logging,
    pool: dbConfig.pool,
    define: dbConfig.define,
    dialectOptions: dbConfig.dialectOptions
  }
);

const db = {};

// Import models
db.User = require('./user.model')(sequelize, Sequelize.DataTypes);
db.Role = require('./role.model')(sequelize, Sequelize.DataTypes);
db.Course = require('./course.model')(sequelize, Sequelize.DataTypes);
db.Module = require('./module.model')(sequelize, Sequelize.DataTypes);
db.Content = require('./content.model')(sequelize, Sequelize.DataTypes);
db.Enrollment = require('./enrollment.model')(sequelize, Sequelize.DataTypes);
db.Quiz = require('./quiz.model')(sequelize, Sequelize.DataTypes);
db.Question = require('./question.model')(sequelize, Sequelize.DataTypes);
db.QuizAttempt = require('./quiz-attempt.model')(sequelize, Sequelize.DataTypes);
db.Answer = require('./answer.model')(sequelize, Sequelize.DataTypes);
db.Category = require('./category.model')(sequelize, Sequelize.DataTypes);
db.Progress = require('./progress.model')(sequelize, Sequelize.DataTypes);
db.Grade = require('./grade.model')(sequelize, Sequelize.DataTypes);
db.Exam = require('./exam.model')(sequelize, Sequelize.DataTypes);
db.ExamAttempt = require('./exam-attempt.model')(sequelize, Sequelize.DataTypes);
db.Assignment = require('./assignment.model')(sequelize, Sequelize.DataTypes);
db.AssignmentSubmission = require('./assignment-submission.model')(sequelize, Sequelize.DataTypes);
db.ContentSubmission = require('./contentSubmission.model')(sequelize, Sequelize.DataTypes);
db.ScormProgress = require('./scorm-progress.model')(sequelize, Sequelize.DataTypes);
db.CourseTemplate = require('./course-template.model')(sequelize, Sequelize.DataTypes);
db.Rubric = require('./rubric.model')(sequelize, Sequelize.DataTypes);
db.OMRExam = require('./OMRExam.model')(sequelize, Sequelize.DataTypes);
db.OMRResult = require('./OMRResult.model')(sequelize, Sequelize.DataTypes);
db.GradebookColumn = require('./gradebook-column.model')(sequelize, Sequelize.DataTypes);
db.GradebookGrade = require('./gradebook-grade.model')(sequelize, Sequelize.DataTypes);

// Define associations
Object.keys(db).forEach((modelName) => {
  if (db[modelName].associate) {
    db[modelName].associate(db);
  }
});

db.sequelize = sequelize;
db.Sequelize = Sequelize;

module.exports = db;
