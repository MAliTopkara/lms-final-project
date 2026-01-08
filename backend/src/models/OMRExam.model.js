const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
    const OMRExam = sequelize.define('OMRExam', {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },
        instructorId: {
            type: DataTypes.UUID,
            allowNull: false,
            field: 'instructor_id'
        },
        examName: {
            type: DataTypes.STRING(255),
            allowNull: false,
            field: 'exam_name'
        },
        questionCount: {
            type: DataTypes.INTEGER,
            allowNull: false,
            field: 'question_count',
            defaultValue: 20
        },
        optionsPerQuestion: {
            type: DataTypes.INTEGER,
            allowNull: false,
            field: 'options_per_question',
            defaultValue: 4
        },
        answerKey: {
            type: DataTypes.JSONB,
            allowNull: true,
            field: 'answer_key',
            comment: 'JSON object with question number as key and correct answer as value'
        },
        isActive: {
            type: DataTypes.BOOLEAN,
            defaultValue: true,
            field: 'is_active'
        }
    }, {
        tableName: 'omr_exams',
        timestamps: true,
        underscored: true
    });

    OMRExam.associate = (models) => {
        OMRExam.belongsTo(models.User, {
            foreignKey: 'instructorId',
            as: 'instructor'
        });
        OMRExam.hasMany(models.OMRResult, {
            foreignKey: 'examId',
            as: 'results'
        });
    };

    return OMRExam;
};
