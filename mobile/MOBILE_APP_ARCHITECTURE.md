# LMS Mobile App - Mimari ve Ozellik Dokumantasyonu

## Genel Bakis

LMS Mobile uygulamasi, ogretmenler ve ogrenciler icin farkli ozellikler sunan bir ogrenme yonetim sistemi mobil uygulamasidir.

**KRITIK**: Mobil uygulama uzerinden SINAV GIRME OZELLIGI YOKTUR. Sinavlar guvenlik nedeniyle yalnizca web veya masaustu uygulamasi uzerinden Safe Exam Browser (SEB) ile alinabilir.

---

## Teknik Altyapi

### Expo SDK 54 Uyumlulugu

```json
{
  "expo": "~54.0.10",
  "react": "19.0.0",
  "react-native": "0.79.2"
}
```

**NOT**: Expo Go uygulamanizin SDK 54 olmasi gerekmektedir. Eski SDK versiyonlari (52, 49 vs.) uyumlu degildir.

### Temel Bagimliliklar

| Paket | Versiyon | Aciklama |
|-------|----------|----------|
| expo | ~54.0.10 | Expo SDK 54 |
| react | 19.0.0 | React 19 |
| react-native | 0.79.2 | React Native |
| expo-camera | ~17.0.8 | Kamera API (CameraView) |
| expo-notifications | ~0.31.2 | Push bildirimleri |
| expo-image-manipulator | ~13.1.4 | Goruntu isleme |
| @react-navigation/native | ^7.1.6 | Navigasyon |
| @react-navigation/bottom-tabs | ^7.3.10 | Alt tab navigasyon |

---

## Kullanici Rolleri ve Yetkileri

### Ogretmen/Admin Rolleri
- `super_admin`
- `admin`
- `instructor`
- `assistant`

### Ogrenci Rolleri
- `student`
- `guest`

---

## Ekran Yapisi

### Ogretmen/Admin Icin Tab Yapisi

```
[Dersler] [Tarayici] [Profil]
    |         |          |
    v         v          v
CourseList  OpticalForm  Profile
    |         Reader
    v
CourseDetail
```

**Ozellikler:**
1. **Dersler** - Ders olusturma, duzenleme, yonetim
2. **Tarayici** - Optik form okuyucu (kamera ile OMR)
3. **Profil** - Kullanici bilgileri ve ayarlar

### Ogrenci Icin Tab Yapisi

```
[Dersler] [Sinavlar] [Profil]
    |         |          |
    v         v          v
CourseList  ExamNotif   Profile
    |       Screen
    v
CourseDetail
```

**Ozellikler:**
1. **Dersler** - Kayitli dersleri goruntuleme
2. **Sinavlar** - Sinav bildirimleri (SINAV GIRME YOK)
3. **Profil** - Kullanici bilgileri

---

## Ogrenci Sinav Ekrani Detayi

### StudentExamNotificationsScreen

Bu ekran ogrencilere atanan sinavlari gosterir ancak **SINAV GIRME BUTONU YOKTUR**.

**Gosterilen Bilgiler:**
- Sinav adi ve ders bilgisi
- Tarih ve saat
- Sure (dakika)
- Konum (varsa)
- Durum (Yaklasiyor, Tamamlandi, Kacirdiniz)
- Tamamlanan sinavlar icin sonuc
- Safe Exam Browser gerekliligi

**Kritik Uyari Mesaji:**
```
[!] Sinava girmek icin bilgisayar kullanin

Sinavlar guvenlik nedeniyle yalnizca web veya masaustu
uygulamasi uzerinden alinabilir. Lutfen sinav saatinde
bilgisayarinizdan giris yapin.

[Web Uygulamasini Ac]
```

