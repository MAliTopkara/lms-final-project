# Desktop App Icons

Bu klasör Electron uygulaması için gerekli icon dosyalarını içermelidir.

## Gerekli Dosyalar

### 1. icon.png (Universal)
- **Boyut:** 512x512 px veya 1024x1024 px
- **Format:** PNG (şeffaf arka plan önerilir)
- **Açıklama:** Yüksek çözünürlüklü ana icon
- **Kullanım:** Linux ve genel amaçlar için

### 2. icon.ico (Windows)
- **Boyutlar:** Multi-resolution (16x16, 32x32, 48x48, 64x64, 128x128, 256x256)
- **Format:** ICO (Windows Icon)
- **Açıklama:** Windows executable ve taskbar ikonu
- **Kullanım:** Windows işletim sistemi

### 3. icon.icns (macOS)
- **Boyutlar:** Multi-resolution iconset
  - 16x16, 32x32, 64x64, 128x128, 256x256, 512x512, 1024x1024
  - Retina versions: 16x16@2x, 32x32@2x, 64x64@2x, vb.
- **Format:** ICNS (Apple Icon Image)
- **Açıklama:** macOS uygulama ikonu
- **Kullanım:** macOS işletim sistemi

## Icon Tasarım Önerileri

### Stil
- Modern, minimal ve profesyonel
- Eğitim/öğrenme temasını yansıtan
- Kitap, diploma, ya da öğrenme sembolü içerebilir
- Mavi renk tonları (primary color: #3B82F6)

### Teknik Gereksinimler
- Şeffaf arka plan (PNG için)
- Yüksek kontrast (tüm arka planlarda görünür olmalı)
- Kenarlarda minimum 10% padding
- Keskin köşelerden kaçının (yuvarlatılmış tercih edilir)

## Icon Oluşturma Araçları

### Online Tools
1. **Electron Icon Maker**: https://icon.kitchen/
   - Tek bir PNG'den tüm formatları oluşturur
   - Electron için optimize edilmiş

2. **ICO Converter**: https://icoconvert.com/
   - PNG'den ICO oluşturma
   - Multi-resolution desteği

3. **ICNS Creator**: https://cloudconvert.com/png-to-icns
   - PNG'den ICNS oluşturma
   - macOS için uygun

### Desktop Applications
1. **GIMP** (Free)
   - PNG düzenleme ve oluşturma
   - ICO plugin ile ico oluşturma

2. **Inkscape** (Free)
   - SVG'den PNG export
   - Ölçeklenebilir tasarımlar

3. **Adobe Illustrator / Photoshop** (Paid)
   - Profesyonel icon tasarımı
   - Export presets

### Command Line Tools

#### ImageMagick (PNG oluşturma)
```bash
# Basit renkli icon
convert -size 512x512 xc:#3B82F6 -gravity center \\
  -font Arial-Bold -pointsize 200 -fill white \\
  -annotate +0+0 "L" icon.png

# Yuvarlak kenarlı
convert icon.png -alpha set -virtual-pixel transparent \\
  -channel A -blur 0x8 -level 50%,100% +channel icon-rounded.png
```

#### png2icons (Tüm formatlar)
```bash
npm install -g png2icons
png2icons icon.png ./assets -icns -ico -png
```

#### electron-icon-maker
```bash
npm install -g electron-icon-maker
electron-icon-maker --input=icon.png --output=./assets
```

## Placeholder Icon Kullanımı

Bu klasörde `icon-placeholder.svg` dosyası bulunmaktadır. Bu geçici bir placeholder'dır.

**Production için mutlaka profesyonel bir icon tasarlayın!**

### SVG'den PNG Oluşturma
```bash
# Inkscape ile
inkscape icon-placeholder.svg -w 512 -h 512 -o icon.png

# ImageMagick ile
convert -density 300 -background none icon-placeholder.svg -resize 512x512 icon.png
```

### PNG'den ICO Oluşturma (Windows)
```bash
# ImageMagick ile
convert icon.png -define icon:auto-resize=256,128,64,48,32,16 icon.ico
```

### PNG'den ICNS Oluşturma (macOS)
```bash
# macOS'ta
mkdir icon.iconset
sips -z 16 16     icon.png --out icon.iconset/icon_16x16.png
sips -z 32 32     icon.png --out icon.iconset/icon_16x16@2x.png
sips -z 32 32     icon.png --out icon.iconset/icon_32x32.png
sips -z 64 64     icon.png --out icon.iconset/icon_32x32@2x.png
sips -z 128 128   icon.png --out icon.iconset/icon_128x128.png
sips -z 256 256   icon.png --out icon.iconset/icon_128x128@2x.png
sips -z 256 256   icon.png --out icon.iconset/icon_256x256.png
sips -z 512 512   icon.png --out icon.iconset/icon_256x256@2x.png
sips -z 512 512   icon.png --out icon.iconset/icon_512x512.png
sips -z 1024 1024 icon.png --out icon.iconset/icon_512x512@2x.png
iconutil -c icns icon.iconset
```

## Electron Builder Yapılandırması

`package.json` dosyasında icon dosyaları şu şekilde referans edilir:

```json
{
  "build": {
    "appId": "com.lms.app",
    "productName": "LMS App",
    "directories": {
      "output": "dist"
    },
    "files": ["main/**/*", "preload/**/*"],
    "win": {
      "icon": "assets/icon.ico",
      "target": ["nsis"]
    },
    "mac": {
      "icon": "assets/icon.icns",
      "category": "public.app-category.education"
    },
    "linux": {
      "icon": "assets/icon.png",
      "category": "Education"
    }
  }
}
```

## Test Etme

Icon'ları test etmek için:

```bash
# Build the app
npm run build

# Windows'ta exe'ye sağ tıklayıp "Properties" > "Details" kontrol edin
# macOS'ta app'i Finder'da görüntüleyin
# Linux'ta desktop entry'nin icon'unu kontrol edin
```

## Lisans ve Copyright

Icon tasarımı için mutlaka lisans haklarını kontrol edin:
- Ücretsiz icon'lar için kaynak belirtin
- Commercial use için lisans alın
- Kendi tasarımınızı kullanırsanız copyright ekleyin

## Kaynaklar

- **Icon Design Guidelines**: https://iconhandbook.co.uk/
- **Electron Icon Guide**: https://www.electronjs.org/docs/latest/tutorial/application-distribution
- **Apple HIG**: https://developer.apple.com/design/human-interface-guidelines/app-icons
- **Windows Icon Guidelines**: https://learn.microsoft.com/en-us/windows/apps/design/style/iconography/app-icon-design
