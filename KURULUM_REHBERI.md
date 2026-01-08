# LMS Projesi - Kurulum ve Test Rehberi

## 📋 Gereksinimler

Sisteminizde şunların kurulu olması gerekiyor:

- **Node.js** v16+ (önerilen: v18 veya v20)
- **PostgreSQL** v14+ (önerilen: v16)
- **npm** veya **yarn**
- **Git** (opsiyonel)

---

## 🗄️ ADIM 1: PostgreSQL Kurulumu ve Veritabanı Oluşturma

### PostgreSQL İndirme ve Kurma

1. **PostgreSQL'i indirin:**
   - https://www.postgresql.org/download/windows/
   - Installer'ı çalıştırın
   - Kurulum sırasında şifre belirleyin (önerilen: `postgres`)

2. **pgAdmin'i açın** (PostgreSQL ile birlikte gelir)
   - Veya komut satırından `psql` kullanın

### Veritabanını Oluşturma

#### Yöntem 1: pgAdmin ile (GUI)
1. pgAdmin'i açın
2. Sol panelden "Servers" > "PostgreSQL 16" > sağ tık
3. "Create" > "Database" seçin
4. Database name: `lms_db`
5. Owner: `postgres`
6. Save'e tıklayın

#### Yöntem 2: Komut Satırı ile
```bash
# PostgreSQL komut satırını açın (psql)
psql -U postgres

# Veritabanını oluşturun
CREATE DATABASE lms_db;

# Veritabanlarını listeleyin (kontrol için)
\l

# Çıkış
\q
```

### Veritabanı Bağlantısını Test Etme
```bash
psql -U postgres -d lms_db
# Başarılı bağlantı: lms_db=# promptu göreceksiniz
```

---

## 🔧 ADIM 2: Backend (API Server) Kurulumu

### 2.1 Backend Klasörüne Gidin
```bash
cd C:\Users\Monster\OneDrive\Desktop\lms_project\backend
```

### 2.2 Bağımlılıkları Yükleyin
```bash
npm install
```

**Not:** İlk kurulumda 1-2 dakika sürebilir.

### 2.3 .env Dosyası Oluşturun

`.env.example` dosyasını kopyalayıp `.env` olarak kaydedin:

```bash
# Windows Command Prompt
copy .env.example .env

# PowerShell
Copy-Item .env.example .env
```

`.env` dosyasını açın ve şu ayarları yapın:
```env
PORT=5000
NODE_ENV=development

# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=lms_db
DB_USER=postgres
DB_PASSWORD=postgres

# JWT
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_ACCESS_EXPIRY=24h
JWT_REFRESH_EXPIRY=7d
```

**ÖNEMLİ:** `DB_PASSWORD` değerini PostgreSQL'e kurulum sırasında belirlediğiniz şifre ile değiştirin!

### 2.4 Veritabanını Seed Edin (Test Verilerini Yükleyin)
```bash
npm run seed
```

**Beklenen Çıktı:**
```
Database synced successfully!
Seeding database...
✓ Roles seeded
✓ Users seeded
✓ Courses seeded
✓ Quizzes seeded
Database seeded successfully!
```

### 2.5 Backend'i Başlatın
```bash
npm run dev
```

**Beklenen Çıktı:**
```
Server running on port 5000
Database connected successfully
```

### 2.6 Backend'i Test Edin

Tarayıcınızda açın:
- **Health Check:** http://localhost:5000/health
- **Beklenen Sonuç:** `{"status":"ok","timestamp":"..."}`

Veya curl ile:
```bash
curl http://localhost:5000/health
```

**Backend çalışıyor! ✅** Bu terminali açık bırakın.

---

## 🌐 ADIM 3: Web Frontend Kurulumu

### 3.1 YENİ Terminal Açın

Backend terminali açık bırakarak yeni bir terminal açın.

### 3.2 Web Klasörüne Gidin
```bash
cd C:\Users\Monster\OneDrive\Desktop\lms_project\web
```

### 3.3 Bağımlılıkları Yükleyin
```bash
npm install
```

### 3.4 .env.local Dosyası Oluşturun

```bash
# Windows Command Prompt
copy .env.example .env.local

# PowerShell
Copy-Item .env.example .env.local
```

