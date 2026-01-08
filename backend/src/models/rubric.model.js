module.exports = (sequelize, DataTypes) => {
    const Rubric = sequelize.define('Rubric', {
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
        courseId: {
            type: DataTypes.UUID,
            field: 'course_id'
        },
        criteria: {
            type: DataTypes.JSONB,
            defaultValue: [],
            comment: `Array of criteria objects:
        [{
          id: "uuid",
          name: "Criterion name",
          description: "Description",
          weight: 25, // percentage
          levels: [
            { score: 4, label: "Excellent", description: "..." },
            { score: 3, label: "Good", description: "..." },
            { score: 2, label: "Satisfactory", description: "..." },
            { score: 1, label: "Needs Improvement", description: "..." },
            { score: 0, label: "Not Met", description: "..." }
          ]
        }]
      `
        },
        maxScore: {
            type: DataTypes.INTEGER,
            defaultValue: 100,
            field: 'max_score'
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
        }
    }, {
        tableName: 'rubrics',
        timestamps: true,
        underscored: true
    });

    Rubric.associate = (models) => {
        Rubric.belongsTo(models.User, {
            foreignKey: 'created_by',
            as: 'creator'
        });

        Rubric.belongsTo(models.Course, {
            foreignKey: 'course_id',
            as: 'course'
        });
    };

    return Rubric;
};
