# ISTANBUL RUN — KESITCIMZ | V5.0 Derbi Devrimi

Tarayıcıda mobil ve klavye kontrollü özgün futbol koşu oyunu. V4.2'nin altı futbolcusu, takım temaları, hakem animasyonu ve yerel skorları korunarak yeni oyun motoru ve arayüz eklendi.

## Oyun
- Şerit değiştir: sağ/sol kaydırma, ekran tuşları veya ← / → (A/D).
- Zıpla: yukarı kaydırma, ↑ / W / Space.
- Çalım: rakibe yaklaşınca dokun, ÇALIM düğmesine veya E'ye bas.
- 90+4: gelen şut barı yeşil bölgedeyken aynı düğmeyle şut çek.
- İlk isabet sarı kart, ikinci isabet kırmızı kart. VAR, mıknatıs ve turbo güçleri toplanabilir.
- Boğaz, köprü ve gece arenası rotaları; artan hız, kombo, görev, forma ve kramponlar; golde şut uçuş animasyonu.
- Güne göre görevler, haftalık yerel sıralama, Instagram için 1080×1920 PNG skor kartı, bağlantıyla skor düellosu.
- Erişilebilir ekran kontrolleri, duraklatma, grafik kalitesi, ses ayarları. Tarayıcı Türkçe ses sunuyorsa spiker anonsu yapar; erkek ses önceliklidir.

## Çalıştırma
Node.js 22.13+ ile bağımlılık yüklemeden:
```sh
npm test
npm start
```
http://127.0.0.1:8080 adresinde hem oyun hem lig çalışır. Alternatif olarak statik sunucuda (ve GitHub Pages'te) oyunu yerel modda oynayın. Three.js CDN'e erişilemez veya WebGL desteklenmezse futbol temalı 2D çizim kullanılır. 3D oyuncular temsili, prosedürel modellerdir; lisanslı futbolcu yüzleri, logolar veya kaydedilmiş gerçek tribünler dahil değildir.

## Çevrimiçi lig
Node sunucusu aynı origin üzerinden çalışabilir. GitHub Pages sadece statik içerik sunar; online lig için ayrı HTTPS sunucusu gerekir:
1. `server/league.mjs` dosyasını Node 22.13+ ortamında çalıştırın. `HOST=0.0.0.0`, `PORT`, `LEAGUE_DB` (kalıcı disk yolu) ve gerekiyorsa `ALLOWED_ORIGIN=https://kesitcimz.github.io` ayarlanabilir.
2. HTTPS reverse proxy veya barındırma hizmeti kullanın. API'yi Pages ile bağlamak için `src/config.mjs` içindeki `API_BASE` değerini gerçek HTTPS adresi + `/api` yapın.
3. `ALLOWED_ORIGIN` tam origin olmalı; URL yolunu eklemeyin. Sağlık ve sıralama kontrolü: GET /api/leaderboard.

Lig, sunucunun oluşturduğu rastgele tohum ve tek kullanımlık koşu kimliğiyle başlayıp, istemci girdilerini aynı deterministik motorla tekrar oynatarak skoru hesaplar. Sahte skor değerlerini kabul etmez; bitiş tick'i, girdiler, süre ve oturum doğrulanır. Haftalık takım toplamı her takımdaki her takma adın en iyi skorlarının toplamıdır. Hafta İstanbul saatinde pazartesi başlar. Yerel skorlar ise cihazdaki maç toplamlarıdır. Online takma ad doğrulanmış kimlik değildir; gerçek hesap, bot/otomasyon engelleme, DDoS koruması veya profesyonel anti-cheat bu sürüme dahil değildir. Takma ad ve skor online tabloda herkese görünür; kişisel bilgi girmeyin. SQLite kalıcı diskte tutulmalı. Oturumlar tek süreç belleğindedir; çoklu örnek için paylaşımlı oturum deposu gerekir.

## Yayın durumu
Mevcut GitHub Pages dağıtımı main dalına bağlıdır. PR birleştirilmeden canlı oyun değişmez; online lig ayrıca kurulum ister.

## Testler

`npm test` deterministik motoru, engel güvenliğini, kartları, çalım ve gol zamanlamasını, İstanbul hafta başlangıcını, gerçek skor doğrulamasını, tekrar gönderim engelini ve korumalı sunucu dosyalarını sınar. Mobil boyutta tarayıcı hızlı kontrolü: 390×844 Three.js görünümü, karakter seçimi ve başlatma; 2D yedek modda dokunmatik giriş, duraklatma, bitiş, skor kaydı ve 9:16 PNG indirme. Fiziksel iOS/Android cihazda performans ve Türkçe ses seçimi ayrıca denenmelidir.
