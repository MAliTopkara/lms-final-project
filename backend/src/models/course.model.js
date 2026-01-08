module.exports = (sequelize, DataTypes) => {
  const Course = sequelize.define('Course', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false
    },
    slug: {
      type: DataTypes.STRING,
      unique: true,
      allowNull: false
    },
    description: {
      type: DataTypes.TEXT
    },
    shortDescription: {
      type: DataTypes.STRING(500),
      field: 'short_description'
    },
    thumbnail: {
      type: DataTypes.TEXT
    },
    instructorId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'instructor_id'
    },
    categoryId: {
      type: DataTypes.INTEGER,
      field: 'category_id'
    },
    level: {
      type: DataTypes.ENUM('beginner', 'intermediate', 'advanced'),
      defaultValue: 'beginner'
    },
    language: {
      type: DataTypes.STRING,
      defaultValue: 'tr'
    },
    duration: {
      type: DataTypes.INTEGER, // in minutes
      defaultValue: 0
    },
    price: {
      type: DataTypes.DECIMAL(10, 2),
      defaultValue: 0
    },
    isFree: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      field: 'is_free'
    },
    isPublished: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'is_published'
    },
    publishedAt: {
      type: DataTypes.DATE,
      field: 'published_at'
    },
    startDate: {
      type: DataTypes.DATE,
      field: 'start_date'
    },
    endDate: {
      type: DataTypes.DATE,
      field: 'end_date'
    },
    maxStudents: {
      type: DataTypes.INTEGER,
      field: 'max_students'
    },
    enrollmentType: {
      type: DataTypes.ENUM('open', 'approval', 'invite_only', 'password'),
      defaultValue: 'open',
      field: 'enrollment_type'
    },
    enrollmentPassword: {
      type: DataTypes.STRING,
      field: 'enrollment_password'
    },
    certificate: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    },
    passingGrade: {
      type: DataTypes.INTEGER,
      defaultValue: 70,
      field: 'passing_grade'
    },
    tags: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      defaultValue: []
    },
    prerequisites: {
      type: DataTypes.ARRAY(DataTypes.UUID),
      defaultValue: []
    },
    metadata: {
      type: DataTypes.JSONB,
      defaultValue: {}
    },
    viewCount: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      field: 'view_count'
    },
    enrollmentCount: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      field: 'enrollment_count'
    }
  }, {
    tableName: 'courses',
    timestamps: true,
    underscored: true
  });

  Course.associate = (models) => {
    // Course -> User (Instructor)
    Course.belongsTo(models.User, {
      foreignKey: 'instructor_id',
      as: 'instructor'
    });

    // Course -> Category
    Course.belongsTo(models.Category, {
      foreignKey: 'category_id',
      as: 'category'
    });

    // Course -> Module
    Course.hasMany(models.Module, {
      foreignKey: 'course_id',
      as: 'modules'
    });

    // Course -> Enrollment
    Course.hasMany(models.Enrollment, {
      foreignKey: 'course_id',
      as: 'enrollments'
    });

    // Course -> Quiz
    Course.hasMany(models.Quiz, {
      foreignKey: 'course_id',
      as: 'quizzes'
    });

    // Course -> Exam
    Course.hasMany(models.Exam, {
      foreignKey: 'course_id',
      as: 'exams'
    });
  };

  return Course;
};
