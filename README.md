# 📋 ClipVault – Akıllı Pano Yöneticisi

Windows, macOS ve Linux için Electron tabanlı masaüstü pano yöneticisi. Kopyaladığın metin, kod ve bağlantıları geçmişe kaydeder; aranabilir, etiketlenebilir ve favorilenebilir.

<!-- Buraya ekran görüntüsü ekle: ![ClipVault](screenshot.png) -->

> **Durum:** Geliştirme aşamasında (v1.4.0). Aşağıda "Test durumu" bölümüne bak.

## Özellikler

- **Arka planda pano izleme:** Ayar açıkken pano değişiklikleri otomatik kaydedilir. Pencereyi kapatınca uygulama sistem tepsisinde çalışmaya devam eder. Ayar kapatılınca izleme döngüsü ana süreçte gerçekten durdurulur.
- **Geçmiş ve arama:** İçerik ve etiketlerde anlık arama. Kayıtlar bağlantı / kod / metin olarak otomatik sınıflandırılır (sezgisel).
- **Favoriler ve etiketler.**
- **Kısayollar:** `Ctrl+Alt+V` (macOS: `Cmd+Alt+V`) pencereyi açar/gizler. Uygulama içinde: `Alt+V` panodan ekle, `/` veya `Ctrl+K` ara, `1`–`9` ilk 9 kaydı kopyala.
- **Hassas bilgi koruması (sezgisel):** Özel anahtar, JWT, AWS/GitHub/GitLab/Slack/Stripe/Google/npm anahtarları, Bearer token, kimlik bilgili bağlantı dizeleri, `parola=…` türü atamalar, kart numarası (Luhn), T.C. kimlik no, IBAN ve rastgele görünen uzun anahtar benzeri dizeler kaydedilmez. Hassas metin arayüze hiç gönderilmez; yalnızca "engellendi" bilgisi gider.
- **macOS:** Dock simgesine tıklayınca pencere geri gelir.
- JSON dışa aktarma, açık/koyu tema.

## Görsel panosu (Image Clipboard)

Ekran görüntüleri ve kopyalanan resimler algılanır, geçmişe kaydedilir ve **Görseller** kategorisinde küçük resim olarak listelenir.

