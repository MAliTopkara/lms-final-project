module.exports = (sequelize, DataTypes) => {
  const Exam = sequelize.define('Exam', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    courseId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'course_id'
    },
    quizId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'quiz_id'
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false
    },
    description: {
      type: DataTypes.TEXT
    },
    type: {
      type: DataTypes.ENUM('midterm', 'final', 'quiz', 'practice'),
      defaultValue: 'quiz'
    },
    // Duration in minutes (alias for timeLimit for compatibility)
    duration: {
      type: DataTypes.INTEGER,
      field: 'duration'
    },
    startTime: {
      type: DataTypes.DATE,
      field: 'start_time'
    },
    endTime: {
      type: DataTypes.DATE,
      field: 'end_time'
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
    requireSEB: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'require_seb'
    },
    // SEB configuration key
    configKey: {
      type: DataTypes.STRING,
      field: 'config_key'
    },
    // Allowed browser keys for SEB
    allowedBrowserKeys: {
      type: DataTypes.JSONB,
      defaultValue: [],
      field: 'allowed_browser_keys'
    },
    // SEB config URL
    sebConfigUrl: {
      type: DataTypes.STRING,
      field: 'seb_config_url'
    },
    // Proctoring enabled
    enableProctoring: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'enable_proctoring'
    },
    proctoringSettings: {
      type: DataTypes.JSONB,
      defaultValue: {},
      field: 'proctoring_settings'
    },
    // Lockdown settings
    enableLockdown: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'enable_lockdown'
    },
    disableCopyPaste: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      field: 'disable_copy_paste'
    },
    disableRightClick: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      field: 'disable_right_click'
    },
    preventScreenCapture: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      field: 'prevent_screen_capture'
    },
    enableFullscreen: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'enable_fullscreen'
    },
    blockKeyboardShortcuts: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      field: 'block_keyboard_shortcuts'
    },
    // Instructions for students
    instructions: {
      type: DataTypes.TEXT
    },
    // Result display settings
    showResults: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      field: 'show_results'
    },
    allowReview: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      field: 'allow_review'
    },
    // Created by (instructor)
    createdBy: {
      type: DataTypes.UUID,
      field: 'created_by'
    },
    isPublished: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'is_published'
    }
  }, {
    tableName: 'exams',
    timestamps: true,
    underscored: true
  });

  Exam.associate = (models) => {
    Exam.belongsTo(models.Course, {
      foreignKey: 'course_id',
      as: 'course'
    });

    Exam.belongsTo(models.Quiz, {
      foreignKey: 'quiz_id',
      as: 'quiz'
    });

    Exam.hasMany(models.ExamAttempt, {
      foreignKey: 'exam_id',
      as: 'attempts'
    });
  };

  return Exam;
};
