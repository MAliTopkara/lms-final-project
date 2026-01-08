module.exports = (sequelize, DataTypes) => {
    const ScormProgress = sequelize.define('ScormProgress', {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true
        },
        userId: {
            type: DataTypes.UUID,
            allowNull: false,
            field: 'user_id'
        },
        contentId: {
            type: DataTypes.UUID,
            allowNull: false,
            field: 'content_id'
        },
        // SCORM CMI Data Model
        lessonLocation: {
            type: DataTypes.STRING,
            field: 'lesson_location'
        },
        creditMode: {
            type: DataTypes.STRING,
            defaultValue: 'credit',
            field: 'credit_mode'
        },
        lessonStatus: {
            type: DataTypes.ENUM('passed', 'completed', 'failed', 'incomplete', 'browsed', 'not attempted'),
            defaultValue: 'not attempted',
            field: 'lesson_status'
        },
        entryMode: {
            type: DataTypes.ENUM('ab-initio', 'resume', ''),
            defaultValue: 'ab-initio',
            field: 'entry_mode'
        },
        scoreRaw: {
            type: DataTypes.DECIMAL(10, 2),
            field: 'score_raw'
        },
        scoreMax: {
            type: DataTypes.DECIMAL(10, 2),
            defaultValue: 100,
            field: 'score_max'
        },
        scoreMin: {
            type: DataTypes.DECIMAL(10, 2),
            defaultValue: 0,
            field: 'score_min'
        },
        totalTime: {
            type: DataTypes.STRING, // SCORM timespan format (e.g., "0000:00:00.00")
            defaultValue: '0000:00:00.00',
            field: 'total_time'
        },
        sessionTime: {
            type: DataTypes.STRING,
            field: 'session_time'
        },
        suspendData: {
            type: DataTypes.TEXT, // Can be large, used for bookmark data
            field: 'suspend_data'
        },
        launchData: {
            type: DataTypes.TEXT,
            field: 'launch_data'
        },
        exitReason: {
            type: DataTypes.ENUM('time-out', 'suspend', 'logout', ''),
            defaultValue: '',
            field: 'exit_reason'
        },
        // Additional metadata
        scormVersion: {
            type: DataTypes.STRING,
            defaultValue: '1.2',
            field: 'scorm_version'
        },
        completionThreshold: {
            type: DataTypes.DECIMAL(5, 2),
            field: 'completion_threshold'
        },
        // Raw CMI data for flexibility
        cmiData: {
            type: DataTypes.JSONB,
            defaultValue: {},
            field: 'cmi_data'
        }
    }, {
        tableName: 'scorm_progress',
        timestamps: true,
        underscored: true,
        indexes: [
            {
                unique: true,
                fields: ['user_id', 'content_id']
            }
        ]
    });

    ScormProgress.associate = (models) => {
        ScormProgress.belongsTo(models.User, {
            foreignKey: 'user_id',
            as: 'user'
        });

        ScormProgress.belongsTo(models.Content, {
            foreignKey: 'content_id',
            as: 'content'
        });
    };

    return ScormProgress;
};
