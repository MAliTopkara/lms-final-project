module.exports = (sequelize, DataTypes) => {
  const AssignmentSubmission = sequelize.define('AssignmentSubmission', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    assignmentId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'assignment_id'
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
    textContent: {
      type: DataTypes.TEXT,
      field: 'text_content'
    },
    files: {
      type: DataTypes.JSONB,
      defaultValue: []
      // Structure: [{ filename, originalName, url, size, mimetype, uploadedAt }]
    },
    status: {
      type: DataTypes.ENUM('draft', 'submitted', 'graded', 'returned', 'resubmit_requested'),
      defaultValue: 'draft'
    },
    submittedAt: {
      type: DataTypes.DATE,
      field: 'submitted_at'
    },
    isLate: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'is_late'
    },
    score: {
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
    rubricScores: {
      type: DataTypes.JSONB,
      defaultValue: null,
      field: 'rubric_scores'
      // Structure: { criterionId: { score, feedback } }
    },
    metadata: {
      type: DataTypes.JSONB,
      defaultValue: {}
    }
  }, {
    tableName: 'assignment_submissions',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        fields: ['assignment_id', 'user_id', 'attempt_number']
      }
    ]
  });

  AssignmentSubmission.associate = (models) => {
    // Submission -> Assignment
    AssignmentSubmission.belongsTo(models.Assignment, {
      foreignKey: 'assignment_id',
      as: 'assignment'
    });

    // Submission -> User (Student)
    AssignmentSubmission.belongsTo(models.User, {
      foreignKey: 'user_id',
      as: 'student'
    });

    // Submission -> User (Grader)
    AssignmentSubmission.belongsTo(models.User, {
      foreignKey: 'graded_by',
      as: 'grader'
    });
  };

  return AssignmentSubmission;
};
