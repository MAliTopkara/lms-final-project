module.exports = (sequelize, DataTypes) => {
  const Enrollment = sequelize.define('Enrollment', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'user_id'
    },
    courseId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'course_id'
    },
    status: {
      type: DataTypes.ENUM('pending', 'active', 'completed', 'dropped', 'suspended', 'rejected'),
      defaultValue: 'active'
    },
    enrolledAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      field: 'enrolled_at'
    },
    completedAt: {
      type: DataTypes.DATE,
      field: 'completed_at'
    },
    progress: {
      type: DataTypes.DECIMAL(5, 2),
      defaultValue: 0
    },
    lastAccessedAt: {
      type: DataTypes.DATE,
      field: 'last_accessed_at'
    },
    certificateIssued: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'certificate_issued'
    },
    certificateUrl: {
      type: DataTypes.TEXT,
      field: 'certificate_url'
    },
    grade: {
      type: DataTypes.DECIMAL(5, 2)
    }
  }, {
    tableName: 'enrollments',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ['user_id', 'course_id']
      }
    ]
  });

  Enrollment.associate = (models) => {
    Enrollment.belongsTo(models.User, {
      foreignKey: 'user_id',
      as: 'user'
    });

    Enrollment.belongsTo(models.Course, {
      foreignKey: 'course_id',
      as: 'course'
    });
  };

  return Enrollment;
};
