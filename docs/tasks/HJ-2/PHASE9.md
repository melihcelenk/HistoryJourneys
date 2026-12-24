# Faz 9 — Fatih'in yüzü ve elleri Avaturn modelinden gelir

> **Durum:** 🟢 Tamamlandı · **Tamamlanma:** 100% · **Efor:** tahmin yazılmadı · **Task:** HJ-2

Fatih'in baş taramasından yapılmış yüzünün yerini, indirilen Avaturn figürünün yüzü, sakalı ve elleri alır.
Kavuk ve kaftan bu fazda aynı kaldı; onları Faz 10 yeniler. Bitince figür odada yeni yüzüyle durur, oyuncuya bakar, göz kırpar ve konuşurken ağzı oynar.

## Problem

- Baş taramasının gözleri kapalı, yüzü tıraşlıdır; gözler, kaşlar ve sakal kodla eklenmiştir ve yakından yapay görünür.
- İndirilen figür modern kıyafetlidir; kavuğu ve kaftanı yoktur.
- Figürün gözleri deriye boyanmıştır; kendi başına dönemez ve kapanamaz. Ağzı açılmaz.

## Çözüm

- **Yön:** Bizim kıyafetimiz yeni figüre giydirilir. Figürden yalnız kıyafetin açıkta bıraktığı yerler alınır: baş, boyun ve eller.
- **Hazırlama betiği:** `scripts/build-figure.py` indirilen GLB'den bu parçaları ayırır, elleri kolların son pozuna sokar ve bedenin kalan dokusunu siler (ellerin yenilenmesi Faz 10'dadır).
- **Yerleştirme:** Baş kendi ölçüsünde kalır, gözleri eski başın göz hizasına gelir. Kavuk, yaka ve kamera açıları değişmez.
- **Sakal:** Modelin kendi sakalıdır; üstüne eski sakal telleri eklenmez. Güneşte plastik gibi parlamaması için koyu sakal bölgesinin parlaklığı kısılır.
- **Hareket:** Boyalı göz bebekleri göz açıklığının içinde kaydırılır, üst kapak derisi göz kırparken aşağı iner, alt çene konuşurken açılır.

## Alt fazlar

| # | Ne yapılıyor | Durum |
|---|--------------|-------|
| 9.1 | İndirilen figürden baş ve eller ayrılır. | 🟢 Tamamlandı |
| 9.2 | Yeni yüz ve eller sahnedeki figüre takılır. | 🟢 Tamamlandı |
| 9.3 | Yeni yüz bakar, göz kırpar ve konuşur. | 🟢 Tamamlandı |
| 9.4 | Modelin açık depoda ve canlıda dağıtımı karara bağlanır. | 🟢 Tamamlandı |

## Gereksinimler

Bu projede Lima kullanılmıyor; gereksinimler `MAIN_TODO.md` içindeki kabul ölçütleridir.

| Gereksinim | Kısa cümle | Alt faz |
|------------|------------|---------|
| K3 | Karakter gerçek bir insan gibi görünür; indirilen üç modelden uygun olanının yüzü Fatih'e verilir, kavuk ve kaftan korunur. | 9.1, 9.2, 9.3 |
| K6 | Kullanılan her hazır varlığın lisansı kayıtlıdır ve sahnede gösterilir. | 9.4 |

## Test senaryoları

| Senaryo | Dosya | Durum |
|---------|-------|-------|
| Baş kendi ölçüsünde kalır, gözler eski göz hizasındadır. | `tests/unit/avatar.test.ts` | 🟢 Tamamlandı |
| Konuşurken alt dudak ve çene oynar; üst dudak, burun, göz ve boyun oynamaz. | `tests/unit/avatar.test.ts` | 🟢 Tamamlandı |
| Göz bebekleri, arkadaki bir noktaya bakarken bile gözün dışına çıkmaz. | `tests/unit/avatar.test.ts` | 🟢 Tamamlandı |
| Model dosyasında yalnız baş ve iki el vardır, 2 MB'tan küçüktür. | `tests/unit/avatar.test.ts` | 🟢 Tamamlandı |
| Sahne hatasız açılır, çizim bütçesini aşmaz ve kabul edilen görünümdedir. | `tests/e2e/scene.spec.ts` | 🟢 Tamamlandı |

## Nasıl kontrol edilir

