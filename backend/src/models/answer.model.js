module.exports = (sequelize, DataTypes) => {
  const Answer = sequelize.define('Answer', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    attemptId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'attempt_id'
    },
    questionId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'question_id'
    },
    answer: {
      type: DataTypes.JSONB
    },
    answerText: {
      type: DataTypes.TEXT,
      field: 'answer_text'
    },
    answerFiles: {
      type: DataTypes.JSONB,
      field: 'answer_files'
    },
    isCorrect: {
      type: DataTypes.BOOLEAN,
      field: 'is_correct'
    },
    points: {
      type: DataTypes.DECIMAL(10, 2)
    },
    feedback: {
      type: DataTypes.TEXT
    },
    gradedBy: {
      type: DataTypes.UUID,
      field: 'graded_by'
    },
    gradedAt: {
      type: DataTypes.DATE,
      field: 'graded_at'
    },
    timeSpent: {
      type: DataTypes.INTEGER, // in seconds
      field: 'time_spent'
    }
  }, {
    tableName: 'answers',
    timestamps: true,
    underscored: true
  });

  Answer.associate = (models) => {
    Answer.belongsTo(models.QuizAttempt, {
      foreignKey: 'attempt_id',
      as: 'attempt'
    });

    Answer.belongsTo(models.Question, {
      foreignKey: 'question_id',
      as: 'question'
    });

    Answer.belongsTo(models.User, {
      foreignKey: 'graded_by',
      as: 'grader'
    });
  };

  return Answer;
};
