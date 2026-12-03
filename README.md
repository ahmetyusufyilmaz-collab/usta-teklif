# Usta Teklif

Boyacının işi konuşarak anlattığı, uygulamanın da bunu kalemlere ayırıp fiyatlı teklif çıkardığı Türkçe web uygulaması. Sunucu, hesap, API anahtarı yok; her şey tarayıcıda çalışır ve veriler yalnızca o telefonda (localStorage) durur.

## Yerelde çalıştırma
Dosyaları çift tıklayarak açmak yetmez (ES modülleri için küçük bir statik sunucu gerekir):

```
cd usta-teklif
python -m http.server 8080
```
Sonra `http://localhost:8080` adresini açın. Testler: `node --test tests/`

## Telefonda kullanım
1. Siteyi (örn. GitHub Pages adresini) telefonda Chrome ile açın.
2. Menüden "Ana ekrana ekle" deyin; uygulama gibi açılır ve internetsiz de çalışır.
3. **Ayarlar**'dan birim fiyatlarınızı, adınızı, telefonunuzu ve isterseniz logonuzu girin. Fiyatlar varsayılan olarak boştur; uygulama piyasa fiyatı önermez.
4. **Yeni teklif**: mikrofon düğmesine dokunup işi anlatın ("salon yirmi beş metrekare iki kat tavan dahil boya bizden, mutfak 12,5 m2 tek kat"). Çözümle'ye basın, tabloyu kontrol edip düzeltin, müşteri adını yazıp "Teklifi oluştur" deyin.
5. "PDF olarak kaydet" yazdırma ekranını açar (PDF olarak kaydedin); "WhatsApp'ta gönder" kısa metin özetini WhatsApp'a taşır.

## Hesap mantığı
- İşçilik = duvar m² x kat x işçilik fiyatı; tavan = tavan m² x kat x tavan fiyatı.
- Boya malzemesi yalnız "boyayı usta alır" işaretliyse: (duvar + tavan m²) x kat x malzeme fiyatı.
- Astar ve macun: (duvar + tavan m²) x birim fiyat, tek seferlik.
- KDV isteğe bağlı (varsayılan %20). Boyayı kimin alacağı söylenmezse Ayarlar'daki varsayılan geçerli (başlangıçta "müşteri alır").

## Tüm daire ve götürü teklif
- "120 metrekare 3+1 daire tavan dahil malzeme bizden" tek kalem olur: duvar alanı = zemin x katsayı (Ayarlar, varsayılan 3; kaba tahmin, ölçüyle düzeltin), tavan = zemin.
- "salon ve mutfak 30 m2" tek ortak ölçü olduğu için "Salon + Mutfak" tek kalemidir. Ölçüsü olmayan kalem "ölçü eksik" rozeti alır; hepsi doldurulana kadar teklif oluşturulamaz.
- Kullanılan ama 0 olan birim fiyat için uyarı çıkar (sessizce hesaplanmaz).
- Teklifte toplam en üstte görünür; "Kalem dökümünü göster" varsayılan kapalıdır (PDF de izler). "Götürü toplam" yazılırsa hesaplanan ara toplamın yerine geçer, KDV üstüne eklenir ve döküm gizlenir.
- Boyayı kimin alacağı söylenmezse kalem "belirtilmedi" olarak işaretlenir ve seçilene kadar vurgulanır.

## Sınırlar
- Ayrıştırıcı kural tabanlıdır; her cümleyi anlamaz. Anlaşılmayan kısımlar sarı kutuda gösterilir, her zaman tabloyu kontrol edin.
- Söylenen m², "zemin/taban" denmedikçe boyanacak duvar alanı kabul edilir; "4'e 5" gibi ölçüler çarpılıp alan sayılır. Tavan m² başlangıçta duvar m² ile aynıdır, düzeltilebilir.
- Sesle yazma tarayıcıya bağlıdır (en iyisi Android Chrome, internet ve https/localhost gerekir). Olmayan yerde yazarak devam edilir.
- localStorage temizlenirse ayarlar ve geçmiş silinir; yalnız son 20 teklif tutulur.
- "PDF" tarayıcının yazdır penceresiyle üretilir.
