# Faz 21 — Yedinci geri bildirim: geniş yolculuklar, batı kıyısı ve yolculuk seçimi

> **Durum:** 🟢 Tamamlandı · **Tamamlanma:** 100% · **Efor:** tahmin yazılmadı · **Task:** HJ-1

Amerika'nın haritaya eklenmesiyle (Faz 18.1) ortaya çıkan harita hataları ve yolculuk seçme ekranının eksikleri
giderilir.

## Gereksinimler (2026-12-20)

| No | Gereksinim |
|----|------------|
| 21.1 | Kart açılınca figürün bulunduğu durak, yolculuk haritaya sığmasa da görünür. |
| 21.2 | Boyalı harita, bölge genişleyince de eskisi kadar yakınlaşır; yakın durakların etiketleri okunur. |
| 21.3 | Mini harita, haritanın gerçek oranındadır. |
| 21.4 | Kuzey Amerika batıda kesilmez; kıyı ve Alaska bütündür. |
| 21.5 | Durak kartı soldaki panelin ya da üst çubuğun altında kalmaz. |
| 21.6 | "Neden", "Sonuç" ve "Derinlik" açıklaması ekranın altında açılırsa kart kendiliğinden kayar. |
| 21.7 | Düzenlenemeyen yazıların üstünde metin imleci, yazıya tıklanınca da yanıp sönen yazı imleci çıkmaz. |
| 21.8 | Rotası olmayan figür varış olarak seçilemez ve gri görünür; gidilebilenler etkindir. |
| 21.9 | Başlangıç seçilince seçim ekranı açık kalır; varış da aynı ekranda seçilir. |

## Çözüm

- **21.1 Kadraj:** İki harita türü tek kuralı kullanır (`src/map/framing.ts`). Duraklar en uzak görünüme sığmıyorsa harita,
  figürün durağını ve çevresinde plakasına yetecek yeri görünür tutacak kadar kayar.
- **21.2 Boyalı harita:** Genişlik sabit 4096 piksel değil, derece başına 27 pikseldir (`PAINTED_MAP_WIDTH`). Telefonların
  doku sınırı (4096) için harita sütunlar hâlinde boyanır (`src/map/pixi/terrainTiles.ts`). Yolculuk kadrajı en çok 2,6
  kat yakınlaşır (önceden 1,5).
- **Açılış süresi:** Kıyı çiziminde her halka için çağrılan `closePath` Chrome'da süreyi katlıyordu. Halkalar veride
  zaten kapalı olduğu için çağrı kaldırıldı; boyalı haritanın açılışı geliştirme bilgisayarında yaklaşık 15 saniyeden 3-4
  saniyeye indi.
- **21.4 Bölge:** Batı sınırı −125°'den −168,5°'ye (Bering Boğazı) alındı. Kıyı, göl ve nehirler aynı Natural Earth
  kaynaklarından yeniden üretildi. Kabartma da SR_50M.tif'ten yeniden üretildi; Amerika'nın dağları artık görünür.
  Kabartmanın ayrıntısı derece başına 20 pikseldir.
- **21.5 Durak kartı:** Kart açılırken ve harita kayarken yeri ölçülür (`src/map/stopCards.ts`).
- **21.7 İmleç:** Fare oku `cursor: default` ile korunur. Yanıp sönen çizgi, tarayıcının tarama imleci (F7) açıkken
  tıklanan her yazıda çıkar; `caret-color: transparent` ile gizlenir (`src/ui/theme/base.css`). Arama alanlarının imleci
  görünür, yazılar seçilip kopyalanabilir.
- **21.8 Gidilebilen figürler:** `routableFigures` (`src/domain/routeEngine.ts`), `findRoutes`'un rota bulacağı figürleri
  tek taramada verir. Gidilebilen figürü olan hatlar seçicide üstte durur. Başlangıç değişince yeni başlangıçtan
  ulaşılamayan varış boşalır. "Rota bulunamadı" ekranı yalnız eski bir bağlantıyla açılabilir ve yeni varış seçtirir.
- **21.9 Seçim ekranı:** Sıradaki yuva öne çıkar. Yalnız başlangıç figürünü okumak isteyen için "kartını oku" düğmesi vardır.

## Test senaryoları

| Senaryo | Dosya | Durum |
|---------|-------|-------|
| Sığmayan yolculukta figürün durağı serbest alanda kalır; sığanın kadrajı değişmez. | `tests/unit/camera.test.ts` | 🟢 Tamamlandı |
| Batıda kıyı kesilmez; halkalar kapalıdır; boyalı harita ayrıntısını korur ve sütunlar boşluksuzdur. | `tests/unit/paintedMap.test.ts` | 🟢 Tamamlandı |
| Düz harita dünyanın batı ucunu geçmez; sınır tam −180° olmaz (MapLibre bunu +180° sayıp haritayı batıya atar). | `tests/unit/boundsBeyondPanels.test.ts` | 🟢 Tamamlandı |
| Gidilebilen figürler, bulunan rotalarla birebir aynıdır (gerçek içerikte beş figür, iki yön). | `tests/unit/routableFigures.test.ts` | 🟢 Tamamlandı |
| Yeni başlangıçtan ulaşılamayan varış boşalır, ulaşılan kalır. | `tests/unit/store.test.ts` | 🟢 Tamamlandı |
| Stravinski, Prokofyev, Çaykovski iki haritada da görünür alandadır; durak kartı panellerin dışındadır. | `tests/e2e/map-panels.spec.ts` | 🟢 Tamamlandı |
| Mini haritanın oranı; durak şeridi dar pencerede de mini haritanın ve kartın altına girmez. | `tests/e2e/map-and-games.spec.ts` | 🟢 Tamamlandı |
| Açılan açıklama görünür alana kayar; telefonda harita düğmesinin arkasında kalmaz. | `tests/e2e/card-details.spec.ts` | 🟢 Tamamlandı |
| Seçim ekranında kalma, gri figürler, imleç. | `tests/e2e/journey.spec.ts` | 🟢 Tamamlandı |

## Kalan

- Bazı figürler içerikte neredeyse hiç kimseye bağlı değil: Kahlo, Botticelli, Leonardo, Michelangelo, Lao Zi ve
  Konfüçyüs'ten yalnız 1 figüre; Picasso, Magritte ve Dalí'den 2 figüre rota var. Yeni bağlar kaynakla yazılmalıdır.
