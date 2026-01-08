module.exports = (sequelize, DataTypes) => {
  const Grade = sequelize.define('Grade', {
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
    itemType: {
      type: DataTypes.ENUM('quiz', 'exam', 'assignment', 'project'),
      allowNull: false,
      field: 'item_type'
    },
    itemId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'item_id'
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
    letterGrade: {
      type: DataTypes.STRING(2),
      field: 'letter_grade'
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
    }
  }, {
    tableName: 'grades',
    timestamps: true,
    underscored: true
  });

  Grade.associate = (models) => {
    // Associations can be added here if needed
  };

  return Grade;
};
