module.exports = (sequelize, DataTypes) => {
  const Module = sequelize.define('Module', {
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
    parentId: {
      type: DataTypes.UUID,
      field: 'parent_id'
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false
    },
    description: {
      type: DataTypes.TEXT
    },
    orderIndex: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      field: 'order_index'
    },
    isPublished: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      field: 'is_published'
    },
    availableFrom: {
      type: DataTypes.DATE,
      field: 'available_from'
    },
    availableUntil: {
      type: DataTypes.DATE,
      field: 'available_until'
    },
    prerequisiteId: {
      type: DataTypes.UUID,
      field: 'prerequisite_id'
    }
  }, {
    tableName: 'modules',
    timestamps: true,
    underscored: true
  });

  Module.associate = (models) => {
    // Module -> Course
    Module.belongsTo(models.Course, {
      foreignKey: 'course_id',
      as: 'course'
    });

    // Module -> Parent Module (Self-referencing for hierarchy)
    Module.belongsTo(models.Module, {
      foreignKey: 'parent_id',
      as: 'parent'
    });

    Module.hasMany(models.Module, {
      foreignKey: 'parent_id',
      as: 'children'
    });

    // Module -> Prerequisite Module
    Module.belongsTo(models.Module, {
      foreignKey: 'prerequisite_id',
      as: 'prerequisite'
    });

    // Module -> Content
    Module.hasMany(models.Content, {
      foreignKey: 'module_id',
      as: 'contents'
    });
  };

  return Module;
};
