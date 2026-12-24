# Faz 10 — Fatih'in kıyafeti ve elleri gerçekçi olur

> **Durum:** 🟢 Tamamlandı · **Tamamlanma:** 100% · **Efor:** tahmin yazılmadı · **Task:** HJ-2

Kaftan, iç entari, kuşak, kürk, kavuk ve çizmeler kumaş simülasyonuyla ve portrelere bakılarak yeniden yapılır; eller
kendi derisini alır. Bitince figür yakından da uzaktan da giyinik bir insan gibi görünür.

## Problem

- Eski kaftan düzgün bir koniydi; kumaş kıvrımı, dikişi ve ağırlığı yoktu.
- Kuşak bir halka ve bir küreydi, çizmeler birer elipstti, kavuk şeker gibi boğumluydu.
- El derisi modelin resminde yalnız 80 piksel uzunluğundaydı; tırnak, eklem çizgisi ve damar görünmüyordu.

## Çözüm

- **Kıyafet biçilir ve giydirilir:** Parçalar terzi kalıbı gibi düz yazılır, Blender'da figürün çevresinde dikilir ve kumaş simülasyonuyla üstüne bırakılır. Kıvrımlar elle çizilmez, kumaştan çıkar.
- **Kesim ve renk portrelerdendir:** Koyu kırmızı üst kaftan ve geniş kahverengi kürk yaka Bellini'nin 1480 tarihli portresinden; zeytin yeşili iç entari, kırmızı yaka ve manşet, kolda toplanan kumaş ve ince beyaz kuşak Sinan Bey'e atfedilen minyatürden alınır.
- **Eller:** Ağ sıklaştırılır, tendon ve eklemler geometriye işlenir; tırnak, kırışık, damar ve ten geçişleri ellere ayrılan yeni resme boyanır.
- **Gölge:** Her parçanın öbürüne düşürdüğü gölge modele yazılır; kavuğun altı, kürkün dibi ve kol içi koyulaşır.

## Alt fazlar

| # | Ne yapılıyor | Durum |
|---|--------------|-------|
| 10.1 | Entari ve kaftan biçilir, figüre giydirilir. | 🟢 Tamamlandı |
| 10.2 | Kürk, yaka, manşet, düğme, kuşak, kavuk ve çizme eklenir. | 🟢 Tamamlandı |
| 10.3 | Eller yenilenir. | 🟢 Tamamlandı |
| 10.4 | Yeni figür sahneye takılır. | 🟢 Tamamlandı |

## Gereksinimler

Bu projede Lima kullanılmıyor; gereksinimler `MAIN_TODO.md` içindeki kabul ölçütleridir.

| Gereksinim | Kısa cümle | Alt faz |
|------------|------------|---------|
| K3 | Karakter gerçek bir insan gibi görünür; elleri, kaftanı ve öbür kıyafetleri gerçekçidir. | 10.1, 10.2, 10.3, 10.4 |

## Test senaryoları

| Senaryo | Dosya | Durum |
|---------|-------|-------|
| Ağ sıklaştırma, kesme ve birleştirme yüzeyi bozmaz; kapalı yer görünmez sayılır. | `scripts/tests/test_build_figure.py` | 🟢 Tamamlandı |
| Tırnak parmağın üstünde ve ucundadır; çevresindeki deriden açık ve pürüzsüzdür. | `scripts/tests/test_build_figure.py` | 🟢 Tamamlandı |
| Kıyafetin her parçasının kumaşı vardır; kavuk başta, kuşak belde, etekler yerin üstündedir. | `tests/unit/avatar.test.ts` | 🟢 Tamamlandı |
| İki el de kırmızı manşetten çıkar. | `tests/unit/avatar.test.ts` | 🟢 Tamamlandı |
| Baş dönünce boynun dibi yakada kalır, sakal başla döner. | `tests/unit/avatar.test.ts` | 🟢 Tamamlandı |
| Sahne hatasız açılır, çizim bütçesini aşmaz ve kabul edilen görünümdedir. | `tests/e2e/scene.spec.ts` | 🟢 Tamamlandı |

## Nasıl kontrol edilir

- [ ] `npm run dev` ile açılan adreste `sahne.html?shot=figure`, `figure-side` ve `figure-back` figürü üç yandan gösterir.
- [ ] `sahne.html?shot=bust` kürkü, yakayı ve düğmeleri; `sahne.html?shot=hand` eli yakından gösterir.
- [ ] `sahne.html?shot=figure&face=scan` karşılaştırma için eski figürü gösterir.

## Kalan

- Kumaş sahnede kımıldamaz: kıvrımlar simülasyonun son karesidir, figür yalnız nefes alır.

