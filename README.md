<p align="center">
  <img src="docs/banner.png" alt="Usta Teklif: Konuş, teklifin hazır." width="100%">
</p>

<p align="center">
  <a href="https://github.com/ahmetyusufyilmaz-collab/usta-teklif/actions/workflows/test.yml"><img alt="Testler" src="https://github.com/ahmetyusufyilmaz-collab/usta-teklif/actions/workflows/test.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="Lisans: MIT" src="https://img.shields.io/badge/lisans-MIT-b9471f"></a>
  <img alt="Sunucusuz" src="https://img.shields.io/badge/sunucusuz-evet-16203a">
  <img alt="Bağımlılık yok" src="https://img.shields.io/badge/ba%C4%9F%C4%B1ml%C4%B1l%C4%B1k-yok-6f9a7e">
</p>

<p align="center">
  <a href="https://ahmetyusufyilmaz-collab.github.io/usta-teklif/"><strong>Hemen dene: ahmetyusufyilmaz-collab.github.io/usta-teklif</strong></a>
</p>

# Usta Teklif

Boyacının işi **konuşarak anlattığı**, uygulamanın bunu kalemlere ayırıp **fiyatlı bir teklife** çevirdiği Türkçe web uygulaması. Çıktı PDF olarak kaydedilir ya da WhatsApp'tan gönderilir.

Sunucu, hesap, üyelik, API anahtarı yok. Tek bir bağımlılık yok. Her şey telefonun tarayıcısında çalışır.

**Kimler için?** Müşterinin evinde ölçü alıp aynı gün yazılı teklif vermek isteyen, ama ofis programlarıyla ya da elle hesapla uğraşmak istemeyen boya ustaları ve küçük boya-dekorasyon ekipleri için. Tek eliyle telefonu tutan, diğer elinde metre olan biri düşünülerek tasarlandı.

> Örnek: *"salon yirmi beş metrekare iki kat tavan dahil boya bizden, mutfak 12,5 m2 tek kat, banyo tavan hariç 8 metrekare"* denir; üç kalemli, fiyatlı, imza satırlı bir teklif çıkar.

## Nasıl çalışır

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/screenshots/01-anlat.png" alt="1. İşi anlat: mikrofon düğmesi ve iş tarifi kutusu" width="260"><br><strong>1. Anlat</strong><br>Mikrofona dokun ve işi söyle ya da yaz.</td>
    <td align="center" width="33%"><img src="docs/screenshots/02-kontrol.png" alt="2. Kontrol et: ayrıştırılan kalemler düzenlenebilir kartlarda" width="260"><br><strong>2. Kontrol et</strong><br>Çıkan kalemleri gör, gerekirse düzelt.</td>
    <td align="center" width="33%"><img src="docs/screenshots/03-teklif.png" alt="3. Teklif: fiyatlı teklif, PDF, WhatsApp ve kopyala düğmeleri" width="260"><br><strong>3. Teklif</strong><br>PDF kaydet, WhatsApp'a gönder ya da kopyala.</td>
  </tr>
</table>

Koyu temada ve ayarlar ekranında:

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/04-teklif-karanlik.png" alt="Koyu temada teklif ekranı" width="260"></td>
    <td align="center"><img src="docs/screenshots/05-ayarlar.png" alt="Ayarlar ekranı: birim fiyatlar" width="260"></td>
  </tr>
</table>

Masaüstünde de aynı uygulama, geniş düzenle:

<img src="docs/screenshots/06-masaustu.png" alt="Masaüstü görünümü: teklif ekranı" width="720">

(Ekran görüntülerindeki firma, müşteri, adres, telefon ve fiyatlar tamamen kurgusal örneklerdir.)

## Özellikler

### Konuşmayı anlama
Kural tabanlı Türkçe ayrıştırıcı; yazıyla söylenen sayıları, ondalıkları ve günlük konuşma kalıplarını tanır.

| Söylenen | Çıkan |
|---|---|
| "salon 25 metrekare iki kat tavan dahil boya bizden" | Salon: zemin 25 m², duvar 62,5 m² (tahmin), tavan 25 m², 2 kat, boyayı usta alır |
| "koridor dörde beş astar ve macun var" | Koridor: 4 x 5 = 20 m² zemin, astar ve macun işaretli |
| "iki yatak odası her biri on sekiz metrekare" | İki ayrı kalem: Yatak odası 1 ve 2, 18'er m² |
| "salon ve mutfak 30 m2" | Tek ortak ölçü olduğu için tek kalem: Salon + Mutfak |
| "120 metrekare 3+1 daire tavan dahil malzeme bizden" | Tüm daire tek kalem: zemin 120 m², duvar 360 m² (tahmin), tavan 120 m² |

