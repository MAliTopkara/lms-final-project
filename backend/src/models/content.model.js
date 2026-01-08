module.exports = (sequelize, DataTypes) => {
  const Content = sequelize.define('Content', {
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
    quizId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'quiz_id',
      references: {
        model: 'quizzes',
        key: 'id'
      }
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false
    },
    description: {
      type: DataTypes.TEXT
    },
    type: {
      type: DataTypes.ENUM('video', 'pdf', 'document', 'scorm', 'h5p', 'quiz', 'assignment', 'url', 'text'),
      allowNull: false
    },
    url: {
      type: DataTypes.TEXT
    },
    fileSize: {
      type: DataTypes.BIGINT,
      field: 'file_size'
    },
    duration: {
      type: DataTypes.INTEGER // in seconds for videos
    },
    orderIndex: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      field: 'order_index'
    },
    isDownloadable: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'is_downloadable'
    },
    isFree: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'is_free'
    },
    isPublished: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      field: 'is_published'
    },
    metadata: {
      type: DataTypes.JSONB,
      defaultValue: {}
    },
    transcription: {
      type: DataTypes.TEXT
    },
    subtitles: {
      type: DataTypes.JSONB,
      defaultValue: {}
    },
    requiresSubmission: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'requires_submission'
    }
  }, {
    tableName: 'contents',
    timestamps: true,
    underscored: true
  });

  Content.associate = (models) => {
    // Content -> Module
    Content.belongsTo(models.Module, {
      foreignKey: 'module_id',
      as: 'module'
    });

    Content.hasMany(models.Progress, {
      foreignKey: 'content_id',
      as: 'progress'
    });

    // Content -> Quiz
    Content.belongsTo(models.Quiz, {
      foreignKey: 'quiz_id',
      as: 'quiz'
    });
  };

  return Content;
};
