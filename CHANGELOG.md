# Değişiklik günlüğü

Biçim [Keep a Changelog](https://keepachangelog.com/tr/1.1.0/) yaklaşımını izler; sürümler [SemVer](https://semver.org/lang/tr/) kullanır.

## [1.0.0] - 2026-12-03

İlk kararlı sürüm.

### Eklendi
- Sesle (tarayıcının konuşma tanıması) ya da yazarak iş tarifi girişi.
- Kural tabanlı Türkçe ayrıştırıcı: oda adları, ondalıklı ve yazıyla sayılar ("yirmi beş", "12,5"), metrekare, kat sayısı, tavan dahil/hariç, astar, macun, boyayı kimin alacağı, "4'e 5" gibi ölçüler, her biri / ortak ölçü ve tüm daire ("120 m² 3+1").
- Anlaşılmayan ifadeler sessizce atılmaz; sarı kutuda gösterilir.
- Kontrol ekranı: kalemleri düzenleme, ekleme, silme; eksik ölçü ve eksik birim fiyat uyarıları; canlı toplam.
- Teklif: toplam, kapora, iş süresi, garanti, boya markası, kapsam, KDV (isteğe bağlı), geçerlilik, kalem dökümünü gösterme/gizleme, götürü toplam.
- Çıktı: PDF (yazdır penceresiyle), WhatsApp metni, panoya kopyalama.
- Ayarlar: birim fiyatlar, ölçü tahmin katsayıları, oda yüksekliği, varsayılan boya sahibi, teklif varsayılanları, usta bilgileri ve logo.
- Son 20 teklifin geçmişi (yalnız cihazda).
- Açık/koyu tema, mobil öncelikli arayüz, ana ekrana eklenebilir (PWA) ve çevrimdışı çalışma.
- Sıfır bağımlılık, sunucu ve hesap yok; veriler localStorage'da kalır.
- GitHub Actions ile test iş akışı, katkı rehberi, sorun ve çekme isteği şablonları, README görselleri.

### Düzeltildi
- "Kaydedildi" bildirimi artık ekranın üstünde çıkar; "Çözümle" düğmesini ve alttaki eylem çubuğunu örtmez.