Ayrıca: "tavan hariç / tavansız", "tek kat / çift kat / iki el", "boya müşteriden / bizden", "mutfak 12,5 m2", "dörde beş", "buçuk", "15'er metrekare" gibi varyantlar. Anlaşılmayan ifade **sessizce atılmaz**, sarı bir kutuda gösterilir.

### Kontrol
- Ayrıştırılan her kalem kartta düzenlenir: duvar, tavan, kat, tavan/astar/macun anahtarları, "boya kimden".
- Kalem ekle ve sil; toplam canlı güncellenir.
- Ölçüsü olmayan kalem "ölçü eksik" rozeti alır; hepsi doldurulana kadar teklif oluşturulamaz.
- Kullanılan ama 0 olan birim fiyat için uyarı çıkar, sessizce hesaplanmaz.
- Boyayı kimin alacağı söylenmediyse kalem "belirtilmedi" diye vurgulanır.

### Teklif
- Toplam en üstte; kapora (tutarıyla), iş süresi, işçilik garantisi ve boya markası/rengi isteğe bağlı.
- İşin kapsamı, KDV dahil/hariç satırı (her zaman yazılır), geçerlilik süresi, imza alanları.
- "Kalem dökümünü göster" anahtarı; kapalıyken müşteri yalnız toplamı ve kapsamı görür (PDF de izler).
- Götürü toplam: yazılırsa hesaplanan ara toplamın yerine geçer.
- PDF (yazdır penceresiyle), WhatsApp metni ve düz metin olarak kopyalama.

### Ayarlar ve geçmiş
- Birim fiyatlar: duvar ve tavan işçiliği, boya malzemesi, astar, macun. **Varsayılan boştur; uygulama piyasa fiyatı önermez.**
- KDV (varsayılan kapalı, oran ayarlanır), teklif geçerliliği, kapora, süre, garanti, marka.
- Ölçü tahmini: tek oda katsayısı, tüm daire katsayısı, oda yüksekliği, "söylenmezse boyayı kim alır".
- Usta bilgileri ve isteğe bağlı logo (cihazda küçültülür).
- Son 20 teklif geçmişte durur. Açık ve koyu tema, çevrimdışı çalışma.

### Gizlilik
- Teklifler, ayarlar, müşteri adları ve logo **yalnızca o telefonun tarayıcı depolamasında** (localStorage) durur. Bir sunucuya gönderilmez; çünkü sunucu yoktur.
- Çerez, analiz ya da izleyici kullanılmaz; sayfa yalnızca kendi dosyalarını yükler (içerik güvenlik politikasıyla da kısıtlıdır).
- **Mikrofon konusunda dürüst olalım:** sesi uygulama değil, **tarayıcı** yazıya çevirir. Chrome gibi tarayıcılar bunun için ses kaydını üretici firmanın konuşma tanıma servisine gönderebilir. Bunu Usta Teklif kontrol edemez. İstemezsen mikrofonu hiç kullanmadan yazarak da çalışır.
- Tarayıcı verisini temizlersen ayarlar ve geçmiş silinir; yedek tutulmaz.

## Telefona kurulum
1. Siteyi telefonda **Chrome** ile açın: <https://ahmetyusufyilmaz-collab.github.io/usta-teklif/>
2. Sağ üstteki menüden (⋮) **"Ana ekrana ekle"** deyin.
3. Uygulama gibi açılır, internetsiz de çalışır (ilk açılıştan sonra).
4. **Ayarlar**'dan birim fiyatlarınızı, adınızı ve telefonunuzu girin; sonra **Yeni teklif**'e geçin.

Sesle yazma en iyi Android Chrome'da çalışır (internet ve https gerekir). Desteklenmeyen tarayıcıda yazarak devam edilir.

## Geliştirme

Dosyaları çift tıklayarak açmak yetmez (ES modülleri için küçük bir statik sunucu gerekir):

```
git clone https://github.com/ahmetyusufyilmaz-collab/usta-teklif.git
cd usta-teklif
python -m http.server 8080
```

Sonra <http://localhost:8080> adresini açın. Testler (Node.js 20+ yeterli, paket kurmak gerekmez):