## Ayrıntılar

### 10.1 — Entari ve kaftan biçilir, figüre giydirilir.

- **Mevcut durum:** Kıyafet `kaftan.ts` içinde halkalardan örülen yüzeylerdi.
- **Problem:** Halkalardan örülen bir yüzey kumaş gibi katlanmaz, omuzdan sarkmaz ve bele oturmaz.
- **Çözüm:** `patterns.py` parçaların kalıbını tutar. `dress_figure.py` onları figürün çevresinde diker, kolları indirir ve kumaşı bırakır. Kaftan boyundan tutulur, manşetler bileğe bağlanır, entari belde büzülür. Bir çalıştırma yaklaşık dört dakika sürer.
- **Dosyalar:** `scripts/blender/patterns.py`, `scripts/blender/dress_figure.py`
- **Testler:** `scripts/tests/test_build_figure.py`
- **Durum:** 🟢 Tamamlandı.

### 10.2 — Kürk, yaka, manşet, düğme, kuşak, kavuk ve çizme eklenir.

- **Mevcut durum:** Simülasyon yalnız iki çıplak giysi verir.
- **Problem:** Kürk, sarılmış kuşak ve kavuk bu simülasyonla yapılamaz.
- **Çözüm:** Kürk ve kırmızı kenarlar kalıbın kenar çizgisinden ölçülerek kesilir; kürkün her noktası telinin yönünü taşır. Kuşak entarinin ölçülen bel çevresine üç tur sarılır. Kavuk, birbirinin üstünden geçen on beş turdur. Hiçbir yönden görünmeyen üçgenler atılır.
- **Dosyalar:** `scripts/figure/clothes.py`, `scripts/figure/turban.py`, `scripts/figure/meshes.py`, `scripts/figure/glb.py`, `scripts/build-figure.py`, `public/models/clothes/mehmed-ii.glb`
- **Testler:** `scripts/tests/test_build_figure.py`, `tests/unit/avatar.test.ts`
- **Durum:** 🟢 Tamamlandı.

### 10.3 — Eller yenilenir.

- **Mevcut durum:** Eller Avaturn modelinin elleridir (Faz 9).
- **Problem:** Biçimleri doğrudur, ama derileri bulanıktır ve tırnakları yoktur.
- **Çözüm:** `hands.py` deri üstündeki her yeri parmak eklemlerinden ölçer; tırnak, kırışık, avuç çizgisi, damar ve kızarıklığı 1024×1024'lük yeni bir resme boyar. Kollar ve eller simülasyonun son pozunu paylaşır.
- **Dosyalar:** `scripts/figure/hands.py`, `public/models/avatar/figure.glb`
- **Testler:** `scripts/tests/test_build_figure.py`
- **Durum:** 🟢 Tamamlandı.

### 10.4 — Yeni figür sahneye takılır.

- **Mevcut durum:** Kıyafet kodla, baş ayrı bir ölçü düzeninde kuruluyordu.
- **Problem:** Boyun artık göğse kadar görünür; baş dönünce göğüs de dönmemelidir.
- **Çözüm:** `avatarFigure.ts` iki modeli birleştirir ve göz yüksekliğine göre ölçekler. Boynun dibi yakada kalır, üstü başla döner. Kumaşların rengi, dokusu ve parlaklığı `clothes.ts` içindedir. Eski figür yalnız `?face=scan` istenince yüklenir.
- **Hız:** Tümleşik ekran kartında (Intel UHD, 1920×1080) kapıda ve masada saniyede 60 kare; eski figür de 60 karedir.
- **Dosyalar:** `src/scene3d/character.ts`, `src/scene3d/figure/avatarFigure.ts`, `src/scene3d/figure/clothes.ts`, `src/scene3d/figure/figure.ts`, `src/scene3d/figure/scanFigure.ts`, `src/scene3d/figure/avatarHead.ts`, `src/scene3d/figure/avatarMetrics.ts`, `src/scene3d/figure/avatarSkin.ts`, `src/scene3d/figure/hairShells.ts`, `src/scene3d/figure/fabricTextures.ts`, `src/scene3d/shots.ts`
- **Testler:** `tests/unit/avatar.test.ts`, `tests/e2e/scene.spec.ts`
- **Durum:** 🟢 Tamamlandı.

### Referanslar

- Gentile Bellini'ye atfedilen II. Mehmed portresi, 1480, National Gallery, Londra (kamu malı).
- Sinan Bey'e atfedilen II. Mehmed minyatürü, yaklaşık 1480, Topkapı Sarayı Müzesi (kamu malı).