### Sinav Durumu Renkleri
- **Yaklasiyor**: Mavi (#3B82F6)
- **Devam Ediyor**: Yesil (#10B981)
- **Tamamlandi**: Gri (#6B7280)
- **Kacirdiniz**: Kirmizi (#EF4444)

---

## Optik Form Okuyucu (Ogretmen Icin)

### OpticalFormReaderScreen

Ogretmenlerin cevap kagitlarini taramasini saglayan ekran.

**Ozellikler:**
1. Kamera ile fotograf cekme
2. Galeriden goruntu secme
3. Goruntu on isleme (resize, crop)
4. Daire tespit simulasyonu
5. Manuel duzeltme arayuzu
6. JSON formatinda sonuc cikarimi

**SDK 54 Guncellemeleri:**
- `Camera` -> `CameraView` degisikligi
- `CameraType.back` -> `facing="back"`
- `useCameraPermissions()` hook kullanimi
- `MediaLibrary.usePermissions()` hook kullanimi

**Tarama Adimlari:**
1. Goruntu yakalaniyor
2. Form koseleri tespit ediliyor
3. Perspektif duzeltiliyor
4. Ikili formata donusturuluyor
5. Daireler tespit ediliyor
6. Cevaplar okunuyor

**Sonuc Formati:**
```typescript
interface ScanResult {
  formId: string;
  studentId: string;
  bubbles: BubbleResult[];
  totalQuestions: number;
  answeredQuestions: number;
  scanDate: string;
  imageUri?: string;
}

interface BubbleResult {
  questionNumber: number;
  selectedOption: string | null; // 'A', 'B', 'C', 'D' veya null
  confidence: number; // 0-1 arasi
}
```

---

## API Entegrasyonu

### Backend Endpoint'leri

```
Base URL: http://localhost:5000/api

Auth:
  POST /auth/login
  POST /auth/register
  POST /auth/refresh-token
  GET  /auth/me

Courses:
  GET  /courses
  GET  /courses/:id
  POST /courses (instructor+)

Exams:
  GET  /exams
  GET  /exams/:id

Enrollments:
  GET  /enrollments/my-courses
  POST /enrollments/enroll/:courseId
```

---

## Dosya Yapisi

```
mobile/
├── src/
│   ├── contexts/
│   │   ├── AuthContext.tsx      # Kimlik dogrulama context
│   │   └── ThemeContext.tsx     # Tema context
│   ├── navigation/
│   │   ├── AppNavigator.tsx     # Ana navigator
│   │   ├── AuthNavigator.tsx    # Auth ekranlari
│   │   └── TabNavigator.tsx     # Role-based tab navigator
│   ├── screens/
│   │   ├── auth/
│   │   │   ├── LoginScreen.tsx
│   │   │   └── RegisterScreen.tsx
│   │   ├── courses/
│   │   │   ├── CourseListScreen.tsx
│   │   │   └── CourseDetailScreen.tsx
│   │   ├── exams/
│   │   │   └── StudentExamNotificationsScreen.tsx  # YENi
│   │   ├── profile/
│   │   │   └── ProfileScreen.tsx
│   │   └── scanner/
│   │       └── OpticalFormReaderScreen.tsx
│   └── services/
│       └── api.ts               # API client
├── assets/
│   ├── icon.png
│   ├── splash-icon.png
│   └── adaptive-icon.png
├── app.json                     # Expo konfigurasyonu
├── package.json                 # Bagimliliklar
└── MOBILE_APP_ARCHITECTURE.md   # Bu dosya
```

---

## Kurulum ve Calistirma

### Gereksinimler
- Node.js >= 20.19.4
- npm veya yarn
- Expo Go uygulamasi (iOS/Android)
- Expo CLI

### Kurulum Adimlari

```powershell
# 1. Mobil dizinine git
cd mobile

# 2. Eski node_modules ve lock dosyasini sil
Remove-Item -Recurse -Force node_modules -ErrorAction SilentlyContinue
Remove-Item package-lock.json -ErrorAction SilentlyContinue

# 3. Bagimliliklari yukle
npm install

# 4. Expo ile baslat (tunnel modu)
npx expo start --tunnel
```

### Test Komutlari

```bash
# Development server
npm start

# Tunnel mode (LAN disinda erisim)
npm run start:tunnel

# Android emulator
npm run android

# iOS simulator
npm run ios
```

---

## Guvenlik Notlari

### Sinav Guvenligi
1. Mobil uygulama uzerinden sinav ALINAMAZ
2. Tum sinavlar Safe Exam Browser (SEB) gerektirir
3. Web/Desktop uygulamasi zorunludur
4. Ogrencilere acik uyari mesaji gosterilir

### Kamera Izinleri
- Sadece ogretmen/admin rolundeki kullanicilar optik form okuyucuyu gorebilir
- Kamera izni acikca istenir
- Galeri erisimi opsiyoneldir

---

## Gelecek Gelistirmeler

1. **Gercek OMR Entegrasyonu** - OpenCV veya TensorFlow.js ile gercek daire tespiti
2. **Offline Mod** - Ders iceriklerinin yerel onbelleklenmesi
3. **Push Bildirimleri** - Sinav hatirlatmalari
4. **Biometrik Giris** - Parmak izi / Face ID desteği
5. **Dark Mode** - Tema destegi

---

## Sorun Giderme

### "Project is incompatible with this version of Expo Go"
- package.json'daki expo versiyonunu kontrol edin
- `npx expo install --fix` komutunu calistirin
- node_modules'u silip yeniden yukleyin

### "TurboModuleRegistry.getEnforcing(...): 'PlatformConstants' could not be found"
- React Native versiyonu uyumsuz olabilir
- SDK 54 icin React Native 0.79.2 kullanin

### Kamera calismiyorsa
- Izinleri kontrol edin (app.json plugins)
- CameraView API'sini kullandiginizdan emin olun (Camera degil)
- `useCameraPermissions()` hook'unu kullanin

---

## Iletisim

LMS Gelistirme Ekibi
