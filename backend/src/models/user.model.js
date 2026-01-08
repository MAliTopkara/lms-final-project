module.exports = (sequelize, DataTypes) => {
  const User = sequelize.define('User', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      validate: {
        isEmail: true
      }
    },
    username: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true
    },
    password: {
      type: DataTypes.STRING,
      allowNull: false
    },
    firstName: {
      type: DataTypes.STRING,
      allowNull: false,
      field: 'first_name'
    },
    lastName: {
      type: DataTypes.STRING,
      allowNull: false,
      field: 'last_name'
    },
    phoneNumber: {
      type: DataTypes.STRING,
      field: 'phone_number'
    },
    avatar: {
      type: DataTypes.TEXT
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      field: 'is_active'
    },
    isEmailVerified: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'is_email_verified'
    },
    lastLogin: {
      type: DataTypes.DATE,
      field: 'last_login'
    },
    twoFactorEnabled: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'two_factor_enabled'
    },
    twoFactorSecret: {
      type: DataTypes.STRING,
      field: 'two_factor_secret'
    },
    passwordResetToken: {
      type: DataTypes.STRING,
      field: 'password_reset_token'
    },
    passwordResetExpires: {
      type: DataTypes.DATE,
      field: 'password_reset_expires'
    },
    emailVerificationToken: {
      type: DataTypes.STRING,
      field: 'email_verification_token'
    },
    preferences: {
      type: DataTypes.JSONB,
      defaultValue: {
        language: 'en',
        emailNotifications: true,
        pushNotifications: true,
        courseUpdates: true,
        marketingEmails: false
      }
    }
  }, {
    tableName: 'users',
    timestamps: true,
    underscored: true
  });

  User.associate = (models) => {
    // User -> Role (Many-to-Many)
    User.belongsToMany(models.Role, {
      through: 'user_roles',
      foreignKey: 'user_id',
      otherKey: 'role_id',
      as: 'roles'
    });

    // User -> Course (Created courses - for instructors)
    User.hasMany(models.Course, {
      foreignKey: 'instructor_id',
      as: 'courses_created'
    });

    // User -> Enrollment (Enrolled courses - for students)
    User.hasMany(models.Enrollment, {
      foreignKey: 'user_id',
      as: 'enrollments'
    });

    // User -> QuizAttempt
    User.hasMany(models.QuizAttempt, {
      foreignKey: 'user_id',
      as: 'quiz_attempts'
    });

    // User -> ExamAttempt
    User.hasMany(models.ExamAttempt, {
      foreignKey: 'user_id',
      as: 'exam_attempts'
    });

    // User -> Progress
    User.hasMany(models.Progress, {
      foreignKey: 'user_id',
      as: 'progress'
    });
  };

  return User;
};
