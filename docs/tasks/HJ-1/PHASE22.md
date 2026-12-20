# Faz 22 — Haritada üst üste binen duraklar ve çizgiler

> **Durum:** 🟢 Tamamlandı · **Tamamlanma:** 100% · **Efor:** tahmin yazılmadı · **Task:** HJ-1

Bir figür aynı şehre yeniden gittiğinde durakları tek işarette, numaraları yan yana görünür. Gidiş ve dönüş çizgileri
iki ayrı yana kavislenir, ortalarındaki ok yönü gösterir. Kurallar düz haritada ve boyalı haritada aynıdır.

## Problem

- Aynı şehirdeki durakların numaraları ve etiketleri birbirini örtüyordu. Üç dört duraklı kısa yolculuklarda da
  oluyordu; örneğin II. Süleyman'ın ilk ve son durağı İstanbul'dur.
- Gidiş ve dönüş aynı düz çizgiden geçtiği için yolculuğun yönü anlaşılmıyordu.
- 108 figürün 67'sinde üst üste binen farklı iki durak, 61'inde aynı yoldan geçen iki çizgi vardı (1170×540 piksellik
  harita alanında ölçüldü).

## Çözüm

- **Aynı yerdeki duraklar:** Tek işaret olur; her ziyaretin numarası yan yana durur ve kendi durağına götürür.
- **Çizgiler:** Gidiş yönünün soluna kavislenir; ortadaki ok yönü gösterir.
- **Yakın ama farklı yerler:** Numara, örteceği numaranın yanına kayar. Sığmayan etiket, harita yakınlaşınca açılır.

## Alt fazlar

| # | Ne yapılıyor | Durum |
|---|--------------|-------|
| 22.1 | Aynı yerdeki duraklar tek işarette birleşir. | 🟢 Tamamlandı |
| 22.2 | Gidiş ve dönüş çizgileri kavislenir ve ok taşır. | 🟢 Tamamlandı |
| 22.3 | Yakın durakların numaraları ve etiketleri birbirini örtmez. | 🟢 Tamamlandı |

## Kararlar

| Karar | Öneri | Durum | Detay |
|-------|-------|-------|-------|
| Çakışma nasıl önlenir? | Birleştirmek ve kavislendirmek / daha küçük gruplara bölmek | 🟢 Birleştirmek ve kavislendirmek seçildi | Bölünce gruplar çoğunlukla 2-3 durağa iner, yolculuğun bütünü kaybolur. Uzun yolculukların sekizerli grupları kalır. |

## Test senaryoları

| Senaryo | Dosya | Durum |
|---------|-------|-------|
| Aynı yerdeki duraklar tek işarettir; ad, yıl ve konum figürün bulunduğu ziyarete uyar. | `tests/unit/app.test.ts` | 🟢 Tamamlandı |
| Gidiş ve dönüş ayrı yanlara kavislenir; yinelenen yol ayrı çizgidir; ok yönü doğrudur; kısa çizgide ok yoktur. | `tests/unit/journeyCurves.test.ts` | 🟢 Tamamlandı |
| Numaralar ve etiketler çakışmaz; figürün durağı yerini ve etiketini korur, öteki numaralar o etiketi örtmez; şehir adı durağın altına girmez. | `tests/unit/stopSpacing.test.ts` | 🟢 Tamamlandı |
| II. Süleyman ve Osman Hamdi Bey iki haritada: hiçbir numara ve etiket çakışmaz; ikinci numara ikinci ziyarete götürür; yakınlaşınca gizli etiket açılır. | `tests/e2e/stop-spacing.spec.ts` | 🟢 Tamamlandı |

## Nasıl kontrol edilir

- [ ] II. Süleyman'ın kartı açılır; İstanbul'da 1 ve 4 yan yana görünür, 4'e tıklanınca 1691'e gidilir.
- [ ] Osman Hamdi Bey'in kartı açılır; İstanbul'da 1, 5 ve 8 yan yanadır, hiçbir etiket ötekini örtmez.
- [ ] Düz haritada 8 numaranın üstünde yakınlaştırılır; "Eskihisar" etiketi açılır.

