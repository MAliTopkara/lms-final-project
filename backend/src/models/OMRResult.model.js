const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
    const OMRResult = sequelize.define('OMRResult', {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },
        examId: {
            type: DataTypes.INTEGER,
            allowNull: false,
            field: 'exam_id'
        },
        studentId: {
            type: DataTypes.UUID,
            allowNull: false,
            field: 'student_id'
        },
        answers: {
            type: DataTypes.JSONB,
            allowNull: false,
            comment: 'JSON object with question number as key and selected answer as value'
        },
        correctCount: {
            type: DataTypes.INTEGER,
            allowNull: true,
            field: 'correct_count'
        },
        wrongCount: {
            type: DataTypes.INTEGER,
            allowNull: true,
            field: 'wrong_count'
        },
        emptyCount: {
            type: DataTypes.INTEGER,
            allowNull: true,
            field: 'empty_count'
        },
        score: {
            type: DataTypes.DECIMAL(5, 2),
            allowNull: true,
            comment: 'Calculated score as percentage'
        },
        scannedImageUrl: {
            type: DataTypes.TEXT,
            allowNull: true,
            field: 'scanned_image_url'
        },
        processingTimeMs: {
            type: DataTypes.INTEGER,
            allowNull: true,
            field: 'processing_time_ms'
        },
        scannedAt: {
            type: DataTypes.DATE,
            allowNull: false,
            field: 'scanned_at',
            defaultValue: DataTypes.NOW
        }
    }, {
        tableName: 'omr_results',
        timestamps: true,
        underscored: true
    });

    OMRResult.associate = (models) => {
        OMRResult.belongsTo(models.OMRExam, {
            foreignKey: 'examId',
            as: 'exam'
        });
        OMRResult.belongsTo(models.User, {
            foreignKey: 'studentId',
            as: 'student'
        });
    };

    return OMRResult;
};
