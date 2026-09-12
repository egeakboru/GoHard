# GoHard MCP sunucusu

Çalışma verisini Claude'a açan yerel bir MCP sunucusu. Araçların hepsi
**okur**; tek istisna takvime öğe ekleyen `gohard_calendar_add`. stdio
üzerinden konuşur, sadece kendi makinende çalışır, ek bir servis veya ücret
gerektirmez.

## Kurulum

Proje kökündeki `.mcp.json` sunucuyu tanımlar; Claude Code bu klasörde
başlatıldığında otomatik bağlanır. Sunucu `serviceAccountKey.json` dosyasını
proje kökünde arar.

Sunucu kodu değiştiğinde çalışan süreç eski kodla devam eder: değişikliğin
görünmesi için MCP bağlantısını yeniden başlat (ya da yeni oturum aç).

Ortam değişkenleri:

| Değişken | Zorunlu | Açıklama |
| --- | --- | --- |
| `GOHARD_EMAIL` | uid yoksa evet | Firebase Auth hesabının e-postası; uid buradan çözülür |
| `GOHARD_UID` | hayır | uid'yi doğrudan ver, Auth sorgusunu atla |
| `GOHARD_KEY` | hayır | Service account anahtarının yolu (varsayılan `serviceAccountKey.json`) |

Elle çalıştırmak için:

```bash
GOHARD_EMAIL=... npm run mcp
```

## Araçlar

| Araç | Ne döner |
| --- | --- |
| `gohard_taxonomy` | Ders, kaynak ve hoca listesi; okul/dershane ders süreleri |
| `gohard_sessions` | Aralıktaki kayıtlar tek tek (oturumlar + senkronlu denemeler) |
| `gohard_summary` | Ders / tür / gün / hafta / ay / günün saati / ders dinleme yeri bazında toplamlar |
| `gohard_goals` | Haftalık hedef ve gerçekleşen karşılaştırması |
| `gohard_records` | En iyi günler, en çok çalışılan hafta ve ay, ders bazlı zirveler, seri |
| `gohard_exams` | TYT/AYT denemeleri, bölüm bölüm netler, sonuç durumu |
| `gohard_calendar` | Etkinlik, görev ve ders programı öğeleri |
| `gohard_calendar_add` | Takvime etkinlik, görev ya da ders programı ekler (önizleme + onay) |

Tarih parametreleri `YYYY-MM-DD`, `today`, `tomorrow`, `-7d`, `+14d`, `-2w`, `-3m`, `week`
(bu haftanın Pazartesi'si) veya `month` (bu ayın 1'i) kabul eder. İşaretsiz
offset geriye sayılır.

## Uygulamayla aynı kurallar

- **Denemeler:** YKS27'den ya da Deneme sayfasından senkron özelliğinden sonra
  eklenen denemeler (`syncStats`) istatistiğe "Deneme" adlı sanal ders olarak
  girer. Soru sayısı sonuç girilene kadar türün tamamıdır (TYT 120, AYT 80);
  sonuç girilmemiş deneme doğru oranına katılmaz. Süre sayaçtan ya da formdan
  gelir, yoksa resmi süre (TYT 165, AYT 180 dk). Senkron öncesi denemeler
  yalnızca `gohard_exams`'te görünür.
- **Ders dinleme:** yer okul / dershane / özel ders (ya da belirtilmemiş).
  Okul/dershane günü ders ders ayrı kayıttır (süre = ders sayısı × ders süresi,
  teneffüs sayılmaz) ve tek oturum sayılır. `gohard_summary` içinde
  `excludeLecture` ile yer yer çıkarılabilir.
- **Rekorlar:** ders dinleme süresi yarım sayılır; en iyi hafta Pazartesi–Pazar.
- **Saat dağılımı:** süre oturumun kapladığı saatlere dakika dakika dağıtılır;
  okul/dershanede ders süresi aralığa orantılı yayılır.

## Takvime ekleme

`gohard_calendar_add` iki adımlıdır:

1. `confirm` verilmeden çağrılır: **hiçbir şey yazılmaz**; çözülmüş ders ve
   kaynak adları, saatler, geçmiş tarih ve çakışma/çift kayıt uyarılarıyla bir
   önizleme döner.
2. Kullanıcı onaylarsa aynı parametrelerle `confirm: true` verilir. Sunucu,
   aynı parametrelerle son 30 dakikada alınmış bir önizleme yoksa yazmayı
   reddeder; önizleme tek bir yazmada kullanılır.

Kurallar uygulamayla aynıdır: tüm gün öğe 00:00–23:59, bitiş başlangıçtan
önceyse ertesi gün biter, ders programında ders ve kaynak zorunlu (Soru +
Konu'da konu kaynağı da). Yazmada ad çözümü katıdır: "mat" hem "TYT Matematik"
hem "AYT Matematik"e uyuyorsa ilkini seçmez, hata verir. Düzenleme ve silme
yoktur; yanlış eklenen öğe uygulamadan silinir.

## Güvenlik

Firebase Admin SDK `firestore.rules`'u **tamamen bypass eder**. Bu yüzden:

- uid `firestore.mjs` içinde bir kez çözülür ve hiçbir araca parametre olarak
  açılmaz — model uydurduğu bir uid ile başka hesaba erişemez.
- Sunucu yalnızca stdio üzerinden konuşur. HTTP'ye açılırsa service account
  anahtarı internete açılmış olur; yapma.
- `serviceAccountKey.json` `.gitignore` içinde, commitlenmemeli.
- Tek yazma işlemi (`addCalendarItem`) yalnızca bu kullanıcının
  `calendarItems` koleksiyonuna yeni doküman ekler; mevcut veriyi değiştirmez
  veya silmez.

## Bakım notu

`rules.mjs`, `exams.mjs`, `analytics.mjs` ve `calendar-write.mjs` sırasıyla
`src/types.ts`, `src/lib/exams.ts`, `src/lib/stats.ts` / `src/lib/records.ts`
ve `src/lib/db.ts` + `src/components/calendar/ItemFormModal.tsx` içindeki
kuralların kopyasıdır. Tarayıcı kodu `firebase/firestore` Timestamp'ine, sunucu
`firebase-admin/firestore` Timestamp'ine bağlı olduğu için ortak modül
paylaşılamıyor. Uygulamada bu kurallardan biri değişirse (ders dinlemenin
rekor ağırlığı, deneme şablonu ve senkronu, hangi türlerin soru taşıdığı, hafta
başlangıcının Pazartesi olması) buradaki karşılığı da güncellenmeli.
