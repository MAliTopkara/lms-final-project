module.exports = (sequelize, DataTypes) => {
  const Progress = sequelize.define('Progress', {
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
    contentId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'content_id'
    },
    status: {
      type: DataTypes.ENUM('not_started', 'in_progress', 'completed'),
      defaultValue: 'not_started'
    },
    progress: {
      type: DataTypes.DECIMAL(5, 2),
      defaultValue: 0
    },
    timeSpent: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      field: 'time_spent'
    },
    lastPosition: {
      type: DataTypes.INTEGER, // For videos: seconds, for PDFs: page number
      field: 'last_position'
    },
    completedAt: {
      type: DataTypes.DATE,
      field: 'completed_at'
    },
    metadata: {
      type: DataTypes.JSONB,
      defaultValue: {}
    }
  }, {
    tableName: 'progress',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ['user_id', 'content_id']
      }
    ]
  });

  Progress.associate = (models) => {
    Progress.belongsTo(models.User, {
      foreignKey: 'user_id',
      as: 'user'
    });

    Progress.belongsTo(models.Content, {
      foreignKey: 'content_id',
      as: 'content'
    });
  };

  return Progress;
};
