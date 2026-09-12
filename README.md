# GoHard — Çalışma Takip

Sınav hazırlığı için manuel çalışma oturumlarını (soru çözümü / konu çalışma) takip eden web uygulaması. Veriler Firebase Firestore'da; giriş Google ile.

## Özellikler

- Google (Gmail) hesabıyla oturum açma
- Canlı kronometre ile çalışma oturumu (sayfayı kapatınca devam eder)
- İki oturum türü: **Soru Çözümü** (ders + kaynak + soru/doğru) ve **Konu Çalışma** (ders + opsiyonel kaynak)
- **Manuel/Ekstra giriş**: oturum başlatmadan dakika girerek geçmişe ekleme
- Ders ve kaynak listesini sen yönetirsin
- YKS27 — oturum başlatma ve istatistik aynı sayfada: toplam süre / soru / doğru / doğru oranı + günlük ve saatlik grafikler
- Geçmiş (Yönet sekmesinde) — ders oturumları, denemeler, antrenmanlar ve hobi kayıtları gün gün tek akışta; tür, tarih, ders ve kaynak filtreleriyle

## Kurulum

### 1. Bağımlılıklar
```bash
npm install
```

### 2. Firebase projesi
1. [Firebase Console](https://console.firebase.google.com)'da yeni proje oluştur.
2. **Authentication → Sign-in method → Google** sağlayıcısını etkinleştir.
3. **Firestore Database** oluştur (Production mode).
4. Proje ayarları → "</> Web app" ekle → config değerlerini al.
5. **Authentication → Settings → Authorized domains** kısmına `localhost`'un olduğundan emin ol.

### 3. Ortam değişkenleri
`.env.example` dosyasını `.env.local` olarak kopyalayıp Firebase config'inden doldur:

```
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_APP_ID=...
```

### 4. Firestore güvenlik kuralları
`firestore.rules` içeriğini Firebase Console → Firestore → **Rules** sekmesine yapıştırıp yayınla. Bu, kullanıcıların yalnız kendi verilerine erişmesini sağlar.

### 5. Geliştirme sunucusu
```bash
npm run dev
```
`http://localhost:5173` adresine git → Google ile giriş yap.

### 6. Build
```bash
npm run build
```
Çıktı `dist/` klasöründe; Firebase Hosting ile `firebase deploy` yaparak yayına alabilirsin.

## Akış

1. **Yönet** sekmesinden dersleri (Matematik, Fizik…) ve kaynakları (3Lü, Karekök vb.) ekle.
2. **YKS27**'de tür (Soru/Konu) seçip **Başlat**'a bas.
3. Çalışmayı bitirince **Bitir** → ders + kaynak + (soru türüyse) soru/doğru gir → **Kaydet**.
4. İstatistiği **YKS27** sayfasında, tüm kayıtları **Yönet → Geçmiş**'te takip et.
5. Oturum açmadan kayıt eklemek istersen YKS27 sayfasının altındaki **Manuel/Ekstra giriş**'i kullan.

## Teknoloji

React 18 + Vite + TypeScript · Tailwind CSS · Firebase Auth + Firestore · React Router v6
