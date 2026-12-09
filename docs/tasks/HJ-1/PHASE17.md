# Faz 17 — Antik filozoflar ve milattan önceki yıllar

> **Durum:** 🟢 Tamamlandı · **Tamamlanma:** 100% · **Efor:** tahmin yazılmadı · **Task:** HJ-1

Milet'teki ilk filozoflardan Roma'daki Stoacılara 13 figür, Çin'den Lao Zi ve Konfüçyüs eklenir. İçerik ilk kez milattan önceki yıllara uzandığı
için uygulama bu yılları "MÖ 399" biçiminde gösterir. Harita Çin'e kadar genişletilir.

## Problem

- İçerik I. Konstantin'den (272) önceye gitmiyor; antik felsefe hiç yok.
- İstek (2026-12-08, birebir): "History Journeys projesine Seneca, Neron, Diyojen, Phyrrhon, Epikuros, Zenon'lar
  (ikisi de) Aristoteles, Platon, Sokrates'i ekle", ardından "Pisagor, Anaksimandros, Thales de" ve "Konfüçyüs, Lao Tzu".
- Uygulama yılları olduğu gibi yazıyor; milattan önceki bir yıl "-399" diye görünürdü.
- Harita doğuda 74. boylamda bitiyor; Çin haritanın dışında kalıyor.

## Çözüm

- **Milattan önceki yıllar:** İçerik bu yılları eksi sayı olarak yazar (-399 = MÖ 399). Ekranda her yıl tek bir
  biçimlendiriciden geçer: "MÖ 399", "MÖ 470–399", milattan önce başlayıp sonra biten aralıkta "MÖ 4–MS 65".
  Zaman çizelgesi, olay yılı, kart yılları ve yolculuk duraklarının yılları bu biçimi kullanır.
- **Figürler:** Thales, Anaksimandros, Pisagor, Elealı Zenon, Sokrates, Platon, Diyojen, Aristoteles, Pyrrhon,
  Epikuros, Kıbrıslı Zenon, Seneca, Neron. Her biri kural setine göre: üç cümlelik özet, neden-sonuç-derinlik
  notlarıyla iki eylem, gerçek yıllarla yolculuk durakları, iki kaynak.
- **Bağlar:** Yalnız tarihsel olarak gerçek ilişkiler: hoca-öğrenci (Thales→Anaksimandros, Sokrates→Platon,
  Platon→Aristoteles, Seneca→Neron), hizmet (Seneca, Neron'un danışmanı) ve etki (Pisagor→Platon,
  Diyojen→Kıbrıslı Zenon, Pyrrhon→Epikuros, Epikuros ve Kıbrıslı Zenon→Seneca…). Rotalar bunlardan hesaplanır.
- **Hat:** "Antik felsefe" adlı yeni bir hat; figür seçicide kendi başlığı altında, doğum sırasıyla görünür.
- **Portreler:** Büst ve heykel fotoğrafları kullanılmaz (R22). Nürnberg Kroniği tahta baskıları (1493),
  Raffaello'nun Atina Okulu'ndan iki ayrıntı, Gérôme'un Diyojen tablosu, Anaksimandros mozaiği, Pyrrhon gravürü
  (1655) ve Elealı Zenon gravürü (1699). Hepsi "temsilî".

## Alt fazlar

| # | Ne yapılıyor | Durum |
|---|--------------|-------|
| 17.1 | Milattan önceki yıllar "MÖ" ile gösterilir. | 🟢 Tamamlandı |
| 17.2 | 13 figürün kartları ve yolculukları yazılır. | 🟢 Tamamlandı |
| 17.3 | Aralarındaki bağlar ve "Antik felsefe" hattı; rotalar bulunur. | 🟢 Tamamlandı |
| 17.4 | Portreler incelenir; sonucu kayda geçer. | 🟢 Tamamlandı |
| 17.5 | Harita Çin'e kadar genişletilir; Konfüçyüs ve Lao Zi eklenir. | 🟢 Tamamlandı |
| 17.7 | Harita batıda Afrika'nın batısına ve İzlanda'ya kadar; batı kenarındaki duraklar kartın altında kalmaz (iki harita türünde de). | 🟢 Tamamlandı |
| 17.6 | Hazır yolculuklarda ikinci sırada "Thales → Neron" (istek 2026-12-09: "felsefede de hazır yolculuklardan bir tane olsun. 2. sıraya koy"). | 🟢 Tamamlandı |

