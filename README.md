# ISTANBUL RUN — KESITCIMZ | V6.0 · İstanbul Kupası

[Oyuna gir](https://kesitcimz.github.io/istanbul-run/?v=6.0) · [Çevrimiçi skor tablosu](https://kesitcimz-istanbul-run-skor.lastname4.chatgpt.site)

Boğaz'dan gece arenasına uzanan üç şeritli futbol koşusu. Altı futbolcu arasında geçiş yapmak için portrelere dokun, okları kullan veya oyuncuyu yana kaydır. Seçtiğin takım menünün, formanın ve sahanın renklerini belirler. Karakter seçimi ve maçta aynı hareketli 3B modeller kullanılır. Altı özgün avatar, üç takım ve forma numaralarıyla eşleşir. Yüzler ve KESITCIMZ formaları temsili tasarımlardır.

## İstanbul Kupası

Üç adet 400 metrelik etabı tamamla ve en az bir gol at. Sonraki her 1.200 metrede iki gol gerekir. Her kupa 2.000 puan ve 60 top kazandırır. İlk kupayla şampiyon forması açılır. Kupa sayın ve gardırobun bu cihazda saklanır. Skorların çevrimiçi kaydedilir.

- Hız arttıkça tepki süresi azalır ve şut aralığı daralır. Turuncu bariyerden atla, ikili barajı çalımla aş, kayarak gelen savunmacının hedef halkasından kaç. Her sırada en az bir güvenli şerit var.
- İlk sarı kartta hakem 5 saniyelik takibe başlar. Ödüller bu süreyi 3 saniyeye kadar azaltır. Takip bitince sarı kart kalır. İkinci çarpışmada maç sona erer.
- Ayarlardan özgün enstrümantal maç müziğini, tribün efektlerini ve spikeri ayrı ayrı açabilirsin.

## Görüntü

Three.js ile animasyonlu futbolcular, gölgeler, çim, tribünler, dalgalanan bayraklar, köprü, vapurlar ve sahil oluşturulur. WebGL 2 yoksa aynı 3B geometri, kamera ve malzemeler yazılımsal olarak çizilir. Düşük grafik ayarı çözünürlüğü düşürür. Eski telefonlarda kare hızı değişebilir.

## Nasıl oynanır?

- Şerit değiştirmek için sağa veya sola kaydır ya da yön tuşlarını veya A/D tuşlarını kullan.
- Zıplamak için yukarı kaydır veya ↑, W ya da boşluk tuşuna bas.
- Rakibe yaklaşınca dokun, ÇALIM düğmesini kullan veya E'ye bas. 90+4'te şut ibresi yeşile gelince aynı tuşla vur.
- İlk isabette sarı, ikincide kırmızı kart görürsün. VAR bir isabeti engeller. Mıknatıs ve turbo da toplayabilirsin.
- Görevlerle futbol topu kazan, gardıropta yeni formalar ve kramponlar aç. Maç sonunda bağlantıyla arkadaşına meydan okuyabilirsin.

## Maç sonu kartı

Kartı büyütmek için önizlemeye dokun. **PNG İNDİR** ile 1080×1920 hikâye kartını kaydet. Dosya paylaşımını destekleyen cihazlarda **PAYLAŞ** ile aynı PNG'yi paylaşabilirsin. Kart cihazda hazırlanır ve çevrimdışı da çalışır.

- Kartta koşuyu bitirdiğin rota ve kupa etabı, toplam skor, mesafe, gol ve topladığın toplar yer alır. Kupa ödülü top sayısına eklenmez.
- Boş ad, Misafir ve gemini-test için **TEST KOŞUSU** rozeti görünür. Rozet sıralama kurallarını değiştirmez.
- Hikâye arayüzü için üstte 264, altta 288 piksel yalnızca arka plana ayrılır.

## Skorlar

Çevrimiçi skor kaydı varsayılan olarak açıktır. Takma adın, takımın ve skorun herkese açıktır. Kişisel bilgilerini yazma. Ayarlar'dan çevrimiçi kaydı kapatabilirsin.

- **Tüm zamanlar** her oyuncunun her takımdaki en iyi skorunu saklar. İlk 50 sonuç listelenir. Takım puanına o takımdaki her oyuncunun en iyi koşusu eklenir.
- **Haftalık** tablo pazartesi 00.00'da İstanbul saatine göre yenilenir. Koşunun başladığı hafta esas alınır. Kalıcı rekor ve geçmiş korunur.
- **Skorlarım** çevrimiçi rekorunu ve son 10 koşunu gösterir. Ayarlar → Skorlarımı başka cihaza taşı bölümünde özel oyuncu kodunu kopyalayabilirsin. Bu kod hesap anahtarıdır. Gizli tut ve tarayıcı verilerini temizlemeden önce güvenli bir yerde sakla. Takma ad tek başına kayıtlarını geri getirmez.
- **Cihaz** eski skorları ve yerel koşuları gösterir. Sunucuya bağlanmadan başlayan koşular cihazda kalır. Çevrimiçi başlayan bir koşunun sonucu bağlantı kesilirse tarayıcıda bekler. Oyun açıkken veya yeniden açıldığında, koşu başlangıcından itibaren 24 saat içinde tekrar gönderilebilir. Günlük görevler, gardırop ve top bakiyesi cihazda tutulur.

## Geliştirme

Node.js 22.13 veya daha yeni bir sürümle ek bağımlılık kurmadan çalıştırabilirsin.

```sh
npm test
npm start
```

[Yerel oyun](http://127.0.0.1:8080) ve API aynı sunucuda çalışır. HOST, PORT, LEAGUE_DB ve ALLOWED_ORIGIN isteğe bağlıdır. Varsayılan SQLite dosyası league.sqlite olarak proje kökünde tutulur. Veritabanını ve yedeklerini depoya ekleme.

GitHub Pages oyun dosyalarını sunar. src/config.mjs yalnızca yayın adresinde ayrı HTTPS skor servisini seçer. Yerel sunucu ve yayındaki D1 servisi aynı server/score-api.mjs kodunu ve ortak koşu motorunu kullanır. server/records.sql tablo tanımlarını içerir. Koşu motoru veya API değişirse sunucu sürümünü de güncelle.

Sunucu koşuya özel bir kimlik ve başlangıç değeri üretir. Bitişte hareketleri yeniden oynatır, süreyi kontrol eder ve puanı kendi hesaplar. Tekrarlanan kayıt isteği aynı koşuya fazladan puan kazandırmaz. Sistem oyuncu kodunun özetini saklar. Takma adlar doğrulanmış kimlik değildir ve doğrulama tüm botları engellemez.

Yeni koşular V6 kurallarıyla doğrulanır. Sunucu, eski sürümden bekleyen gönderimler için V5.1 doğrulayıcısını saklar.

Testler koşu tekrarını, güvenli şeritleri, kartları, çalımı, şutu, İstanbul hafta sınırını, kayıt doğrulamasını, yinelenen gönderimleri, profil ayrımını ve sunucu yeniden başlatıldıktan sonra skorların kalıcılığını kapsar.

Three.js, Barlow Condensed ve Lucide dosyaları lisanslarıyla birlikte assets dizininde bulunur.
