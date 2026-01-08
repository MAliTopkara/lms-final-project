module.exports = (sequelize, DataTypes) => {
  const ExamAttempt = sequelize.define('ExamAttempt', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    examId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'exam_id'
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
      type: DataTypes.INTEGER,
      field: 'time_spent'
    },
    status: {
      type: DataTypes.ENUM('in_progress', 'submitted', 'completed', 'graded', 'abandoned', 'terminated'),
      defaultValue: 'in_progress'
    },
    score: {
      type: DataTypes.DECIMAL(10, 2)
    },
    maxScore: {
      type: DataTypes.DECIMAL(10, 2),
      field: 'max_score'
    },
    percentage: {
      type: DataTypes.DECIMAL(5, 2)
    },
    passed: {
      type: DataTypes.BOOLEAN
    },
    grade: {
      type: DataTypes.STRING(10),
      comment: 'Letter grade (A, B, C, D, F)'
    },
    // Answers storage
    answers: {
      type: DataTypes.JSONB,
      defaultValue: {},
      comment: 'Student answers keyed by question ID'
    },
    totalPoints: {
      type: DataTypes.DECIMAL(10, 2),
      field: 'total_points'
    },
    earnedPoints: {
      type: DataTypes.DECIMAL(10, 2),
      field: 'earned_points'
    },
    // Proctoring data
    proctoringData: {
      type: DataTypes.JSONB,
      field: 'proctoring_data',
      comment: 'Webcam snapshots, screen recordings metadata'
    },
    proctoringRecordings: {
      type: DataTypes.JSONB,
      field: 'proctoring_recordings'
    },
    suspiciousActivities: {
      type: DataTypes.JSONB,
      field: 'suspicious_activities'
    },
    violationFlags: {
      type: DataTypes.JSONB,
      field: 'violation_flags',
      defaultValue: [],
      comment: 'Array of detected violations'
    },
    // Browser/device info
    ipAddress: {
      type: DataTypes.STRING,
      field: 'ip_address'
    },
    userAgent: {
      type: DataTypes.TEXT,
      field: 'user_agent'
    },
    browserFingerprint: {
      type: DataTypes.STRING,
      field: 'browser_fingerprint'
    },
    sebVerified: {
      type: DataTypes.BOOLEAN,
      field: 'seb_verified'
    },
    terminatedReason: {
      type: DataTypes.STRING,
      field: 'terminated_reason'
    },
    // Manual grading fields
    feedback: {
      type: DataTypes.TEXT,
      comment: 'Instructor feedback'
    },
    gradedBy: {
      type: DataTypes.UUID,
      field: 'graded_by',
      comment: 'User ID of the grader'
    },
    gradedAt: {
      type: DataTypes.DATE,
      field: 'graded_at'
    }
  }, {
    tableName: 'exam_attempts',
    timestamps: true,
    underscored: true
  });

  ExamAttempt.associate = (models) => {
    ExamAttempt.belongsTo(models.Exam, {
      foreignKey: 'exam_id',
      as: 'exam'
    });

    // Use 'student' alias for user in exam context
    ExamAttempt.belongsTo(models.User, {
      foreignKey: 'user_id',
      as: 'student'
    });

    // Also keep 'user' alias for backward compatibility
    ExamAttempt.belongsTo(models.User, {
      foreignKey: 'user_id',
      as: 'user'
    });

    // Association for grader
    ExamAttempt.belongsTo(models.User, {
      foreignKey: 'graded_by',
      as: 'grader'
    });
  };

  return ExamAttempt;
};