## Test senaryoları

| Senaryo | Dosya | Durum |
|---------|-------|-------|
| MÖ yılları ve MÖ-MS aralıkları doğru yazılır. | `tests/unit/domain.test.ts` | 🟢 Tamamlandı |
| Gerçek içerik şemadan ve içerik denetiminden hatasız geçer. | `tests/unit/philosophers.test.ts` | 🟢 Tamamlandı |
| 13 figür kendi hattında, doğum sırasıyla yer alır. | `tests/unit/philosophers.test.ts` | 🟢 Tamamlandı |
| Duraklar figürün hayatı içinde ve haritanın içindedir; yeni yerler ortak yer listesindedir. | `tests/unit/philosophers.test.ts` | 🟢 Tamamlandı |
| Hoca-öğrenci bağları vardır; zamanda ileri giden rotalar bulunur. | `tests/unit/philosophers.test.ts` | 🟢 Tamamlandı |
| Lao Zi ve Konfüçyüs haritada, kendi hatlarında ve aralarında rota var. | `tests/unit/philosophers.test.ts`, `tests/e2e/philosophers.spec.ts` | 🟢 Tamamlandı |
| Sokrates'in kartı "MÖ 470–399" yazar; zaman çizelgesi MÖ yılını gösterir; Platon'a rota bulunur. | `tests/e2e/philosophers.spec.ts` | 🟢 Tamamlandı |

### 17.5 — Harita Çin'e kadar

- Harita bölgesi (`src/map/mapRegion.ts`) doğuda 74°'den 125°'ye genişledi; 2026-12-09'da batıda −14°'den −26°'ya
  (Afrika'nın batı çıkıntısı, Yeşil Burun), kuzeyde 62°'den 67°'ye (İzlanda), güneyde 8°'den 3°'ye (Gine kıyısı) de
  genişledi (istek: "afrikanın solu kesilmiş … izlanda vsye kadar gitseydi harita"); kıyı, göl, nehir verisi
  (`npm run geo:build`) ve kabartma (`scripts/build-relief.py`, 3072 piksel) aynı Natural Earth kaynaklarından
  yeniden üretildi. Eski bölgeyle yeniden üretim, depodaki dosyaların aynısını verdi.
- Boyalı haritanın dokusu 3072'den 4096 piksele çıktı: birçok telefonun kabul ettiği en büyük doku. Bölge 1,6 kat
  genişlediği için derece başına piksel %15 kadar azaldı (Avrupa biraz daha az keskin).
- "Çin felsefesi" hattı: Lao Zi, Konfüçyüs. Lao Zi'nin yaşadığı tartışmalıdır; yılları gelenekseldir (MÖ 571–471).

## Nasıl kontrol edilir

- [ ] Figür seçicide "Antik felsefe" başlığı ve altında 13 figür görünür.
- [ ] Sokrates'in kartı açılır; yıllar "MÖ 470–399", zaman çizelgesi "MÖ 470".
- [ ] Başlangıç Thales, varış Neron seçilir; rota Pisagor, Platon, Kıbrıslı Zenon ve Seneca üzerinden bulunur.

## Kalan

- Antik figürler Osmanlı figürlerine bağlı değil: aralarında tarihsel olarak gerçek ve anlamlı bir ilişki yazılmadı
  (uydurma bağ yazılmaz). Rota yalnız antik figürler arasında bulunur.
- Wikidata'dan farklı üç yıl (Pisagor'un, Elealı Zenon'un ve Kıbrıslı Zenon'un ölümü) tartışmalı yıllardır; Türkçe
  Vikipedi'deki yıllar kullanıldı.
- Britannica adresleri otomatik isteklere kapalı olduğu için komut satırından doğrulanamadı; Stanford Encyclopedia
  of Philosophy ve Vikipedi adresleri doğrulandı.
- İçeriği bir kişi gözden geçirmedi; kartlar "generated" durumundadır.
