module.exports = (sequelize, DataTypes) => {
  const Quiz = sequelize.define('Quiz', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    courseId: {
      type: DataTypes.UUID,
      field: 'course_id'
    },
    moduleId: {
      type: DataTypes.UUID,
      field: 'module_id'
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false
    },
    description: {
      type: DataTypes.TEXT
    },
    instructions: {
      type: DataTypes.TEXT
    },
    timeLimit: {
      type: DataTypes.INTEGER, // in minutes
      field: 'time_limit'
    },
    passingScore: {
      type: DataTypes.INTEGER,
      defaultValue: 70,
      field: 'passing_score'
    },
    maxAttempts: {
      type: DataTypes.INTEGER,
      defaultValue: 1,
      field: 'max_attempts'
    },
    shuffleQuestions: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'shuffle_questions'
    },
    shuffleAnswers: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'shuffle_answers'
    },
    showCorrectAnswers: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      field: 'show_correct_answers'
    },
    showCorrectAnswersAfter: {
      type: DataTypes.ENUM('immediately', 'after_due', 'never'),
      defaultValue: 'immediately',
      field: 'show_correct_answers_after'
    },
    allowReview: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      field: 'allow_review'
    },
    isPublished: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'is_published'
    },
    availableFrom: {
      type: DataTypes.DATE,
      field: 'available_from'
    },
    dueDate: {
      type: DataTypes.DATE,
      field: 'due_date'
    },
    requireSEB: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'require_seb'
    },
    sebKeys: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      field: 'seb_keys'
    },
    proctoring: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    },
    proctoringSettings: {
      type: DataTypes.JSONB,
      defaultValue: {},
      field: 'proctoring_settings'
    }
  }, {
    tableName: 'quizzes',
    timestamps: true,
    underscored: true
  });

  Quiz.associate = (models) => {
    // Quiz -> Course
    Quiz.belongsTo(models.Course, {
      foreignKey: 'course_id',
      as: 'course'
    });

    // Quiz -> Module
    Quiz.belongsTo(models.Module, {
      foreignKey: 'module_id',
      as: 'module'
    });

    // Quiz -> Question (Many-to-Many)
    Quiz.belongsToMany(models.Question, {
      through: 'quiz_questions',
      foreignKey: 'quiz_id',
      otherKey: 'question_id',
      as: 'questions'
    });

    // Quiz -> QuizAttempt
    Quiz.hasMany(models.QuizAttempt, {
      foreignKey: 'quiz_id',
      as: 'attempts'
    });
  };

  return Quiz;
};
