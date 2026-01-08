module.exports = (sequelize, DataTypes) => {
    const GradebookColumn = sequelize.define('GradebookColumn', {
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
        name: {
            type: DataTypes.STRING(100),
            allowNull: false
        },
        weight: {
            type: DataTypes.DECIMAL(5, 2),
            allowNull: false,
            defaultValue: 0,
            comment: 'Weight percentage (e.g., 20.00 for 20%)'
        },
        maxScore: {
            type: DataTypes.DECIMAL(10, 2),
            allowNull: false,
            defaultValue: 100,
            field: 'max_score'
        },
        orderIndex: {
            type: DataTypes.INTEGER,
            defaultValue: 0,
            field: 'order_index'
        },
        createdBy: {
            type: DataTypes.UUID,
            field: 'created_by'
        }
    }, {
        tableName: 'gradebook_columns',
        timestamps: true,
        underscored: true
    });

    GradebookColumn.associate = (models) => {
        // Column belongs to a Course
        GradebookColumn.belongsTo(models.Course, {
            foreignKey: 'course_id',
            as: 'course'
        });

        // Column created by User (instructor)
        GradebookColumn.belongsTo(models.User, {
            foreignKey: 'created_by',
            as: 'creator'
        });

        // Column has many Grades
        GradebookColumn.hasMany(models.GradebookGrade, {
            foreignKey: 'column_id',
            as: 'grades'
        });
    };

    return GradebookColumn;
};