```
node --test tests/
```

| Dosya | Görevi |
|---|---|
| `index.html` | Sayfa iskeleti ve simge seti |
| `style.css` | Tüm görünüm: tema, açık/koyu mod, yazdırma |
| `app.js` | Arayüz: ekranlar, ses girişi, depolama, PDF/WhatsApp (DOM yalnız burada) |
| `parser.js` | Saf ayrıştırıcı: Türkçe metin -> iş kalemleri |
| `pricing.js` | Saf fiyat hesabı: kalemler + birim fiyatlar -> toplamlar |
| `sw.js` | Service worker: çevrimdışı önbellek |
| `manifest.webmanifest`, `icon.svg` | Ana ekrana ekleme |
| `tests/` | `node:test` ile ayrıştırıcı ve fiyat testleri |
| `docs/` | Banner ve README görselleri (uygulamaya dahil değil) |

Hesap mantığı: işçilik = duvar m² x kat x fiyat; tavan = tavan m² x kat x fiyat; boya malzemesi yalnız "boyayı usta alır" ise (duvar + tavan) x kat x fiyat; astar ve macun tek seferlik. KDV isteğe bağlıdır.

## Yol haritası
- [ ] Yapay zekâ ile ayrıştırma (kural tabanlı ayrıştırıcının anlamadığı cümleler için isteğe bağlı bir yol; sıfır-sunucu ilkesini bozmadan nasıl olacağı açık soru)
- [ ] Diğer meslekler: klimacı, fayansçı ve benzeri keşif-teklif işleri
- [ ] Doğrudan PDF paylaşımı (yazdır penceresi yerine dosya olarak paylaş)
- [ ] Çok cihaz: teklif geçmişini ve ayarları cihazlar arasında taşıma (yine hesapsız)

## Sınırlar
Dürüst olmak gerekirse:
- **Ayrıştırıcı kural tabanlıdır**, her cümleyi anlamaz. Anlaşılmayan kısımlar sarı kutuda gösterilir.
- **Duvar alanı kaba bir tahmindir.** Söylenen m² zemin alanı sayılır ve duvar katsayıyla (tek oda x 2,5, tüm daire x 3) hesaplanır. Kapı, pencere, kolon ve tavan yüksekliği hesaba girmez. Kesin ölçüyle düzeltin.
- **Göndermeden önce siz kontrol edin.** Teklifin sorumluluğu ustadadır; uygulama hata yapabilir.
- Sesle yazma tarayıcıya bağlıdır; "PDF" tarayıcının yazdır penceresiyle üretilir; yalnız son 20 teklif tutulur.

## Katkı
Hata bildirimleri, "bu cümle anlaşılmadı" örnekleri ve çekme istekleri açıktır. Önce [CONTRIBUTING.md](CONTRIBUTING.md) dosyasına bakın; kısaca: her değişiklik için ayrı dal, testler geçmeli, **sıfır bağımlılık** kuralı korunmalı. Anlaşılmayan bir cümle için [bu şablonla](https://github.com/ahmetyusufyilmaz-collab/usta-teklif/issues/new?template=cumle-anlasilmadi.md) sorun açabilirsiniz.

## Lisans
[MIT](LICENSE)

---

## In English

**Usta Teklif** ("Master's Quote") is a Turkish-language, zero-dependency, serverless web app for house painters. The painter describes a job out loud (for example "living room 25 square metres, two coats, ceiling included"); a rule-based Turkish parser turns it into line items, which the painter checks and edits; the app then produces a priced quote that can be saved as a PDF or sent via WhatsApp.

- **Try it:** <https://ahmetyusufyilmaz-collab.github.io/usta-teklif/> (installable on Android via Chrome, works offline)
- **Private by design:** no server, no account. Quotes and settings stay in the phone's `localStorage`. Speech recognition is done by the browser, which may send audio to the browser vendor's service; typing works without the microphone.
- **No prices are suggested:** the painter enters their own unit prices.
- **Honest limits:** the parser is rule-based and does not understand every sentence (unrecognised parts are shown, never dropped silently); wall area is a rough estimate from floor area; always check the quote before sending it.
- **Develop:** plain HTML/CSS/ES modules, no build step. Serve the folder with `python -m http.server 8080` and run `node --test tests/`. See [CONTRIBUTING.md](CONTRIBUTING.md) (in Turkish). MIT licensed.
