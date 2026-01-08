module.exports = (sequelize, DataTypes) => {
  const Category = sequelize.define('Category', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false
    },
    slug: {
      type: DataTypes.STRING,
      unique: true
    },
    description: {
      type: DataTypes.TEXT
    },
    parentId: {
      type: DataTypes.INTEGER,
      field: 'parent_id'
    },
    icon: {
      type: DataTypes.STRING
    },
    orderIndex: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      field: 'order_index'
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      field: 'is_active'
    }
  }, {
    tableName: 'categories',
    timestamps: true,
    underscored: true
  });

  Category.associate = (models) => {
    // Category -> Course
    Category.hasMany(models.Course, {
      foreignKey: 'category_id',
      as: 'courses'
    });

    // Self-referencing for hierarchy
    Category.belongsTo(models.Category, {
      foreignKey: 'parent_id',
      as: 'parent'
    });

    Category.hasMany(models.Category, {
      foreignKey: 'parent_id',
      as: 'children'
    });
  };

  return Category;
};