## Kalan

- Yok.

## Ayrıntılar

### 22.1 — Aynı yerdeki duraklar tek işarette birleşir.

- **Mevcut durum:** Her durak ayrı işaretti; figürün durağına çok yakın olan durak tümüyle gizleniyordu.
- **Problem:** Gizlenen durağın numarası görülmüyor ve tıklanamıyordu; gizlenmeyenler birbirini örtüyordu.
- **Çözüm:** İki eksende de 0,1 dereceden yakın duraklar tek yer sayılır. Etiket, figür oradaysa o ziyaretin adını ve
  yıllarını; değilse şehrin adını ve bütün yılları yazar. Durak kartı bütün ziyaretleri anlatır.
- **Dosyalar:** `src/map/samePlace.ts`, `src/map/mapScene.ts`, `src/map/MapView.ts`, `src/map/markerElements.ts`
- **Testler:** `tests/unit/app.test.ts`, `tests/e2e/stop-spacing.spec.ts`
- **Durum:** 🟢 Tamamlandı.

### 22.2 — Gidiş ve dönüş çizgileri kavislenir ve ok taşır.

- **Mevcut durum:** Duraklar düz çizgiyle bağlıydı.
- **Problem:** Dönüş çizgisi gidişin üstünden geçiyordu.
- **Çözüm:** Her çizgi gidiş yönünün soluna, boyunun %8'i kadar kavislenir. Aynı yönde yinelenen yol her seferinde %60
  daha açık kavis alır. Yolculuğun boyuna göre çok kısa çizgide ok yoktur. Genel görünümün izleri de kavislidir.
- **Dosyalar:** `src/map/journeyCurves.ts`, `src/map/MapLibreMapView.ts`, `src/map/PixiMapView.ts`, `src/map/textures.ts`
- **Testler:** `tests/unit/journeyCurves.test.ts`
- **Durum:** 🟢 Tamamlandı.

### 22.3 — Yakın durakların numaraları ve etiketleri birbirini örtmez.

- **Mevcut durum:** Farklı ama yakın yerler (İstanbul ve Eskihisar) uzaktan bakınca üst üste biniyordu.
- **Problem:** Harita yakınlaşmadan numaralar okunmuyordu.
- **Çözüm:** Öncelik figürün bulunduğu duraktadır; öteki numaralar onun numarasını ve etiketini örtmez, en yakın boş
  yere kayar. Sığmayan etiket gizlenir; gizli etiket altındaki numaranın tıklanmasını engellemez. Şehir adları durakların altına yazılmaz. Yer, harita her kaydığında yeniden hesaplanır; işaretlerin boyu yalnız
  yazısı değişince ölçülür.
- **Dosyalar:** `src/map/stopSpacing.ts`, `src/map/cityLabels.ts`, `src/ui/theme/map.css`
- **Testler:** `tests/unit/stopSpacing.test.ts`, `tests/e2e/stop-spacing.spec.ts`
- **Durum:** 🟢 Tamamlandı.

### Doğrulanmayan / dikkat edilmesi gereken

- Hız, eski ve yeni sürüm aynı yakınlaştırma hareketiyle üçer kez çalıştırılarak karşılaştırıldı. Kare başına betik
  süresi düz haritada 20-27 ms'den 19-24 ms'ye, boyalı haritada 25-28 ms'den 21-28 ms'ye değişti; yavaşlama yoktur.
- Boyalı harita düz harita kadar yakınlaşmaz. Çok yakın iki yerin (İstanbul ve Eskihisar) ikinci etiketi boyalı haritada
  açılmaz; adı, numaranın üstüne gelince durak kartında okunur.
- Telefonda yalnız figürün bulunduğu durağın etiketi yazılır; bu kural değişmedi.

### Referanslar

- `MAIN_TODO.md` → 🎯 Faz Özetleri → Faz 22
