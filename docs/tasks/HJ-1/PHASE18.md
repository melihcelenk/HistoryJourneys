# Faz 18 — Besteciler

> **Durum:** 🟢 Tamamlandı · **Tamamlanma:** 100% · **Efor:** tahmin yazılmadı · **Task:** HJ-1

Batı müziğinden 16, Türk müziğinden 6 besteci eklenir; her dönem figür seçicide kendi başlığı altındadır.

## Problem

- İçerikte hiç besteci yok.
- İstek (2026-12-19, birebir): "History Journeys | Besteciler diye bir task aç. Ekleyeceklerin: Mozart, Beethoven, Bach,
  Handel, Chopin, Erik Satie, Debussy, vivaldi, haydn, brahms, schubert, tchaikovsky, verdi, wagner, stravinsky,
  prokofiev, ulvi cemal erkin, ahmet adnan saygun, cemal reşit rey, dede efendi, ıtri, tanburi cemil bey bunları
  dönemlerine göre gruplayarak ekle." Ardından: "içerikler daha önemli … arayüzü görünce göze hoş görünmeyenleri
  değiştirtirim."

## Çözüm

- **Figürler:** 22 besteci, kural setine göre (üç cümlelik özet, neden-sonuç-derinlik notlarıyla iki ya da üç eylem,
  gerçek yıllarla yolculuk durakları, en az iki kaynak). Doğum ve ölüm yılları ile yerleri Wikidata'yla karşılaştırıldı;
  tek fark Itrî'nin ölümüdür (Wikidata 1711, TDV ve Vikipedi 1712; 1712 kullanıldı, derinlik notunda yazıyor).
- **Hatlar (dönemler):** Barok müzik (Vivaldi, Bach, Händel) · Klasik dönem müziği (Haydn, Mozart, Beethoven) ·
  Romantik müzik (Schubert, Chopin, Wagner, Verdi, Brahms, Çaykovski) · İzlenimcilik ve yüzyıl dönümü (Debussy, Satie) ·
  20. yüzyıl müziği (Stravinski, Prokofyev) · Klasik Türk musikisi (Itrî, Dede Efendi) · Geç Osmanlı musikisi
  (Tanburî Cemil Bey) · Cumhuriyet dönemi: Türk Beşleri (Cemal Reşit Rey, Ulvi Cemal Erkin, Ahmet Adnan Saygun).
  Her hat doğum sırasıyladır.
- **Tek kişilik hat:** Geç Osmanlı musikisi tek figürlüdür. Şema artık bağ üretmeyen bir hatta tek üyeye izin verir;
  `linkType` olan bir hat (taht sırası gibi) yine en az iki üye ister.
- **Bağlar:** Yalnız kaynakla desteklenen ilişkiler: hoca-öğrenci (Haydn → Beethoven), etki (Vivaldi → Bach,
  Bach → Mozart, Chopin, Brahms; Händel → Haydn, Beethoven; Mozart → Beethoven, Chopin, Çaykovski; Beethoven → Schubert,
  Wagner, Brahms; Chopin ve Wagner → Debussy; Satie → Debussy; Debussy → Stravinski, Cemal Reşit Rey, Ulvi Cemal Erkin;
  Çaykovski → Stravinski; Stravinski → Prokofyev; Haydn → Prokofyev), karşıtlık (Brahms ve Verdi → Wagner; notlarda
  çekişmenin daha çok taraftarlar arasında olduğu yazar) ve hizmet (Itrî → IV. Mehmed; Dede Efendi → III. Selim,
  II. Mahmud, Abdülmecid; Tanburî Cemil Bey → II. Abdülhamid; Saygun → Atatürk). Böylece besteciler Osmanlı ve
  Cumhuriyet figürlerine de bağlanır.
- **Portreler:** 19 portre (R20–R25). Itrî, Dede Efendi ve Ulvi Cemal Erkin için uygun resim yok; simgeyle gösterilirler.

### 18.1 — Harita Amerika'ya kadar

