module.exports = (sequelize, DataTypes) => {
  const Assignment = sequelize.define('Assignment', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    moduleId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'module_id'
    },
    courseId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'course_id'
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
    dueDate: {
      type: DataTypes.DATE,
      field: 'due_date'
    },
    maxPoints: {
      type: DataTypes.DECIMAL(10, 2),
      defaultValue: 100,
      field: 'max_points'
    },
    passingPoints: {
      type: DataTypes.DECIMAL(10, 2),
      defaultValue: 60,
      field: 'passing_points'
    },
    allowLateSubmission: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'allow_late_submission'
    },
    latePenaltyPercent: {
      type: DataTypes.INTEGER,
      defaultValue: 10,
      field: 'late_penalty_percent'
    },
    maxAttempts: {
      type: DataTypes.INTEGER,
      defaultValue: 1,
      field: 'max_attempts'
    },
    submissionType: {
      type: DataTypes.ENUM('file', 'text', 'both'),
      defaultValue: 'both',
      field: 'submission_type'
    },
    allowedFileTypes: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      defaultValue: ['pdf', 'doc', 'docx', 'txt', 'jpg', 'jpeg', 'png'],
      field: 'allowed_file_types'
    },
    maxFileSize: {
      type: DataTypes.INTEGER, // in bytes
      defaultValue: 10485760, // 10MB
      field: 'max_file_size'
    },
    maxFiles: {
      type: DataTypes.INTEGER,
      defaultValue: 5,
      field: 'max_files'
    },
    rubric: {
      type: DataTypes.JSONB,
      defaultValue: null
    },
    isPublished: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'is_published'
    },
    publishedAt: {
      type: DataTypes.DATE,
      field: 'published_at'
    },
    orderIndex: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      field: 'order_index'
    },
    metadata: {
      type: DataTypes.JSONB,
      defaultValue: {}
    }
  }, {
    tableName: 'assignments',
    timestamps: true,
    underscored: true
  });

  Assignment.associate = (models) => {
    // Assignment -> Module
    Assignment.belongsTo(models.Module, {
      foreignKey: 'module_id',
      as: 'module'
    });

    // Assignment -> Course
    Assignment.belongsTo(models.Course, {
      foreignKey: 'course_id',
      as: 'course'
    });

    // Assignment -> Submissions
    Assignment.hasMany(models.AssignmentSubmission, {
      foreignKey: 'assignment_id',
      as: 'submissions'
    });
  };

  return Assignment;
};
