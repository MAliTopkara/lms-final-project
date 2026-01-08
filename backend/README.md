# LMS Backend API

Kapsamlı Öğrenim Yönetim Sistemi (Learning Management System) Backend API

## Teknoloji Stack

- **Runtime:** Node.js 20.x LTS
- **Framework:** Express.js
- **Database:** PostgreSQL 16.x
- **ORM:** Sequelize
- **Authentication:** JWT (JSON Web Tokens)
- **Password Hashing:** bcryptjs

## Kurulum

### 1. Bağımlılıkları Yükleyin

```bash
npm install
```

### 2. PostgreSQL Kurulumu

PostgreSQL 16.x kurulu olmalıdır. Varsayılan ayarlar:
- Host: localhost
- Port: 5432
- User: postgres
- Password: postgres
- Database: lms_db

### 3. Environment Variables

`.env` dosyasını düzenleyin (zaten mevcutsa varsayılan ayarlar kullanılır).

### 4. Database'i Oluşturun

```bash
# PostgreSQL'e bağlanın
psql -U postgres

# Database oluşturun
CREATE DATABASE lms_db;

# Çıkın
\q
```

### 5. Seed Data ile Başlatın

```bash
npm run seed
```

Bu komut:
- Tüm tabloları oluşturur
- Rolleri ekler (super_admin, admin, instructor, assistant, student, guest)
- Test kullanıcıları oluşturur
- Örnek ders içeriği ekler

## Çalıştırma

### Development Mode (nodemon ile)

```bash
npm run dev
```

### Production Mode

```bash
npm start
```

Server `http://localhost:5000` adresinde çalışacaktır.

## Test Kullanıcıları

Seed data çalıştırıldıktan sonra şu kullanıcılar kullanılabilir:

| Rol | Email | Username | Password |
|-----|-------|----------|----------|
| Super Admin | admin@lms.com | admin | password123 |
| Instructor | instructor@lms.com | instructor | password123 |
| Student | student@lms.com | student | password123 |

## API Endpoints

### Health Check
- `GET /health` - Server durumu

### Authentication (`/api/auth`)
- `POST /api/auth/register` - Yeni kullanıcı kaydı
- `POST /api/auth/login` - Giriş yap
- `POST /api/auth/refresh-token` - Token yenile
- `GET /api/auth/me` - Mevcut kullanıcı bilgisi (Auth required)
- `POST /api/auth/logout` - Çıkış yap (Auth required)

### Users (`/api/users`)
- `GET /api/users` - Tüm kullanıcılar (Admin only)
- `GET /api/users/:id` - Kullanıcı detayı
- `PUT /api/users/:id` - Kullanıcı güncelle
- `DELETE /api/users/:id` - Kullanıcı sil (Admin only)

### Courses (`/api/courses`)
- `GET /api/courses` - Tüm dersler
- `GET /api/courses/:id` - Ders detayı
- `POST /api/courses` - Ders oluştur (Instructor+)
- `PUT /api/courses/:id` - Ders güncelle
- `DELETE /api/courses/:id` - Ders sil (Admin only)

### Quizzes (`/api/quizzes`)
- `GET /api/quizzes` - Sınavları listele
- `POST /api/quizzes` - Sınav oluştur
- `POST /api/quizzes/:id/attempt` - Sınava başla
- `POST /api/quizzes/attempt/:attemptId/submit` - Sınavı gönder

### Enrollments (`/api/enrollments`)
- `POST /api/enrollments/enroll/:courseId` - Derse kaydol
- `GET /api/enrollments/my-courses` - Kayıtlı derslerim

### Contents (`/api/contents`)
- `GET /api/contents/:id` - İçerik detayı
- `POST /api/contents/:id/progress` - İlerleme güncelle

### Questions (`/api/questions`)
- `GET /api/questions` - Soru bankası (Instructor+)
- `POST /api/questions` - Soru oluştur (Instructor+)

### Exams (`/api/exams`)
- `GET /api/exams` - Sınavları listele
- `POST /api/exams/:id/start` - Sınava başla
- `POST /api/exams/:id/submit` - Sınavı gönder

### Reports (`/api/reports`)
- `GET /api/reports/student/:studentId` - Öğrenci raporu
- `GET /api/reports/course/:courseId` - Ders raporu (Instructor+)

## Authentication Örneği

### 1. Register

```bash
POST /api/auth/register
Content-Type: application/json

{
  "email": "test@example.com",
  "username": "testuser",
  "password": "password123",
  "firstName": "Test",
  "lastName": "User"
}
```

### 2. Login

```bash
POST /api/auth/login
Content-Type: application/json

{
  "email": "admin@lms.com",
  "password": "password123"
}
```

Response:
```json
{
  "message": "Login successful",
  "user": {
    "id": "uuid",
    "email": "admin@lms.com",
    "roles": [...]
  },
  "tokens": {
    "accessToken": "eyJhbGc...",
    "refreshToken": "eyJhbGc..."
  }
}
```

### 3. Korumalı Endpoint'e Erişim

```bash
GET /api/auth/me
Authorization: Bearer <accessToken>
```

## Database Schema

### Ana Tablolar

- `users` - Kullanıcılar
- `roles` - Roller (super_admin, admin, instructor, assistant, student, guest)
- `user_roles` - Kullanıcı-Rol ilişkisi (many-to-many)
- `courses` - Dersler
- `modules` - Ders modülleri (hiyerarşik)
- `contents` - İçerikler (video, pdf, scorm, etc.)
- `enrollments` - Ders kayıtları
- `categories` - Kategoriler
- `quizzes` - Sınavlar
- `questions` - Soru bankası (12+ soru türü)
- `quiz_attempts` - Sınav denemeleri
- `answers` - Öğrenci cevapları
- `progress` - İçerik ilerleme takibi
- `grades` - Notlar
- `exams` - Sınavlar (Safe Exam Browser destekli)
- `exam_attempts` - Sınav denemeleri

## Özellikler

✅ JWT Authentication
✅ Role-Based Access Control (RBAC)
✅ 6 Farklı Rol
✅ Course Management (Hiyerarşik Modüller)
✅ 12+ Soru Türü Desteği
✅ Quiz & Exam System
✅ Progress Tracking
✅ Safe Exam Browser Desteği
✅ Proctoring Data Support
✅ Multi-language Support
✅ SCORM/xAPI Ready
⏳ File Upload (Coming soon)
⏳ Email Notifications (Coming soon)
⏳ Real-time Features (Coming soon)

## Geliştirme Notları

- Tüm şifreler bcrypt ile hashlenmiştir
- JWT token'lar 24 saat geçerlidir
- Refresh token'lar 7 gün geçerlidir
- Database migrations yerine Sequelize sync kullanılmaktadır (development)
- Production ortamında migrations kullanılması önerilir

## Proje Yapısı

```
backend/
├── src/
│   ├── config/          # Configuration files
│   ├── controllers/     # Request handlers
│   ├── middleware/      # Express middleware
│   ├── models/          # Sequelize models
│   ├── routes/          # API routes
│   ├── services/        # Business logic
│   ├── utils/           # Utility functions
│   ├── seeders/         # Database seeders
│   └── index.js         # Main server file
├── .env                 # Environment variables
├── package.json
└── README.md
```

## Lisans

MIT

## İletişim

Proje Sahibi: LMS Team