- İstek (2026-12-19, birebir): "Amerikayı da yap o zaman."
- Harita bölgesi (`src/map/mapRegion.ts`) batıda −26°'den −125°'ye genişledi: Kuzey Amerika'nın batı kıyısına
  (Los Angeles, San Francisco) kadar. Kıyı, göl ve nehir verisi aynı Natural Earth kaynaklarından yeniden üretildi
  (`npm run geo:build`); eski bölgeyle yeniden üretim depodaki dosyaların aynısını verdi.
- Boyalı haritanın genişliği 4096 pikselde kaldı; bölge 1,66 kat genişlediği için derece başına piksel o kadar azaldı
  (Avrupa biraz daha az keskin).
- Yeni duraklar: Stravinski — Los Angeles (Hollywood, 1940–1969), New York (1969–1971); Prokofyev — New York
  (1918–1920), Şikago (1921, Üç Portakal Aşkı'nın ilk temsili); Çaykovski — New York (1891, Carnegie Hall'un açılışı).
  Yolculuklar sekiz durağı geçmesin diye Stravinski'nin Nice ve 1962 Moskova durakları ile Prokofyev'in Tiflis ve
  Almatı durakları olay notlarına taşındı.
- Amerika'da ziyaret edilmemiş yerleri adlandıran merkezler: Washington, Şikago, Meksiko, Havana, San Francisco.

## Test senaryoları

| Senaryo | Dosya | Durum |
|---------|-------|-------|
| Gerçek içerik şemadan ve içerik denetiminden hatasız geçer. | `tests/unit/composers.test.ts` | 🟢 Tamamlandı |
| 22 besteci sanatçıdır; her dönem kendi hattında, doğum sırasıyladır. | `tests/unit/composers.test.ts` | 🟢 Tamamlandı |
| Duraklar hayatın ve haritanın içindedir; yeni yerler ortak yer listesindedir. | `tests/unit/composers.test.ts` | 🟢 Tamamlandı |
| Her bestecinin en az bir bağı vardır; dönemler arasında iki yönde rota bulunur. | `tests/unit/composers.test.ts` | 🟢 Tamamlandı |
| Stravinski, Prokofyev ve Çaykovski'nin Amerika durakları haritanın içindedir. | `tests/unit/composers.test.ts` | 🟢 Tamamlandı |
| Bach'ın kartı ve haritadaki yeri; Haydn'dan Beethoven'a rota; seçicide dönem başlıkları. | `tests/e2e/composers.spec.ts` | ⏳ Bekliyor (bu ortamda tarayıcı kurulu değildi) |

## Nasıl kontrol edilir

- [ ] Figür seçicide "Barok müzik", "Klasik Türk musikisi" ve "Geç Osmanlı musikisi" başlıkları görünür.
- [ ] Bach'ın kartı açılır; yıllar "1685–1750".
- [ ] Başlangıç Haydn, varış Beethoven seçilir; rota bulunur.

## Kalan

- Amerika'nın kabartması düz gri: Natural Earth'ün kabartma görüntüsü (SR_50M.tif) bu ortamdan indirilemedi. Eski
  bölgenin kabartması aynı piksellerle yerinde duruyor. Görüntü indirilebilen bir makinede
  `python scripts/build-relief.py <SR_50M.tif>` çalıştırılınca Amerika'nın dağları da görünür.
- Güney Amerika haritada değil (güney sınırı 3°); orada durağı olan figür yok.
- Britannica ve Türkçe Vikipedi metinleri bu ortamda okunamadı. Kaynaklar İngilizce Vikipedi, World History
  Encyclopedia, TDV İslâm Ansiklopedisi ve konuya özel sayfalardır; bazı kartlarda Vikipedi adresi yalnız kaynak
  listesindedir.
- Itrî'nin eylem yılları (1670, 1690) yaklaşık yıllardır; derinlik notlarında yazar.
- İçeriği bir kişi gözden geçirmedi; kartlar "generated" durumundadır.
