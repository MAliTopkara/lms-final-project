# Mobile App Assets

Bu klasör mobil uygulama için gerekli asset dosyalarını içermelidir.

## Gerekli Dosyalar

### 1. icon.png
- **Boyut:** 1024x1024 px
- **Format:** PNG (şeffaf arka plan)
- **Açıklama:** Uygulama ana ikonu

### 2. splash.png
- **Boyut:** 1242x2436 px (veya daha büyük)
- **Format:** PNG
- **Açıklama:** Splash screen görüntüsü
- **Arka Plan:** Beyaz (#FFFFFF)

### 3. adaptive-icon.png (Android)
- **Boyut:** 1024x1024 px
- **Format:** PNG (şeffaf arka plan)
- **Açıklama:** Android adaptive icon foreground
- **Not:** Android 8.0+ için gerekli

### 4. favicon.png (Web)
- **Boyut:** 48x48 px
- **Format:** PNG
- **Açıklama:** Web versiyonu için favicon

### 5. notification-icon.png (Optional)
- **Boyut:** 96x96 px
- **Format:** PNG
- **Açıklama:** Push notification ikonu

## Placeholder Dosyalar

Gerçek tasarım dosyaları hazır olmadığı için, aşağıdaki komutları kullanarak basit placeholder dosyalar oluşturabilirsiniz:

### ImageMagick ile oluşturma:
```bash
# icon.png
convert -size 1024x1024 xc:#3B82F6 -gravity center -pointsize 200 -fill white -annotate +0+0 "LMS" icon.png

# splash.png
convert -size 1242x2436 xc:white -gravity center -pointsize 100 -fill #3B82F6 -annotate +0+0 "LMS\nLearning Management System" splash.png

# adaptive-icon.png
convert -size 1024x1024 xc:#3B82F6 -gravity center -pointsize 200 -fill white -annotate +0+0 "LMS" adaptive-icon.png

# favicon.png
convert -size 48x48 xc:#3B82F6 -gravity center -pointsize 20 -fill white -annotate +0+0 "LMS" favicon.png
```

### Online Tools:
- https://www.favicon-generator.org/
- https://appicon.co/
- https://makeappicon.com/

## Notlar

- Tüm ikonlar yüksek çözünürlüklü olmalı (retina display desteği)
- Splash screen uygulamanın yüklenmesi sırasında gösterilir
- Adaptive icon Android'de dinamik şekillerde görüntülenir
- Production için profesyonel tasarım önerilir
