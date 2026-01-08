'use strict';

module.exports = (sequelize, DataTypes) => {
    const ContentSubmission = sequelize.define('ContentSubmission', {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true
        },
        contentId: {
            type: DataTypes.UUID,
            allowNull: false,
            field: 'content_id'
        },
        userId: {
            type: DataTypes.UUID,
            allowNull: false,
            field: 'user_id'
        },
        fileUrl: {
            type: DataTypes.STRING,
            allowNull: true,
            field: 'file_url'
        },
        textResponse: {
            type: DataTypes.TEXT,
            allowNull: true,
            field: 'text_response'
        },
        status: {
            type: DataTypes.ENUM('draft', 'submitted', 'graded'),
            defaultValue: 'submitted'
        },
        grade: {
            type: DataTypes.FLOAT,
            allowNull: true
        },
        feedback: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        gradedAt: {
            type: DataTypes.DATE,
            allowNull: true,
            field: 'graded_at'
        },
        gradedBy: {
            type: DataTypes.UUID,
            allowNull: true,
            field: 'graded_by'
        },
        submittedAt: {
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW,
            field: 'submitted_at'
        },
        metadata: {
            type: DataTypes.JSONB,
            defaultValue: {}
        }
    }, {
        tableName: 'content_submissions',
        timestamps: true,
        underscored: true
    });

    ContentSubmission.associate = function (models) {
        ContentSubmission.belongsTo(models.Content, {
            foreignKey: 'content_id',
            as: 'content'
        });
        ContentSubmission.belongsTo(models.User, {
            foreignKey: 'user_id',
            as: 'user'
        });
        ContentSubmission.belongsTo(models.User, {
            foreignKey: 'graded_by',
            as: 'grader'
        });
    };

    return ContentSubmission;
};
