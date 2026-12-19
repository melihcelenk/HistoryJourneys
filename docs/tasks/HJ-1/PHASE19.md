# Faz 19 — İslam düşünürleri, Rönesans ve Bilim Devrimi

> **Durum:** 🟢 Tamamlandı · **Tamamlanma:** 100% · **Efor:** tahmin yazılmadı · **Task:** HJ-1

## Problem

- İstek (2026-12-19, birebir): "Machiavelli, Galileo, Kopernik, İbn Rüşd, İbni Sina, Gazzali, Erasmus bunları da ekle".

## Çözüm

- **Figürler:** Yedi figür kural setine göre yazıldı (özet, neden-sonuç-derinlik notlu eylemler, yolculuk, en az iki
  kaynak). Doğum ve ölüm yılları ile yerleri Wikidata ve Türkçe Vikipedi'yle karşılaştırıldı. Tartışmalı yıllar
  (İbn Sînâ'nın ve Gazzâlî'nin doğumu, Erasmus'un 1466 mı 1469 mu doğduğu) derinlik notlarındadır.
- **Hatlar:** İslam düşüncesi (İbn Sînâ, Gazzâlî, İbn Rüşd) · Rönesans ve Bilim Devrimi (Erasmus, Machiavelli,
  Kopernik, Galileo); doğum sırasıyla.
- **Bağlar:** Tehâfüt tartışması (Gazzâlî İbn Sînâ'ya, İbn Rüşd Gazzâlî'ye karşı), Aristoteles'in İbn Sînâ, İbn Rüşd ve
  (bazı araştırmacılara göre) Machiavelli üzerindeki etkisi, Gazzâlî'nin Tehâfüt'ünün Fatih'in yazdırdığı Tehâfütlere
  örnek olması, Seneca → Erasmus (eserlerini yayımladı), Pisagor → Kopernik, Kopernik → Galileo ve Kopernik →
  İbrahim Müteferrika (Cihannüma, 1732), Galileo'nun Aristoteles fiziğine karşı çıkışı.
- **Portreler:** Altı portre; Gazzâlî'nin Commons'ta dönemden kalma resmi yok.

## Test senaryoları

| Senaryo | Dosya | Durum |
|---------|-------|-------|
| İçerik geçerli; iki grup doğum sırasıyla; duraklar hayatın ve haritanın içinde, ortak yer listesinde. | `tests/unit/thinkers.test.ts` | 🟢 Tamamlandı |
| Tehâfüt ve Kopernik bağları; Aristoteles'ten İbn Sînâ'ya, Gazzâlî'den Fatih'e, Pisagor'dan Galileo'ya rota. | `tests/unit/thinkers.test.ts` | 🟢 Tamamlandı |

## Kalan

- Aristoteles → Machiavelli bağı bir araştırmacı yorumuna dayanır; not bunu söyler.
- İçeriği bir kişi gözden geçirmedi; kartlar "generated" durumundadır.
