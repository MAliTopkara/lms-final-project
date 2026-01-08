# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A comprehensive Learning Management System (LMS) with multi-platform support:
- **Backend:** Node.js/Express + PostgreSQL + Sequelize ORM
- **Web:** Next.js 14 (App Router) + React + TailwindCSS
- **Mobile:** React Native + Expo (iOS/Android)
- **Desktop:** Electron wrapper around web application

**Key Features:** Multi-role authentication, course management with hierarchical modules, 12+ question types, quiz/exam system with Safe Exam Browser support, optical form reader (planned), proctoring capabilities, progress tracking.

## Development Commands

### Backend (API)
```bash
cd backend
npm install                # Install dependencies
npm run dev               # Development mode with nodemon (hot reload)
npm start                 # Production mode
npm run seed              # Seed database with test data and roles
npm run db:reset          # Reset and re-seed database
npm test                  # Run Jest tests
```

**Default API:** http://localhost:5000
**Health check:** http://localhost:5000/health

### Web Application
```bash
cd web
npm install               # Install dependencies
npm run dev              # Development server (http://localhost:3000)
npm run build            # Production build
npm start                # Start production server
npm run lint             # Run ESLint
```

### Mobile Application
```bash
cd mobile
npm install              # Install dependencies
npm start                # Start Expo development server
npm run android          # Run on Android emulator
npm run ios              # Run on iOS simulator
npm run web              # Run in web browser
```

### Desktop Application
```bash
cd desktop
npm install              # Install dependencies
npm start                # Start Electron app
npm run build            # Build distributable
```

### Docker (Full Stack)
```bash
docker-compose up --build    # Build and start all services
docker-compose down          # Stop all services
```

## Database Setup

### PostgreSQL Configuration
- **Host:** localhost
- **Port:** 5432
- **User:** postgres
- **Password:** postgres
- **Database:** lms_db

### Initial Setup
1. Install PostgreSQL 16.x
2. Create database: `CREATE DATABASE lms_db;`
3. Run seeder: `cd backend && npm run seed`

### Test Users (After Seeding)
| Role | Email | Password |
|------|-------|----------|
| Super Admin | admin@lms.com | password123 |
| Instructor | instructor@lms.com | password123 |
| Student | student@lms.com | password123 |

## Architecture

### Backend Structure

```
backend/src/
├── config/           # Database and environment configuration
├── controllers/      # Request handlers (auth, user, course, quiz, etc.)
├── middleware/       # Express middleware (auth, authorization)
├── models/          # Sequelize models (15 models total)
├── routes/          # API route definitions
├── utils/           # JWT and password utilities
├── seeders/         # Database seeding scripts
└── index.js         # Main server entry point
```

**Key Models (15 total):**
- User, Role (with many-to-many user_roles)
- Course, Module, Content (hierarchical structure)
- Enrollment (student-course relationship)
- Quiz, Question, QuizAttempt, Answer
- Exam, ExamAttempt (Safe Exam Browser support)
- Progress, Grade, Category

**Authentication Flow:**
- JWT-based authentication with access tokens (24h expiry) and refresh tokens (7d expiry)
- Password hashing via bcryptjs
- Role-Based Access Control (RBAC) with 6 roles: super_admin, admin, instructor, assistant, student, guest
- Middleware: `authenticate` (verify JWT), `authorize(...roles)` (check role), `checkPermission(permission)` (granular permissions)

**Database Patterns:**
- Uses Sequelize ORM with auto-sync in development (`sequelize.sync({ alter: true })`)
- JSONB fields for flexible data (Question.options, Question.correctAnswer, etc.)
- UUIDs for primary keys
- Timestamp tracking (createdAt, updatedAt) on all models
- Association definitions in model.associate() methods

### Question Types System

The LMS supports 12+ question types stored in `questions` table:
- `multiple_choice`, `multiple_select`, `true_false`
- `matching`, `ordering`, `fill_blank`
- `short_answer`, `essay`, `file_upload`
- `calculation`, `hotspot`, `code_runner`

Each question has:
- `options` (JSONB): Answer choices/configuration
- `correctAnswer` (JSONB): Expected answer (format varies by type)
- `difficulty`: easy/medium/hard
- `points`: Decimal scoring
- `tags`: Array of strings for categorization
- `metadata`: JSONB for extensibility

### Web Application Structure

```
web/src/
├── app/              # Next.js 14 App Router pages
├── components/       # React components
├── contexts/         # React Context providers (Auth, etc.)
├── hooks/           # Custom React hooks
├── lib/             # API client and utilities
└── styles/          # TailwindCSS styles
```

**Key Patterns:**
- App Router (not Pages Router) for Next.js 14
- TailwindCSS for styling with `tailwind-merge` and `clsx` utilities
- Axios for API calls
- Framer Motion for animations
- Lucide React for icons