- [ ] `npm run dev` ile açılan adreste `sahne.html` açılır; Fatih yeni yüzüyle, kavuğu ve kaftanıyla masanın arkasındadır.
- [ ] `sahne.html?shot=portrait` yüzü yakından gösterir; `&mouth=0.9` ağzı açık, `&t=2.43` gözleri kapalı tutar.
- [ ] `sahne.html?shot=portrait&face=scan` karşılaştırma için eski figürü gösterir.

## Kalan

- Oyun para kazanmaya başlarsa Avaturn'e önceden haber verilir ya da model değiştirilir.
- Beden iskeletsizdir: figürün durma animasyonu kaftana uygulanmaz; nefes, baş ve göz hareketi önceki gibi koddan gelir.
- Göz bebekleri ancak birkaç milimetre kayar; bakışın kalanını baş tamamlar.

## Ayrıntılar

### 9.1 — İndirilen figürden baş ve eller ayrılır.

- **Mevcut durum:** Aynı figürün üç paketi indirildi: animasyonsuz, tek parça gövde ve animasyonlu.
- **Problem:** Figürün gövdesi, kıyafeti ve saçı kaftanla kavuğun altında kalır; kollar iki yana açıktır.
- **Çözüm:** Parmakların rahat pozu animasyonlu paketten, gövde tek parça paketten okunur. `scripts/build-figure.py` baş, sol el ve sağ eli `public/models/avatar/figure.glb` dosyasına yazar.
- **Dosyalar:** `scripts/build-figure.py`, `public/models/avatar/figure.glb`
- **Testler:** `scripts/tests/test_build_figure.py`
- **Durum:** 🟢 Tamamlandı.

### 9.2 — Yeni yüz ve eller sahnedeki figüre takılır.

- **Mevcut durum:** Baş `public/models/head/`, eller `public/models/hands/` altındaki modellerdir.
- **Problem:** Kavuk, yaka ve çene hareketi eski başın ölçüleriyle yazılmıştır.
- **Çözüm:** `avatarMetrics.ts` yeni başı eski başın ölçü düzenine taşır. Eski baş ayrı bir dosyaya alınır ve `?face=scan` ile açılır.
- **Dosyalar:** `src/scene3d/character.ts`, `src/scene3d/figure/avatarHead.ts`, `src/scene3d/figure/avatarMetrics.ts`, `src/scene3d/figure/scanHead.ts`, `src/scene3d/figure/head.ts`, `src/scene3d/hud.ts`
- **Testler:** `tests/unit/avatar.test.ts`, `tests/e2e/scene.spec.ts`
- **Durum:** 🟢 Tamamlandı.

### 9.3 — Yeni yüz bakar, göz kırpar ve konuşur.

- **Mevcut durum:** Yeni yüz tek parça deridir; gözleri ve sakalı dokuya boyanmıştır.
- **Problem:** Hareketsiz bir yüz sahnede cansız kalır; boyalı sakal güneşte plastik gibi parlar.
- **Çözüm:** Hareketlerin üçü de derinin gölgelendiricisinde yapılır (`avatarSkin.ts`). Sakalın ve ağız içinin parlaklığı kısılır.
- **Dosyalar:** `src/scene3d/figure/avatarSkin.ts`
- **Testler:** `tests/unit/avatar.test.ts`
- **Durum:** 🟢 Tamamlandı; açık ağız, kapalı göz ve yan bakış sabit karelerde kontrol edildi.

### 9.4 — Modelin açık depoda ve canlıda dağıtımı karara bağlanır.

- **Mevcut durum:** Model yalnız yerel çalışma kopyasındaydı.
- **Problem:** Avaturn'ün kullanım koşulları çelişkilidir: 4. bölüm atıfla her ortamda kullanıma izin verir, 7. bölüm izinsiz dağıtımı yasaklar.
- **Çözüm:** Model atıfla ve ticari olmayan kullanım için yayımlanır. Bu depodaki MIT lisansı modeli kapsamaz. Yüz yapay zekâyla üretilmiştir, gerçek bir kişinin fotoğrafı değildir.
- **Dosyalar:** `public/models/avatar/LICENSE.txt`, `src/scene3d/hud.ts`
- **Durum:** 🟢 Tamamlandı.

### Referanslar

- Avaturn, Terms of Use (26 Ocak 2023) — https://docs.google.com/document/d/e/2PACX-1vT5_TR6-MNs29LqI-LLKHvIKHVE0iluuapOpHODGRVDaqyfuCsEgaiE3ZIliI1-FN_-9rxJZ3iVo_jJ/pub