- **Ne algılanır:** Panoda *görsel verisi* olduğunda: ekran görüntüsü araçları, tarayıcıda "Resmi kopyala", resim görüntüleyici veya düzenleyiciden `Ctrl+C`. Panoda metin de varsa (ör. Word/Excel'den kopyalama) metin kaydedilir, görsel yok sayılır.
- **Algılanmayan durum:** Dosya yöneticisinde (Explorer/Finder) bir resim *dosyasını* kopyalamak algılanmaz; pano o durumda görsel verisi değil dosya yolu taşır. Resmi bir görüntüleyicide açıp kopyala.
- **Kalite:** Pano PNG/JPEG/WEBP baytlarını veriyorsa orijinal baytlar yeniden kodlanmadan saklanır (çözünürlük ve kalite korunur). Çoğu uygulama ve ekran görüntüleri PNG verir. EXIF gibi dosya üst verisi saklanmaz.
- **Tekrar kopyalama:** Görsel baytlarının SHA-256 özeti kullanılır. Aynı görsel tekrar kopyalanırsa yeni kayıt oluşmaz; mevcut kayıt en üste taşınır, etiket/favori/kimlik korunur. Sınırlama: baytları birebir aynı olmayan görseller (aynı fotoğrafın JPEG ve PNG hali, farklı kodlayıcı çıktısı) farklı sayılır. Benzer görselleri eşleyen algısal hash yoktur.
- **Görüntüleme:** Küçük resim; "Büyüt" ile önizleme (biçim, çözünürlük, dosya boyutu, son kopyalanma tarihi); "Kopyala" görseli panoya geri yazar (başka uygulamada `Ctrl+V`). JPEG/WEBP kayıtlar panoya PNG olarak yazılır.
- **Etiket, favori, arama, filtre, silme** metin kayıtlarıyla aynıdır. Aramada görsel kaydının `1920×1080 PNG` gibi yazısına ve etiketlerine bakılır.
- **Hızlı yapıştırma yalnızca metinle çalışır.** Görseller `Ctrl+Alt+1–9` sırasını kaydırmaz; görsel hızlı yapıştırma yoktur.
- **Depolama:** Görseller `localStorage`'a sığmaz (yaklaşık 5 MB), bu yüzden kullanıcı veri klasöründeki `images/` altında dosya olarak tutulur; kayıtta yalnızca küçük bir meta bilgi vardır. Veriler **şifrelenmez** ve hiçbir yere gönderilmez. Ekran görüntüleri parola veya kişisel bilgi içerebilir ve metindeki gibi bir hassas bilgi algılaması görsellerde **yoktur**. İstemezsen kenar çubuğundan "Görselleri kaydet"i kapat.
- **Sınırlar:** Tek görsel en fazla 50 MB ve 36 megapiksel (başlıktan okunur, görsel çözülmeden elenir). Toplam görsel boyutu 500 MB; aşılınca en eski favori olmayan görseller silinir, en yeni korunur. Küçük resim 256 px, önizleme 1600 px kenara indirilir. Panoda görsel dururken kontrol yaklaşık 2,5 sn'de bir yapılır.
- **Veri geçişi:** Depolama şeması v1 → v2 (eklemeli). Mevcut metin kayıtları aynen kalır. Kaydı olmayan ve 10 dakikadan eski görsel dosyaları açılışta temizlenir.
- **Electron:** 44+ pano API'si kullanılır (`read`/`write`/`has` + `ClipboardItem`); eski sürümlerde `readImage`/`writeImage`'a düşer.

## Akıllı tekrar algılama

Daha önce kaydedilmiş bir içeriği tekrar kopyalarsan **yeni kayıt oluşmaz**: mevcut kayıt listenin en üstüne taşınır ve son kopyalanma zamanı güncellenir. Kaydın kimliği, etiketleri, favori durumu ve diğer tüm bilgileri aynen korunur. Hızlı yapıştırma sırası da buna göre güncellenir.

- **Ne tekrar sayılır:** Yalnızca görünmez/kodlama farkları eşitlenir: `\r\n` ile `\n`, Unicode biçimi (ör. Türkçe karakterlerin farklı kodlanması), sıfır genişlikli karakterler ve sondaki boşluklar.
- **Ne tekrar sayılmaz:** Baştaki girinti, iç boşluklar, satır yapısı ve büyük/küçük harf farkı anlamlıdır; bu durumlarda içerik farklı kabul edilip yeni kayıt oluşur (kod parçalarında girinti önemlidir).
- **Mevcut kayıt korunur:** Tekrarda yeni sürümün metni kullanılmaz, kayıttaki özgün metin kalır.
- **Eski tekrarlar:** Önceki sürümlerde kalmış, yukarıdaki kurallara göre aynı olan kayıtlar açılışta birleştirilir (etiketler birleşir, biri favoriyse favori kalır) ve bilgi mesajı gösterilir.
- **Sınırlama:** İzleme, pano içeriğinin *değişmesine* tepki verir. Pano zaten aynı metni tutuyorsa (ör. ClipVault'taki Kopyala düğmesi veya hızlı yapıştırma sonrası) başka bir yerden aynı metni yeniden kopyalamak değişiklik sayılmaz ve kaydı yukarı taşımaz. Bu durumu işletim sistemi bildirimi olmadan ayırt edemiyoruz.

## Hızlı yapıştırma (Quick Paste)

`Ctrl+Alt+1` … `Ctrl+Alt+9` (macOS'ta Ctrl+Option): ClipVault arka planda veya simge durumundayken bile, en yeni 1. … 9. kaydı panoya yazar ve aktif uygulamaya yapıştırmayı dener. Kayıt sayısı yetersizse hiçbir şey yapılmaz.

- **Sıra:** En yeniden en eskiye. Arama veya kategori filtresinden bağımsızdır. (Uygulama içindeki `1`–`9` tuşları ise ekranda görünen listeye göre çalışır, farklıdır.)
- **Panoda kalır:** Yapıştırılan içerik, yapıştırma sonrası da panoda kalır; sıra değişmez.
- **Çakışma kontrolü (en iyi çaba):** Kısayol başka bir uygulamada kullanılıyorsa kenar çubuğunda ve bildirimde hangi kısayolların çalışmadığı yazar. Hangi işletim sisteminin çakışmayı bildirdiği değişir; bildirmeyenlerde kısayol sessizce çalışmayabilir.
- **Ayar:** Kenar çubuğundan kapatılabilir.

### Otomatik yapıştırma ve platform kısıtları

Electron başka uygulamaya tuş gönderemez. Bu yüzden işletim sistemine özgü bir yardımcı kullanılır. **Yardımcı çalışmazsa metin yine panoya yazılır ve bildirimle `Ctrl+V` ile elle yapıştırman söylenir.**

| Sistem | Yöntem | Kısıtlar |
|---|---|---|
| Windows | PowerShell ile Alt/Ctrl bırakılır, sonra Ctrl+V gönderilir | Yönetici olarak çalışan pencerelere gönderilemez. İlk yapıştırmada yaklaşık 1 sn gecikme olabilir. |
| macOS | `osascript` ile Cmd+V | Sistem Ayarları > Gizlilik ve Güvenlik > Erişilebilirlik altında ClipVault'a izin gerekir. |
| Linux | `xdotool key --clearmodifiers ctrl+v` | `xdotool` kurulu olmalı. **Wayland'de global kısayol ve otomatik yapıştırma güvenilir çalışmayabilir** (X11 önerilir). |

**Klavye uyarısı:** Windows'ta AltGr, Ctrl+Alt olarak algılanır. Bu yüzden `Ctrl+Alt+rakam` kısayolları, AltGr ile yazılan karakterleri engelleyebilir (ör. Türkçe Q klavyede `{ [ ]` karakterlerinin AltGr+7/8/9 ile yazılması). Böyle bir sorun yaşarsan kenar çubuğundan "Hızlı yapıştırma"yı kapat.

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
clipboard-service.js  Pano okuma/izleme/filtreleme mantığı (Electron'a bağımlı değil, test edilebilir)
quick-paste.js   Hızlı yapıştırma: global kısayollar ve platforma özgü tuş gönderici (test edilebilir)
history.js       Kayıt listesi mantığı: tekrar algılama (metin ve görsel), sınırlama, birleştirme, doğrulama, şema geçişi (saf, test edilebilir)
image-info.js    Görsel başlığından biçim/boyut okuma (PNG, JPEG, WEBP; görseli çözmeden)
image-store.js   Görsel dosya deposu (kullanıcı veri klasörü; doğrulanmış hash adları, atomik yazma, yetim temizliği)
image-capture.js Panodaki görseli okuma, doğrulama, kopya kontrolü, küçük resim/önizleme, panoya geri yazma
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
| Birim ve entegrasyon testleri, `npm test` | Çalıştırıldı, **184/184 geçti** (118 önceki + 66 görsel testi). Sahte pano/kısayol/komut çalıştırıcı, gerçek dosya sistemi ve gerçek Chromium kodlayıcılarından alınan PNG/JPEG/WEBP örnekleri kullanıldı |
| Arayüz çizimi ve davranışı: 500 satırlık kayıt, uyarılar, tekrar algılama, filtre/arama, eski tekrarların birleşmesi (gerçek Chromium, başsız; depoda otomatik test olarak yok) | Çalıştırıldı, geçti |
| Görsel arayüzü (gerçek Chromium, başsız): kart ve küçük resmin gerçekten çizilmesi, önizleme, Esc, etiket/favori, tekrar kopyalama, kategori/arama/filtre, silme, 3 dil, 120 görselde tembel yükleme, eski v1 verisinin yüklenmesi (ana süreç taraflı sahte; depoda otomatik test olarak yok) | Çalıştırıldı, geçti |
| Arayüz mantığı (sahte DOM ile başsız duman testi) | Çalıştırıldı, geçti |
| **Gerçek Electron'da görsel okuma/yazma** (`clipboard.read/write`, `nativeImage` küçük resim üretimi, gerçek ekran görüntüsü, dosya sistemine yazma) | **Test edilmedi**: Electron bu ortamda kurulamadı; Electron 44+ belgesine göre yazıldı ve sahte nesnelerle test edildi |
| WEBP'in `nativeImage` ile çözülüp küçük resim üretilmesi | **Test edilmedi** (çözülemezse orijinal yine saklanır, küçük resim yerine "Önizleme yok" görünür) |
| `main.js`, `preload.js` | Yalnızca sözdizimi kontrolü |
| Gerçek Electron penceresi, tepsi, global kısayol, pano izleme | **Test edilmedi** |
| `electron-builder` paketleme (Win/macOS/Linux) | **Test edilmedi** |
| **Gerçek global kısayollar ve gerçek tuş gönderimi (Windows/macOS/Linux)** | **Test edilmedi**: yalnızca komutların doğru kurulduğu ve hata durumları test edildi |
| Parola yöneticisi "gizli pano" işareti | **Test edilmedi**, en iyi çaba |

## Sınırlar ve uyarılar

- Tek kayıt en fazla **100.000 karakter** (yaklaşık 2.000-3.000 satır kod). Daha büyük içerik kaydedilmez ve ekranda uyarı çıkar.
- En fazla **300 kayıt**. Sınır aşılınca en eski, favori olmayan kayıt silinir.
- Kayıtlar tarayıcı depolamasında (`localStorage`, genelde yaklaşık 5 MB) tutulur. Depolama dolar ve yazma başarısız olursa ekranda uyarı çıkar.
- Uzun kayıtlar kartta ilk ~5 satırla gösterilir; **Genişlet** ile tamamı görünür. Her kartta satır ve karakter sayısı yazar. Kopyala ve arama kaydın tamamını kullanır.

## Electron sürümü notu

Electron 44'ten itibaren `clipboard` metotları (`readText`, `writeText`, `read`, `has`) **Promise** döndürür ve `availableFormats()` kaldırılmıştır. Bu proje Electron 45 ile uyumludur; tüm pano çağrıları `await` edilir ve dönen değerin string olduğu doğrulanır (`clipboard-service.js`). Electron'u 44'ün altına indirme.

## Yol haritası (henüz yapılmadı)

- [ ] Dosya yöneticisinde kopyalanan resim dosyalarını algılama (pano dosya yolu taşır)
- [ ] Görseller için hızlı yapıştırma
- [ ] Algısal hash ile benzer görsel eşleme
- [ ] Görsel dosyaları için şifreli depolama

- [ ] Şifreli depolama (Electron `safeStorage`)
- [ ] Bilgisayar açılışında otomatik başlatma
- [ ] Eski kayıtları belirli süre sonra otomatik silme
- [ ] Görsel ve dosya desteği
- [ ] Kod imzalama ve GitHub Actions ile otomatik derleme

## Lisans

MIT (bkz. `LICENSE`)
