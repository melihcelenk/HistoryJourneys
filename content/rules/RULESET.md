# Content Generation Rule Set

**Version:** 0.3.1 (2026-12-19)

This rule set governs every card generated for History Journeys (requirements
CG-1 to CG-8). Each owner intervention becomes a new rule or example here, the
version is bumped, and affected cards are regenerated.

## 1. Language and tone

- R1. Content is written in Turkish, in plain modern language a curious
  high-school student understands. No academic jargon, no filler.
- R2. Names use the established Turkish form (*Fatih Sultan Mehmed*, *I. Ahmed*).

## 2. Summary

- R3. A summary is exactly three sentences, written for recall, not completeness.
- R4. Each sentence carries one concrete, memorable fact (a place, a number, a
  first, a turning point). No sentence is a list of achievements.
- R5. The first sentence says who the figure is and when; the last one says why
  the figure matters for what comes next.

## 3. Actions, causes and consequences

- R6. A card has two to four actions. An action is one thing the figure did,
  stated in one short sentence with a verb in the past tense.
- R7. Every action has a **cause** (why it happened: the situation before it)
  and a **consequence** (what changed after it). Each is two to four sentences
  and names concrete people, places and years.
- R8. Prefer actions that connect to other figures on the site, so that causes
  and consequences become links between cards.

## 4. Simple first, deeper on demand (D5, FR-27)

- R9. State a fact in its simplest memorable form on the card, the way schools
  first teach that water boils at 100 °C.
- R10. When the simple form leaves out something a historian would insist on
  (a change that took decades, other contributors, a disputed interpretation),
  put that in the action's `depth` note. Never put it in the summary.
- R11. Contested interpretations are attributed in the `depth` note ("Bazı
  tarihçilere göre …"), not stated as fact (CG-7).

## 5. Links

- R12. Mention other figures and concepts with link markup:
  `[[f:slug|görünen metin]]` for a figure, `[[c:slug|görünen metin]]` for a
  concept. Link a target at most once per text field. Only slugs that exist in
  the figure list or in a `concepts` array may be linked.
- R13. Where a card contains an interesting word (a title, a term, a borrowed
  word), define it as a concept with its origin and related words (FR-5).

## 6. Sources (CG-8, DR-5)

- R14. Every figure cites at least two independent, reliable sources. Preferred:
  TDV İslâm Ansiklopedisi, Encyclopaedia Britannica, academic chronologies;
  Wikipedia is acceptable as a second source.
- R15. Every action lists the ids of the sources that support it. A statement
  that cannot be supported is not written.
- R16. Text is never copied from a source; cards are written in new words.

## 7. Journey

- R17. A journey is the figure's life as dated stops, in chronological order,
  three to eight stops; a figure with a detailed journey package (Atatürk) may
  have up to thirty. A figure is shown on the map only in the years of a stop,
  so the year ranges must be the years the figure really was there: never
  stretch a stop to fill a gap. Each stop has a place with coordinates, a year range,
  one sentence on what happened there, and a location precision.
- R18. Places carry the present-day Turkish name and, where different, the
  historical name (*Selanik* / *Thessaloniki*, *Edirne* / *Adrianopolis*).
- R19. A place that already exists in `content/places-registry.md` is reused
  with the same slug and coordinates.

## 8. Portraits (DR-5)

- R20. A portrait comes from Wikimedia Commons and is used only when Commons
  marks it as public domain or CC0. No other licence is accepted, so that no
  picture brings a condition of its own.
- R21. The picture must also be old in fact, not only by its licence mark. It
  is, when one of these holds: the file documents that the work was made
  before 1900; it names an author who died more than 70 years ago; it is a
  photograph dated more than 70 years ago whose author is not known; or the
  figure died more than 70 years ago and the picture is plainly a work of an
  earlier age (an engraving, a miniature, an oil portrait, a photograph from
  life). A modern drawing, painting or photograph is not used, whatever its
  licence mark. These are the pictures Wikipedia itself shows for the figure.
- R22. The picture shows the figure alone. Photographs of statues, busts,
  tombs and buildings are not portraits and are not used, whatever their
  licence: the sculptor's rights may still stand.
- R23. Every portrait has a record in the figure's file: the Commons file and
  its page, what the work is, who made it, when, and the licence. The card
  shows this record.
- R24. A portrait that is not known to have been made in the lifetime of the
  figure is marked `representative`, and the card says so: such a picture is a
  later likeness, not a record of what the person looked like.
- R25. A figure without an acceptable picture has no portrait and is shown
  with the emblem of its kind. Faces are never invented or generated.
- R26. What was accepted and what was not, with the reason, is listed in
  `content/portraits/REVIEW.md`.
- R27. The owner may accept a portrait whose licence mark is in doubt, for example a photograph that Commons marks
  public domain under a date that cannot be right. Such a portrait carries a `licenseDoubt` note in the figure's file
  with the reason and the date. The note is internal: the app never shows it and the database leaves it out, so it is
  not shipped. If the holder of the rights asks, the portrait is removed.
