# 📋 ClipVault – Akıllı Pano Yöneticisi

Windows, macOS ve Linux için Electron tabanlı masaüstü pano yöneticisi. Kopyaladığın metin, kod ve bağlantıları geçmişe kaydeder; aranabilir, etiketlenebilir ve favorilenebilir.

<!-- Buraya ekran görüntüsü ekle: ![ClipVault](screenshot.png) -->

> **Durum:** Geliştirme aşamasında (v1.1.2). Aşağıda "Test durumu" bölümüne bak.

## Özellikler

- **Arka planda pano izleme:** Ayar açıkken pano değişiklikleri otomatik kaydedilir. Pencereyi kapatınca uygulama sistem tepsisinde çalışmaya devam eder. Ayar kapatılınca izleme döngüsü ana süreçte gerçekten durdurulur.
- **Geçmiş ve arama:** İçerik ve etiketlerde anlık arama. Kayıtlar bağlantı / kod / metin olarak otomatik sınıflandırılır (sezgisel).
- **Favoriler ve etiketler.**
- **Kısayollar:** `Ctrl+Alt+V` (macOS: `Cmd+Alt+V`) pencereyi açar/gizler. Uygulama içinde: `Alt+V` panodan ekle, `/` veya `Ctrl+K` ara, `1`–`9` ilk 9 kaydı kopyala.
- **Hassas bilgi koruması (sezgisel):** Özel anahtar, JWT, AWS/GitHub/GitLab/Slack/Stripe/Google/npm anahtarları, Bearer token, kimlik bilgili bağlantı dizeleri, `parola=…` türü atamalar, kart numarası (Luhn), T.C. kimlik no, IBAN ve rastgele görünen uzun anahtar benzeri dizeler kaydedilmez. Hassas metin arayüze hiç gönderilmez; yalnızca "engellendi" bilgisi gider.
- **macOS:** Dock simgesine tıklayınca pencere geri gelir.
- JSON dışa aktarma, açık/koyu tema.

## Güvenlik ve gizlilik

- Veriler internete gönderilmez. Uygulama ağ isteği yapmaz; sıkı bir Content-Security-Policy vardır.
- `contextIsolation` ve `sandbox` açık, `nodeIntegration` kapalı. Arayüze yalnızca 6 fonksiyonluk dar bir API açılır (`preload.js`); IPC çağrıları yalnızca uygulamanın kendi penceresinden kabul edilir, bağlantılar yalnızca `http(s)` ise açılır.
- **Önemli sınırlama: Kayıtlar şifrelenmeden saklanır.** Veriler, Electron'un kullanıcı profilindeki yerel depolama klasöründe düz metin olarak durur; aynı kullanıcı hesabındaki diğer programlar okuyabilir. Şifreli depolama henüz yoktur (aşağıya bak).
- Hassas bilgi algılama kusursuz değildir. Kaçıranlar (ör. hex biçimli anahtarlar) ve gereksiz engellenenler olabilir. Gerçek bir sır kopyalarken bu korumaya güvenme.

## Çalıştırma

[Node.js](https://nodejs.org) LTS gerekir.

```bash
npm install
npm start
npm test        # hassas bilgi algılama birim testleri
```

## Kurulum dosyası oluşturma

```bash
npm run dist:win     # Windows  (.exe, NSIS)
npm run dist:mac     # macOS    (.dmg)      – macOS üzerinde çalıştır
npm run dist:linux   # Linux    (.AppImage)
```
Çıktı `dist/` klasörüne yazılır. Her işletim sistemi için kurulum dosyasını o sistemde üretmen önerilir. Uygulama **imzasız** olduğundan Windows SmartScreen ve macOS Gatekeeper uyarı gösterir.

## Proje yapısı

```
main.js          Ana süreç: pencere, tepsi, global kısayol, IPC
preload.js       Arayüze açılan dar köprü
sensitive.js     Hassas bilgi algılama (ana süreç ve arayüz ortak kullanır)
classify.js      İçerik türü sınıflandırma (bağlantı / kod / metin)
clipboard-service.js  Pano okuma/izleme/filtreleme mantığı (Electron'a bağımlı değil, test edilebilir)
index.html       Arayüz iskeleti (+ CSP)
app.js           Arayüz mantığı ve depolama katmanı (Store)
style.css        Stiller
assets/icon.png  Uygulama ve tepsi ikonu (512x512)
test/            Birim testleri
```
Depolama `app.js` içindeki `Store` nesnesinin arkasındadır; şifreli depolamaya geçiş yalnızca bu katmanı (ve ana süreçte bir IPC işleyicisini) değiştirir.

## Test durumu

| Alan | Durum |
|---|---|
| Hassas bilgi algılama (30 test) ve pano servisi (31 test), `npm test` | Çalıştırıldı, 61/61 geçti (sahte pano ile) |
| Arayüz çizimi: 500 satırlık kayıt, genişletme, uyarılar (gerçek Chromium, başsız) | Çalıştırıldı, geçti |
| Arayüz mantığı (sahte DOM ile başsız duman testi) | Çalıştırıldı, geçti |
| `main.js`, `preload.js` | Yalnızca sözdizimi kontrolü |
| Gerçek Electron penceresi, tepsi, global kısayol, pano izleme | **Test edilmedi** |
| `electron-builder` paketleme (Win/macOS/Linux) | **Test edilmedi** |
| Parola yöneticisi "gizli pano" işareti | **Test edilmedi**, en iyi çaba |

## Sınırlar ve uyarılar

- Tek kayıt en fazla **100.000 karakter** (yaklaşık 2.000-3.000 satır kod). Daha büyük içerik kaydedilmez ve ekranda uyarı çıkar.
- En fazla **300 kayıt**. Sınır aşılınca en eski, favori olmayan kayıt silinir.
- Kayıtlar tarayıcı depolamasında (`localStorage`, genelde yaklaşık 5 MB) tutulur. Depolama dolar ve yazma başarısız olursa ekranda uyarı çıkar.
- Uzun kayıtlar kartta ilk ~5 satırla gösterilir; **Genişlet** ile tamamı görünür. Her kartta satır ve karakter sayısı yazar. Kopyala ve arama kaydın tamamını kullanır.

## Electron sürümü notu

Electron 44'ten itibaren `clipboard` metotları (`readText`, `writeText`, `read`, `has`) **Promise** döndürür ve `availableFormats()` kaldırılmıştır. Bu proje Electron 45 ile uyumludur; tüm pano çağrıları `await` edilir ve dönen değerin string olduğu doğrulanır (`clipboard-service.js`). Electron'u 44'ün altına indirme.

## Yol haritası (henüz yapılmadı)

- [ ] Şifreli depolama (Electron `safeStorage`)
- [ ] Bilgisayar açılışında otomatik başlatma
- [ ] Eski kayıtları belirli süre sonra otomatik silme
- [ ] Görsel ve dosya desteği
- [ ] Kod imzalama ve GitHub Actions ile otomatik derleme

## Lisans

MIT (bkz. `LICENSE`)
