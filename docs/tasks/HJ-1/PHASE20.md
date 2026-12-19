# Faz 20 — Ressamlar

> **Durum:** 🟢 Tamamlandı · **Tamamlanma:** 100% · **Efor:** tahmin yazılmadı · **Task:** HJ-1

## Problem

- İstek (2026-12-19, birebir): "Da vinci var mıydı? Yoksa ekle. Michelangelo, Rembrandt, Monet, Van Gogh, Munch, Osman
  Hamdi Bey, Abdülmecid Efendi, Kahlo da ekle", ardından "Picasso, Dali, Botticelli, Rene Magritte de ekle".
- Leonardo da Vinci içerikte yoktu.

## Çözüm

- **Figürler:** 13 ressam kural setine göre yazıldı. Doğum ve ölüm yılları ile yerleri Wikidata ve Türkçe Vikipedi'yle
  karşılaştırıldı.
- **Hatlar:** Rönesans sanatı (Botticelli, Leonardo, Michelangelo) · Hollanda Altın Çağı (Rembrandt) · İzlenimcilikten
  dışavurumculuğa (Monet, Van Gogh, Munch) · Osmanlı resmi (Osman Hamdi Bey, Abdülmecid Efendi) · 20. yüzyıl resmi
  (Picasso, Magritte, Dalí, Kahlo).
- **Bağlar:** Michelangelo ile Leonardo'nun rekabeti; Rembrandt ve Monet → Van Gogh → Munch; Botticelli → Kahlo;
  Picasso ve Magritte → Dalí; Osman Hamdi Bey II. Abdülhamid'in hizmetinde ve Abdülmecid Efendi'nin hocası;
  Abdülmecid Efendi Abdülaziz'in oğlu; Atatürk önderliğindeki TBMM halifeliği kaldırdı. Leonardo'nun II. Bayezid'e Haliç
  köprüsü önerisi ve Machiavelli ile 1502'deki yakınlığı metinde bağlantıyla anlatılır (uygun ilişki türü yok).
- **Portreler:** 13 portre. Picasso, Magritte ve Dalí'ninkiler gizli lisans notuyla işaretli (R27).

## Test senaryoları

| Senaryo | Dosya | Durum |
|---------|-------|-------|
| İçerik geçerli; beş grup doğum sırasıyla; duraklar hayatın ve haritanın içinde, ortak yer listesinde. | `tests/unit/painters.test.ts` | 🟢 Tamamlandı |
| Her ressamın en az bir bağı var; ressamlar arasında ve Osmanlı sarayına rota bulunur. | `tests/unit/painters.test.ts` | 🟢 Tamamlandı |

## Kalan

- İçeriği bir kişi gözden geçirmedi; kartlar "generated" durumundadır.
