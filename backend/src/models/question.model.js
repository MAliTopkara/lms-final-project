module.exports = (sequelize, DataTypes) => {
  const Question = sequelize.define('Question', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    type: {
      type: DataTypes.ENUM(
        'multiple_choice',      // Çoktan seçmeli
        'multiple_select',      // Çoklu seçim
        'true_false',          // Doğru/Yanlış
        'matching',            // Eşleştirme
        'ordering',            // Sıralama
        'fill_blank',          // Boşluk doldurma
        'short_answer',        // Kısa cevap
        'essay',               // Uzun cevap
        'file_upload',         // Dosya yükleme
        'calculation',         // Hesaplama
        'hotspot',             // Hotspot
        'code_runner'          // Kod çalıştırma
      ),
      allowNull: false
    },
    questionText: {
      type: DataTypes.TEXT,
      allowNull: false,
      field: 'question_text'
    },
    questionHtml: {
      type: DataTypes.TEXT,
      field: 'question_html'
    },
    categoryId: {
      type: DataTypes.INTEGER,
      field: 'category_id'
    },
    difficulty: {
      type: DataTypes.ENUM('easy', 'medium', 'hard'),
      defaultValue: 'medium'
    },
    points: {
      type: DataTypes.DECIMAL(10, 2),
      defaultValue: 1
    },
    options: {
      type: DataTypes.JSONB, // For multiple choice, matching, etc.
      defaultValue: []
    },
    correctAnswer: {
      type: DataTypes.JSONB, // Can be string, array, or object depending on type
      field: 'correct_answer'
    },
    explanation: {
      type: DataTypes.TEXT
    },
    hints: {
      type: DataTypes.JSONB,
      defaultValue: []
    },
    attachments: {
      type: DataTypes.JSONB,
      defaultValue: []
    },
    tags: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      defaultValue: []
    },
    isPublished: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      field: 'is_published'
    },
    usageCount: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      field: 'usage_count'
    },
    createdBy: {
      type: DataTypes.UUID,
      field: 'created_by'
    },
    metadata: {
      type: DataTypes.JSONB,
      defaultValue: {}
    }
  }, {
    tableName: 'questions',
    timestamps: true,
    underscored: true
  });

  Question.associate = (models) => {
    // Question -> Quiz (Many-to-Many)
    Question.belongsToMany(models.Quiz, {
      through: 'quiz_questions',
      foreignKey: 'question_id',
      otherKey: 'quiz_id',
      as: 'quizzes'
    });

    // Question -> Category
    Question.belongsTo(models.Category, {
      foreignKey: 'category_id',
      as: 'category'
    });

    // Question -> User (Creator)
    Question.belongsTo(models.User, {
      foreignKey: 'created_by',
      as: 'creator'
    });

    // Question -> Answer
    Question.hasMany(models.Answer, {
      foreignKey: 'question_id',
      as: 'answers'
    });
  };

  return Question;
};
