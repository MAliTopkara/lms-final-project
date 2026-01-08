module.exports = (sequelize, DataTypes) => {
    const CourseTemplate = sequelize.define('CourseTemplate', {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true
        },
        name: {
            type: DataTypes.STRING,
            allowNull: false
        },
        description: {
            type: DataTypes.TEXT
        },
        category: {
            type: DataTypes.STRING
        },
        thumbnail: {
            type: DataTypes.TEXT
        },
        structure: {
            type: DataTypes.JSONB,
            defaultValue: {
                modules: []
            },
            comment: 'Stores template modules and content placeholders'
        },
        level: {
            type: DataTypes.ENUM('beginner', 'intermediate', 'advanced'),
            defaultValue: 'beginner'
        },
        isPublic: {
            type: DataTypes.BOOLEAN,
            defaultValue: false,
            field: 'is_public'
        },
        createdBy: {
            type: DataTypes.UUID,
            allowNull: false,
            field: 'created_by'
        },
        usageCount: {
            type: DataTypes.INTEGER,
            defaultValue: 0,
            field: 'usage_count'
        },
        tags: {
            type: DataTypes.ARRAY(DataTypes.STRING),
            defaultValue: []
        }
    }, {
        tableName: 'course_templates',
        timestamps: true,
        underscored: true
    });

    CourseTemplate.associate = (models) => {
        CourseTemplate.belongsTo(models.User, {
            foreignKey: 'created_by',
            as: 'creator'
        });
    };

    return CourseTemplate;
};