`.env.local` dosyasını açın ve kontrol edin:
```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
NEXT_PUBLIC_APP_NAME=LMS Platform
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 3.5 Web Uygulamasını Başlatın
```bash
npm run dev
```

**Beklenen Çıktı:**
```
ready - started server on 0.0.0.0:3000, url: http://localhost:3000
```

### 3.6 Web'i Test Edin

Tarayıcınızda açın:
- **Ana Sayfa:** http://localhost:3000
- **Login:** http://localhost:3000/login

**Test Kullanıcıları:**
| Rol | Email | Şifre |
|-----|-------|-------|
| Admin | admin@lms.com | password123 |
| Instructor | instructor@lms.com | password123 |
| Student | student@lms.com | password123 |

**Web çalışıyor! ✅** Bu terminali de açık bırakın.

---

## 📱 ADIM 4: Mobile App Kurulumu (Opsiyonel)

### 4.1 YENİ Terminal Açın

### 4.2 Mobile Klasörüne Gidin
```bash
cd C:\Users\Monster\OneDrive\Desktop\lms_project\mobile
```

### 4.3 Bağımlılıkları Yükleyin
```bash
npm install
```

### 4.4 Expo'yu Başlatın
```bash
npm start
```

**Beklenen Çıktı:**
```
› Metro waiting on exp://192.168.1.x:8081
› Scan the QR code above with Expo Go (Android) or the Camera app (iOS)
```

### 4.5 Mobile'ı Test Edin

**Seçenek 1: Fiziksel Cihaz (Önerilen)**
1. Telefonunuza **Expo Go** uygulamasını yükleyin:
   - Android: https://play.google.com/store/apps/details?id=host.exp.exponent
   - iOS: https://apps.apple.com/app/expo-go/id982107779

2. QR kodu tarayın
3. Uygulama açılacak

**Seçenek 2: Emulator**
- Android: Terminal'de `a` tuşuna basın
- iOS: Terminal'de `i` tuşuna basın

**Not:** API bağlantısı için `mobile/src/services/api.ts` dosyasında `API_URL`'yi bilgisayarınızın IP'si ile güncelleyin:
```typescript
const API_URL = 'http://192.168.1.X:5000/api'; // X'i kendi IP'nizle değiştirin
```

IP'nizi öğrenmek için:
```bash
# Windows
ipconfig
# "IPv4 Address" değerine bakın
```

---

## 🖥️ ADIM 5: Desktop App Kurulumu (Opsiyonel)

### 5.1 YENİ Terminal Açın

### 5.2 Desktop Klasörüne Gidin
```bash
cd C:\Users\Monster\OneDrive\Desktop\lms_project\desktop
```

### 5.3 Bağımlılıkları Yükleyin
```bash
npm install
```

### 5.4 Desktop Uygulamasını Başlatın
```bash
npm start
```

**Electron penceresi açılacak** - Web uygulamasını Electron içinde göreceksiniz.

**Safe Exam Browser modunu test etmek için:**
- Uygulama içinde Settings > Enable Kiosk Mode
- Tam ekran ve kısıtlı erişim aktif olacak

---

## 🧪 ADIM 6: Temel Test Senaryoları

### Senaryo 1: Kullanıcı Girişi ve Dashboard
1. http://localhost:3000/login adresine gidin
2. Email: `student@lms.com`, Şifre: `password123`
3. Login butonuna tıklayın
4. **Beklenen:** Student dashboard'a yönlendirildiniz
5. Sol sidebar'dan "My Learning" seçin
6. **Beklenen:** Kayıtlı kurslarınızı görüyorsunuz

### Senaryo 2: Admin Dashboard
1. Logout olun (sağ üst köşe)
2. Email: `admin@lms.com`, Şifre: `password123` ile giriş yapın
3. Sol sidebar'dan "Admin" seçin
4. **Beklenen:**
   - Total Users, Courses, Enrollments istatistikleri
   - Recent Users tablosu
   - Recent Courses tablosu
   - System Status (hepsi yeşil)

### Senaryo 3: Kurs Görüntüleme
1. Sol sidebar'dan "Courses" seçin
2. **Beklenen:** Kurs listesi görünüyor
3. Bir kursa tıklayın
4. **Beklenen:** Kurs detay sayfası (modules, contents, enroll butonu)

### Senaryo 4: Quiz Alma
1. Student hesabıyla giriş yapın
2. Bir kursa kayıt olun (Enroll butonu)
3. Quiz sekmesine gidin
4. "Start Quiz" butonuna tıklayın
5. **Beklenen:** Quiz soruları görünüyor
6. Soruları yanıtlayın ve "Submit" edin
7. **Beklenen:** Sonuçlar ve puanınız görünüyor

### Senaryo 5: Report Görüntüleme (Admin)
1. Admin hesabıyla giriş yapın
2. Tarayıcıda direkt gidin:
   - http://localhost:5000/api/reports/enrollments
   - http://localhost:5000/api/reports/quizzes
3. **Beklenen:** JSON formatında rapor verileri

---

## 🐛 Sorun Giderme

### Backend Başlamıyor
**Hata:** `connection refused` veya `ECONNREFUSED`
**Çözüm:**
- PostgreSQL servisinin çalıştığından emin olun
- `.env` dosyasındaki DB şifresini kontrol edin
- Port 5000'in kullanımda olmadığından emin olun

```bash
# PostgreSQL servisini kontrol et (Windows)
# Görev Yöneticisi > Hizmetler > postgresql-x64-16
```

### Web Uygulaması Backend'e Bağlanamıyor
**Hata:** `Network Error` veya `ERR_CONNECTION_REFUSED`
**Çözüm:**
- Backend'in çalıştığından emin olun (http://localhost:5000/health test edin)
- `.env.local` dosyasında `NEXT_PUBLIC_API_URL` doğru mu kontrol edin
- Tarayıcı console'unda hata mesajlarına bakın (F12)

### Mobile App Bağlanamıyor
**Hata:** `Network request failed`
**Çözüm:**
- API_URL'de localhost yerine bilgisayarınızın IP adresini kullanın
- Telefon ve bilgisayar aynı WiFi ağında mı kontrol edin
- Backend'in dış bağlantılara açık olduğundan emin olun

### Port Zaten Kullanımda
**Hata:** `Port 3000 is already in use`
**Çözüm:**
```bash
# Port'u kullanan işlemi bulup sonlandırın (Windows)
netstat -ano | findstr :3000
taskkill /PID <PID_NUMBER> /F

