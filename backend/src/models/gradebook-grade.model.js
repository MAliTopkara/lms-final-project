module.exports = (sequelize, DataTypes) => {
    const GradebookGrade = sequelize.define('GradebookGrade', {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true
        },
        columnId: {
            type: DataTypes.UUID,
            allowNull: false,
            field: 'column_id'
        },
        studentId: {
            type: DataTypes.UUID,
            allowNull: false,
            field: 'student_id'
        },
        score: {
            type: DataTypes.DECIMAL(10, 2),
            allowNull: true,
            comment: 'Score achieved by student'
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
        tableName: 'gradebook_grades',
        timestamps: true,
        underscored: true,
        indexes: [
            {
                unique: true,
                fields: ['column_id', 'student_id'],
                name: 'unique_column_student'
            }
        ]
    });

    GradebookGrade.associate = (models) => {
        // Grade belongs to a Column
        GradebookGrade.belongsTo(models.GradebookColumn, {
            foreignKey: 'column_id',
            as: 'column'
        });

        // Grade belongs to a Student (User)
        GradebookGrade.belongsTo(models.User, {
            foreignKey: 'student_id',
            as: 'student'
        });

        // Graded by User (instructor)
        GradebookGrade.belongsTo(models.User, {
            foreignKey: 'graded_by',
            as: 'grader'
        });
    };

    return GradebookGrade;
};
