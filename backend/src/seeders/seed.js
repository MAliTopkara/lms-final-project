const db = require('../models');
const { hashPassword } = require('../utils/password.util');

const seedDatabase = async () => {
  try {
    console.log('Starting database seeding...');

    // Sync database (drops all tables in development)
    await db.sequelize.sync({ force: true });
    console.log('Database synced');

    // ==================== ROLES ====================
    console.log('Creating roles...');
    const roles = await db.Role.bulkCreate([
      {
        name: 'super_admin',
        displayName: 'Super Admin',
        description: 'Full system access with all permissions',
        permissions: {
          all: true,
          manage_users: true,
          manage_roles: true,
          manage_courses: true,
          manage_exams: true,
          view_reports: true,
          system_settings: true
        }
      },
      {
        name: 'admin',
        displayName: 'Admin',
        description: 'Administrative access to manage platform',
        permissions: {
          manage_courses: true,
          manage_users: true,
          view_reports: true,
          manage_categories: true
        }
      },
      {
        name: 'instructor',
        displayName: 'Instructor',
        description: 'Can create and manage courses, quizzes, and exams',
        permissions: {
          create_courses: true,
          manage_own_courses: true,
          create_quizzes: true,
          grade_students: true,
          view_student_progress: true
        }
      },
      {
        name: 'assistant',
        displayName: 'Teaching Assistant',
        description: 'Limited course management and grading',
        permissions: {
          view_courses: true,
          grade_students: true,
          manage_enrollments: true
        }
      },
      {
        name: 'student',
        displayName: 'Student',
        description: 'Can enroll and take courses',
        permissions: {
          enroll_courses: true,
          take_quizzes: true,
          take_exams: true,
          view_grades: true,
          view_progress: true
        }
      },
      {
        name: 'guest',
        displayName: 'Guest',
        description: 'Limited view access to public content',
        permissions: {
          view_public_courses: true
        }
      }
    ]);
    console.log(`Created ${roles.length} roles`);

    // ==================== USERS ====================
    console.log('Creating users...');
    const hashedPassword = await hashPassword('password123');

    const adminUser = await db.User.create({
      email: 'admin@lms.com',
      username: 'admin',
      password: hashedPassword,
      firstName: 'Admin',
      lastName: 'User',
      isActive: true,
      isEmailVerified: true
    });
    await adminUser.addRole(roles.find(r => r.name === 'super_admin'));

    const instructorUser = await db.User.create({
      email: 'instructor@lms.com',
      username: 'instructor',
      password: hashedPassword,
      firstName: 'John',
      lastName: 'Doe',
      isActive: true,
      isEmailVerified: true
    });
    await instructorUser.addRole(roles.find(r => r.name === 'instructor'));

    const instructor2 = await db.User.create({
      email: 'jane.instructor@lms.com',
      username: 'jane_instructor',
      password: hashedPassword,
      firstName: 'Jane',
      lastName: 'Smith',
      isActive: true,
      isEmailVerified: true
    });
    await instructor2.addRole(roles.find(r => r.name === 'instructor'));

    const studentUser = await db.User.create({
      email: 'student@lms.com',
      username: 'student',
      password: hashedPassword,
      firstName: 'Jane',
      lastName: 'Student',
      isActive: true,
      isEmailVerified: true
    });
    await studentUser.addRole(roles.find(r => r.name === 'student'));

    // Create additional students
    const studentUsers = [];
    for (let i = 1; i <= 5; i++) {
      const student = await db.User.create({
        email: `student${i}@lms.com`,
        username: `student${i}`,
        password: hashedPassword,
        firstName: `Student`,
        lastName: `${i}`,
        isActive: true,
        isEmailVerified: true
      });
      await student.addRole(roles.find(r => r.name === 'student'));
      studentUsers.push(student);
    }

    console.log('Created 9 users');

    // ==================== CATEGORIES ====================
    console.log('Creating categories...');
    const categories = await db.Category.bulkCreate([
      { name: 'Programming', slug: 'programming', description: 'Programming and software development' },
      { name: 'Web Development', slug: 'web-development', description: 'Frontend and backend web technologies' },
      { name: 'Data Science', slug: 'data-science', description: 'Data analysis, ML, and AI' },
      { name: 'Design', slug: 'design', description: 'UI/UX and graphic design' },
      { name: 'Business', slug: 'business', description: 'Business and management' },
      { name: 'Mathematics', slug: 'mathematics', description: 'Mathematics and statistics' },
      { name: 'Languages', slug: 'languages', description: 'Foreign language learning' }
    ]);
    console.log(`Created ${categories.length} categories`);

    // ==================== COURSES ====================
    console.log('Creating courses...');

    // Course 1: JavaScript Fundamentals
    const course1 = await db.Course.create({
      title: 'JavaScript Fundamentals',
      slug: 'javascript-fundamentals',
      description: 'Learn JavaScript from scratch. This comprehensive course covers everything from basic syntax to advanced concepts like closures, promises, and async/await.',
      shortDescription: 'A complete beginner-friendly JavaScript course',
      instructorId: instructorUser.id,
      categoryId: categories[0].id,
      level: 'beginner',
      language: 'en',
      duration: 1800, // 30 hours in minutes
      price: 0,
      isFree: true,
      isPublished: true,
      publishedAt: new Date(),
      tags: ['javascript', 'programming', 'web development', 'frontend'],
      learningOutcomes: [
        'Understand JavaScript fundamentals',
        'Work with variables, functions, and objects',
        'Master async programming',
        'Build interactive web applications'
      ],
      requirements: ['Basic computer knowledge', 'A modern web browser']
    });

    // Course 1 Modules
    const module1_1 = await db.Module.create({
      courseId: course1.id,
      title: 'Getting Started with JavaScript',
      description: 'Introduction to JavaScript and setting up your environment',
      orderIndex: 1,
      isPublished: true
    });

    const module1_2 = await db.Module.create({
      courseId: course1.id,
      title: 'Variables and Data Types',
      description: 'Understanding variables, data types, and operators',
      orderIndex: 2,
      isPublished: true,
      prerequisiteId: module1_1.id
    });

    const module1_3 = await db.Module.create({
      courseId: course1.id,
      title: 'Functions and Scope',
      description: 'Deep dive into functions, scope, and closures',
      orderIndex: 3,
      isPublished: true,
      prerequisiteId: module1_2.id
    });

    // Course 1 Contents
    await db.Content.bulkCreate([
      {
        moduleId: module1_1.id,
        title: 'Welcome to JavaScript',
        description: 'Course overview and what you will learn',
        type: 'video',
        url: 'https://example.com/videos/js-intro.mp4',
        duration: 600,
        orderIndex: 1,
        isPublished: true,
        isFree: true
      },
      {
        moduleId: module1_1.id,
        title: 'Setting Up Your Environment',
        description: 'Installing VS Code and browser developer tools',
        type: 'video',
        url: 'https://example.com/videos/js-setup.mp4',
        duration: 900,
        orderIndex: 2,
        isPublished: true,
        isFree: true
      },
      {
        moduleId: module1_1.id,
        title: 'Environment Setup Guide',
        description: 'Step-by-step installation guide',
        type: 'pdf',
        url: 'https://example.com/docs/setup-guide.pdf',
        orderIndex: 3,
        isPublished: true,
        isDownloadable: true
      },
      {
        moduleId: module1_2.id,
        title: 'Understanding Variables',
        description: 'var, let, and const explained',
        type: 'video',
        url: 'https://example.com/videos/js-variables.mp4',
        duration: 1200,
        orderIndex: 1,
        isPublished: true
      },
      {
        moduleId: module1_2.id,
        title: 'Data Types in JavaScript',
        description: 'Strings, numbers, booleans, and more',
        type: 'video',
        url: 'https://example.com/videos/js-datatypes.mp4',
        duration: 1500,
        orderIndex: 2,
        isPublished: true
      },
      {
        moduleId: module1_3.id,
        title: 'Functions Deep Dive',
        description: 'Function declarations, expressions, and arrow functions',
        type: 'video',
        url: 'https://example.com/videos/js-functions.mp4',
        duration: 1800,
        orderIndex: 1,
        isPublished: true
      }
    ]);

    // Course 2: React Advanced
    const course2 = await db.Course.create({
      title: 'React Advanced Patterns',
      slug: 'react-advanced-patterns',
      description: 'Master advanced React patterns and techniques. Learn about hooks, context, performance optimization, and building scalable applications.',
      shortDescription: 'Advanced React techniques for experienced developers',
      instructorId: instructorUser.id,
      categoryId: categories[1].id,
      level: 'advanced',
      language: 'en',
      duration: 2400,
      price: 49.99,
      isFree: false,
      isPublished: true,
      publishedAt: new Date(),
      tags: ['react', 'javascript', 'frontend', 'advanced'],
      prerequisites: [course1.id]
    });

    // Course 3: Python for Data Science
    const course3 = await db.Course.create({
      title: 'Python for Data Science',
      slug: 'python-data-science',
      description: 'Learn Python for data analysis, visualization, and machine learning. Work with pandas, numpy, matplotlib, and scikit-learn.',
      shortDescription: 'Data science with Python from basics to advanced',
      instructorId: instructor2.id,
      categoryId: categories[2].id,
      level: 'intermediate',
      language: 'en',
      duration: 3600,
      price: 79.99,
      isFree: false,
      isPublished: true,
      publishedAt: new Date(),
      tags: ['python', 'data science', 'machine learning', 'pandas']
    });

    console.log('Created 3 courses with modules and content');

    // ==================== QUESTIONS ====================
    console.log('Creating question bank...');

    const questions = await db.Question.bulkCreate([
      // Multiple Choice
      {
        type: 'multiple_choice',
        questionText: 'What keyword is used to declare a constant variable in JavaScript?',
        categoryId: categories[0].id,
        difficulty: 'easy',
        points: 1,
        options: [
          { id: 'a', text: 'var' },
          { id: 'b', text: 'let' },
          { id: 'c', text: 'const' },
          { id: 'd', text: 'constant' }
        ],
        correctAnswer: 'c',
        explanation: 'The const keyword is used to declare constant variables that cannot be reassigned.',
        createdBy: instructorUser.id,
        tags: ['javascript', 'variables']
      },
      {
        type: 'multiple_choice',
        questionText: 'Which method is used to add an element to the end of an array?',
        categoryId: categories[0].id,
        difficulty: 'easy',
        points: 1,
        options: [
          { id: 'a', text: 'push()' },
          { id: 'b', text: 'pop()' },
          { id: 'c', text: 'shift()' },
          { id: 'd', text: 'unshift()' }
        ],
        correctAnswer: 'a',
        explanation: 'The push() method adds one or more elements to the end of an array.',
        createdBy: instructorUser.id,
        tags: ['javascript', 'arrays']
      },
      // True/False
      {
        type: 'true_false',
        questionText: 'JavaScript is a statically typed language.',
        categoryId: categories[0].id,
        difficulty: 'easy',
        points: 1,
        correctAnswer: false,
        explanation: 'JavaScript is a dynamically typed language, meaning variable types are determined at runtime.',
        createdBy: instructorUser.id,
        tags: ['javascript', 'basics']
      },
      {
        type: 'true_false',
        questionText: 'In JavaScript, null and undefined are the same.',
        categoryId: categories[0].id,
        difficulty: 'medium',
        points: 1,
        correctAnswer: false,
        explanation: 'null and undefined are different. null is an intentional absence of value, while undefined means a variable has been declared but not assigned.',
        createdBy: instructorUser.id,
        tags: ['javascript', 'data types']
      },
      // Multiple Select
      {
        type: 'multiple_select',
        questionText: 'Which of the following are valid JavaScript data types? (Select all that apply)',
        categoryId: categories[0].id,
        difficulty: 'medium',
        points: 2,
        options: [
          { id: 'a', text: 'String' },
          { id: 'b', text: 'Number' },
          { id: 'c', text: 'Character' },
          { id: 'd', text: 'Boolean' },
          { id: 'e', text: 'Integer' }
        ],
        correctAnswer: ['a', 'b', 'd'],
        explanation: 'JavaScript has String, Number, Boolean, Object, Symbol, Undefined, and Null data types. There is no separate Character or Integer type.',
        createdBy: instructorUser.id,
        tags: ['javascript', 'data types']
      },
      // Fill in the blank
      {
        type: 'fill_blank',
        questionText: 'The _____ method is used to parse a JSON string into a JavaScript object.',
        categoryId: categories[0].id,
        difficulty: 'medium',
        points: 1,
        correctAnswer: ['JSON.parse', 'JSON.parse()', 'parse'],
        explanation: 'JSON.parse() is used to parse a JSON string and convert it to a JavaScript object.',
        createdBy: instructorUser.id,
        tags: ['javascript', 'json']
      },
      // Matching
      {
        type: 'matching',
        questionText: 'Match the array method with its description:',
        categoryId: categories[0].id,
        difficulty: 'medium',
        points: 3,
        options: {
          left: ['map()', 'filter()', 'reduce()', 'forEach()'],
          right: [
            'Transforms each element',
            'Returns elements that pass a test',
            'Accumulates values',
            'Executes a function for each element'
          ]
        },
        correctAnswer: {
          'map()': 'Transforms each element',
          'filter()': 'Returns elements that pass a test',
          'reduce()': 'Accumulates values',
          'forEach()': 'Executes a function for each element'
        },
        explanation: 'These are the four most commonly used array methods in JavaScript.',
        createdBy: instructorUser.id,
        tags: ['javascript', 'arrays', 'methods']
      },
      // Ordering
      {
        type: 'ordering',
        questionText: 'Arrange the following in the correct order of execution in the JavaScript event loop:',
        categoryId: categories[0].id,
        difficulty: 'hard',
        points: 2,
        options: ['Call Stack', 'Web APIs', 'Callback Queue', 'Event Loop'],
        correctAnswer: ['Call Stack', 'Web APIs', 'Callback Queue', 'Event Loop'],
        explanation: 'The event loop checks if the call stack is empty, then moves callbacks from the queue to the stack.',
        createdBy: instructorUser.id,
        tags: ['javascript', 'event loop', 'async']
      },
      // Short Answer
      {
        type: 'short_answer',
        questionText: 'What is the output of: typeof null?',
        categoryId: categories[0].id,
        difficulty: 'medium',
        points: 1,
        correctAnswer: ['object', '"object"'],
        explanation: 'This is a known bug in JavaScript. typeof null returns "object" even though null is a primitive.',
        createdBy: instructorUser.id,
        tags: ['javascript', 'typeof', 'null']
      },
      // Essay
      {
        type: 'essay',
        questionText: 'Explain the concept of closures in JavaScript and provide a practical example of when you would use them.',
        categoryId: categories[0].id,
        difficulty: 'hard',
        points: 5,
        metadata: { minWords: 100, maxWords: 500 },
        createdBy: instructorUser.id,
        tags: ['javascript', 'closures', 'advanced']
      },
      // Calculation
      {
        type: 'calculation',
        questionText: 'Calculate: What is the result of Math.floor(4.7) + Math.ceil(4.3)?',
        categoryId: categories[0].id,
        difficulty: 'easy',
        points: 1,
        correctAnswer: 9,
        metadata: { tolerance: 0 },
        explanation: 'Math.floor(4.7) = 4, Math.ceil(4.3) = 5, so 4 + 5 = 9',
        createdBy: instructorUser.id,
        tags: ['javascript', 'math']
      },
      // Code Runner (conceptual - actual execution would need a code runner service)
      {
        type: 'code_runner',
        questionText: 'Write a function called "sum" that takes two numbers and returns their sum.',
        categoryId: categories[0].id,
        difficulty: 'easy',
        points: 2,
        metadata: {
          language: 'javascript',
          template: 'function sum(a, b) {\n  // Your code here\n}',
          testCases: [
            { input: [1, 2], expected: 3 },
            { input: [5, 5], expected: 10 },
            { input: [-1, 1], expected: 0 }
          ]
        },
        createdBy: instructorUser.id,
        tags: ['javascript', 'functions', 'coding']
      }
    ]);
    console.log(`Created ${questions.length} questions`);

    // ==================== QUIZZES ====================
    console.log('Creating quizzes...');

    const quiz1 = await db.Quiz.create({
      title: 'JavaScript Basics Quiz',
      description: 'Test your knowledge of JavaScript fundamentals',
      courseId: course1.id,
      moduleId: module1_2.id,
      timeLimit: 30,
      passingScore: 70,
      maxAttempts: 3,
      shuffleQuestions: true,
      shuffleAnswers: true,
      showCorrectAnswers: true,
      showScore: true,
      instructions: 'Read each question carefully. You have 30 minutes to complete this quiz.',
      createdBy: instructorUser.id,
      isPublished: true
    });

    // Add questions to quiz
    await quiz1.addQuestions(questions.slice(0, 6), {
      through: { orderIndex: 0 }
    });

    const quiz2 = await db.Quiz.create({
      title: 'Advanced JavaScript Concepts',
      description: 'Challenge yourself with advanced JavaScript topics',
      courseId: course1.id,
      moduleId: module1_3.id,
      timeLimit: 45,
      passingScore: 60,
      maxAttempts: 2,
      shuffleQuestions: false,
      showCorrectAnswers: false,
      showScore: true,
      createdBy: instructorUser.id,
      isPublished: true
    });

    await quiz2.addQuestions(questions.slice(4, 10), {
      through: { orderIndex: 0 }
    });

    console.log('Created 2 quizzes');

    // ==================== EXAMS ====================
    console.log('Creating exams...');

    await db.Exam.create({
      title: 'JavaScript Certification Exam',
      description: 'Official certification exam for JavaScript fundamentals',
      courseId: course1.id,
      quizId: quiz1.id,
      duration: 60,
      maxAttempts: 1,
      passingScore: 75,
      requireSEB: true,
      allowedBrowserKeys: [],
      configKey: require('crypto').randomBytes(32).toString('hex'),
      enableProctoring: true,
      proctoringSettings: {
        webcamRequired: true,
        screenRecording: true,
        faceDetection: true,
        snapshotInterval: 30
      },
      enableLockdown: true,
      disableCopyPaste: true,
      disableRightClick: true,
      preventScreenCapture: true,
      enableFullscreen: true,
      blockKeyboardShortcuts: true,
      instructions: 'This is a proctored exam. Ensure your webcam is on and face is visible throughout the exam.',
      showResults: true,
      allowReview: false,
      createdBy: instructorUser.id,
      isPublished: true,
      startTime: new Date(),
      endTime: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days from now
    });

    console.log('Created 1 exam');

    // ==================== ENROLLMENTS ====================
    console.log('Creating enrollments...');

    await db.Enrollment.create({
      userId: studentUser.id,
      courseId: course1.id,
      status: 'active',
      enrolledAt: new Date(),
      progress: 33
    });

    await db.Enrollment.create({
      userId: studentUser.id,
      courseId: course2.id,
      status: 'active',
      enrolledAt: new Date(),
      progress: 10
    });

    // Enroll additional students
    for (const student of studentUsers.slice(0, 3)) {
      await db.Enrollment.create({
        userId: student.id,
        courseId: course1.id,
        status: 'active',
        enrolledAt: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000),
        progress: Math.floor(Math.random() * 100)
      });
    }

    console.log('Created enrollments');

    // ==================== SUMMARY ====================
    console.log('\n========================================');
    console.log('  Database Seeding Complete!');
    console.log('========================================');
    console.log('\nTest Credentials:');
    console.log('----------------------------------------');
    console.log('Super Admin:');
    console.log('  Email: admin@lms.com');
    console.log('  Password: password123');
    console.log('\nInstructor:');
    console.log('  Email: instructor@lms.com');
    console.log('  Password: password123');
    console.log('\nStudent:');
    console.log('  Email: student@lms.com');
    console.log('  Password: password123');
    console.log('========================================');
    console.log('\nCreated:');
    console.log(`  - ${roles.length} Roles`);
    console.log('  - 9 Users');
    console.log(`  - ${categories.length} Categories`);
    console.log('  - 3 Courses');
    console.log(`  - ${questions.length} Questions`);
    console.log('  - 2 Quizzes');
    console.log('  - 1 Exam (with SEB and Proctoring)');
    console.log('========================================\n');

  } catch (error) {
    console.error('Seeding failed:', error);
    throw error;
  }
};

// Run seeder if called directly
if (require.main === module) {
  seedDatabase()
    .then(() => {
      console.log('Seeding complete, exiting...');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Seeding failed:', error);
      process.exit(1);
    });
}

module.exports = seedDatabase;