# Veya farklı bir port kullanın
PORT=3001 npm run dev
```

### Database Seed Hatası
**Hata:** `Table already exists`
**Çözüm:**
```bash
# Veritabanını sıfırlayın
npm run db:reset

# Veya manuel:
psql -U postgres
DROP DATABASE lms_db;
CREATE DATABASE lms_db;
\q

# Sonra tekrar seed edin
npm run seed
```

---

## 📊 Test Checklist

Tüm özelliklerin çalıştığını doğrulamak için:

### Backend ✅
- [ ] Server başladı (http://localhost:5000/health)
- [ ] Database bağlantısı başarılı
- [ ] Seed data yüklendi
- [ ] Login endpoint çalışıyor (POST /api/auth/login)
- [ ] Users endpoint çalışıyor (GET /api/users)

### Web ✅
- [ ] Sayfa açıldı (http://localhost:3000)
- [ ] Login sayfası çalışıyor
- [ ] Student dashboard görüntüleniyor
- [ ] Admin dashboard görüntüleniyor
- [ ] Courses listesi yükleniyor
- [ ] Course detail sayfası çalışıyor
- [ ] Dark mode toggle çalışıyor

### Mobile ✅
- [ ] Expo başladı
- [ ] QR kod taranabiliyor
- [ ] Login ekranı görünüyor
- [ ] API bağlantısı çalışıyor
- [ ] Course list yükleniyor

### Desktop ✅
- [ ] Electron penceresi açıldı
- [ ] Web içeriği yükleniyor
- [ ] Kiosk mode test edildi

---

## 🎓 Sonraki Adımlar

Başarıyla çalıştırdıysanız:

1. **Farklı roller ile test edin:**
   - Admin: Tüm yönetim panellerine erişim
   - Instructor: Kurs oluşturma ve yönetme
   - Student: Kurslara kayıt olma ve quiz alma

2. **API endpoint'lerini keşfedin:**
   - Postman veya Thunder Client kullanın
   - API dokümantasyonu: CLAUDE.md dosyasında

3. **Kendi verilerinizi ekleyin:**
   - Yeni kurslar oluşturun
   - Quiz soruları ekleyin
   - Kullanıcı kayıtları yapın

4. **Production için hazırlık:**
   - `.env` dosyalarında güvenli şifreler kullanın
   - PostgreSQL production database oluşturun
   - Build komutlarını çalıştırın

---

## 💡 Yararlı Komutlar

```bash
# Backend
npm run dev          # Development mode (hot reload)
npm start           # Production mode
npm run seed        # Database'i seed et
npm run db:reset    # Database'i sıfırla ve tekrar seed et
npm test            # Testleri çalıştır

# Web
npm run dev         # Development server
npm run build       # Production build
npm start           # Production server
npm run lint        # Linting

# Mobile
npm start           # Expo dev server
npm run android     # Android emulator
npm run ios         # iOS simulator

# Desktop
npm start           # Electron app
npm run build       # Distributable oluştur
npm run build:win   # Windows installer
```

---

## 📞 Destek

Sorun yaşıyorsanız:
1. Console log'larını kontrol edin
2. `.env` dosyalarını doğrulayın
3. Servislerin çalıştığından emin olun
4. Bu dokümandaki "Sorun Giderme" bölümüne bakın

Başarılar! 🚀
