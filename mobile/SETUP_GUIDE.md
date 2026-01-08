# LMS Mobile App - Setup Guide

## Yapilan Degisiklikler

1. **Assets klasorune eksik dosyalar eklendi:**
   - `icon.png` (1024x1024)
   - `splash-icon.png` (200x200)
   - `adaptive-icon.png` (1024x1024)
   - `favicon.png` (48x48)
   - `notification-icon.png` (96x96)

2. **App.tsx tamamen yeniden yazildi:**
   - Tum ekranlar tek dosyada (daha basit)
   - Login, Home, Courses, Profile ekranlari
   - AuthContext entegre
   - Tab navigation calisir durumda

3. **app.json basitlestirildi:**
   - Gereksiz plugin'ler kaldirildi
   - SDK 54 uyumlu

4. **API URL guncellendi:**
   - IP adresi: `10.116.34.77:5000`
   - Bu IP adresinizi degistirmeniz gerekebilir!

## Calistirma Adimlari

### 1. Terminal Acin (PowerShell veya CMD)

```powershell
cd C:\Users\Monster\OneDrive\Desktop\lms_project\mobile
```

### 2. Bagimliliklar Zaten Kuruldu

Eger hata alirsan:
```powershell
npm install
```

### 3. Expo'yu Baslat

```powershell
npx expo start --clear
```

### 4. QR Kodunu Tarat

- iPhone'unuzda Expo Go uygulamasini acin
- QR kodunu tarayin
- Uygulama acilacak!

## Onemli Notlar

### IP Adresi Degistirme

Eger farkli bir WiFi agina baglandiysaniz veya IP degistiyse:

1. `App.tsx` dosyasini acin
2. 42. satirdaki IP adresini guncelleyin:
```typescript
const API_BASE_URL = 'http://SIZIN_IP_ADRESINIZ:5000';
```

IP adresinizi bulmak icin:
```powershell
ipconfig
```
"IPv4 Address" satirini arayin.

### Backend Calistirma

Backend'in calisiyor olmasi gerekiyor:
```powershell
cd C:\Users\Monster\OneDrive\Desktop\lms_project\backend
npm run dev
```

### Expo Go Guncel Mi?

iPhone'unuzdaki Expo Go uygulamasinin SDK 54 destekliyor olmasi gerekiyor.
App Store'dan guncelleyin.

### Ayni WiFi Aginda misiniz?

Telefon ve bilgisayar AYNI WiFi agina bagli olmali!

## Test Kullanicilari

| Rol | Email | Sifre |
|-----|-------|-------|
| Admin | admin@lms.com | password123 |
| Instructor | instructor@lms.com | password123 |
| Student | student@lms.com | password123 |

## Sorun Giderme

### "There was a problem running the requested app"

1. Expo Go'yu tamamen kapatip yeniden acin
2. `npx expo start --clear` ile yeniden baslatin
3. Cache temizleyin:
   ```powershell
   Remove-Item -Recurse -Force .expo
   npx expo start --clear
   ```

### "Network request failed"

1. Backend calistigini kontrol edin: `http://localhost:5000/health`
2. IP adresini kontrol edin
3. Telefon ve bilgisayar ayni WiFi'de mi?
4. Windows Firewall 5000 portunu engelliyor olabilir

### Metro Bundler Hatasi

```powershell
npx expo start --clear --lan
```

### Tunnel Hatasi

Tunnel yerine LAN kullanin:
```powershell
npx expo start --lan
```

## Hizli Baslatma

```powershell
# Terminal 1 - Backend
cd C:\Users\Monster\OneDrive\Desktop\lms_project\backend
npm run dev

# Terminal 2 - Mobile
cd C:\Users\Monster\OneDrive\Desktop\lms_project\mobile
npx expo start --clear --lan
```

iPhone'da QR kodu tarayin ve test edin!