### Mobile Application Structure

```
mobile/src/
├── components/
│   ├── common/      # Reusable UI components
│   ├── course/      # Course-related components
│   └── quiz/        # Quiz-related components
├── contexts/        # React Context (Auth, Theme)
├── hooks/           # Custom hooks
├── navigation/      # React Navigation setup
├── screens/
│   ├── auth/        # Login, Register
│   ├── courses/     # Course list, detail
│   ├── profile/     # User profile
│   └── quiz/        # Quiz taking interface
├── services/        # API client
└── types/           # TypeScript types
```

**Key Patterns:**
- React Navigation (Stack + Bottom Tabs)
- Expo SDK (~49.0)
- React Native 0.72.6
- TypeScript throughout

### API Endpoints

All endpoints prefixed with `/api`

**Authentication (`/api/auth`):**
- POST `/register` - Create new user
- POST `/login` - Get access + refresh tokens
- POST `/refresh-token` - Refresh access token
- GET `/me` - Current user info (requires auth)
- POST `/logout` - Invalidate tokens (requires auth)

**Users (`/api/users`):**
- GET `/` - List users (admin only)
- GET `/:id` - User details
- PUT `/:id` - Update user
- DELETE `/:id` - Delete user (admin only)

**Courses (`/api/courses`):**
- GET `/` - List courses
- GET `/:id` - Course details
- POST `/` - Create course (instructor+)
- PUT `/:id` - Update course
- DELETE `/:id` - Delete course (admin only)

**Quizzes (`/api/quizzes`):**
- GET `/` - List quizzes
- POST `/` - Create quiz
- POST `/:id/attempt` - Start quiz attempt
- POST `/attempt/:attemptId/submit` - Submit answers

**Enrollments (`/api/enrollments`):**
- POST `/enroll/:courseId` - Enroll in course
- GET `/my-courses` - User's enrolled courses

**Other Routes:** `/api/contents`, `/api/questions`, `/api/exams`, `/api/reports`

## Important Implementation Notes

### Authentication Middleware Usage
Always use auth middleware for protected routes:
```javascript
const { authenticate, authorize } = require('../middleware/auth.middleware');

// Require authentication
router.get('/protected', authenticate, handler);

// Require specific role(s)
router.post('/admin', authenticate, authorize('admin', 'super_admin'), handler);
```

### Sequelize Model Associations
All associations defined in `model.associate(models)` method. Include related data:
```javascript
const course = await db.Course.findByPk(id, {
  include: [
    { model: db.Module, as: 'modules' },
    { model: db.User, as: 'instructor' }
  ]
});
```

### Environment Variables
Backend uses `.env` file with sensible defaults. Key variables:
- `PORT` (default: 5000)
- `NODE_ENV` (development/production)
- `DATABASE_URL` or individual DB_ variables
- `JWT_SECRET`, `JWT_ACCESS_EXPIRY`, `JWT_REFRESH_EXPIRY`

### Error Handling
Use consistent error responses:
```javascript
res.status(404).json({
  error: 'Not Found',
  message: 'Resource not found'
});
```

### Planned Features (Not Yet Implemented)
Reference PROJECT_PLAN.md for the 50-step implementation plan:
- Days 2-3: User CRUD, password reset, course prerequisites
- Days 4-5: Complete quiz engine, web UI scaffolding
- Days 6-7: WYSIWYG editor, video player (HLS), mobile quiz screens
- Days 8: Optical form reader (OpenCV, camera integration) - 10.5 points
- Days 9: Safe Exam Browser detection, kiosk mode, proctoring
- Days 10: SCORM player, BigBlueButton integration, reporting dashboard

When working on planned features, reference the PROJECT_PLAN.md for priorities and point values.

## Testing Notes

- Backend uses Jest + Supertest
- Test users available after seeding (see above)
- Use `/health` endpoint to verify server is running
- JWT tokens returned in login response: `{ accessToken, refreshToken }`

## Special Considerations

### Hierarchical Modules
Modules support parent-child relationships via `parentId` field. This enables nested course structure (e.g., Course > Unit > Lesson).

### Safe Exam Browser (SEB)
Exam model includes:
- `allowedBrowserKeys`: Array of SEB browser keys
- `configKey`: SEB configuration key
- `requireSEB`: Boolean to enforce SEB-only access
- ExamAttempt tracks `browserFingerprint`, `ipAddress`, `userAgent`

### Proctoring Data
ExamAttempt stores:
- `proctoringData`: JSONB for webcam snapshots, screen recordings metadata
- `violationFlags`: Array of detected violations

### Content Types
Content model supports multiple types:
- `video`, `pdf`, `scorm`, `h5p`, `document`, `external_link`, `embed`
- SCORM and xAPI integration points prepared but not fully implemented
