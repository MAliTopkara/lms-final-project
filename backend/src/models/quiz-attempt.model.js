module.exports = (sequelize, DataTypes) => {
  const QuizAttempt = sequelize.define('QuizAttempt', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    quizId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'quiz_id'
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'user_id'
    },
    attemptNumber: {
      type: DataTypes.INTEGER,
      defaultValue: 1,
      field: 'attempt_number'
    },
    startedAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      field: 'started_at'
    },
    submittedAt: {
      type: DataTypes.DATE,
      field: 'submitted_at'
    },
    timeSpent: {
      type: DataTypes.INTEGER, // in seconds
      field: 'time_spent'
    },
    status: {
      type: DataTypes.ENUM('in_progress', 'submitted', 'graded', 'abandoned'),
      defaultValue: 'in_progress'
    },
    score: {
      type: DataTypes.DECIMAL(10, 2),
      defaultValue: 0
    },
    maxScore: {
      type: DataTypes.DECIMAL(10, 2),
      field: 'max_score'
    },
    percentage: {
      type: DataTypes.DECIMAL(5, 2),
      defaultValue: 0
    },
    passed: {
      type: DataTypes.BOOLEAN
    },
    ipAddress: {
      type: DataTypes.STRING,
      field: 'ip_address'
    },
    userAgent: {
      type: DataTypes.TEXT,
      field: 'user_agent'
    },
    sebData: {
      type: DataTypes.JSONB,
      field: 'seb_data'
    },
    proctoringData: {
      type: DataTypes.JSONB,
      field: 'proctoring_data'
    },
    flaggedEvents: {
      type: DataTypes.JSONB,
      defaultValue: [],
      field: 'flagged_events'
    }
  }, {
    tableName: 'quiz_attempts',
    timestamps: true,
    underscored: true
  });

  QuizAttempt.associate = (models) => {
    QuizAttempt.belongsTo(models.Quiz, {
      foreignKey: 'quiz_id',
      as: 'quiz'
    });

    QuizAttempt.belongsTo(models.User, {
      foreignKey: 'user_id',
      as: 'user'
    });

    QuizAttempt.hasMany(models.Answer, {
      foreignKey: 'attempt_id',
      as: 'answers'
    });
  };

  return QuizAttempt;
};
