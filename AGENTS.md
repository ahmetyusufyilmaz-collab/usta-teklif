# Usta Teklif - ajan kuralları

**Amaç:** Boyacının sesle anlattığı işi (oda, m², kat, tavan, malzeme) ayrıştırıp fiyatlı teklife çeviren Türkçe, mobil öncelikli, statik web uygulaması.

## Çalışma düzeni
- Claude ve Gemini ikisi de bu projede kod yazar.
- Her ajan kendi dalında çalışır (örn. `claude/<konu>`, `gemini/<konu>`); diğeri değişiklikleri inceler.
- `main` dalına yalnızca proje sahibinin onayıyla birleştirilir. Doğrudan `main`'e commit yok.

## Teknik kurallar
- Sıfır bağımlılık, sunucu yok, derleme adımı yok: düz HTML/CSS/vanilla JS (ES modülleri). CDN, API anahtarı, npm paketi eklenmez.
- `parser.js` ve `pricing.js` saf kalır (DOM yok); arayüz yalnızca `app.js`'te.
- Piyasa fiyatı uydurulmaz; birim fiyatları kullanıcı girer.
- Anlaşılmayan ifade sessizce atılmaz, `unparsed` içinde kullanıcıya gösterilir.
- Commit'ten önce `node --test tests/` çalıştırılır ve hepsi geçmelidir.
- Bu klasör kod klasörüdür; not kasası `IkinciBeyin` içine kod yazılmaz.
