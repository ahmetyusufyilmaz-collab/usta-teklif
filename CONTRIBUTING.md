# Katkı rehberi

Katkıların için teşekkürler. Proje küçük ve bilerek sade tutuluyor; aşağıdaki kurallar bunu korumak için.

## Temel kurallar
- **Sıfır bağımlılık.** npm paketi, CDN, harici yazı tipi, API anahtarı, derleme adımı eklenmez. Düz HTML, CSS ve ES modülleri.
- **Sunucu yok.** Her şey tarayıcıda çalışır; veriler yalnızca cihazda kalır.
- `parser.js` ve `pricing.js` saf kalır (DOM yok). Arayüz yalnızca `app.js` içindedir.
- Piyasa fiyatı uydurulmaz; birim fiyatları kullanıcı girer.
- Anlaşılmayan ifade sessizce atılmaz, `unparsed` içinde kullanıcıya gösterilir.
- Gerçek kişi adı, telefon, adres gibi kişisel veri ne koda, ne testlere, ne ekran görüntülerine girer. Örnek veri açıkça kurgusal olmalı ("Örnek Müşteri", "0500 000 00 00").

## Akış
1. Depoyu çatallayın (fork) ya da klonlayın.
2. Her değişiklik için ayrı dal açın: `git switch -c cumle-balkon-duzeltmesi`.
3. Değişikliği yapın, test ekleyin.
4. `node --test tests/` çalıştırın; hepsi geçmeli.
5. Uygulama dosyaları (`index.html`, `style.css`, `app.js`, `parser.js`, `pricing.js`) değiştiyse `sw.js` içindeki `CACHE` adını artırın (örn. `usta-teklif-v6` yerine `v7`).
6. `main` dalına çekme isteği (PR) açın. Doğrudan `main`'e commit yok.

## Yeni bir cümle kalıbı eklemek
Çoğu katkı "şu cümle anlaşılmadı" ile başlar.

1. Cümleyi, beklediğiniz sonucu ve şu anki sonucu not edin ([cümle anlaşılmadı şablonu](.github/ISSUE_TEMPLATE/cumle-anlasilmadi.md) işe yarar).
2. Önce **başarısız bir test** yazın: `tests/parser.test.js` içine, mevcut örneklere benzer şekilde:

   ```js
   test('balkon altı metrekare tek kat tavansız', () => {
     const it = one('balkon altı metrekare tek kat tavansız');
     assert.equal(it.room, 'Balkon');
     assert.equal(it.floorM2, 6);
     assert.equal(it.coats, 1);
     assert.equal(it.ceiling, false);
   });
   ```
   Birden çok kalem çıkacaksa `parseJob(...)` sonucunu doğrudan kontrol edin; `unparsed` boş mu, dolu mu, onu da denetleyin.
3. `node --test tests/` ile testin gerçekten başarısız olduğunu görün.
4. `parser.js` içinde kalıbı ekleyin. Metin önce `normalize` ile ASCII'ye ve küçük harfe çevrilir; bu yüzden kalıplarda `ş`, `ı`, `ğ` gibi harfler yerine `s`, `i`, `g` kullanılır. Oda adları `ROOMS`, sayı sözcükleri `UNITS`/`TENS` listelerindedir.
5. Tüm testlerin geçtiğini doğrulayın; eski davranışı bozmadığınızdan emin olun.

Fiyat hesabıyla ilgili değişiklikler için aynı yöntem `pricing.js` ve `tests/pricing.test.js` için geçerlidir.

## Commit mesajları
Kısa, Türkçe ve ne değiştiğini söyleyen bir satır yeterli: `Ayrıştırıcı: "altı buçuk" ölçüsü eklendi`.

## Lisans
Katkılarınız projenin [MIT lisansı](LICENSE) altında yayımlanır.
