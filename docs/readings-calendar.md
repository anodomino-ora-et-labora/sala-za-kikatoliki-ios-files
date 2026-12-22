# Mass readings: calendar rules and sources

Swahili texts come from mkatolikileo.com. Each entry in `www/readings.js` keeps the
address of its page. The few passages that site never printed are listed below.

## Rules
- Epiphany is on the Sunday from 2 to 8 January. The Baptism of the Lord is the next Sunday, or the next day when Epiphany falls on 7 or 8 January.
- 17 to 23 December have readings fixed by date (`advent/dates`).
- A saint's day is stored under `sanctoral_cycle` only when it has readings of its own. Other saints' days use the weekday readings.
- On an ordinary Sunday only solemnities, All Souls and feasts of the Lord replace the Sunday.
- St Joseph, the Annunciation, the Birth of John the Baptist and the Immaculate Conception move when they meet a greater day. See `getFixedFeastKey` in `www/script.js`.

## Easter Vigil, 9th Sunday and evening Vigils
The site has no page for these. The choice of passages follows the Catholic
lectionary. Passages the site prints on other days were taken from there. The rest
come from the public reader on bible.com:

- Swahili Union Version (SUV), (c) Bible Society of Tanzania and Bible Society of Kenya, 1952, 1997. It is the translation the site itself prints for Mass.
  - Easter Vigil: Kut 14:19-20; Isa 54:11-14; Isa 55:4-5; Eze 36:16-23; Rum 6:7; the Gospels Mt 28:1-10, Mk 16:1-7, Lk 24:1-12
  - 9th Sunday: Kum 11:18, 26-28, 32; Zab 31; Yn 15:5; 1Fal 8:41-43; Gal 1:1-2; Yn 3:16
  - Evening Vigils: Zab 89; Mdo 13:16-17, 22-25; Zab 104; Rum 8:22-27; Yn 7:37-39; Yer 1:4-10; 1Pet 1:8-12; Yn 1:7; Lk 1:5-17; Gal 1:11-20; Yn 21:17; 1Nya 15-16; Zab 132; 1Kor 15:54-57; Lk 11:28
  - Mt 1:25, which the site leaves off the 4th Sunday of Advent, Year A
- Biblia Kiswahili with the deuterocanonical books (RSUVDC), same publishers: Bar 3:9-15, 32-4:4

Evening Vigils are stored under `vigils`: Christmas, Pentecost, St John the Baptist,
Saints Peter and Paul, and the Assumption. In Swahili the app then offers Asubuhi and Mkesha. English shows one set a day.
None is offered when that evening is itself a solemnity of the Lord.
The Christmas Vigil has no Alleluia verse yet. The 9th Sunday, Year B, does not occur before 2057.

## Check
Every day from 2027 to 2056 was compared with the General Roman Calendar (romcal).

## Mstari wa Leo (verse of the day)
Each entry in `www/readings.js` has a `verse`: one line chosen from that day's own
readings (first reading, psalm, second reading, acclamation or Gospel) because it
carries the message the readings share. On a feast it speaks about the feast.

- `sw` is word for word from the reading in the app, one unbroken piece. Only capitals,
  the final mark and plain typing slips differ; the same slips were corrected in the reading.
- `en` is the same verse, word for word from the Douay-Rheims Bible (1899, public domain).
- `ref_sw` and `ref_en` use the usual chapter and verse numbers, which are sometimes one
  or two away from the printed Douay-Rheims.
- To change a line, keep both languages on the same verse, keep it under about 140
  characters in Swahili, and make sure it makes sense on its own.
