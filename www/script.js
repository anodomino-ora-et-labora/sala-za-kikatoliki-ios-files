// File: script.js
// ==========================================
// PART 1: LITURGICAL ENGINE & CONFIGURATION
// ==========================================

// === 1.1 LITURGICAL CONFIGURATION ===
const LIT_CONFIG = {
  transferEpiphanyToSunday: true,
  transferAscensionToSunday: true,
  transferCorpusChristiToSunday: true
};

// === 1.2 UTILITY FUNCTIONS FOR DATE HANDLING ===
function addDays(date, days) { const d = new Date(date); d.setDate(d.getDate() + days); return d; }
function stripTime(date) { return new Date(date.getFullYear(), date.getMonth(), date.getDate()); }
function dayDiff(d1, d2) { return Math.round((stripTime(d1).getTime() - stripTime(d2).getTime()) / (1000 * 60 * 60 * 24)); } // round: clock changes make some days 23 or 25 hours

class LiturgicalEngine {
  constructor() { 
      this.cache = {}; 
      this.dayNamesEn = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      this.dayNamesSw = ["Jumapili", "Jumatatu", "Jumanne", "Jumatano", "Alhamisi", "Ijumaa", "Jumamosi"];
    }

  getEasterDate(year) {
    const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(year, month - 1, day);
  }

  getAnchors(year) {
    if (this.cache[year]) return this.cache[year];
    const easter = this.getEasterDate(year);
    const christmas = new Date(year, 11, 25);
    const xmasDay = christmas.getDay();
    const advent4 = addDays(christmas, -(xmasDay === 0 ? 7 : xmasDay));
    const advent1 = addDays(advent4, -21);
    const ashWed = addDays(easter, -46);
    const pentecost = addDays(easter, 49);

    let epiphany = LIT_CONFIG.transferEpiphanyToSunday ? addDays(new Date(year, 0, 2), (7 - new Date(year, 0, 2).getDay()) % 7) : new Date(year, 0, 6);
    // Baptism of the Lord: the Sunday after Epiphany. Only when Epiphany is itself
    // moved to Sunday 7 or 8 January is it kept on the next day, Monday.
    let baptism = LIT_CONFIG.transferEpiphanyToSunday && epiphany.getDate() >= 7
      ? addDays(epiphany, 1) : addDays(epiphany, 7 - epiphany.getDay());
    let ascension = LIT_CONFIG.transferAscensionToSunday ? addDays(easter, 42) : addDays(easter, 39);
    let corpusChristi = LIT_CONFIG.transferCorpusChristiToSunday ? addDays(easter, 63) : addDays(easter, 60);
    let sacredHeart = addDays(corpusChristi, LIT_CONFIG.transferCorpusChristiToSunday ? 5 : 8);
    let christKing = addDays(advent1, -7);
    // Sunday within the octave of Christmas; 30 December when Christmas is a Sunday
    let holyFamily = xmasDay === 0 ? new Date(year, 11, 30) : addDays(christmas, 7 - xmasDay);
    
    // Moveable Feasts
    let maryMotherChurch = addDays(pentecost, 1); // Monday after Pentecost
    let immaculateHeart = (() => {
      const dayOfSacredHeart = sacredHeart.getDay();
      const daysUntilSaturday = (6 - dayOfSacredHeart + 7) % 7 || 7; // Saturday is day 6, 0 means next Saturday
      return addDays(sacredHeart, daysUntilSaturday);
    })();

    const anchors = { easter, ashWed, pentecost, advent1, christmas, epiphany, baptism, ascension, corpusChristi, sacredHeart, christKing, holyFamily, maryMotherChurch, immaculateHeart, holyTrinity: addDays(easter, 56), palmSunday: addDays(easter, -7), goodFriday: addDays(easter, -2), divineMercy: addDays(easter, 7) };
    this.cache[year] = anchors;
    return anchors;
  }

  // Key in LIT_FIXED_DATA of the dated feast kept on this day, or null.
  // A solemnity that meets a greater day (a Sunday of Lent or Advent, Holy Week,
  // the Easter octave) is moved, as the Church's calendar directs.
  getFixedFeastKey(date) {
    const keyOf = d => `${d.getMonth() + 1}-${d.getDate()}`;
    const year = date.getFullYear(), anchors = this.getAnchors(year);
    if (!anchors.moved) {
      const between = (d, a, b) => d >= a && d <= b;
      const moved = {}, move = (key, to) => { moved[key] = keyOf(to); };

      const joseph = new Date(year, 2, 19);
      if (between(joseph, anchors.palmSunday, anchors.divineMercy)) move("3-19", addDays(anchors.palmSunday, -1));
      else if (joseph.getDay() === 0) move("3-19", addDays(joseph, 1));

      const annunciation = new Date(year, 2, 25);
      if (between(annunciation, anchors.palmSunday, anchors.divineMercy)) move("3-25", addDays(anchors.divineMercy, 1));
      else if (annunciation.getDay() === 0) move("3-25", addDays(annunciation, 1));

      const baptist = new Date(year, 5, 24);
      if (baptist.getTime() === anchors.sacredHeart.getTime()) move("6-24", addDays(baptist, -1));

      const immaculate = new Date(year, 11, 8);
      if (immaculate.getDay() === 0) move("12-8", addDays(immaculate, 1));

      anchors.moved = moved;
    }
    const key = keyOf(date);
    for (const from in anchors.moved) if (anchors.moved[from] === key) return from;
    if (anchors.moved[key]) return null;
    if (key === "1-6" && LIT_CONFIG.transferEpiphanyToSunday) return null; // kept on Sunday
    return LIT_FIXED_DATA[key] ? key : null;
  }

  getPrecedence(date, anchors, fixedFeast) {
    // If anchors not provided, calculate them
    if (!anchors) {
      anchors = this.getAnchors(date.getFullYear());
    }
    const dt = stripTime(date).getTime(), weekday = date.getDay();

    // 1. Highest Rank (Triduum & Major Solemnities)
    if (dt >= addDays(anchors.easter, -3).getTime() && dt <= anchors.easter.getTime()) {
      if (dt === anchors.easter.getTime()) return {
        name_en: "Easter Sunday", name_sw: "Jumapili ya Pasaka", color: "White", season: "easter",
        info_en: "The greatest feast of the Church, celebrating the Resurrection of Jesus Christ from the dead.",
        info_sw: "Sikukuu kubwa ya Kanisa, inayoadhimisha Ufufuko wa Yesu Kristo kutoka kwa wafu."
      };
      if (dt === anchors.goodFriday.getTime()) return {
        name_en: "Good Friday", name_sw: "Ijumaa Kuu", color: "Red", season: "lent",
        info_en: "The commemoration of the Passion and Death of Jesus Christ on the Cross.",
        info_sw: "Ukumbusho wa Mateso na Kifo cha Yesu Kristo pale Msalabani."
      };
      if (dt === addDays(anchors.easter, -3).getTime()) return {
        name_en: "Holy Thursday", name_sw: "Alhamisi Kuu", color: "White", season: "lent",
        info_en: "Commemorating the Last Supper and the institution of the Eucharist and the Priesthood.",
        info_sw: "Kuadhimisha Karamu ya Mwisho na kuwekwa kwa sakramenti ya Ekaristi na Daraja Takatifu."
      };
      return {
        name_en: "Holy Saturday", name_sw: "Jumamosi Kuu", color: "Violet", season: "lent",
        info_en: "A day of silence and waiting at the tomb of the Lord.",
        info_sw: "Siku ya ukimya na kungoja penye kaburi la Bwana."
      };
    }

    if (dt === anchors.christmas.getTime()) return {
      name_en: "Christmas", name_sw: "Sikukuu ya Noeli (Krismasi)", color: "White", season: "Christmas",
      info_en: "The Nativity of our Lord Jesus Christ.",
      info_sw: "Kuzaliwa kwa Bwana wetu Yesu Kristo."
    };
    if (dt === anchors.epiphany.getTime()) return {
      name_en: "Epiphany", name_sw: "Epifania: Tokeo la Bwana", color: "White", season: "Christmas",
      info_en: "The manifestation of Christ to the Gentiles, represented by the Magi.",
      info_sw: "Tokeo la Bwana kwa mataifa yote, likiwakilishwa na mamajusi."
    };
    if (dt === anchors.ascension.getTime()) return {
      name_en: "Ascension", name_sw: "Kupaa kwa Bwana", color: "White", season: "easter",
      info_en: "Celebrating Jesus ascending to heaven 40 days after His resurrection.",
      info_sw: "Kuadhimisha kupaa kwa Yesu mbinguni siku 40 baada ya ufufuko wake."
    };
    if (dt === anchors.pentecost.getTime()) return {
      name_en: "Pentecost", name_sw: "Pentekoste", color: "Red", season: "easter",
      info_en: "The descent of the Holy Spirit upon the Apostles and the birth of the Church.",
      info_sw: "Kushuka kwa Roho Mtakatifu juu ya Mitume na kuzaliwa kwa Kanisa."
    };
    if (dt === anchors.corpusChristi.getTime()) return {
      name_en: "Corpus Christi", name_sw: "Mwili na Damu ya Yesu Kristo", color: "White", season: "easter",
      info_en: "The Solemnity of the Most Holy Body and Blood of Christ.",
      info_sw: "Sikukuu ya Mwili na Damu Takatifu ya Kristo."
    };

    // 2. Strong Seasons & Moveable Solemnities
    let seasonObj = this.getSeason(date, anchors);
    if (dt === anchors.palmSunday.getTime()) return {
      name_en: "Palm Sunday", name_sw: "Jumapili ya Matawi", color: "Red", season: "lent",
      info_en: "Commemorating Jesus' triumphal entry into Jerusalem and the beginning of Holy Week.",
      info_sw: "Kuadhimisha kuingia kwa ushindi kwa Yesu huko Yerusalemu na mwanzo wa Juma Kuu."
    };
    if (dt === anchors.ashWed.getTime()) return {
      name_en: "Ash Wednesday", name_sw: "Jumatano ya Majivu", color: "Violet", season: "lent",
      info_en: "The beginning of Lent; a day of fasting and repentance.",
      info_sw: "Mwanzo wa Kwaresima; siku ya kufunga na toba."
    };
    if (dt === anchors.divineMercy.getTime()) return {
      name_en: "Divine Mercy Sunday", name_sw: "Jumapili ya Huruma ya Mungu", color: "White", season: "easter",
      info_en: "Celebrating God's infinite mercy as revealed to St. Faustina.",
      info_sw: "Kuadhimisha huruma ya Mungu isiyo na mwisho kama ilivyofunuliwa kwa Mtakatifu Faustina."
    };
    if (seasonObj.rank === 90 && weekday === 0) return seasonObj;
    if (dt === anchors.baptism.getTime()) return {
      name_en: "Baptism of the Lord", name_sw: "Ubatizo wa Bwana", color: "White", season: "Christmas",
      info_en: "Jesus is baptized by John in the Jordan. This feast closes the Christmas season.",
      info_sw: "Yesu anabatizwa na Yohane katika mto Yordani. Sikukuu hii inahitimisha Kipindi cha Noeli."
    };
    if (dt === anchors.holyFamily.getTime()) return {
      name_en: "Holy Family", name_sw: "Sikukuu ya Familia Takatifu", color: "White", season: "Christmas",
      info_en: "The feast of Jesus, Mary and Joseph, the model for every Christian home.",
      info_sw: "Sikukuu ya Yesu, Maria na Yosefu, mfano kwa kila familia ya Kikristo."
    };
    if (dt === anchors.holyTrinity.getTime()) return {
      name_en: "Holy Trinity", name_sw: "Utatu Mtakatifu", color: "White", season: "easter",
      info_en: "Solemnity of the Father, Son, and Holy Spirit.",
      info_sw: "Sikukuu ya Mungu Mmoja katika nafsi tatu: Baba, Mwana, na Roho Mtakatifu."
    };
    if (dt === anchors.sacredHeart.getTime()) return {
      name_en: "Sacred Heart", name_sw: "Moyo Mtakatifu wa Yesu", color: "White", season: "easter",
      info_en: "The feast of the love of Jesus for humanity symbolized by His heart.",
      info_sw: "Sikukuu ya upendo wa Yesu kwa wanadamu unaoonyeshwa na Moyo wake."
    };
    // A feast or solemnity comes before these two memorials
    const greaterFeast = fixedFeast && fixedFeast.rank >= 60;
    if (!greaterFeast && dt === anchors.maryMotherChurch.getTime()) return {
      name_en: "Mary, Mother of the Church", name_sw: "Bikira Maria, Mama wa Kanisa", color: "White", season: "easter",
      info_en: "Celebrates Mary as Mother of the Church, interceding for all believers on their spiritual journey. Observed on Monday after Pentecost.",
      info_sw: "Inaadhimisha Maria kama Mama wa Kanisa, akiwaombea waamini wote katika safari yao ya kiroho. Inasherehekewa Jumatatu baada ya Pentekoste."
    };
    if (!greaterFeast && dt === anchors.immaculateHeart.getTime()) return {
      name_en: "Immaculate Heart of Mary", name_sw: "Moyo Safi wa Bikira Maria", color: "White", season: "easter",
      info_en: "Celebrates the Immaculate Heart of Mary, symbolizing her pure love and maternal care for the Church. Observed on Saturday after the Solemnity of the Sacred Heart.",
      info_sw: "Inaadhimisha Moyo Safi wa Maria, alama ya upendo wake wa kiroho na huduma yake kwa Kanisa. Inasherehekewa Jumamosi baada ya Sikukuu ya Moyo Mtakatifu."
    };
    if (dt === anchors.christKing.getTime()) return {
      name_en: "Christ the King", name_sw: "Kristo Mfalme", color: "White", season: "easter",
      info_en: "The final Sunday of the Liturgical year, celebrating Christ as the Lord of all creation.",
      info_sw: "Jumapili ya mwisho ya mwaka wa Kanisa, inayomwadhimisha Kristo kama Bwana wa viumbe vyote."
    };

    // 3. Fixed Feasts Comparison
    let winningEvent = seasonObj;
    if (fixedFeast) {
      // On an ordinary Sunday only solemnities, All Souls and feasts of the Lord are kept
      const sundayWins = weekday === 0 && winningEvent.season === "ordinary" && fixedFeast.rank < 75 && !fixedFeast.isLord;
      if (!sundayWins && fixedFeast.rank > winningEvent.rank) winningEvent = fixedFeast;
      else if (fixedFeast.isLord && fixedFeast.rank >= 60 && winningEvent.season === "ordinary" && weekday === 0) winningEvent = fixedFeast;
    }

    // 4. Formatting Ordinary Sundays
    if (winningEvent.rank === 50 && (winningEvent.name_en === "Sunday" || winningEvent.name_en.includes("Sunday"))) {
      winningEvent.name_en = this.getOrdinarySundayName(date, anchors, 'en');
      winningEvent.name_sw = this.getOrdinarySundayName(date, anchors, 'sw');
    }
    return winningEvent;
  }

  getSeason(date, anchors) {
    const dt = stripTime(date).getTime(), weekday = date.getDay(), isSunday = weekday === 0;
    const dayEn = this.dayNamesEn[weekday];
    const daySw = this.dayNamesSw[weekday];

    // --- SEASONAL INFO DICTIONARY ---
    // These short descriptions will appear when the user taps the button
    const info = {
      advent: {
        en: "A season of preparation and waiting for the birth of Jesus Christ our Lord at Christmas and His second coming.",
        sw: "Majilio ni Kipindi cha maandalizi na kungojea kuzaliwa kwa Bwana Wetu Yesu Kristo wakati wa Noeli na kuja kwake kwa mara ya pili."
      },
      christmas: {
        en: "Celebrating the incarnation of the Word of God, who became man for our salvation.",
        sw: "Kuadhimisha Kuzaliwa kwa Bwana Wetu Yesu Kristo, aliyefanyika mwanadamu kwa ajili wokovu wetu."
      },
      lent: {
        en: "A 40-day season of prayer, fasting, and almsgiving in preparation for the Resurrection of Christ.",
        sw: "Kipindi cha siku 40 cha kusali, kufunga, na kutoa sadaka kwa wahitaji kama maandalizi ya Pasaka."
      },
      easter: {
        en: "The 50-day celebration of Christ's victory over sin and death leading to Pentecost. Every day is a 'little Easter'.",
        sw: "Kipindi cha Pasaka ni siku 50 za ushindi wa Yesu Kristo juu ya dhambi na mauti, kuelekea Sikukuu ya Pentekoste. Kila siku ni 'Pasaka ndogo'."
      },
      ordinary: {
        en: "A time to reflect on the life, teachings, and miracles of Jesus in our daily lives.",
        sw: "Kipindi cha kutafakari maisha, mafundisho, na miujiza ya Yesu katika maisha yetu ya kila siku."
      }
    };

    // 1. ADVENT
    if (dt >= anchors.advent1.getTime() && dt < anchors.christmas.getTime()) {
      const week = Math.floor(dayDiff(date, anchors.advent1) / 7) + 1;
      
      if (isSunday) {
        // Default values for Advent Sundays
        let name_en = `${week}${this.ord(week)} Sunday of Advent`;
        let name_sw = `Dominika ya ${week} ya Majilio`;
        let rank = 90;
        let color = "Violet";
        let season = "advent";
        let info_en = "";
        let info_sw = "";

        // Assign specific themes based on the week
        if (week === 1) {
          info_en = "The First Sunday of Advent. We light the first purple candle, the Prophet's Candle, symbolizing Hope.";
          info_sw = "Jumapili ya kwanza ya Majilio. Tunawasha mshumaa wa kwanza wa zambarau, Mshumaa wa Manabii, unaoashiria Tumaini.";
        } else if (week === 2) {
          info_en = "The Second Sunday of Advent. We light the second purple candle, the Bethlehem Candle, symbolizing Peace.";
          info_sw = "Jumapili ya pili ya Majilio. Tunawasha mshumaa wa pili wa zambarau, Mshumaa wa Bethlehemu, unaoashiria Amani.";
        } else if (week === 3) {
          name_en = "Gaudete Sunday";
          name_sw = "Jumapili ya 3 ya Majilio ya Furaha";
          color = "Rose"; // Pink candle
          info_en = "Gaudete (Joy) Sunday! We light the rose candle, the Shepherd's Candle, symbolizing Joy because the Lord is near.";
          info_sw = "Jumapili ya Furaha! Tunawasha mshumaa wa pinki, Mshumaa wa Wachungaji, unaoashiria Furaha kuwa Bwana yu karibu.";
        } else if (week === 4) {
          info_en = "The Fourth Sunday of Advent. We light the final purple candle, the Angel's Candle, symbolizing Love.";
          info_sw = "Jumapili ya nne ya Majilio. Tunawasha mshumaa wa mwisho wa zambarau, Mshumaa wa Malaika, unaoashiria Upendo.";
        }

        return { name_en, name_sw, rank, color, season, info_en, info_sw };
      }
      
      // For normal Advent weekdays
      return { 
        name_en: `${week}${this.ord(week)} Week of Advent`, 
        name_sw: `Juma la ${week} la Majilio`, 
        rank: 10, color: "Violet", season: "advent", 
        info_en: info.advent.en, info_sw: info.advent.sw
      };
    }

    // 2. CHRISTMAS SEASON
    if (dt >= anchors.christmas.getTime() || (dt <= anchors.baptism.getTime() && (date.getMonth() === 0 || date.getMonth() === 11))) {
      return { 
        name_en: isSunday ? "Sunday in Christmas Time" : `Christmas Season`, 
        name_sw: isSunday ? "Jumapili ya Noeli" : `Kipindi cha Noeli`, 
        rank: isSunday ? 70 : 10, color: "White", season: "Christmas",
        info_en: info.christmas.en, info_sw: info.christmas.sw
      };
    }

    // 3. LENT
    if (dt > anchors.ashWed.getTime() && dt < anchors.easter.getTime()) {
      const firstSunday = addDays(anchors.ashWed, 4);
      if (dt < firstSunday.getTime()) {
        return { 
          name_en: `${dayEn} after Ash Wednesday`, name_sw: `${daySw} baada ya Jumatano ya Majivu`, 
          rank: 10, color: "Violet", season: "lent", info_en: "These first days of Lent help us enter the spirit of penance.", info_sw: "Siku hizi za kwanza za Kwaresima zinatusaidia kuingia katika roho ya toba."
        };
      }
      const week = Math.floor(dayDiff(date, firstSunday) / 7) + 1;
      if (isSunday) {
        if (week === 4) return { 
          name_en: "Laetare Sunday", name_sw: "Jumapili ya Shangwe", rank: 90, color: "Rose", season: "lent",
          info_en: "A day of encouragement in the middle of Lent, looking forward to the joy of Easter.",
          info_sw: "Siku ya kutoa moyo katikati ya Kwaresima, tukitazamia furaha ya Pasaka."
        };
        return { 
          name_en: `${week}${this.ord(week)} Sunday of Lent`, name_sw: `Dominika ya ${week} ya Kwaresima`, rank: 90, color: "Violet", season: "lent",
          info_en: info.lent.en, info_sw: info.lent.sw
        };
      }
      return { 
        name_en: `${week}${this.ord(week)} Week of Lent`, name_sw: `Juma la ${week} la Kwaresima`, 
        rank: 10, color: "Violet", season: "lent", info_en: info.lent.en, info_sw: info.lent.sw
      };
    }

    // 4. EASTER SEASON
    if (dt >= anchors.easter.getTime() && dt <= anchors.pentecost.getTime()) {
      if (dt > anchors.easter.getTime() && dt < addDays(anchors.easter, 7).getTime()) {
        return { 
          name_en: `${dayEn} within the Octave of Easter`, name_sw: `${daySw} ndani ya Oktava ya Pasaka`, 
          rank: 80, color: "White", season: "easter",
          info_en: "The first eight days of Easter are celebrated as one long feast day of the Resurrection.",
          info_sw: "Siku nane za kwanza za Pasaka huadhimishwa kama mwendelezo wa Sherehe ya Ufufuko wa Bwana Wetu Yesu Kristo, yaani Pasaka."
        };
      }
      const week = Math.floor(dayDiff(date, anchors.easter) / 7) + 1;
      if (isSunday) {
        return { 
          name_en: `${week}${this.ord(week)} Sunday of Easter`, name_sw: `Dominika ya ${week} ya Pasaka`, rank: 90, color: "White", season: "easter",
          info_en: info.easter.en, info_sw: info.easter.sw
        };
      }
      return { 
        name_en: `${week}${this.ord(week)} Week of Easter`, name_sw: `Juma la ${week} la Pasaka`, 
        rank: 10, color: "White", season: "easter", info_en: info.easter.en, info_sw: info.easter.sw
      };
    }

    // 5. ORDINARY TIME
    const weekNum = this.getOrdinaryWeekNum(date, anchors);
    if (isSunday) {
      return { 
        name_en: `${weekNum}${this.ord(weekNum)} Sunday in Ordinary Time`, name_sw: `Dominika ya ${weekNum}`, 
        rank: 50, color: "Green", season: "ordinary", info_en: info.ordinary.en, info_sw: info.ordinary.sw
      };
    }
    return { 
      name_en: `${weekNum}${this.ord(weekNum)} Week in Ordinary Time`, name_sw: `Juma la ${weekNum} Kipindi cha Kawaida`, 
      rank: 10, color: "Green", season: "ordinary", info_en: info.ordinary.en, info_sw: info.ordinary.sw
    };
  }

  // Helper to centralize week calculation for Ordinary Time
  getOrdinaryWeekNum(date, anchors) {
    if (date.getTime() <= anchors.ashWed.getTime()) {
      // Weeks are counted from their Sunday; the Baptism of the Lord takes the first
      const sundayOf = d => addDays(d, -d.getDay());
      return 1 + dayDiff(sundayOf(date), sundayOf(anchors.baptism)) / 7;
    } else {
      // Use the preceding Sunday for week numbering so weekdays
      // are grouped with the Sunday that starts their liturgical week
      const dayOfWeek = date.getDay();
      const precedingSunday = addDays(date, -dayOfWeek);
      return 34 - Math.floor(dayDiff(anchors.christKing, precedingSunday) / 7);
    }
  }
  getOrdinarySundayName(date, anchors, lang) {
    const weekNum = this.getOrdinaryWeekNum(date, anchors);
    return lang === 'en' ? `${weekNum}${this.ord(weekNum)} Sunday in Ordinary Time` : `Dominika ya ${weekNum}`;
  }

  ord(n) { const s = ["th", "st", "nd", "rd"], v = n % 100; return (s[(v - 20) % 10] || s[v] || s[0]); }
}

// ==========================================
// PART 2: FIXED FEAST DATA (CALENDAR & SAINTS)
// ==========================================

const LIT_FIXED_DATA = {
  // ==================== JANUARY ====================
  "1-1": {
    name_en: "Mary, Mother of God",
    name_sw: "Sherehe ya Bikira Maria Mama wa Mungu",
    rank: 80, color: "White", season: "Christmas",
    info_en: "The Octave of Christmas honors Mary as 'Theotokos' (God-bearer). This dogma, affirmed at the Council of Ephesus (431 AD), reminds us that Jesus was fully God and fully man, and Mary is truly the Mother of God.",
    info_sw: "Siku ya nane ya Noeli tunaadhimisha umama wa Mungu wa Bikira Maria (Theotokos). Dogma hii ya Mtaguso wa Efeso (431 BK) inathibitisha kuwa Yesu ni Mungu kweli na mtu kweli, hivyo Maria ni Mama wa Mungu."
  },
  "1-2": {
    name_en: "Sts. Basil and Gregory Nazianzen",
    name_sw: "Mt. Basili na Gregori wa Nazianzo",
    rank: 40, color: "White", season: "Christmas",
    info_en: "Great 4th-century bishops and Doctors of the Church from Cappadocia. Known as the 'Cappadocian Fathers,' they defended the divinity of the Holy Spirit against heresies and shaped the theology of the Trinity.",
    info_sw: "Maaskofu wakuu wa karne ya 4 na Walimu wa Kanisa kutoka Kapadokia. Walijulikana kama 'Mababa wa Kapadokia' na walitetea umungu wa Roho Mtakatifu na kufafanua imani juu ya Utatu Mtakatifu."
  },
  "1-6": {
    name_en: "Epiphany of the Lord",
    name_sw: "Epifania (Tokeo la Bwana)",
    rank: 80, color: "White", season: "Christmas",
    info_en: "Commemorates the manifestation of Christ to the Gentiles, represented by the Magi (Wise Men). It signifies that Jesus came to save all nations, not just the chosen people of Israel.",
    info_sw: "Inaadhimisha kujidhihirisha kwa Kristo kwa Mataifa yote, kukiwakilishwa na Mamajusi. Inaashiria kuwa Yesu alikuja kuwaokoa watu wa mataifa yote, sio Israeli pekee."
  },
  "1-17": {
    name_en: "St. Anthony, Abbot",
    name_sw: "Mt. Antoni, Abati",
    rank: 40, color: "White", season: "ordinary",
    info_en: "The 'Father of Monasticism.' He gave away his wealth to live in the Egyptian desert in prayer and fasting. His victory over demonic temptations inspired the tradition of desert spirituality.",
    info_sw: "Baba wa Umonaki. Aligawa mali zake na kuishi jangwani Misri kwa sala na kufunga. Ushindi wake dhidi ya majaribu ya shetani uliweka msingi wa maisha ya kiroho ya jangwani."
  },
  "1-20": {
    name_en: "Bl. Cyprian Michael Iwene Tansi",
    name_sw: "Mwenye Heri Sipriani Tansi",
    rank: 40, color: "White", season: "ordinary",
    info_en: "A Nigerian priest who became a Trappist monk in England. Known for his intense asceticism, humility, and dedication to catechizing his people before entering the monastery.",
    info_sw: "Padri wa Nigeria aliyekuwa mmonaki wa Trapisti. Anajulikana kwa maisha ya kujikana, unyenyekevu, na bidii ya kufundisha dini kabla ya kuingia utawani."
  },
  "1-21": {
    name_en: "St. Agnes",
    name_sw: "Mt. Agnesi, Bikira na Shahidi",
    rank: 40, color: "Red", season: "ordinary",
    info_en: "A young Roman noblewoman martyred at age 12. She refused marriage to pagan suitors to preserve her purity for Christ. She is a symbol of youthful courage and chastity.",
    info_sw: "Msichana wa Roma aliyeuawa shahidi akiwa na miaka 12 kwa kukataa kuolewa na wapagani ili kulinda usafi wake kwa Kristo. Ni alama ya ujasiri wa vijana na usafi wa moyo."
  },
  "1-24": {
    name_en: "St. Francis de Sales",
    name_sw: "Mt. Fransisko wa Sales",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Bishop of Geneva and Doctor of the Church. Famous for 'Introduction to the Devout Life,' teaching that holiness is possible in everyday life. Patron of journalists for his gentle pamphlets.",
    info_sw: "Askofu wa Geneva na Mwalimu wa Kanisa. Aliandika 'Njia ya Ibada,' akifundisha kuwa utakatifu unawezekana katika maisha ya kawaida. Msimamizi wa waandishi kwa sababu ya vitabu vyake."
  },
  "1-25": {
    name_en: "Conversion of St. Paul",
    name_sw: "Kuongoka kwa Mt. Paulo Mtume",
    rank: 60, color: "White", season: "ordinary",
    info_en: "Celebrates the pivotal moment on the road to Damascus where Saul, a persecutor of Christians, was blinded by Christ's light and transformed into Paul, the great Apostle to the Gentiles.",
    info_sw: "Tukio la barabara ya Damasko ambapo Sauli, mtesaji wa Wakristo, alipofushwa na mwanga wa Kristo na kubadilika kuwa Paulo, Mtume mkuu wa Mataifa."
  },
  "1-26": {
    name_en: "Sts. Timothy and Titus",
    name_sw: "Mt. Timotheo na Tito",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Close companions and disciples of St. Paul. Timothy led the church in Ephesus, and Titus in Crete. They received the 'Pastoral Epistles' containing rules for church leadership.",
    info_sw: "Wanafunzi na wenzake Mt. Paulo. Timotheo aliongoza kanisa la Efeso, na Tito la Krete. Walipokea Nyaraka za Kichungaji zenye maelekezo ya uongozi wa Kanisa."
  },
  "1-28": {
    name_en: "St. Thomas Aquinas",
    name_sw: "Mt. Thomas Akwino",
    rank: 40, color: "White", season: "ordinary",
    info_en: "The 'Angelic Doctor' and a Dominican friar. His masterpiece, the 'Summa Theologica,' harmonized faith and reason (Aristotle), remaining the foundation of Catholic theology.",
    info_sw: "'Mwalimu wa Malaika' na mtawa Mdominiko. Kitabu chake 'Summa Theologica' kiliunganisha imani na akili, na kinabaki kuwa msingi mkuu wa teolojia Katoliki."
  },
  "1-31": {
    name_en: "St. John Bosco",
    name_sw: "Mt. Yohane Bosco",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Italian priest and educator who founded the Salesians. He dedicated his life to rescuing poor and homeless youth, using 'Reason, Religion, and Kindness' as his method.",
    info_sw: "Padri na mlezi wa Italia aliyeanzisha Wasalesiani. Alijitolea maisha yake kuokoa vijana maskini na wa mitaani, akitumia njia ya 'Akili, Dini, na Wema.'"
  },

  // ==================== FEBRUARY ====================
  "2-1": {
    name_en: "Bl. Benedict Daswa",
    name_sw: "Mwenye Heri Benedikto Daswa, Shahidi",
    rank: 40, color: "Red", season: "ordinary",
    info_en: "The first South African martyr. A school principal and father who was beaten to death for refusing to pay a fee for witchcraft rituals to bring rain, standing firm against superstition.",
    info_sw: "Shahidi wa kwanza wa Afrika Kusini. Mwalimu mkuu na baba aliyeuawa kwa kukataa kutoa fedha kwa ajili ya ibada za uchawi za kuleta mvua, akisimama imara dhidi ya ushirikina."
  },
  "2-2": {
    name_en: "Presentation of the Lord",
    name_sw: "Sikukuu ya Kutolewa Bwana Hekaluni",
    rank: 60, color: "White", season: "ordinary", isLord: true,
    info_en: "Also called Candlemas. Mary and Joseph presented Jesus in the Temple 40 days after his birth. Simeon hailed Him as 'a light for revelation to the Gentiles.'",
    info_sw: "Maria na Yosefu walimtoa Yesu Hekaluni siku 40 baada ya kuzaliwa. Simeoni alimtabiri kama 'nuru ya kuwaangazia Mataifa.'"
  },
  "2-3": {
    name_en: "St. Blaise",
    name_sw: "Mt. Blasi, Askofu na Shahidi",
    rank: 40, color: "Red", season: "ordinary",
    info_en: "Bishop of Sebaste and martyr. He is famous for the 'Blessing of Throats' because he miraculously saved a boy who was choking on a fishbone.",
    info_sw: "Askofu na shahidi. Anajulikana kwa 'Baraka ya Kooni' kwa sababu alimwokoa mtoto aliyekuwa akisongwa na mfupa wa samaki."
  },
  "2-5": {
    name_en: "St. Agatha",
    name_sw: "Mt. Agatha, Bikira na Shahidi",
    rank: 40, color: "Red", season: "ordinary",
    info_en: "A virgin martyr from Sicily who suffered gruesome torture, including the cutting off of her breasts, for refusing to betray her faith. Patron against breast cancer and fire.",
    info_sw: "Bikira shahidi wa Sisilia aliyeteswa vikali, ikiwemo kukatwa matiti, kwa kukataa kukana imani yake. Msimamizi dhidi ya saratani ya matiti na moto."
  },
  "2-6": {
    name_en: "St. Paul Miki & Companions",
    name_sw: "Mt. Paulo Miki na Wenzake, Wafiadini",
    rank: 40, color: "Red", season: "ordinary",
    info_en: "The 26 Martyrs of Nagasaki, Japan (1597). Including priests, brothers, and lay people (some children), they were marched 600 miles and crucified, preaching forgiveness from the cross.",
    info_sw: "Wafiadini 26 wa Nagasaki, Japani (1597). Wakiwemo mapadri, mabrata na walei, walitembezwa maili 600 na kusulubiwa, wakihubiri msamaha wakiwa msalabani."
  },
  "2-8": {
    name_en: "St. Josephine Bakhita",
    name_sw: "Mt. Josefina Bakhita",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Born in Darfur, Sudan, she was kidnapped into slavery at age 9 and suffered greatly. Later finding freedom in Italy, she became a Canossian sister, known for her sweet smile and forgiveness of her captors.",
    info_sw: "Mzaliwa wa Darfur, Sudan, alitekwa utumwani akiwa na miaka 9 na kuteseka sana. Baadaye alipata uhuru Italia na kuwa sista, akijulikana kwa tabasamu na kuwasamehe watesaji wake."
  },
  "2-10": {
    name_en: "St. Scholastica",
    name_sw: "Mt. Skolastika, Bikira",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Twin sister of St. Benedict. She founded the women's branch of Benedictine monasticism. Famous for praying for a storm to keep her brother with her for one last spiritual conversation.",
    info_sw: "Dada pacha wa Mt. Benedikto na mwanzilishi wa watawa wanawake wa Kibenedikto. Alisali na kuleta dhoruba ili kaka yake asiondoke, wapate muda zaidi wa maongezi ya kiroho."
  },
  "2-11": {
    name_en: "Our Lady of Lourdes",
    name_sw: "Bikira Maria wa Lurdi",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Celebrates the 1858 apparitions of Mary to St. Bernadette in France. Mary revealed herself as 'The Immaculate Conception.' The site is famous for miraculous healings.",
    info_sw: "Inaadhimisha kutokea kwa Maria kwa Mt. Bernadeta huko Ufaransa (1858). Maria alijitambulisha kama 'Mkingiwa Dhambi ya Asili.' Ni mahali pa uponyaji wa kimiujiza."
  },
  "2-14": {
    name_en: "St. Valentine",
    name_sw: "Mt. Valentino, Shahidi",
    rank: 20, color: "Red", season: "ordinary",
    info_en: "A 3rd-century Roman priest martyred for ministering to persecuted Christians and performing secret weddings. He is the patron saint of love, young people, and happy marriages.",
    info_sw: "Padri wa Roma wa karne ya 3 aliyeuawa kwa kuhudumia Wakristo na kufungisha ndoa za siri. Ni msimamizi wa upendo, vijana, na ndoa zenye furaha."
  },
  "2-14": {
    name_en: "Sts. Cyril and Methodius",
    name_sw: "Mt. Sirili na Methodi",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Brothers and 'Apostles to the Slavs.' They translated the liturgy into the Slavonic language and invented the Cyrillic alphabet, bridging Eastern and Western Christianity.",
    info_sw: "Ndugu wawili na 'Mitume kwa Waslavu.' Walitafsiri liturujia katika lugha ya Kislavoni na kubuni alfabeti inayotumika huko, wakiunganisha Ukristo wa Mashariki na Magharibi."
  },
  "2-22": {
    name_en: "Chair of St. Peter",
    name_sw: "Kiti cha Mt. Petro Mtume",
    rank: 60, color: "White", season: "ordinary",
    info_en: "Celebrates the teaching authority (Magisterium) of the Pope as the successor of Peter. The 'Chair' symbolizes the unity of the Church founded upon the Apostle Peter.",
    info_sw: "Tunaadhimisha mamlaka ya kufundisha ya Papa kama mrithi wa Petro. 'Kiti' ni alama ya umoja wa Kanisa uliojengwa juu ya Mtume Petro."
  },

  // ==================== MARCH ====================
  "3-7": {
    name_en: "Sts. Perpetua and Felicity",
    name_sw: "Mt. Perpetua na Felista, Wafiadini",
    rank: 60, color: "Red", season: "lent",
    info_en: "Noblewoman and slave from Carthage (North Africa) who were martyred together in 203 AD. Perpetua's diary recounts their courage as they left their nursing babies to face the wild beasts.",
    info_sw: "Mama wa koo na mtumwa kutoka Karta (Afrika Kaskazini) waliouawa mwaka 203 BK. Walionyesha ujasiri mkuu kwa kuacha watoto wao wachanga na kukabiliana na wanyama wakali."
  },
  "3-17": {
    name_en: "St. Patrick",
    name_sw: "Mt. Patriki, Askofu",
    rank: 40, color: "White", season: "lent",
    info_en: "The Apostle of Ireland. Captured as a slave, he escaped but returned to evangelize the pagan Irish, using the shamrock to explain the Holy Trinity.",
    info_sw: "Mtume wa Ireland. Alitekwa utumwani, akatoroka lakini akarudi kuhubiri Injili. Alitumia jani la 'shamrock' kuelezea Utatu Mtakatifu."
  },
  "3-19": {
    name_en: "St. Joseph, Spouse of Mary",
    name_sw: "Sherehe ya Mt. Yosefu, Mume wa Bikira Maria",
    rank: 80, color: "White", season: "lent",
    info_en: "Solemnity of the Foster-father of Jesus and Patron of the Universal Church. A just man of silence who protected the Holy Family and taught Jesus the dignity of work.",
    info_sw: "Sherehe ya Baba Mlishi wa Yesu na Msimamizi wa Kanisa la Ulimwengu. Mtu wa haki na ukimya aliyelinda Familia Takatifu na kumfundisha Yesu hadhi ya kazi."
  },
  "3-25": {
    name_en: "Annunciation of the Lord",
    name_sw: "Sherehe ya Kupashwa Habari Bikira Maria",
    rank: 80, color: "White", season: "lent", isLord: true,
    info_en: "The Angel Gabriel announces to Mary that she will conceive the Son of God by the Holy Spirit. Mary's 'Fiat' (Let it be done) marks the moment of the Incarnation.",
    info_sw: "Malaika Gabrieli anampasha habari Maria kwamba atapata mimba ya Mwana wa Mungu. 'Ndiyo' ya Maria inaashiria wakati Neno alipofanyika mwili."
  },

  // ==================== APRIL ====================
  "4-16": {
    name_en: "St. Bernadette Soubirous",
    name_sw: "Mt. Bernadeta Soubirous",
    rank: 40, color: "White", season: "easter",
    info_en: "The visionary of Lourdes. Despite poor health and lack of education, she was chosen by Mary. She lived a life of humility, saying 'I am the broom Our Lady used, now put back in the corner.'",
    info_sw: "Mwonaji wa Lurdi. Ingawa alikuwa maskini na asiye na elimu, alichaguliwa na Maria. Aliishi kwa unyenyekevu akisema 'Mimi ni ufagio tu uliotumiwa na Mama, sasa umewekwa pembeni.'"
  },
  "4-23": {
    name_en: "St. George",
    name_sw: "Mt. Joji, Shahidi",
    rank: 40, color: "Red", season: "easter",
    info_en: "A soldier martyr of the early church. The legend of him slaying a dragon symbolizes his powerful protection against evil. He is the patron of soldiers and scouts.",
    info_sw: "Askari shahidi wa kanisa la awali. Simulizi la kumuua joka linaashiria ulinzi wake wenye nguvu dhidi ya uovu. Ni msimamizi wa askari na skauti."
  },
  "4-25": {
    name_en: "St. Mark, Evangelist",
    name_sw: "Sikukuu ya Mt. Marko Mwinjili",
    rank: 60, color: "Red", season: "easter",
    info_en: "Author of the second Gospel, often associated with Peter's teachings. He founded the Church in Alexandria (Egypt). His symbol is the winged lion.",
    info_sw: "Mwandishi wa Injili ya pili, mara nyingi akihusishwa na mafundisho ya Petro. Alianzisha Kanisa la Alexandria (Misri). Alama yake ni simba mwenye mabawa."
  },
  "4-29": {
    name_en: "St. Catherine of Siena",
    name_sw: "Mt. Katerina wa Siena",
    rank: 40, color: "White", season: "easter",
    info_en: "Dominican mystic and Doctor of the Church. She influenced the Pope to return to Rome from Avignon and wrote 'The Dialogue,' a masterpiece of spiritual literature.",
    info_sw: "Mwanafumbo Mdominiko na Mwalimu wa Kanisa. Alimshawishi Papa kurudi Roma kutoka Avignon na kuandika 'Mazungumzo,' kitabu kikuu cha maisha ya kiroho."
  },

  // ==================== MAY ====================
  "5-1": {
    name_en: "St. Joseph the Worker",
    name_sw: "Mt. Yosefu Mfanyakazi",
    rank: 20, color: "White", season: "easter",
    info_en: "Honors the dignity of human labor through the example of Joseph the carpenter. It reminds us that work is a way to participate in God's creation.",
    info_sw: "Inaheshimu hadhi ya kazi ya mwanadamu kupitia mfano wa Yosefu Seremala. Inatukumbusha kuwa kazi ni njia ya kushiriki katika uumbaji wa Mungu."
  },
  "5-3": {
    name_en: "Sts. Philip and James, Apostles",
    name_sw: "Sikukuu ya Mt. Filipo na Yakobo, Mitume",
    rank: 60, color: "Red", season: "easter",
    info_en: "Philip preached in Phrygia and is known for asking to 'see the Father.' James the Less was the first Bishop of Jerusalem and wrote the Epistle of James.",
    info_sw: "Filipo alihubiri Frigia na alimwomba Yesu 'tuonyeshe Baba.' Yakobo Mdogo alikuwa Askofu wa kwanza wa Yerusalemu na aliandika Waraka wa Yakobo."
  },
  "5-13": {
    name_en: "Our Lady of Fatima",
    name_sw: "Bikira Maria wa Fatima",
    rank: 40, color: "White", season: "easter",
    info_en: "Commemorates the 1917 apparitions of Mary to three shepherd children in Portugal. She called for prayer, penance, and the recitation of the Rosary to save sinners.",
    info_sw: "Inakumbuka kutokea kwa Maria kwa watoto wachungaji watatu Ureno (1917). Aliomba sala, toba, na kusali Rozari ili kuokoa wakosefu."
  },
  "5-14": {
    name_en: "St. Matthias, Apostle",
    name_sw: "Sikukuu ya Mt. Matia, Mtume",
    rank: 60, color: "Red", season: "easter",
    info_en: "The apostle chosen by lot to replace Judas Iscariot after the Ascension, restoring the number of the Twelve. He witnessed the Resurrection.",
    info_sw: "Mtume aliyechaguliwa kwa kura kuchukua nafasi ya Yuda Iskarioti, ili kukamilisha idadi ya Kumi na Wawili. Alikuwa shahidi wa Ufufuko."
  },
  "5-22": {
    name_en: "St. Rita of Cascia",
    name_sw: "Mt. Rita wa Cascia",
    rank: 40, color: "White", season: "easter",
    info_en: "Patroness of Impossible Causes. She was a wife, mother, widow, and later an Augustinian nun who bore a stigmatic thorn on her forehead. A model of patience and forgiveness.",
    info_sw: "Msimamizi wa mambo yaliyoshindikana. Alikuwa mke, mama, mjane, na baadaye mtawa aliyepata mwiba wa taji la Kristo kwenye paji lake. Mfano wa uvumilivu na msamaha."
  },
  "5-31": {
    name_en: "Visitation of the B.V. Mary",
    name_sw: "Sikukuu ya Bikira Maria Kumtembelea Elizabeti",
    rank: 60, color: "White", season: "easter",
    info_en: "Mary visits her pregnant cousin Elizabeth. John the Baptist leaps in the womb, sanctified by Jesus' presence, and Mary sings her great hymn, the Magnificat.",
    info_sw: "Maria anamtembelea binamu yake Elizabeti. Yohane Mbatizaji anaruka tumboni kwa furaha, na Maria anaimba wimbo wake mkuu, Magnificat."
  },

  // ==================== JUNE ====================
  "6-1": {
    name_en: "St. Justin, Martyr",
    name_sw: "Mt. Justini, Shahidi",
    rank: 40, color: "Red", season: "ordinary",
    info_en: "Early Christian philosopher and apologist (2nd century). He wrote famous defenses of the faith to the Roman Emperor and provides the earliest detailed description of the Mass.",
    info_sw: "Mwanafalsafa na mtetezi wa imani wa karne ya 2. Aliandika utetezi wa Ukristo kwa Mfalme wa Roma na kutoa maelezo ya kwanza ya kina kuhusu Misa."
  },
  "6-3": {
    name_en: "St. Charles Lwanga & Companions",
    name_sw: "Kumbukumbu ya Mt. Karoli Lwanga na Wenzake",
    rank: 60, color: "Red", season: "ordinary",
    info_en: "The Uganda Martyrs (1885-1887). Charles Lwanga protected the royal pages from the King's immorality. 22 Catholics were killed for refusing to renounce their faith, many of them burned alive.",
    info_sw: "Wafiadini wa Uganda. Karoli Lwanga aliwalinda vijana wa mfalme dhidi ya uchafu. Wakatoliki 22 waliuawa kwa kukataa kukana imani yao, wengi wao kwa kuchomwa moto."
  },
  "6-5": {
    name_en: "St. Boniface",
    name_sw: "Kumbukumbu ya Mt. Bonifasi",
    rank: 40, color: "Red", season: "ordinary",
    info_en: "The 'Apostle of Germany.' An English missionary and martyr who evangelized Germany and was beheaded by pagans.",
    info_sw: "'Mtume wa Ujerumani.' Mmisionari Mingleza aliyehubiri Ujerumani na kuuawa shahidi."
  },
  "6-11": {
    name_en: "St. Barnabas, Apostle",
    name_sw: "Mt. Barnaba, Mtume",
    rank: 40, color: "Red", season: "ordinary",
    info_en: "A Levite and early disciple who introduced Paul to the Apostles. Known as the 'Son of Encouragement,' he traveled with Paul on his first missionary journey.",
    info_sw: "Mlawi na mwanafunzi wa mapema aliyemtambulisha Paulo kwa Mitume. Aliitwa 'Mwana wa Faraja' na kusafiri na Paulo katika safari ya kwanza ya umisionari."
  },
  "6-13": {
    name_en: "St. Anthony of Padua",
    name_sw: "Mt. Antoni wa Padua",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Franciscan friar and Doctor of the Church. Famous for his eloquent preaching and miracles. He is the beloved patron saint of lost items and the poor.",
    info_sw: "Mtawa Mfransisko na Mwalimu wa Kanisa. Maarufu kwa mahubiri yake na miujiza. Ni msimamizi mpendwa wa vitu vilivyopotea na maskini."
  },
  "6-21": {
    name_en: "St. Aloysius Gonzaga",
    name_sw: "Mt. Aloisi Gonzaga",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Patron saint of youth. A young Jesuit noble who gave up his inheritance to serve God. He died young after caring for plague victims in Rome, carrying the sick on his back.",
    info_sw: "Msimamizi wa vijana. Mjesuiti kijana aliyeacha urithi wake kumtumikia Mungu. Alikufa kijana baada ya kuwahudumia wagonjwa wa tauni Roma."
  },
  "6-24": {
    name_en: "Nativity of John the Baptist",
    name_sw: "Sherehe ya Kuzaliwa Mt. Yohane Mbatizaji",
    rank: 80, color: "White", season: "ordinary",
    info_en: "Celebrates the birth of the Forerunner of Christ. Born to the elderly Elizabeth and Zechariah, his birth was announced by an angel. He is the only saint besides Mary whose birthday is a Solemnity.",
    info_sw: "Inaadhimisha kuzaliwa kwa Mtangulizi wa Kristo. Alizaliwa na wazee Elizabeti na Zakaria. Ni mtakatifu pekee (zaidi ya Maria) ambaye kuzaliwa kwake ni Sherehe."
  },
  "6-29": {
    name_en: "Sts. Peter and Paul",
    name_sw: "Sherehe ya Mt. Petro na Paulo, Mitume",
    rank: 80, color: "Red", season: "ordinary",
    info_en: "The two pillars of the Church. Peter held the Keys of the Kingdom as the first Pope; Paul was the Sword of the Spirit to the Gentiles. Both were martyred in Rome.",
    info_sw: "Miamba miwili ya Kanisa. Petro alishika Funguo za Ufalme kama Papa wa kwanza; Paulo alikuwa Upanga wa Roho kwa Mataifa. Wote waliuawa Roma."
  },

  // ==================== JULY ====================
  "7-3": {
    name_en: "St. Thomas, Apostle",
    name_sw: "Sikukuu ya Mt. Thomas, Mtume",
    rank: 60, color: "Red", season: "ordinary",
    info_en: "Known as 'Doubting Thomas' for demanding to touch Christ's wounds, leading to the confession 'My Lord and my God.' Tradition says he brought the Gospel to India.",
    info_sw: "Anajulikana kwa kutia shaka lakini baadaye alikiri 'Bwana wangu na Mungu wangu' baada ya kugusa majeraha ya Yesu. Mapokeo yanasema alipeleka Injili India."
  },
  "7-6": {
    name_en: "St. Maria Goretti",
    name_sw: "Mt. Maria Goretti, Bikira na Shahidi",
    rank: 40, color: "Red", season: "ordinary",
    info_en: "A young Italian girl martyred at age 11 while defending her purity. Before dying, she forgave her attacker, Alessandro, who later repented. Patroness of youth and forgiveness.",
    info_sw: "Msichana wa Italia aliyeuawa akiwa na miaka 11 akitetea usafi wake. Kabla ya kufa, alimsamehe muuaji wake, Alessandro. Msimamizi wa vijana na msamaha."
  },
  "7-11": {
    name_en: "St. Benedict",
    name_sw: "Mt. Benedikto, Abati",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Father of Western Monasticism. His 'Rule' (Ora et Labora - Pray and Work) balanced spiritual life with daily labor, shaping European civilization and preserving learning.",
    info_sw: "Baba wa Umonaki wa Magharibi. 'Kanuni' yake (Sali na Fanya Kazi) iliweka uwiano wa maisha ya kiroho na kazi, ikijenga ustaarabu na kuhifadhi elimu."
  },
  "7-22": {
    name_en: "St. Mary Magdalene",
    name_sw: "Sikukuu ya Mt. Maria Magdalena",
    rank: 60, color: "White", season: "ordinary",
    info_en: "The 'Apostle to the Apostles.' Freed from seven demons, she followed Jesus faithfully to the Cross and was the first to witness the Risen Lord, commissioned to tell the others.",
    info_sw: "'Mtume kwa Mitume.' Alitolewa pepo saba na kumfuata Yesu hadi Msalabani. Alikuwa wa kwanza kumwona Bwana Mfufuka na kutumwa kutangaza habari hiyo."
  },
  "7-24": {
    name_en: "St. Charbel Makhlouf",
    name_sw: "Mt. Sharbel Makhlouf",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Lebanese Maronite monk and hermit. He lived a life of strict silence and penance. Since his death, thousands of miracles have been attributed to his intercession.",
    info_sw: "Mmonaki na mkaapweke wa Lebanoni. Aliishi maisha ya ukimya na toba kali. Tangu kifo chake, maelfu ya miujiza imetokea kwa maombezi yake."
  },
  "7-25": {
    name_en: "St. James, Apostle",
    name_sw: "Sikukuu ya Mt. Yakobo, Mtume",
    rank: 60, color: "Red", season: "ordinary",
    info_en: "James the Greater, brother of John. He was the first apostle to be martyred (Acts 12:2). His shrine in Santiago de Compostela is a major pilgrimage site.",
    info_sw: "Yakobo Mkuu, kaka yake Yohane. Mtume wa kwanza kuuawa shahidi. Kaburi lake huko Santiago de Compostela ni mahali patakatifu pa uhujaji."
  },
  "7-26": {
    name_en: "Sts. Joachim and Anne",
    name_sw: "Mt. Yoakimu na Ana, Wazazi wa B. Maria",
    rank: 40, color: "White", season: "ordinary",
    info_en: "The parents of the Virgin Mary. Though not in the Bible, tradition honors them for raising Mary in faith. They are the patron saints of grandparents.",
    info_sw: "Wazazi wa Bikira Maria. Mapokeo yanawaheshimu kwa kumlea Maria katika imani. Ni wasimamizi wa babu na bibi."
  },
  "7-29": {
    name_en: "Sts. Martha, Mary and Lazarus",
    name_sw: "Mt. Martha, Maria na Lazaro",
    rank: 40, color: "White", season: "ordinary",
    info_en: "The siblings of Bethany and close friends of Jesus. They represent active service (Martha), contemplative listening (Mary), and the hope of resurrection (Lazarus).",
    info_sw: "Ndugu wa Bethania na marafiki wa Yesu. Wanawakilisha huduma (Martha), kusikiliza neno (Maria), na tumaini la ufufuko (Lazaro)."
  },
  "7-31": {
    name_en: "St. Ignatius of Loyola",
    name_sw: "Mt. Inyasi wa Loyola",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Founder of the Jesuits. Formerly a soldier, his conversion led him to write the 'Spiritual Exercises,' a guide for discerning God's will. Motto: Ad Majorem Dei Gloriam (For the Greater Glory of God).",
    info_sw: "Mwanzilishi wa Wajesuiti. Alikuwa askari, lakini wongofu wake ulimfanya aandike 'Mazoezi ya Kiroho.' Kauli mbiu: Kwa Sifa Kuu ya Mungu."
  },

  // ==================== AUGUST ====================
  "8-1": {
    name_en: "St. Alphonsus Liguori",
    name_sw: "Kumbukumbu ya Mt. Alfonsi Maria wa Liguori",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Bishop and Doctor of the Church. Known for his pastoral approach to confession and moral theology.",
    info_sw: "Askofu na Mwalimu wa Kanisa. Anajulikana kwa huruma yake kwa waungamao na mafundisho yake ya maadili."
  },
  "8-4": {
    name_en: "St. John Vianney",
    name_sw: "Mt. Yohane Vianney, Padri",
    rank: 40, color: "White", season: "ordinary",
    info_en: "The Cure of Ars. Patron saint of parish priests. He struggled with Latin in seminary but became a master of souls, spending up to 16 hours a day hearing confessions.",
    info_sw: "Paroko wa Ars. Msimamizi wa mapadri wa parokia. Alipata shida kimasomo lakini akawa mtaalamu wa roho, akikaa hadi saa 16 kila siku kuungamisha."
  },
  "8-6": {
    name_en: "Transfiguration of the Lord",
    name_sw: "Sikukuu ya Kugeuka Sura Bwana",
    rank: 60, color: "White", season: "ordinary", isLord: true,
    info_en: "Jesus reveals His divine glory to Peter, James, and John on Mount Tabor. Moses and Elijah appear, showing Jesus as the fulfillment of the Law and Prophets.",
    info_sw: "Yesu anafunua utukufu wake wa kimungu mlimani Tabor. Musa na Eliya wanatokea, wakionyesha kuwa Yesu ndiye utimilifu wa Sheria na Manabii."
  },
  "8-8": {
    name_en: "St. Dominic",
    name_sw: "Mt. Dominiko",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Founder of the Dominicans (Order of Preachers). He combated the Albigensian heresy through preaching and the Rosary. Legend says Mary gave him the Rosary.",
    info_sw: "Mwanzilishi wa Wadominiko. Alipambana na uzushi kupitia mahubiri na Rozari. Mapokeo yanasema Maria alimpa Rozari."
  },
  "8-10": {
    name_en: "St. Lawrence, Deacon and Martyr",
    name_sw: "Sikukuu ya Mt. Laurenti, Shemasi na Shahidi",
    rank: 60, color: "Red", season: "ordinary",
    info_en: "A deacon of Rome. When ordered to hand over the Church's treasures, he brought the poor and sick. He was martyred on a gridiron, famously joking, 'Turn me over, I'm done on this side.'",
    info_sw: "Shemasi wa Roma. Alipoagizwa kutoa hazina za Kanisa, aliwaleta maskini. Alichomwa moto juu ya chuma, akitania 'Nigeuze, nimeiva upande huu.'"
  },
  "8-11": {
    name_en: "St. Clare",
    name_sw: "Mt. Klara",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Follower of St. Francis and founder of the Poor Clares. She lived an enclosed life of extreme poverty. Once, she turned away invaders by holding up the Monstrance with the Eucharist.",
    info_sw: "Mfuasi wa Mt. Fransisko na mwanzilishi wa Waklara. Aliishi maisha ya ndani ya umaskini mkuu. Siku moja aliwafukuza wavamizi kwa kuinua Ostia Takatifu."
  },
  "8-12": {
    name_en: "Bl. Isidore Bakanja",
    name_sw: "Mwenye Heri Isidori Bakanja, Shahidi",
    rank: 40, color: "Red", season: "ordinary",
    info_en: "A young Congolese layman martyred by a colonial supervisor for refusing to remove his Brown Scapular and for catechizing other workers. A martyr of the Scapular.",
    info_sw: "Mlei kijana wa Kongo aliyeuawa na msimamizi wa kikoloni kwa kukataa kuvua Skapulari yake na kwa kufundisha wengine imani. Shahidi wa Skapulari."
  },
  "8-14": {
    name_en: "St. Maximilian Kolbe",
    name_sw: "Mt. Maksimilian Kolbe",
    rank: 40, color: "Red", season: "ordinary",
    info_en: "Polish Franciscan priest who volunteered to die of starvation in place of a stranger at Auschwitz concentration camp. He is a 'Martyr of Charity.'",
    info_sw: "Padri Mfransisko aliyejitolea kufa njaa badala ya mfungwa mwingine huko Auschwitz. Ni 'Shahidi wa Upendo.'"
  },
  "8-15": {
    name_en: "Assumption of Mary",
    name_sw: "Sherehe ya Kupalizwa Mbinguni Bikira Maria",
    rank: 80, color: "White", season: "ordinary",
    info_en: "Solemnity celebrating that the Virgin Mary, having completed her earthly life, was taken up body and soul into heavenly glory. It anticipates our own resurrection.",
    info_sw: "Sherehe ya Bikira Maria kupalizwa mbinguni mwili na roho baada ya maisha yake duniani. Ni kielelezo cha ufufuko wetu wenyewe."
  },
  "8-20": {
    name_en: "St. Bernard of Clairvaux",
    name_sw: "Mt. Bernardo, Abati na Mwalimu",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Cistercian abbot, mystic, and Doctor of the Church. He revitalized the Benedictine order and wrote movingly about the Virgin Mary. Known as the 'Honey-Sweet Doctor.'",
    info_sw: "Abati Msistercia na Mwalimu wa Kanisa. Alifufua shirika la Kibenedikto na kuandika kwa hisia kuhusu Bikira Maria. Anaitwa 'Mwalimu Mtamu kama Asali.'"
  },
  "8-21": {
    name_en: "St. Pius X, Pope",
    name_sw: "Mt. Pio wa Kumi, Papa",
    rank: 40, color: "White", season: "ordinary",
    info_en: "The 'Pope of the Eucharist.' He encouraged frequent Holy Communion and lowered the age for First Communion to the 'age of reason' (around 7).",
    info_sw: "'Papa wa Ekaristi.' Alihimiza Komunio ya mara kwa mara na kupunguza umri wa Komunio ya Kwanza kwa watoto hadi 'umri wa akili' (miaka 7)."
  },
  "8-22": {
    name_en: "Queenship of Mary",
    name_sw: "Bikira Maria Malkia",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Celebrates Mary as Queen of Heaven and Earth. As the mother of the King of Kings, she intercedes for us with royal authority and maternal love.",
    info_sw: "Inaadhimisha Maria kama Malkia wa Mbingu na Dunia. Kama mama wa Mfalme wa Wafalme, anatuombea kwa mamlaka ya kifalme na upendo wa kiumama."
  },
  "8-24": {
    name_en: "St. Bartholomew, Apostle",
    name_sw: "Sikukuu ya Mt. Bartholomayo, Mtume",
    rank: 60, color: "Red", season: "ordinary",
    info_en: "Identified with Nathanael. Jesus called him 'an Israelite without deceit.' Tradition says he preached in Armenia and India and was martyred by being flayed alive.",
    info_sw: "Anatambulika kama Nathanaeli. Yesu alimwita 'Mwisraeli asiye na hila.' Alihubiri Armenia na India na kuuawa kwa kuchunwa ngozi akiwa hai."
  },
  "8-27": {
    name_en: "St. Monica",
    name_sw: "Mt. Monika",
    rank: 40, color: "White", season: "ordinary",
    info_en: "North African saint and mother of St. Augustine. For years she wept and prayed for her son's conversion. She is the patron saint of mothers with difficult children.",
    info_sw: "Mtakatifu wa Afrika Kaskazini na mama wa Mt. Augustino. Kwa miaka mingi alilia na kusali kwa ajili ya wongofu wa mwanae. Msimamizi wa akina mama wenye watoto wagumu."
  },
  "8-28": {
    name_en: "St. Augustine",
    name_sw: "Mt. Augustino, Askofu na Mwalimu wa Kanisa",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Bishop of Hippo in North Africa and Doctor of the Church, son of St. Monica. After a restless youth he found God and became one of the greatest teachers of the faith. He wrote, 'Our heart is restless until it rests in you.'",
    info_sw: "Askofu wa Hippo, Afrika Kaskazini, na Mwalimu wa Kanisa, mwana wa Mt. Monika. Baada ya ujana wa kutangatanga alimpata Mungu na kuwa mmoja wa walimu wakuu wa imani. Aliandika, 'Moyo wetu hautulii mpaka utulie ndani yako.'"
  },
  "8-29": {
    name_en: "Passion of St. John the Baptist",
    name_sw: "Kumbukumbu ya Kuuawa Mt. Yohane Mbatizaji",
    rank: 40, color: "Red", season: "ordinary",
    info_en: "Commemorates the beheading of the Baptist by King Herod. He died a martyr for truth and the sanctity of marriage, having rebuked Herod's adulterous union.",
    info_sw: "Inakumbuka kukatwa kichwa kwa Mbatizaji na Mfalme Herode. Alikufa shahidi wa ukweli na utakatifu wa ndoa, baada ya kukemea dhambi ya Herode."
  },

  // ==================== SEPTEMBER ====================
  "9-3": {
    name_en: "St. Gregory the Great, Pope",
    name_sw: "Kumbukumbu ya Mt. Gregori Mkuu, Papa na Daktari wa Kanisa",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Pope and Doctor of the Church. He established the Gregorian chant and reformed the liturgy.",
    info_sw: "Papa na Mwalimu wa Kanisa. Alianzisha wimbo wa Gregori na kurekebisha liturujia."
  },
  "9-5": {
    name_en: "St. Teresa of Calcutta",
    name_sw: "Mt. Teresa wa Kalkuta",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Mother Teresa, founder of the Missionaries of Charity. She served the 'poorest of the poor' in India and worldwide, seeing the thirsting Christ in the dying and unwanted.",
    info_sw: "Mama Teresa, mwanzilishi wa Wamisionari wa Upendo. Aliwahudumia 'maskini wa mwisho' akimwona Kristo mwenye kiu ndani ya wanaokufa na wasiotakiwa."
  },
  "9-8": {
    name_en: "Nativity of the B.V. Mary",
    name_sw: "Sikukuu ya Kuzaliwa Bikira Maria",
    rank: 60, color: "White", season: "ordinary",
    info_en: "Celebrates the birth of Mary, the 'Dawn of Salvation.' Her birth heralded the coming of Christ, the Sun of Justice. One of only three birthdays celebrated in the liturgy.",
    info_sw: "Inaadhimisha kuzaliwa kwa Maria, 'Mapambazuko ya Wokovu.' Kuzaliwa kwake kulitangaza kuja kwa Kristo. Moja ya siku za kuzaliwa tatu zinazosherehekewa."
  },
  "9-9": {
    name_en: "St. Peter Claver",
    name_sw: "Mt. Petro Claver, Padri",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Jesuit missionary to Colombia. He declared himself 'the slave of the slaves forever,' meeting slave ships from Africa with medicine and food, baptizing over 300,000 people.",
    info_sw: "Mmisionari Mjesuiti Kolombia. Alijiita 'mtumwa wa watumwa milele,' akipokea meli za watumwa kutoka Afrika kwa dawa na chakula, na kubatiza watu 300,000."
  },
  "9-13": {
    name_en: "St. John Chrysostom",
    name_sw: "Mt. Yohane Krisostomo, Askofu",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Archbishop of Constantinople and Doctor of the Church. Called 'Golden Mouthed' for his preaching. He suffered exile for criticizing the corruption of the royal court.",
    info_sw: "Askofu Mkuu wa Konstantinopoli. Aliitwa 'Mwenye Mdomo wa Dhahabu' kwa mahubiri yake. Alipelekwa uhamishoni kwa kukemea ufisadi wa ikulu."
  },
  "9-14": {
    name_en: "Exaltation of the Holy Cross",
    name_sw: "Sikukuu ya Kutukuka kwa Msalaba",
    rank: 60, color: "Red", season: "ordinary", isLord: true,
    info_en: "Celebrates the discovery of the True Cross by St. Helena and honors the Cross not as a tool of torture, but as the instrument of our salvation and sign of Christ's victory.",
    info_sw: "Inaadhimisha kugunduliwa kwa Msalaba Halisi na Mt. Helena. Tunauheshimu Msalaba si kama chombo cha mateso, bali kama chombo cha wokovu na ushindi."
  },
  "9-15": {
    name_en: "Our Lady of Sorrows",
    name_sw: "Kumbukumbu ya Bikira Maria wa Mateso",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Commemorates the seven sorrows of Mary, especially her suffering beneath the Cross. As the Sorrowful Mother (Mater Dolorosa), she shares in Christ's redemptive suffering.",
    info_sw: "Inakumbuka mateso saba ya Maria, hasa chini ya Msalaba. Kama Mama wa Mateso, anashiriki katika mateso ya ukombozi ya Kristo."
  },
  "9-16": {
    name_en: "Sts. Cornelius and Cyprian",
    name_sw: "Kumbukumbu ya Wat. Korneli , Papa na Mt. Sipriano , Askofu na Shahidi",
    rank: 40, color: "Red", season: "ordinary",
    info_en: "Pope Cornelius and Bishop Cyprian, both martyrs. They died for their faith during times of persecution.",
    info_sw: "Papa Korneli na Askofu Sipriano, wote waliuawa shahidi kwa imani."
  },
  "9-20": {
    name_en: "Sts. Andrew Kim and Paul Chong",
    name_sw: "Kumbukumbu ya Wat. Andrea Kim Padre, Paulo  Chong na Wenzake Mashahidi",
    rank: 40, color: "Red", season: "ordinary",
    info_en: "Korean martyrs. They were part of the first Christian community in Korea and died for their faith.",
    info_sw: "Wafiadini wa Korea. Walikufa kwa ajili ya imani yao."
  },
  "9-21": {
    name_en: "St. Matthew, Evangelist",
    name_sw: "Sikukuu ya Mt. Mathayo, Mtume na Mwinjili",
    rank: 60, color: "Red", season: "ordinary",
    info_en: "A tax collector called by Jesus to be an apostle. He wrote the first Gospel, primarily for Jewish Christians, showing Jesus as the Messiah fulfilling the Scriptures.",
    info_sw: "Mtoza ushuru aliyeitwa na Yesu kuwa mtume. Aliandika Injili ya kwanza kwa ajili ya Wayahudi, akimwonyesha Yesu kama Masiha anayetimiza Maandiko."
  },
  "9-23": {
    name_en: "St. Pius of Pietrelcina (Padre Pio)",
    name_sw: "Mt. Pio wa Pietrelcina, Padre",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Italian Capuchin priest who bore the Stigmata (wounds of Christ) for 50 years. Famous for his gifts of reading souls in confession, healing, and bi-location.",
    info_sw: "Padri Mkapuchini aliyekuwa na Stigmata (majeraha ya Kristo) kwa miaka 50. Maarufu kwa karama ya kusoma roho katika maungamo na uponyaji."
  },
  "9-27": {
    name_en: "St. Vincent de Paul",
    name_sw: "Mt. Vinsenti wa Paulo",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Apostle of charity. He dedicated his life to serving the poor and founded the Vincentians and the Daughters of Charity. He taught that we must serve the poor 'with gentleness and love.'",
    info_sw: "Mtume wa upendo. Alijitolea kuhudumia maskini na kuanzisha mashirika ya kuwatunza. Alifundisha kuwa lazima tuwahudumie maskini 'kwa upole na upendo.'"
  },
  "9-29": {
    name_en: "Archangels Michael, Gabriel, and Raphael",
    name_sw: "Sikukuu ya Malaika Wakuu Gabriel, Mikaeli na Rafaeli",
    rank: 60, color: "White", season: "ordinary",
    info_en: "The three Archangels representing divine protection, messages, and healing.",
    info_sw: "Malaika Wakuu watatu unaowakilisha ulinzi, ujumbe, na uponyaji wa kimungu."
  },
  "9-30": {
    name_en: "St. Jerome",
    name_sw: "Mt. Yeromu, Padri na Mwalimu",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Scholar and hermit who translated the Bible into Latin (the Vulgate). Known for his fiery temper and love for the Word. He said, 'Ignorance of Scripture is ignorance of Christ.'",
    info_sw: "Msomi aliyetafsiri Biblia katika Kilatini (Vulgata). Alijulikana kwa ukali wake na kupenda Neno. Alisema, 'Kutojua Maandiko ni kutomjua Kristo.'"
  },

  // ==================== OCTOBER ====================
  "10-1": {
    name_en: "St. Thérèse of the Child Jesus",
    name_sw: "Mt. Teresa wa Mtoto Yesu",
    rank: 40, color: "White", season: "ordinary",
    info_en: "The 'Little Flower.' A Carmelite nun who taught the 'Little Way' of trusting God like a child and doing small things with great love. Patroness of Missions.",
    info_sw: "'Ua Dogo.' Mtawa Mkarmeli aliyefundisha 'Njia Ndogo' ya kumtumainia Mungu kama mtoto na kufanya mambo madogo kwa upendo mkuu. Msimamizi wa Misioni."
  },
  "10-2": {
    name_en: "Guardian Angels",
    name_sw: "Kumbukumbu ya Malaika Walinzi",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Honors the angels assigned by God to protect and guide each individual soul from birth to death. It reminds us of God's personal care for us.",
    info_sw: "Inaheshimu malaika waliowekwa na Mungu kulinda na kuongoza roho ya kila mtu. Inatukumbusha jinsi Mungu anavyotujali binafsi."
  },
  "10-4": {
    name_en: "St. Francis of Assisi",
    name_sw: "Mt. Fransisko wa Assisi",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Founder of the Franciscans. He embraced Lady Poverty and saw all creation as brothers and sisters. He was the first recorded saint to receive the Stigmata.",
    info_sw: "Mwanzilishi wa Wafransisko. Alikumbatia Umaskini na kuona uumbaji wote kama ndugu. Alikuwa mtakatifu wa kwanza kupata Stigmata (Majeraha ya Yesu)."
  },
  "10-5": {
    name_en: "St. Faustina Kowalska",
    name_sw: "Mt. Faustina Kowalska",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Polish nun and 'Secretary of Divine Mercy.' Jesus appeared to her, asking for the feast of Divine Mercy and the Chaplet, promising great graces to those who trust in His mercy.",
    info_sw: "Sista wa Poland na 'Katibu wa Huruma ya Mungu.' Yesu alimtokea na kuanzisha ibada ya Huruma ya Mungu, akiahidi neema kwa wanaomtumainia."
  },
  "10-7": {
    name_en: "Our Lady of the Rosary",
    name_sw: "Kumbukumbu ya Bikira Maria wa Rozari",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Commemorates the naval victory at Lepanto (1571) attributed to the recitation of the Rosary. It encourages the faithful to pray the Rosary for the Church's protection.",
    info_sw: "Inakumbuka ushindi wa Lepanto (1571) uliotokana na kusali Rozari. Inahimiza waamini kusali Rozari kwa ajili ya ulinzi wa Kanisa."
  },
  "10-10": {
    name_en: "St. Daniel Comboni",
    name_sw: "Mt. Danieli Comboni, Askofu",
    rank: 40, color: "White", season: "ordinary",
    info_en: "The 'Apostle of Central Africa' and founder of the Comboni Missionaries. He fought against the slave trade and believed in 'Saving Africa through Africa.'",
    info_sw: "'Mtume wa Afrika ya Kati' na mwanzilishi wa Wamisionari wa Comboni. Alipambana na utumwa na kuamini katika 'Kuokoa Afrika kwa Waafrika.'"
  },
  "10-15": {
    name_en: "St. Teresa of Jesus (Avila)",
    name_sw: "Mt. Teresa wa Yesu (Avila)",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Spanish mystic, reformer of the Carmelites, and first female Doctor of the Church. Her book 'The Interior Castle' describes the soul's journey to union with God.",
    info_sw: "Mwanafumbo wa Hispania, mrekebishaji wa Wakarmeli, na Mwalimu wa Kanisa. Kitabu chake 'Ngome ya Ndani' kinaelezea safari ya roho kuungana na Mungu."
  },
  "10-17": {
    name_en: "St. Ignatius of Antioch",
    name_sw: "Mt. Ignasi wa Antiokia, Askofu na Shahidi",
    rank: 40, color: "Red", season: "ordinary",
    info_en: "Disciple of Apostle John and Bishop of Antioch. Taken to Rome to be fed to lions, he wrote 7 letters describing himself as 'God's wheat' to be ground into the 'bread of Christ.'",
    info_sw: "Mwanafunzi wa Yohane na Askofu wa Antiokia. Alipelekwa Roma kuliwa na simba. Aliandika kuwa yeye ni 'ngano ya Mungu' itakayosagwa kuwa 'mkate wa Kristo.'"
  },
  "10-18": {
    name_en: "St. Luke, Evangelist",
    name_sw: "Sikukuu ya Mt. Luka, Mwinjili",
    rank: 60, color: "Red", season: "ordinary",
    info_en: "Physician and companion of Paul. Author of the Gospel of Luke and Acts. He emphasizes God's mercy, the role of women, and the poor. Patron of doctors and artists.",
    info_sw: "Tabibu na mwandani wa Paulo. Mwandishi wa Injili ya Luka na Matendo. Anasisitiza huruma ya Mungu, nafasi ya wanawake, na maskini. Msimamizi wa madaktari."
  },
  "10-19": {
    name_en: "St. John de Brébeuf and Isaac Jogues",
    name_sw: "Kumbukumbu ya Watakatifu John de Brébeuf na Isaac Jogues , Mapadre na Wafiadini",
    rank: 40, color: "Red", season: "ordinary",
    info_en: "Jesuit missionaries and martyrs. They were killed while serving among Native Americans.",
    info_sw: "Wamisionari Mjesuiti na wafiadini. Waliuawa wakiwahudumia wenyeji wa Amerika Kaskazini."
  },
  "10-20": {
    name_en: "Bl. Daudi Okelo and Jildo Irwa",
    name_sw: "Wenye Heri Daudi Okelo na Jildo Irwa",
    rank: 40, color: "Red", season: "ordinary",
    info_en: "Young catechists and martyrs from Paimol, Uganda (1918). They volunteered to teach the Gospel in a dangerous area and were speared to death for their faith.",
    info_sw: "Makatekista vijana na wafiadini kutoka Uganda (1918). Walijitolea kufundisha Injili mahali pa hatari na kuuawa kwa mikuki kwa ajili ya imani."
  },
  "10-22": {
    name_en: "St. John Paul II, Pope",
    name_sw: "Mt. Yohane Paulo II, Papa",
    rank: 40, color: "White", season: "ordinary",
    info_en: "One of the longest-serving Popes. He traveled the world, loved Africa, helped end communism, and established World Youth Day. His motto was 'Totus Tuus' (Totally Yours, Mary).",
    info_sw: "Papa aliyesafiri duniani kote na kuipenda Afrika sana. Alianzisha Siku ya Vijana Duniani. Kauli mbiu yake ilikuwa 'Totus Tuus' (Mali yako yote, Maria)."
  },
  "10-28": {
    name_en: "Sts. Simon and Jude, Apostles",
    name_sw: "Sikukuu ya Mt. Simoni na Yuda, Mitume",
    rank: 60, color: "Red", season: "ordinary",
    info_en: "Simon was a Zealot; Jude Thaddeus is the patron of impossible causes. They preached in Persia and were martyred together. Jude's letter is in the New Testament.",
    info_sw: "Simoni Zelote na Yuda Thadei (msimamizi wa mambo yaliyoshindikana). Walihubiri Uajemi na kuuawa pamoja. Waraka wa Yuda umo katika Agano Jipya."
  },

  // ==================== NOVEMBER ====================
  "11-1": {
    name_en: "All Saints Day",
    name_sw: "Sherehe ya Watakatifu Wote",
    rank: 80, color: "White", season: "ordinary",
    info_en: "Solemnity honoring all the holy men and women in heaven, known and unknown. It celebrates the 'Church Triumphant' and reminds us of our universal call to holiness.",
    info_sw: "Inaheshimu watakatifu wote wa mbinguni, wanaojulikana na wasiojulikana. Inasherehekea 'Kanisa la Washindi' na kutukumbusha wito wetu wa utakatifu."
  },
  "11-2": {
    name_en: "All Souls Day",
    name_sw: "Kumbukumbu ya Marehemu Wote",
    rank: 75, color: "Violet", season: "ordinary",
    info_en: "Day of prayer for the Faithful Departed in Purgatory (the 'Church Suffering'). We offer Masses and prayers to help them attain the beatific vision of God.",
    info_sw: "Siku ya kuwaombea Marehemu Waamini walioko Toharani ('Kanisa linaloteseka'). Tunatoa Misa na sala ili kuwasaidia kufika mbinguni."
  },
  "11-3": {
    name_en: "St. Martin de Porres",
    name_sw: "Mt. Martino wa Porres",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Afro-Peruvian Dominican lay brother. He faced racial discrimination with humility and served the sick and poor with miraculous powers. Known for his love of animals.",
    info_sw: "Bruda Mdominiko mwenye asili ya Afrika na Peru. Alikabili ubaguzi kwa unyenyekevu na kuhudumia wagonjwa kwa miujiza. Alipenda sana wanyama."
  },
  "11-4": {
    name_en: "St. Charles Borromeo",
    name_sw: "Mt. Karoli Borromeo, Askofu",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Archbishop of Milan and a key figure in the Catholic Reformation. He implemented the Council of Trent, established seminaries for priests, and cared for plague victims.",
    info_sw: "Askofu Mkuu wa Milano na kiongozi wa Matengenezo ya Katoliki. Alitekeleza Mtaguso wa Trento, kuanzisha semina za mapadri, na kuhudumia wenye tauni."
  },
  "11-9": {
    name_en: "Dedication of Lateran Basilica",
    name_sw: "Sikukuu ya Kutabaruku Kanisa la Laterano",
    rank: 60, color: "White", season: "ordinary", isLord: true,
    info_en: "Feast of the Pope's cathedral in Rome (St. John Lateran), the 'Mother and Head of all churches.' It symbolizes the unity of the Church around the successor of Peter.",
    info_sw: "Sikukuu ya kanisa kuu la Papa huko Roma, 'Mama na Kichwa cha makanisa yote.' Inaashiria umoja wa Kanisa chini ya mrithi wa Petro."
  },
  "11-10": {
    name_en: "St. Leo the Great",
    name_sw: "Mt. Leo Mkuu, Papa",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Pope and Doctor of the Church. He defended the doctrine of the Incarnation at the Council of Chalcedon and famously persuaded Attila the Hun not to attack Rome.",
    info_sw: "Papa na Mwalimu wa Kanisa. Alitetea imani juu ya Umwilisho na kumshawishi Attila kutoishambulia Roma kwa nguvu ya maneno yake."
  },
  "11-11": {
    name_en: "St. Martin of Tours",
    name_sw: "Mt. Martini wa Tours, Askofu",
    rank: 40, color: "White", season: "ordinary",
    info_en: "A Roman soldier who cut his cloak in half to share with a cold beggar (who was Christ). He later became a monk and Bishop, spreading Christianity in France.",
    info_sw: "Askari aliyekata joho lake nusu kumpa ombaomba (aliyekuwa Kristo). Baadaye akawa mmonaki na Askofu, akieneza Ukristo Ufaransa."
  },
  "11-12": {
    name_en: "St. Josaphat",
    name_sw: "Kumbukumbu ya Mt. Josefati,  Askofu na Shahidi",
    rank: 40, color: "Red", season: "ordinary",
    info_en: "Bishop and martyr. He worked to reconcile Eastern and Western churches.",
    info_sw: "Askofu na shahidi aliyefanya kazi kuunganisha Kanisa la Mashariki na Magharibi."
  },
  "11-17": {
    name_en: "St. Elizabeth of Hungary",
    name_sw: "Mt. Elisabeth wa Hungaria",
    rank: 40, color: "White", season: "ordinary",
    info_en: "A young queen who was devoted to the poor. Despite her royal status, she built hospitals and served the sick personally. Patroness of Catholic charities.",
    info_sw: "Malkia kijana aliyejitolea kwa maskini. Licha ya hadhi yake, alijenga hospitali na kuwahudumia wagonjwa mwenyewe. Msimamizi wa mashirika ya hisani."
  },
  "11-21": {
    name_en: "Presentation of B.V. Mary",
    name_sw: "Kumbukumbu ya Kutolewa Bikira Maria Hekaluni",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Commemorates the dedication of Mary to God from her childhood. Tradition says she was brought to the Temple at age 3, signifying her complete consecration to God's will.",
    info_sw: "Inakumbuka kutolewa kwa Maria kwa Mungu tangu utoto wake (miaka 3). Inaashiria kujitoa kwake kamili kwa mapenzi ya Mungu."
  },
  "11-22": {
    name_en: "St. Cecilia",
    name_sw: "Mt. Sesilia, Bikira na Shahidi",
    rank: 40, color: "Red", season: "ordinary",
    info_en: "Roman martyr who vowed virginity to God. Legend says she 'sang in her heart to the Lord' during her wedding. Patroness of musicians and church music.",
    info_sw: "Shahidi wa Roma aliyeweka nadhiri ya ubikira. Alimwimbia Mungu moyoni mwake wakati wa harusi yake. Msimamizi wa wanamuziki."
  },
  "11-13": {
    name_en: "St. Frances Xavier Cabrini",
    name_sw: "Kumbukumbu ya Mt. Fransisco Xavier Cabrini, Bikira,",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Italian American nun who founded the Missionary Sisters of the Sacred Heart.",
    info_sw: "Sista aliyeanzisha Wasista Wamisionari wa Moyo wa Kristo."
  },
  "11-21": {
    name_en: "Presentation of the B.V. Mary",
    name_sw: "Kumbukumbu ya Kutolewa kwa Bikira Maria",
    rank: 40, color: "White", season: "ordinary",
    info_en: "Commemorates the dedication of Mary to God from her childhood.",
    info_sw: "Inakumbuka kutolewa kwa Maria kwa Mungu tangu utoto wake."
  },
  "11-25": {
    name_en: "St. Catherine of Alexandria",
    name_sw: "Mt. Katerina wa Aleksandria",
    rank: 40, color: "Red", season: "ordinary",
    info_en: "Egyptian virgin martyr renowned for her wisdom. She debated 50 pagan philosophers and converted them. Martyred on a spiked wheel. Patron of students.",
    info_sw: "Bikira shahidi wa Misri mwenye hekima. Alishinda wanafalsafa 50 wa kipagani kwa hoja na kuwaongoa. Msimamizi wa wanafunzi."
  },
  "11-30": {
    name_en: "St. Andrew, Apostle",
    name_sw: "Sikukuu ya Mt. Andrea, Mtume",
    rank: 60, color: "Red", season: "ordinary",
    info_en: "The 'First-Called' apostle and brother of Peter. He brought Peter to Jesus. He preached in Greece and was martyred on an X-shaped cross (Saltire).",
    info_sw: "Mtume wa kwanza kuitwa na kaka yake Petro. Alimleta Petro kwa Yesu. Aliuawa kwenye msalaba wenye umbo la X."
  },

  // ==================== DECEMBER ====================
  "12-1": {
    name_en: "Bl. Clementine Anuarite",
    name_sw: "Mwenye Heri Klementina Anuarite",
    rank: 40, color: "Red", season: "advent",
    info_en: "A religious sister from DR Congo (1964). She was martyred while defending her chastity against rebel soldiers, forgiving her killer with the words: 'I forgive you for you know not what you do.'",
    info_sw: "Sista mtawa kutoka Kongo (1964). Aliuawa akitetea usafi wake dhidi ya waasi, akimsamehe muuaji wake: 'Nakusamehe kwa maana hujui ulitendalo.'"
  },
  "12-3": {
    name_en: "St. Francis Xavier",
    name_sw: "Mt. Fransisko Saveri",
    rank: 40, color: "White", season: "advent",
    info_en: "Great Jesuit missionary. He evangelized India, Indonesia, and Japan, baptizing thousands. Patron saint of foreign missions alongside St. Thérèse.",
    info_sw: "Mmisionari Mjesuiti mkuu. Aliinjilisha India na Japani, akibatiza maelfu. Msimamizi wa misioni pamoja na Mt. Teresa wa Mtoto Yesu."
  },
  "12-6": {
    name_en: "St. Nicholas",
    name_sw: "Mt. Nikolasi, Askofu",
    rank: 20, color: "White", season: "advent",
    info_en: "Bishop of Myra (Turkey). Famous for his generosity, defending the faith at Nicaea, and secretly giving gold to save three girls from slavery. The inspiration for Santa Claus.",
    info_sw: "Askofu wa Myra. Maarufu kwa ukarimu wake na kutoa zawadi kwa siri kuokoa wasichana. Asili ya Baba Noeli."
  },
  "12-7": {
    name_en: "St. Ambrose",
    name_sw: "Mt. Ambrosi, Askofu na Mwalimu",
    rank: 40, color: "White", season: "advent",
    info_en: "Bishop of Milan. A governor chosen by popular acclaim to be bishop. His powerful preaching converted St. Augustine. He baptized Augustine.",
    info_sw: "Askofu wa Milano. Alichaguliwa na watu kuwa askofu. Mahubiri yake yenye nguvu yalimwongoa Mt. Augustino na alimbatiza."
  },
  "12-8": {
    name_en: "Immaculate Conception",
    name_sw: "Sherehe ya Bikira Maria Mkingiwa Dhambi ya Asili",
    rank: 80, color: "White", season: "advent",
    info_en: "Solemnity celebrating the dogma that Mary was preserved from Original Sin from the very first moment of her conception by a singular grace of God.",
    info_sw: "Sherehe ya dogma kwamba Maria alikingiwa Dhambi ya Asili tangu wakati wa kwanza wa kutungwa kwake mimba kwa neema ya pekee."
  },
  "12-9": {
    name_en: "St. Juan Diego",
    name_sw: "Mt. Juan Diego",
    rank: 40, color: "White", season: "advent",
    info_en: "The humble indigenous Mexican peasant to whom Our Lady of Guadalupe appeared in 1531. He carried the roses in his cloak (tilma) which bore her miraculous image.",
    info_sw: "Mkulima mnyenyekevu wa Mexico ambaye Bikira Maria wa Guadalupe alimtokea (1531). Alibeba picha ya Maria kwenye joho lake."
  },
  "12-12": {
    name_en: "Our Lady of Guadalupe",
    name_sw: "Bikira Maria wa Guadalupe",
    rank: 40, color: "White", season: "advent",
    info_en: "Patroness of the Americas and the Unborn. Mary appeared as a pregnant indigenous woman, leading to the conversion of millions of Aztecs to Christianity.",
    info_sw: "Msimamizi wa Amerika na watoto ambao hawajazaliwa. Maria alitokea kama mwanamke mjamzito, akileta wongofu wa mamilioni."
  },
  "12-13": {
    name_en: "St. Lucy",
    name_sw: "Mt. Lusia, Bikira na Shahidi",
    rank: 40, color: "Red", season: "advent",
    info_en: "Virgin martyr from Sicily. Her name means 'Light.' Tradition says her eyes were gouged out before her death. Patron saint of the blind and those with eye trouble.",
    info_sw: "Bikira shahidi kutoka Sisilia. Jina lake lina maana ya 'Mwanga.' Msimamizi wa vipofu na wenye matatizo ya macho."
  },
  "12-14": {
    name_en: "St. John of the Cross",
    name_sw: "Mt. Yohane wa Msalaba",
    rank: 40, color: "White", season: "advent",
    info_en: "Carmelite mystic, poet, and Doctor of the Church. He worked with Teresa of Avila to reform the order. Famous for writing 'Dark Night of the Soul.'",
    info_sw: "Mwanafumbo Mkarmeli na Mwalimu wa Kanisa. Alishirikiana na Teresa wa Avila kurekebisha shirika. Aliandika 'Usiku wa Giza wa Roho.'"
  },
  "12-25": {
    name_en: "Christmas (Nativity of the Lord)",
    name_sw: "Sherehe ya Noeli (Kuzaliwa kwa Bwana)",
    rank: 95, color: "White", season: "Christmas",
    info_en: "Solemnity of the Birth of Jesus Christ. The Word became Flesh and dwelt among us to save us from sin. The center of the Christian faith along with Easter.",
    info_sw: "Sherehe ya Kuzaliwa kwa Yesu. Neno alifanyika Mwili akakaa kwetu ili kutuokoa. Ni kiini cha imani yetu pamoja na Pasaka."
  },
  "12-26": {
    name_en: "St. Stephen, First Martyr",
    name_sw: "Sikukuu ya Mt. Stefano, Shahidi wa Kwanza",
    rank: 60, color: "Red", season: "Christmas",
    info_en: "The Protomartyr. One of the first seven deacons chosen to serve the poor. He was stoned to death while praying for his executioners, mirroring Jesus' death.",
    info_sw: "Shahidi wa kwanza (Protomartyr). Mmoja wa mashemasi saba wa kwanza. Alipigwa mawe hadi kufa huku akiwaombea watesaji wake."
  },
  "12-27": {
    name_en: "St. John, Apostle and Evangelist",
    name_sw: "Sikukuu ya Mt. Yohane, Mtume na Mwinjili",
    rank: 60, color: "White", season: "Christmas",
    info_en: "The 'Beloved Disciple.' Author of the fourth Gospel, three letters, and Revelation. He is the only apostle who was not martyred, representing a martyrdom of love.",
    info_sw: "'Mwanafunzi Mpendwa.' Mwandishi wa Injili ya nne na Ufunuo. Mtume pekee asiyeuawa shahidi, akiwakilisha shahidi wa upendo."
  },
  "12-28": {
    name_en: "Holy Innocents, Martyrs",
    name_sw: "Sikukuu ya Watoto Wafiadini",
    rank: 60, color: "Red", season: "Christmas",
    info_en: "The male children of Bethlehem killed by King Herod in his attempt to kill the infant Jesus. They are considered martyrs who died not for Christ, but in place of Him.",
    info_sw: "Watoto wa kiume wa Bethlehemu waliouawa na Herode akitaka kumuua Yesu. Ni wafiadini waliokufa badala ya Kristo."
  },
};

// ==========================================
// PART 3: BIBLE VERSES & ROSARY DATA
// ==========================================

// === 3.1 DAILY VERSES ===
const todaysVerses = [
  { en: "I have the strength for everything through Him who empowers me.", sw: "Nayaweza mambo yote katika yeye anitiaye nguvu.", ref_en: "Philippians 4:13", ref_sw: "Wafilipi 4:13" },
  { en: "This is the day that the Lord has made; let us rejoice and be glad.", sw: "Siku hii ndiyo aliyoifanya Bwana tutashangilia na kuifurahia.", ref_en: "Psalm 118:24", ref_sw: "Zaburi 118:24" },
  {
    en: "Trust in the Lord with all your heart, on your own intelligence rely not; In all your ways be mindful of Him and He will make straight your paths.",
    sw: "Mtumaini Bwana kwa moyo wako wote, wala usizitegemeze akili zako mwenyewe; katika njia zako zote mkiri Yeye naye atayanyosha mapito yako.", ref_en: "Proverbs 3:5-6", ref_sw: "Methali 3:5-6"
  }

];

// === 3.2 THEMED VERSES ===
const themedVerses = {
  hope: [{
    en: "For I know the plans I have in mind for you says the Lord, plans for your welfare, not for woe! Plans to give you a future full of hope.",
    sw: "Maana nayajua mawazo ninayowawazia nyinyi, asema Bwana, ni mawazo ya amani, wala si ya mabaya, kuwapa nyinyi tumaini siku zenu za mwisho.", ref_en: "Jeremiah 29:11", ref_sw: "Yeremia 29:11"
  }, { en: "Why are you cast down, my soul, why do you groan within me? Hope in God, whom I shall praise again, my saviour and my God.", sw: "Nafsi yangu, kwa nini kuinama, na kufadhaika ndani yangu? Umtumaini Mungu; kwa maana nitakuja kumsifu, aliye afya ya uso wangu, na Mungu wangu", ref_en: "Psalm 42:11", ref_sw: "Zaburi 42:11" }],
  comfort: [{ en: "Come to me, all you who labor and are burdened, and I will give you rest.", sw: "Njoni kwangu, ninyi nyote msumbukao na wenye kulemewa na mizigo, nami nitawapumzisha.", ref_en: "Matthew 11:28", ref_sw: "Mathayo 11:28" }, { en: "Even when I walk through a dark valley, I fear no harm for you are at my side; your rod and staff give me courage.", sw: "Naam, nijapopita kati ya bonde la uvuli wa mauti, sitaogopa mabaya; kwa maana Wewe upo pamoja nami, gongo lako na fimbo yako vyanifariji.", ref_en: "Psalm 23:4", ref_sw: "Zaburi 23:4" }],
  wisdom: [{ en: "My Son, from your youth embrace discipline; thus will you find wisdom with greying hair.", sw: "Mwanangu, uchume maarifa tangu ujana hata kwa mwenye mvi, nawe utapata hekima.", ref_en: "Sirach 6:18", ref_sw: "Yoshua Bin Sira 6:18", }, { en: "But if any of you lacks wisdom, he should ask God who gives to all generously and ungrudgingly and he will be given it.", sw: "Lakini mtu wa kwenu akipungukiwa na hekima, na aombe dua kwa Mungu, awapaye wote kwa ukarimu, wala hakemei; naye atapewa.", ref_en: "James 1:5", ref_sw: "Yakobo 1:5" }],
  faith: [{ en: "Faith is the realisation of what is hoped for and evidence of things not seen. ", sw: "Basi imani ni kuwa na hakika ya mambo yatarajiwayo, ni bayana ya mambo yasiyoonekana.", ref_en: "Hebrews 11:1", ref_sw: "Waebrania 11:1" }]
};
const rosarySets = {
  Furaha: { en: ["The Annunciation\nOur Father\nHail Mary X10", "The Visitation\nOur Father\nHail Mary X10", "The Nativity\nOur Father\nHail Mary X10", "The Presentation\nOur Father\nHail Mary X10", "The Finding in the Temple\nOur Father\nHail Mary X10"], sw: ["Malaika anampasha habari Maria kama atakua Mama wa Mungu\nTumwombe Mungu atujalie unyenyekevu.\n\nBaba Yetu\nSalamu Maria X10\n", "Maria anakwenda kumtembelea Elizabeti\nTumwombe Mungu atujalie Mapendo ya jirani\n\nBaba Yetu\nSalamu Maria X10", "Yesu anazaliwa Bethlehemu\nTumwombe Mungu atujalie moyo wa ufukara.\n\nBaba Yetu\nSalamu Maria X10", "Yesu anatolewa hekaluni\nTumwombe Mungu atujalie usafi wa moyo.\n\nBaba Yetu\nSalamu Maria X10", "Maria anamkuta Yesu hekaluni\nTumwombe Mungu atujalie kuwatii wakubwa wetu\n\nBaba Yetu\nSalamu Maria X10"] },
  Uchungu: { en: ["The Agony in the Garden\nOur Father\nHail Mary X10", "The Scourging at the Pillar\nOur Father\nHail Mary X10", "The Crowning with Thorns\nOur Father\nHail Mary X10", "The Carrying of the Cross\nOur Father\nHail Mary X10", "The Crucifixion\nOur Father\nHail Mary X10"], sw: ["Yesu anatoka jasho la damu\nTumwombe Mungu atujalie sikitiko la dhambi.\n\nBaba Yetu\nSalamu Maria X10", "Yesu anapigwa mijeledi.\nTumwombe Mungu atujalie kuacha dhambi za uchafu.\n\nBaba Yetu\nSalamu Maria X10", "Yesu anatiwa miiba kichwani\nTumwombe Mungu atujalie kushinda kiburi.\n\nBaba Yetu\nSalamu Maria X10", "Yesu anachukua msalaba\nTumwombe Mungu atujalie kuvumilia taabu\n\nBaba Yetu\nSalamu Maria X10", "Yesu anakufa msalabani\nTumwombe Mungu atujalie kuwapenda Yesu na Maria.\n\nBaba Yetu\nSalamu Maria X10"] },
  Utukufu: { en: ["The Resurrection\nOur Father\nHail Mary X10", "The Ascension\nOur Father\nHail Mary X10", "The Descent of the Holy Spirit\nOur Father\nHail Mary X10", "The Assumption of Mary\nOur Father\nHail Mary X10", "The Coronation of Mary\nOur Father\nHail Mary X10"], sw: ["Yesu anafufuka\nTumwombe Mungu atujalie kugeuka Watakatifu\n\nBaba Yetu\nSalamu Maria X10", "Yesu anapaa Mbinguni.\nTumwombe Mungu atujalie kwenda Mbinguni.\n\nBaba Yetu\nSalamu Maria X10", "Roho Mtakatifu anawashukia Mitume.\nTumwombe Mungu atujalie bidii katika dini yetu.\n\nBaba Yetu\nSalamu Maria X10", "Bikira Maria anapalizwa Mbinguni.\nTumwombe Mungu atujalie kufa vizuri\n\nBaba Yetu\nSalamu Maria X10", "Bikira Maria anawekwa Malkia Mbinguni\nTumwombe Mungu atujalie kudumu katika njia njema\n\nBaba Yetu\nSalamu Maria X10"] },
  Mwanga: { en: ["The Baptism of Jesus\nOur Father\nHail Mary X10", "The Wedding at Cana\nOur Father\nHail Mary X10", "The Proclamation of the Kingdom\nOur Father\nHail Mary X10", "The Transfiguration\nOur Father\nHail Mary X10", "The Institution of the Eucharist\nOur Father\nHail Mary X10"], sw: ["Ubatizo wa Yesu Mto Yordani\nTumwombe Mungu atujalie uaminifu kwa ahadi zetu za ubatizo.\n\nBaba Yetu\nSalamu Maria X10", "Yesu anageuza maji kuwa divai huko Kana\nTumwombe Mungu atujalie kuukoleza ulimwengu kwa chachu ya Injili\n\nBaba Yetu\nSalamu Maria X10", "Yesu anatangaza Ufalme wa Mungu\nTumwombe Mungu atujalie kupokea Ufalme wake kwa toba ya kweli.\n\nBaba Yetu\nSalamu Maria X10", "Yesu anageuka sura\nTumwombe Mungu atujalie neema ya kuung'arisha ulimwengu kwa uso wa Yesu\n\nBaba Yetu\nSalamu Maria X10", "Kuwekwa kwa Ekaristi.\nTumwombe Mungu atujalie neema ya kujitoa sadaka kwa ajili ya wengine\n\nBaba Yetu\nSalamu Maria X10"] }
};

// === 3.4 TRANSLATIONS & MESSAGES ===
const translations = {
  greeting: { en: (name) => `Welcome, ${name}!`, sw: (name) => `Karibu, ${name}!` },
  // 25 to 31 December
  christmas: {
    en: (name) => `Merry Christmas, ${name}!`, sw: (name) => `Heri ya Noeli, ${name}!`,
    line_en: "Christ is born! Come, let us adore Him.", line_sw: "Kristo amezaliwa! Njoni tumwabudu."
  },
  // Easter Sunday and the eight days after it
  easter: {
    en: (name) => `Happy Easter, ${name}!`, sw: (name) => `Heri ya Pasaka, ${name}!`,
    line_en: "Christ is risen! Alleluia!", line_sw: "Kristo amefufuka! Aleluya!"
  },
  // 1 to 7 January
  newYear: {
    en: (name) => `Happy New Year, ${name}!`, sw: (name) => `Heri ya Mwaka Mpya, ${name}!`,
    line_en: "May peace be with you as you pray today.", line_sw: "Amani iwe nawe wakati unaposali leo."
  }
};

// All of January, every year: a wish and the blessing of 1 January (first reading of the day),
// for the welcome window of new people and the "What's New" notice. Null in other months.
function newYearWish(name, lang) {
  const today = new Date(), sw = lang === "sw";
  if (today.getMonth() !== 0) return null;
  const box = document.createElement("div");
  box.className = "new-year";
  const add = (tag, text) => box.appendChild(document.createElement(tag)).textContent = text;
  add("strong", `${sw ? "Heri ya Mwaka Mpya" : "Happy New Year"} ${today.getFullYear()}, ${name}!`);
  add("em", sw
    ? "Bwana akubarikie, na kukulinda; Bwana akuangazie nuru za uso wake, na kukufadhili; Bwana akuinulie uso wake, na kukupa Amani."
    : "The Lord bless thee, and keep thee. The Lord shew his face to thee, and have mercy on thee. The Lord turn his countenance to thee, and give thee peace.");
  add("small", sw ? "Hesabu 6:24-26" : "Numbers 6:24-26");
  return box;
}

// ==========================================
// PART 4: UI UTILITY FUNCTIONS
// ==========================================

function syncAppSelect(select) {
  const button = document.getElementById(`${select.id}DropdownButton`);
  const menu = document.getElementById(`${select.id}DropdownMenu`);
  if (!button || !menu) return;

  const selectedOption = select.options[select.selectedIndex];
  button.querySelector(".app-select-value").textContent = selectedOption ? selectedOption.textContent.trim() : "";
  const label = document.querySelector(`label[for="${button.id}"]`);
  if (label) button.setAttribute("aria-label", label.textContent.trim());

  menu.querySelectorAll("[role='option']").forEach(option => {
    const selected = option.dataset.value === select.value;
    const sourceOption = Array.from(select.options).find(item => item.value === option.dataset.value);
    option.setAttribute("aria-selected", String(selected));
    option.querySelector(".app-select-option-label").textContent = sourceOption ? sourceOption.textContent.trim() : "";
    option.querySelector(".app-select-check").textContent = selected ? "✓" : "";
  });
}

function closeAppSelect(wrapper, restoreFocus = false) {
  const button = wrapper.querySelector(".app-select-button");
  const menu = wrapper.querySelector(".app-select-menu");
  if (!button || !menu || menu.hidden) return;

  menu.hidden = true;
  button.setAttribute("aria-expanded", "false");
  if (restoreFocus) button.focus();
}

function initializeAppSelects() {
  document.querySelectorAll("select").forEach(select => {
    const wrapper = document.createElement("div");
    wrapper.className = "app-select";

    const button = document.createElement("button");
    button.type = "button";
    button.id = `${select.id}DropdownButton`;
    button.className = "app-select-button";
    button.setAttribute("aria-haspopup", "listbox");
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", `${select.id}DropdownMenu`);
    button.setAttribute("aria-label", select.labels && select.labels[0] ? select.labels[0].textContent.trim() : select.id);
    button.innerHTML = '<span class="app-select-value"></span><span class="app-select-chevron" aria-hidden="true"></span>';

    const menu = document.createElement("div");
    menu.id = `${select.id}DropdownMenu`;
    menu.className = "app-select-menu";
    menu.setAttribute("role", "listbox");
    menu.hidden = true;

    Array.from(select.options).forEach(option => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "app-select-option";
      item.tabIndex = -1;
      item.setAttribute("role", "option");
      item.dataset.value = option.value;
      item.innerHTML = '<span class="app-select-option-label"></span><span class="app-select-check" aria-hidden="true"></span>';
      item.querySelector(".app-select-option-label").textContent = option.textContent.trim();

      item.addEventListener("click", () => {
        select.value = option.value;
        select.dispatchEvent(new Event("change", { bubbles: true }));
        syncAppSelect(select);
        closeAppSelect(wrapper, true);
      });

      item.addEventListener("keydown", event => {
        const items = Array.from(menu.querySelectorAll(".app-select-option"));
        const index = items.indexOf(item);
        let nextIndex;

        if (event.key === "ArrowDown") nextIndex = (index + 1) % items.length;
        else if (event.key === "ArrowUp") nextIndex = (index - 1 + items.length) % items.length;
        else if (event.key === "Home") nextIndex = 0;
        else if (event.key === "End") nextIndex = items.length - 1;
        else if (event.key === "Escape") {
          event.preventDefault();
          closeAppSelect(wrapper, true);
          return;
        } else {
          return;
        }

        event.preventDefault();
        items[nextIndex].focus();
      });

      menu.appendChild(item);
    });

    button.addEventListener("click", () => {
      const opening = menu.hidden;
      document.querySelectorAll(".app-select-menu:not([hidden])").forEach(openMenu => {
        closeAppSelect(openMenu.closest(".app-select"));
      });
      menu.hidden = !opening;
      button.setAttribute("aria-expanded", String(opening));
      if (opening) {
        const buttonRect = button.getBoundingClientRect();
        const expectedHeight = Math.min(menu.querySelectorAll(".app-select-option").length * 45 + 12, window.innerHeight * 0.45);
        const spaceBelow = window.innerHeight - buttonRect.bottom;
        const spaceAbove = buttonRect.top;
        const opensUp = select.id !== "theme" && spaceBelow < expectedHeight + 12 && spaceAbove > spaceBelow;
        menu.classList.toggle("opens-up", opensUp);
        menu.style.maxHeight = select.id === "theme"
          ? `${Math.max(120, Math.min(window.innerHeight * 0.45, spaceBelow - 12))}px`
          : "";
        const selected = menu.querySelector("[aria-selected='true']") || menu.querySelector(".app-select-option");
        if (selected) selected.focus();
      }
    });

    button.addEventListener("keydown", event => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      if (menu.hidden) button.click();
      if (event.key === "ArrowUp") {
        const options = menu.querySelectorAll(".app-select-option");
        if (options.length) options[options.length - 1].focus();
      }
    });

    select.classList.add("app-select-source");
    select.setAttribute("aria-hidden", "true");
    select.tabIndex = -1;
    select.insertAdjacentElement("afterend", wrapper);
    wrapper.append(button, menu);

    const label = document.querySelector(`label[for="${select.id}"]`);
    if (label) label.htmlFor = button.id;
    syncAppSelect(select);
  });

  document.addEventListener("click", event => {
    document.querySelectorAll(".app-select-menu:not([hidden])").forEach(menu => {
      const wrapper = menu.closest(".app-select");
      if (wrapper && !wrapper.contains(event.target)) closeAppSelect(wrapper);
    });
  });
}

// === 4.1 THEME & APPEARANCE UTILITIES ===
function getCurrentThemeBase() {
  const theme = document.getElementById("theme").value;
  const isDark = document.getElementById("darkMode").checked;
  return `${theme}-${isDark ? "dark" : "light"}`;
}

// The scene drawn at the foot of the kanga on the great days of the Church
const FEAST_SCENES = {
  "Epiphany": "epiphany", "Baptism of the Lord": "baptism", "Palm Sunday": "palm-sunday",
  "Holy Thursday": "holy-thursday", "Good Friday": "good-friday", "Holy Saturday": "easter-vigil",
  "Easter Sunday": "easter", "Divine Mercy Sunday": "easter", "Ascension": "ascension",
  "Pentecost": "pentecost", "Holy Trinity": "trinity", "Corpus Christi": "corpus-christi",
  "Sacred Heart": "sacred-heart", "Christ the King": "christ-king",
  "3-19": "joseph", "3-25": "annunciation", "6-24": "john-baptist", "6-29": "peter-paul",
  "8-15": "assumption", "11-1": "all-saints", "11-2": "all-souls", "12-8": "immaculate"
};

// feastKey is the dated feast kept today, e.g. "8-15", or null
function sceneOfDay(result, feastKey) {
  return FEAST_SCENES[feastKey] || FEAST_SCENES[result.name_en] ||
    (/Octave of Easter/.test(result.name_en) ? "easter" : "") ||
    (result.season === "Christmas" ? "bethlehem" : "");
}

// The short introduction of a feast, with its longer story from saints.js when there is one
function openFeast(title, intro, key) {
  const story = typeof SAINT_STORIES !== "undefined" && SAINT_STORIES[key];
  document.getElementById("feastPopupTitle").textContent = title;
  document.getElementById("feastPopupDesc").textContent = intro;
  // "Also today: ..." starts a second, shorter story of another saint of the day
  const [main, also] = (story ? story[localStorage.getItem("language") === "en" ? 0 : 1] : "").split("\n\n");
  const box = document.getElementById("feastPopupStory");
  box.textContent = main;
  if (also) {
    const [name, text] = also.split("\n"), title = document.createElement("strong");
    title.textContent = name;
    box.append(title, text);
  }
  const modal = document.getElementById("feastModal");
  modal.style.display = "flex";
  modal.querySelector(".modal-content").scrollTop = 0;
}

let todaysScene = "";
function showScene() {
  const scene = todaysScene || (document.getElementById("theme").value === "Christmas" ? "bethlehem" : "");
  const kanga = document.querySelector(".kanga");
  kanga.classList.toggle("has-scene", !!scene);
  // Zechariah's tablet carries the name in the reader's language
  const file = scene === "john-baptist" && localStorage.getItem("language") === "en" ? "john-baptist-en" : scene;
  if (scene) kanga.style.setProperty("--scene", `url(scenes/${file}.svg)`);
  else kanga.style.removeProperty("--scene");
}

const IS_IOS = !!(window.Capacitor && Capacitor.getPlatform && Capacitor.getPlatform() === "ios");

// Stops an iPhone from pushing the whole page up when the keyboard opens
function holdPage(on) {
  const handlers = IS_IOS && window.webkit && webkit.messageHandlers;
  if (handlers && handlers.holdPage) handlers.holdPage.postMessage(on);
}

// The clock and battery are drawn over the header, so they follow its colour
function matchSystemBars() {
  const bars = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.SystemBars;
  if (!bars || !Capacitor.isNativePlatform()) return;
  const theme = getCurrentThemeBase();
  const setup = document.getElementById("setupModal").style.display === "flex";
  const set = (bar, darkBehind) => bars.setStyle({ bar, style: darkBehind ? "DARK" : "LIGHT" }).catch(() => {});
  if (Capacitor.getPlatform() === "android") set("NavigationBar", theme.endsWith("-dark"));
  set("StatusBar", setup ? theme.endsWith("-dark") : theme !== "easter-light");
}

function changeTheme(theme) {
  const select = document.getElementById("theme");
  select.value = theme;
  syncAppSelect(select);
  document.body.className = getCurrentThemeBase();
  matchSystemBars();
  localStorage.setItem("theme", theme);
  showScene();
}

function toggleDarkMode() {
  document.body.className = getCurrentThemeBase();
  matchSystemBars();
  localStorage.setItem("darkMode", document.getElementById("darkMode").checked);
}

// === 4.2 LANGUAGE & LOCALIZATION ===
// A long prayer is stored as plain lines. This gives its headings, the names of the
// stations, short directions and the V./R. (K./W.) marks a look of their own.
const PRAYER_CUE = /^(let us pray|tuombe|mbele ya altare|wimbo|or|closing prayer.*|optional opening prayers|st\. faustina.s prayer.*|on the (large|small) beads.*|conclude with.*|kwenye punje.*|kila penye punje.*|mwisho wa rozari.*)\s*[:.]?$/i;

// Novenas mark their own headings, so capitals there are just words (headings = false).
function prayerHtml(text, headings = true) {
  const safe = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  let html = "", plain = [], station = false;
  const flush = () => { html += plain.join("\n").trim(); plain = []; };
  text.split("\n").map(l => l.trim()).forEach(line => {
    const capitals = headings && line.length > 4 && line.length < 90 && line === line.toUpperCase() && /[A-Z]{3}/.test(line) &&
      !/(\.\.|…)$/.test(line) && !/^AMINA\b/.test(line);
    const number = /^The \w+ Station$/.test(line) || /^KITUO CHA /.test(line);
    if (station && line) { flush(); html += `<strong class="part-name">${safe(line)}</strong>`; station = false; }
    else if (number || capitals || /^Prayer before making the Way/.test(line)) { flush(); html += `<strong class="part${html ? "" : " first"}">${safe(line)}</strong>`; station = number; }
    else if (line.length < 90 && PRAYER_CUE.test(line)) { flush(); html += `<strong class="cue${html ? "" : " first"}">${safe(line)}</strong>`; }
    else plain.push(safe(line).replace(/^([VRKW]\.)\s*/, '<span class="voice">$1</span> '));
  });
  flush();
  return html;
}

function updateLanguage(lang) {
  document.querySelectorAll("[data-en]").forEach(el => {
    if (el.tagName === 'INPUT' && el.hasAttribute('placeholder')) {
      el.placeholder = el.dataset[lang];
    } else if (el.dataset[lang] && el.matches(".content .break")) {
      el.innerHTML = prayerHtml(el.dataset[lang]);
    } else if (el.dataset[lang]) {
      el.textContent = el.dataset[lang];
    }
  });
  const setupLanguage = document.getElementById("languageSelectSetup");
  const settingsLanguage = document.getElementById("languageSelect");
  setupLanguage.value = lang;
  settingsLanguage.value = lang;
  syncAppSelect(setupLanguage);
  syncAppSelect(settingsLanguage);
  syncAppSelect(document.getElementById("theme"));
}

function changeLanguage(lang) {
  localStorage.setItem("language", lang);
  updateLanguage(lang);
  if (window.Novenas) Novenas.refresh();
  updateMysteryLabel();
  updateMysteryButtons();
  if (document.getElementById('mysteries-content').classList.contains('active')) {
    const currentSetButton = document.querySelector('.mystery-set-selector button.active');
    if (currentSetButton) renderMysteries(currentSetButton.dataset.set === 'Today' ? getTodaySet() : currentSetButton.dataset.set);
  }
  updateLiturgicalDisplay(); // Refresh feast name on lang change
  // Reminder texts follow the language, so only re-arm them when it really changed
  // (this used to cancel + reschedule every notification on every language toggle).
  if (localStorage.getItem("prayerScheduleLanguage") !== lang) {
    initNotifications();
  }
}

function updateGreeting(name, lang) {
  const greetingElement = document.getElementById("personalizedGreeting");
  const today = new Date(), day = `${today.getMonth() + 1}-${today.getDate()}`;
  const { easter, divineMercy } = new LiturgicalEngine().getAnchors(today.getFullYear());
  const date = stripTime(today);
  const feast = today.getMonth() === 11 && today.getDate() >= 25 ? translations.christmas
    : today.getMonth() === 0 && today.getDate() <= 7 ? translations.newYear
    : date >= easter && date <= divineMercy ? translations.easter : null;
  if (name) {
    const greeting = feast || translations.greeting;
    greetingElement.textContent = greeting[lang](name);
    greetingElement.dataset.en = greeting.en(name);
    greetingElement.dataset.sw = greeting.sw(name);
  }
  if (feast) {
    const line = greetingElement.nextElementSibling;
    line.dataset.en = feast.line_en;
    line.dataset.sw = feast.line_sw;
    line.textContent = line.dataset[lang];
  }
}

// === 4.3 NAVIGATION & SECTION DISPLAY ===
function showCategory(categoryId) {
  document.querySelectorAll('.section').forEach(section => section.classList.remove('active'));
  document.querySelectorAll('.sub-section').forEach(section => section.classList.remove('active'));
  document.querySelectorAll('.category').forEach(btn => btn.classList.remove('active'));

  const targetSection = document.getElementById(categoryId);
  if (targetSection) {
    targetSection.classList.add('active');
    const activeButton = document.querySelector(`.category[data-category-id="${categoryId}"]`);
    if (activeButton) activeButton.classList.add('active');

    if (categoryId === 'Rosary') {
      const mariaSection = document.getElementById('Maria');
      const mariaButton = document.querySelector('.rosary-categories .category[data-category-id="Maria"]');
      if (mariaSection && mariaButton) {
        mariaSection.classList.add('active');
        mariaButton.classList.add('active');
      }
    }
    // "Sala za Watakatifu" now has its own sub-nav: default to the Novena pane.
    if (categoryId === 'Saints') {
      const novenaSection = document.getElementById('Novena');
      const novenaButton = document.querySelector('.saints-categories .category[data-category-id="Novena"]');
      if (novenaSection && novenaButton) {
        novenaSection.classList.add('active');
        novenaButton.classList.add('active');
      }
    }
    window.scrollTo(0, 0);
    if (targetSection.classList.contains('sub-section')) {
      targetSection.closest('.section').classList.add('active');
      const parentCategory = targetSection.closest('.section').id;
      const parentButton = document.querySelector(`.category[data-category-id="${parentCategory}"]`);
      if (parentButton) parentButton.classList.add('active');
    }
  }
}

function setTextSize(px) {
  document.documentElement.style.fontSize = px + "px";
  localStorage.setItem("fontSize", px + "px");
}

// guide.js is read only when somebody opens the guide
function openGuide(firstTime) {
  if (window.showGuide) return showGuide(firstTime);
  const file = document.createElement("script");
  file.src = "guide.js";
  file.onload = () => showGuide(firstTime);
  document.head.append(file);
}

// Second page of the first start; resolves when Continue is pressed
function askTextSize() {
  const setup = document.getElementById("setupModal"), buttons = setup.querySelectorAll(".text-sizes button");
  const choose = px => {
    setTextSize(px);
    document.getElementById("fontSizeSlider").value = px;
    buttons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.size === px)));
  };
  choose("16");
  buttons.forEach(button => { button.onclick = () => { choose(button.dataset.size); button.scrollIntoView({ block: "nearest" }); }; });
  setup.classList.add("sizing");
  setup.scrollTop = 0;
  return new Promise(done => { document.getElementById("textSizeDoneBtn").onclick = done; });
}

function toggleSettings() { document.getElementById('settings').classList.toggle('show'); }

// === 4.4 PRAYER & MODAL INTERACTIONS ===
function togglePrayer(button) {
  const content = button.nextElementSibling;
  content.classList.toggle('active');
  const isOpen = content.classList.contains('active');
  const card = button.closest('.prayer');
  if (card) card.classList.toggle('open', isOpen);
  // Opening moves the tile to its own row, and closing a long prayer from its
  // pinned title removes the text above: keep the title in view both times
  button.scrollIntoView({ block: 'nearest' });
  button.querySelector('.toggle-icon').style.transform = isOpen ? 'rotate(180deg)' : 'rotate(0deg)';
  // Only buttons that declare the attribute are updated (existing ones don't)
  if (button.hasAttribute('aria-expanded')) button.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
}

// === 4.5 SEARCH FUNCTIONALITY ===
function searchPrayers() {
  const query = document.getElementById("searchInput").value.toLowerCase();
  const resultsBox = document.getElementById("searchResults");
  const lang = localStorage.getItem("language") || "en";

  resultsBox.innerHTML = "";

  // --- NEW WORD LIMIT LOGIC ---
  const wordLimit = 5; // Change this number to your preferred limit
  const wordCount = query.split(/\s+/).filter(word => word.length > 0).length;

  if (wordCount > wordLimit) {
    resultsBox.innerHTML = `<p class="error">Please limit your search to ${wordLimit} words.</p>`;
    resultsBox.classList.remove("hidden");
    return;
  }

  if (!query) {
    resultsBox.classList.add("hidden");
    return;
  }

  const matches = [];

  // 1. SEARCH PRAYERS (Existing Logic)
  document.querySelectorAll(".prayer-button").forEach(btn => {
    const titleSpan = btn.querySelector("span[data-en]");
    const title = titleSpan ? titleSpan.dataset[lang].toLowerCase() : "";
    if (title.includes(query)) {
      matches.push({
        type: 'prayer',
        element: btn,
        title: titleSpan ? titleSpan.dataset[lang] : "Untitled"
      });
    }
  });

  // 2. SEARCH SAINTS (New Logic)
  // We loop through your huge LIT_FIXED_DATA list
  Object.keys(LIT_FIXED_DATA).forEach(key => {
    const feast = LIT_FIXED_DATA[key];
    const name = lang === 'sw' ? feast.name_sw : feast.name_en;

    // If the name matches the search...
    if (name.toLowerCase().includes(query)) {
      matches.push({
        type: 'saint',
        data: feast,
        dateKey: key, // e.g., "6-3"
        title: name
      });
    }
  });

  // 3. DISPLAY RESULTS
  if (matches.length === 0) {
    resultsBox.classList.remove("hidden");
    resultsBox.innerHTML = `<p class="search-empty">${lang === 'en' ? 'No results found.' : 'Hakuna matokeo.'}</p>`;
    return;
  }

  const ul = document.createElement("ul");

  matches.forEach(match => {
    const li = document.createElement("li");

    // Say whether it is a prayer or a feast day
    const kind = document.createElement("small");
    kind.textContent = match.type === 'saint'
      ? (lang === 'sw' ? 'Sikukuu' : 'Feast day')
      : (lang === 'sw' ? 'Sala' : 'Prayer');
    li.append(match.title, kind);

    li.addEventListener('click', () => {

      if (match.type === 'prayer') {
        // OPEN PRAYER (Existing Logic)
        if (match.element.classList.contains('novena-nav')) {
          // Novena list rows open the reusable detail view instead of dropping down
          if (window.Novenas) Novenas.open(match.element.dataset.novena);
        } else {
          const sub = match.element.closest('.sub-section');
          // showCategory() also highlights the matching buttons
          showCategory((sub || match.element.closest('.section')).id);
          if (!match.element.nextElementSibling.classList.contains('active')) {
            if (match.element.id === 'rosary-mysteries-toggle') toggleMysteries();
            else togglePrayer(match.element);
          }
          match.element.scrollIntoView({ block: "start" });
        }
      }
      else if (match.type === 'saint') {
        // OPEN SAINT MODAL (New Logic)
        const feast = match.data;

        // Get Info
        const desc = lang === 'sw' ? (feast.info_sw || "Hakuna maelezo.") : (feast.info_en || "No details available.");
        const title = lang === 'sw' ? feast.name_sw : feast.name_en;

        // Populate Modal
        openFeast(title, desc, match.dateKey);
      }

      resultsBox.classList.add("hidden");
      document.getElementById("searchInput").value = ""; // Clear search
    });

    ul.appendChild(li);
  });

  resultsBox.appendChild(ul);
  resultsBox.classList.remove("hidden");
}

// ==========================================
// PART 5: VERSES & ROSARY FUNCTIONS
// ==========================================

// === 5.1 VERSE DISPLAY ===
function setVerseContent(verse) {
  const verseText = document.getElementById('verseText');
  const verseRef = document.getElementById('verseReference');
  verseText.style.opacity = 0; verseRef.style.opacity = 0;
  setTimeout(() => {
    verseText.dataset.en = verse.en; verseText.dataset.sw = verse.sw;
    verseRef.dataset.en = verse.ref_en; verseRef.dataset.sw = verse.ref_sw;
    const currentLang = localStorage.getItem("language") || 'en';
    verseText.innerText = verseText.dataset[currentLang];
    verseRef.innerText = verseRef.dataset[currentLang];
    verseText.style.opacity = 1; verseRef.style.opacity = 1;
  }, 300);
}

function loadTodaysVerse() {
  // The line chosen from the day's readings, stored with them
  const today = new Date();
  const verse = typeof window.drVerseOfTheDay === 'function' && window.drVerseOfTheDay(today);
  setVerseContent(verse || todaysVerses[today.getDate() % todaysVerses.length]);
}

// === 5.2 ROSARY MYSTERIES ===
function getTodaySet() {
  const day = new Date().getDay();
  if ([0, 3].includes(day)) return 'Utukufu';
  if ([1, 6].includes(day)) return 'Furaha';
  if ([2, 5].includes(day)) return 'Uchungu';
  if (day === 4) return 'Mwanga';
  return 'Furaha';
}

function toggleMysteries() {
  const content = document.getElementById('mysteries-content');
  const icon = document.querySelector('#rosary-mysteries .toggle-icon');
  content.classList.toggle('active');
  content.closest('.prayer').classList.toggle('open', content.classList.contains('active'));
  icon.style.transform = content.classList.contains('active') ? 'rotate(180deg)' : 'rotate(0deg)';
  if (content.classList.contains('active') && !document.getElementById('dynamicMysteries').innerHTML) {
    renderMysteries(getTodaySet());
  }
}

function renderMysteries(set) {
  const lang = localStorage.getItem('language') || 'en';
  const mysteries = rosarySets[set][lang];
  const container = document.getElementById('dynamicMysteries');
  const setButton = document.querySelector(`.mystery-set-selector button[data-set='${set}']`);
  const setName = setButton ? setButton.dataset[lang] : set;

  let html = `<h3>${lang === 'sw' ? 'Matendo ya Rozari (' + setName + ')' : 'Rosary Mysteries (' + setName + ' Mysteries)'}</h3>`;
  html += '<ol class="mysteries-list">';
  mysteries.forEach(mystery => { html += `<li>${mystery}</li>`; });
  html += '</ol>';
  container.innerHTML = html;
  document.querySelectorAll('.mystery-set-selector button').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.set === set || (btn.dataset.set === 'Today' && set === getTodaySet()));
  });
}

function updateMysteryLabel() {
  const lang = localStorage.getItem('language') || 'en';
  const mysteryLabel = document.getElementById('mystery-label');
  if (mysteryLabel) mysteryLabel.textContent = mysteryLabel.dataset[lang];
}

function updateMysteryButtons() {
  const lang = localStorage.getItem('language') || 'en';
  document.querySelectorAll('.mystery-set-selector button').forEach(btn => {
    if (btn.dataset[lang]) btn.textContent = btn.dataset[lang];
  });
}

// ==========================================
// PART 6: LITURGICAL ENGINE DISPLAY
// ==========================================

function updateLiturgicalDisplay() {
  const engine = new LiturgicalEngine();
  const today = new Date();
  const anchors = engine.getAnchors(today.getFullYear());
  const fixedKey = engine.getFixedFeastKey(today);
  const fixed = LIT_FIXED_DATA[fixedKey];

  const result = engine.getPrecedence(today, anchors, fixed);
  todaysScene = sceneOfDay(result, fixed && result === fixed ? fixedKey : null);
  const lang = localStorage.getItem('language') || 'sw';

  // --- CALCULATE CYCLE (Year A, B, C) ---
  let effectiveYear = today.getFullYear();
  if (today.getTime() >= anchors.advent1.getTime()) {
    effectiveYear += 1;
  }
  const cycleMap = { 1: "A", 2: "B", 0: "C" };
  const cycle = cycleMap[effectiveYear % 3];

  // --- UPDATE HEADER TEXT ---
  const litText = document.getElementById('lit-feast');
  const litInfoDiv = document.getElementById('liturgical-info');
  if (litText) {
    const dayName = lang === 'sw' ? result.name_sw : result.name_en;

    // Logic: If Swahili, use "Mwaka"; otherwise use "Year"
    const yearLabel = lang === 'sw' ? "Mwaka" : "Year";

    litText.textContent = dayName;
    const litDate = document.getElementById('lit-date');
    if (litDate) {
      litDate.textContent = today.toLocaleDateString(lang === 'sw' ? 'sw-TZ' : 'en-GB',
        { weekday: 'long', day: 'numeric', month: 'long' }) + `, ${yearLabel} ${cycle}`;
    }

    if (litInfoDiv) {
      litInfoDiv.dataset.titleEn = result.name_en;
      litInfoDiv.dataset.titleSw = result.name_sw;
      litInfoDiv.dataset.story = storyKey(result, fixed && result === fixed ? fixedKey : "");
      litInfoDiv.dataset.infoEn = result.info_en || "";
      litInfoDiv.dataset.infoSw = result.info_sw || "";
    }
  }

  // --- UPDATE DOT COLOR ---
  const dot = document.getElementById('lit-color-dot');
  if (dot) {
    let dotColor = 'green';
    if (result.color === 'White') dotColor = 'white';
    if (result.color === 'Red') dotColor = 'red';
    if (result.color === 'Violet') dotColor = 'purple';
    if (result.color === 'Rose') dotColor = 'pink';
    dot.style.backgroundColor = dotColor;
  }

  // --- AUTOMATIC THEME MAPPING ---
  let appTheme = "ordinary";
  if (result.season === "Christmas") appTheme = "Christmas";
  if (result.season === "lent") appTheme = "lent";
  if (result.season === "easter") appTheme = "easter";
  if (result.season === "ordinary") appTheme = "ordinary";
  if (result.season === "advent") appTheme = "advent";

  // Override for Red Days (Martyrs)
  if (result.color === "Red") {
    appTheme = "red";
  }

  // Feasts kept in another colour than the season around them
  const feastThemes = {
    "joseph": "easter", "annunciation": "easter", "john-baptist": "easter", "assumption": "easter",
    "all-saints": "easter", "immaculate": "easter", "holy-thursday": "easter", "all-souls": "lent"
  };
  appTheme = feastThemes[todaysScene] || appTheme;

  // Apply the calculated theme
  changeTheme(appTheme);
}
// ==========================================
// PART 6.5: PRAYER NOTIFICATIONS
// ==========================================

// One Android notification channel for every reminder. Android freezes a channel's
// importance/sound when it is created, so the version is part of the id - bump the
// suffix whenever the settings below change (the old 'prayer_reminders_v1' channel
// was never actually created, see getLocalNotifications()).
const PRAYER_CHANNEL_ID = 'prayer_reminders_v2';
// Group key: keeps the reminders in a single stack instead of a long list.
const PRAYER_GROUP = 'prayer_reminders';
// Notification ids are <slot> * PRAYER_ID_BASE + <days since epoch>, so slots 1..5 are
// the daily reminders and slot 6 is the saint/feast of the day.
const PRAYER_ID_BASE = 1000000;
const PRAYER_SUMMARY_ID = 7000000;
const SAINT_SLOT = 6;
const READINGS_SLOT = 3;
const SAINT_HOUR = 8;
const SAINT_MINUTE = 0;
// How many days of reminders are pre-scheduled; opening the app rolls the window on.
// An iPhone keeps at most 64 waiting reminders per app: 6 a day for 10 days.
const PRAYER_DAYS_AHEAD = IS_IOS ? 10 : 14;
// Ids used by earlier versions of this file (repeating "on" alarms + saint ids).
const LEGACY_PRAYER_IDS = [1, 2, 3, 4, 5, 100, 101, 102, 103, 104, 105, 106];
// Minimum interval between automatic re-schedules (app resumes can be frequent).
const PRAYER_RESYNC_MS = 6 * 60 * 60 * 1000;

const PRAYER_SLOTS = [
  { key: 'notifyMorning', slot: 1, index: 0, hour: 6, minute: 0 },
  { key: 'notifyMidday', slot: 2, index: 1, hour: 12, minute: 0 },
  { key: 'notifyReadings', slot: READINGS_SLOT, index: 2, hour: 7, minute: 0 },
  { key: 'notifyEvening', slot: 4, index: 3, hour: 18, minute: 0 },
  { key: 'notifyNight', slot: 5, index: 4, hour: 21, minute: 0 }
];

// Capacitor 8 exposes plugins only on Capacitor.Plugins.*, so the bare global
// `LocalNotifications` that the older code guarded for never existed and every
// `typeof LocalNotifications === 'undefined'` check below was dead code.
function getLocalNotifications() {
  try {
    if (typeof Capacitor === 'undefined' || !Capacitor.Plugins) return null;
    return Capacitor.Plugins.LocalNotifications || null;
  } catch (e) {
    return null;
  }
}

function prayerDayNumber(date) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

function prayerNotificationId(slot, date) {
  return slot * PRAYER_ID_BASE + (prayerDayNumber(date) % PRAYER_ID_BASE);
}

// Inverse of prayerNotificationId(). days-since-epoch stays far below PRAYER_ID_BASE
// (1e6 days is ~2700 years), so the day can always be recovered from the id.
function prayerTriggerFromId(id) {
  const slot = Math.floor(id / PRAYER_ID_BASE);
  const dayNumber = id % PRAYER_ID_BASE;
  let hour;
  let minute;
  if (slot === SAINT_SLOT) {
    hour = SAINT_HOUR;
    minute = SAINT_MINUTE;
  } else {
    const def = PRAYER_SLOTS.find((entry) => entry.slot === slot);
    if (!def) return null;
    hour = def.hour;
    minute = def.minute;
  }
  const utcMidnight = new Date(dayNumber * 86400000);
  return new Date(utcMidnight.getUTCFullYear(), utcMidnight.getUTCMonth(), utcMidnight.getUTCDate(), hour, minute, 0, 0);
}

function isPrayerNotificationId(id) {
  return Number.isInteger(id) && id >= PRAYER_ID_BASE && id <= PRAYER_SUMMARY_ID;
}

// The slots the user currently wants: daily reminders 1..5 plus slot 6 for the feast day.
function migrateReadingsNotificationSetting() {
  if (localStorage.getItem("notifyReadings") === null && localStorage.getItem("notifyAfternoon") === "false") {
    localStorage.setItem("notifyReadings", "false");
  }
}

function enabledPrayerSlots() {
  migrateReadingsNotificationSetting();
  const slots = new Set();
  for (const def of PRAYER_SLOTS) {
    if (localStorage.getItem(def.key) !== 'false') slots.add(def.slot);
  }
  if (localStorage.getItem('notifySaints') !== 'false') slots.add(SAINT_SLOT);
  return slots;
}

function prayerNotificationPayload(slot, date, title, body) {
  const payload = {
    id: prayerNotificationId(slot, date),
    title: title,
    body: body,
    channelId: PRAYER_CHANNEL_ID,
    group: PRAYER_GROUP,
    schedule: { at: date, allowWhileIdle: true },
    smallIcon: 'notification_icon',
    largeIcon: 'ic_launcher_foreground'
  };
  return payload;
}

// Tapping a reminder opens what it is about. The id tells which one it is and its day,
// so reminders armed by an earlier version of the app work too.
const REMINDER_PRAYERS = { 1: "Morning Prayer", 2: "The Angelus Prayer.", 4: "The Angelus Prayer.", 5: "Evening Prayer" };

// From Easter Sunday to Pentecost the Church prays the Queen of Heaven instead of the Angelus
function isEasterTime(date) {
  const anchors = new LiturgicalEngine().getAnchors(date.getFullYear());
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return day >= anchors.easter && day <= anchors.pentecost;
}

function openReminder(id) {
  if (!isPrayerNotificationId(id) || id === PRAYER_SUMMARY_ID) return;
  if (document.getElementById("setupModal").style.display === "flex") return;   // no name yet
  document.getElementById("settings").classList.remove("show");
  document.getElementById("feastModal").style.display = "none";
  document.getElementById("aboutModal").style.display = "none";
  document.getElementById("notificationModal").classList.remove("show");
  document.querySelectorAll("dialog[open]").forEach(dialog => dialog.close());
  document.getElementById("searchResults").classList.add("hidden");
  if (window.closeGuide) closeGuide();

  const slot = Math.floor(id / PRAYER_ID_BASE);
  if (slot === READINGS_SLOT) {
    showCategory("home");
    window.dispatchEvent(new Event("open-daily-readings"));
  } else if (slot === SAINT_SLOT) {
    showCategory("home");
    openFeastOf(prayerTriggerFromId(id));
  } else if (REMINDER_PRAYERS[slot]) {
    let name = REMINDER_PRAYERS[slot];
    if (name === "The Angelus Prayer." && isEasterTime(prayerTriggerFromId(id))) name = "Queen of Heaven.";
    const title = document.querySelector(`[id="Basic Prayers"] .prayer-button [data-en="${name}"]`);
    const button = title.closest(".prayer-button");
    showCategory("Basic Prayers");
    // Prayers left open from before are closed, so this one stands alone
    document.querySelectorAll('[id="Basic Prayers"] .content.active').forEach(content => {
      if (content.previousElementSibling !== button) togglePrayer(content.previousElementSibling);
    });
    if (!button.nextElementSibling.classList.contains("active")) togglePrayer(button);
    showAtTop(button.closest(".prayer"));
  }
}

// Scrolls something to just below the header. Old web engines ignore scroll-padding, so the
// place is corrected afterwards.
function showAtTop(element) {
  element.scrollIntoView({ block: "start" });
  const gap = element.getBoundingClientRect().top - document.querySelector("header").getBoundingClientRect().bottom;
  if (gap < 0) window.scrollBy(0, gap - 12);
}

// The feast or saint of any day, as when its name on the kanga is tapped
function openFeastOf(date) {
  const engine = new LiturgicalEngine(), key = engine.getFixedFeastKey(date), fixed = LIT_FIXED_DATA[key];
  const feast = engine.getPrecedence(date, engine.getAnchors(date.getFullYear()), fixed);
  if (!feast) return;
  const sw = localStorage.getItem("language") !== "en";
  openFeast(sw ? feast.name_sw : feast.name_en, (sw ? feast.info_sw : feast.info_en) || "", storyKey(feast, fixed && feast === fixed ? key : ""));
}

// The key of a feast in SAINT_STORIES; Christmas and Epiphany come from the moving calendar
function storyKey(feast, fixedKey) {
  return fixedKey || { Christmas: "12-25", Epiphany: "1-6" }[feast.name_en] || "";
}

async function requestNotificationPermission() {
  const LocalNotifications = getLocalNotifications();
  if (!LocalNotifications) return false;
  try {
    const current = await LocalNotifications.checkPermissions();
    if (current && current.display === 'granted') return true;
    const permission = await LocalNotifications.requestPermissions();
    return !!(permission && permission.display === 'granted');
  } catch (error) {
    console.warn('Notification permission request failed:', error);
    return false;
  }
}

// Android 12+ needs the "Alarms & reminders" permission for an alarm to fire on
// time (targetSdk 34+ revokes it by default). Without it the plugin falls back to
// setAndAllowWhileIdle/set - an inexact alarm that Doze and App Standby can defer
// for hours, which is why reminders arrived late and then in one batch.
async function ensureExactAlarmPermission(force) {
  const LocalNotifications = getLocalNotifications();
  if (!LocalNotifications || IS_IOS) return false;
  try {
    const state = await LocalNotifications.checkExactNotificationSetting();
    if (state && state.exact_alarm === 'granted') return true;
    // Ask automatically only once, or when the caller knows the app is in the
    // foreground and the user just interacted with the notification settings.
    if (!force && localStorage.getItem('exactAlarmAsked') === 'true') return false;
    localStorage.setItem('exactAlarmAsked', 'true');
    const after = await LocalNotifications.changeExactNotificationSetting();
    return !!(after && after.exact_alarm === 'granted');
  } catch (error) {
    console.warn('Exact alarm permission check failed:', error);
    return false;
  }
}
function getPrayerNotificationContent(language, date) {
  const easter = isEasterTime(date);
  const angelus = language === "sw" ? (easter ? "Malkia wa Mbingu" : "Malaika wa Bwana")
    : easter ? "the Queen of Heaven" : "the Angelus";

  const content = {
    en: [
      { title: "Morning Prayer 🌅", body: "6:00 AM - Time for Morning Prayer." },
      { title: `${easter ? "Queen of Heaven" : "Angelus"} (Noon) ☀️`, body: `12:00 PM - Time for ${angelus}.` },
      { title: "Daily Mass Readings 📖", body: "7:00 AM - Read today's Mass readings." },
      { title: `${easter ? "Queen of Heaven" : "Angelus"} (Evening) 🌆`, body: `6:00 PM - Time for ${angelus}.` },
      { title: "Evening Prayer 🌙", body: "9:00 PM - Evening Prayer before you sleep." }
    ],
    sw: [
      { title: "Sala ya Asubuhi 🌅", body: "Saa 12:00 Asubuhi - Ni wakati wa Sala ya Asubuhi." },
      { title: `${angelus} (Mchana) ☀️`, body: `Saa 6:00 Mchana - Ni wakati wa kusali ${angelus}.` },
      { title: "Masomo ya Misa ya Kila Siku 📖", body: "Saa 1:00 Asubuhi - Soma masomo ya Misa ya leo." },
      { title: `${angelus} (Jioni) 🌆`, body: `Saa 12:00 Jioni - Ni wakati wa kusali ${angelus}.` },
      { title: "Sala ya Jioni 🌙", body: "Saa 3:00 Usiku - Ni wakati wa Sala ya Jioni kabla ya kulala." }
    ]
  };

  return content[language] || content.en;
}
// The 8:00 reminder: only on a day with a saint or a feast, never for a plain Sunday or weekday
function saintReminder(date, language) {
  const engine = new LiturgicalEngine(), fixed = LIT_FIXED_DATA[engine.getFixedFeastKey(date)];
  const day = engine.getPrecedence(date, engine.getAnchors(date.getFullYear()), fixed);
  if (day !== fixed && day.rank) return null;   // the days of a season carry a rank, the moving feasts do not
  const sw = language !== "en";
  const saint = day === fixed && /\b(Sts?|Bl)\.|Mary|Our Lady|All Saints|Innocents/.test(day.name_en);
  const quiet = (day !== fixed && day.season === "lent") || day.name_en === "All Souls Day";   // no feast: Good Friday, All Souls
  const title = saint ? ["Mtakatifu wa Leo", "Saint of the Day"]
    : quiet ? ["Adhimisho la Leo", "Today in the Church"] : ["Sikukuu ya Leo", "Feast of the Day"];
  return { title: title[sw ? 0 : 1] + " 🕊️", body: sw ? day.name_sw : day.name_en };
}

async function scheduleDailyPrayerNotifications(options) {
  const opts = options || {};
  const LocalNotifications = getLocalNotifications();
  if (!LocalNotifications) {
    console.log("LocalNotifications plugin not found on Capacitor.Plugins");
    return false;
  }

  try {
    const language = localStorage.getItem("language") || "sw";
    const engine = new LiturgicalEngine();
    const now = new Date();
    
    // Drop the ids used by earlier versions plus any of our own alarms that are
    // already overdue, so the OS cannot replay a backlog when the app is opened.
    await setupNotificationChannels();
    await pruneStalePrayerNotifications(LocalNotifications);

    const notificationsToSchedule = [];
    const enabledSlots = enabledPrayerSlots();

    // 1. Daily reminders, pre-scheduled as individual one-shot alarms.
    //    One-shot alarms keep the allowWhileIdle exemption, while the plugin drops
    //    it when it re-arms a repeating ("on") notification in
    //    TimedNotificationPublisher - the reason Doze used to hold them for hours.
    for (const slot of PRAYER_SLOTS) {
      if (!enabledSlots.has(slot.slot)) continue;
      for (let dayOffset = 0; dayOffset < PRAYER_DAYS_AHEAD; dayOffset++) {
        const when = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, slot.hour, slot.minute, 0, 0);
        if (when <= now) continue; // never replay a reminder whose time already passed
        const content = getPrayerNotificationContent(language, when)[slot.index];
        notificationsToSchedule.push(prayerNotificationPayload(slot.slot, when, content.title, content.body));
      }
    }

    // 2. Saint / feast of the day, one alarm per day over the same rolling window.
    if (enabledSlots.has(SAINT_SLOT) && typeof LIT_FIXED_DATA !== 'undefined') {
      try {
        for (let dayOffset = 0; dayOffset < PRAYER_DAYS_AHEAD; dayOffset++) {
          const when = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, SAINT_HOUR, SAINT_MINUTE, 0, 0);
          if (when <= now) continue; // today's 8:00 AM has already passed
          const saint = saintReminder(when, language);
          if (saint) notificationsToSchedule.push(prayerNotificationPayload(SAINT_SLOT, when, saint.title, saint.body));
        }
      } catch (err) {
        console.error("Liturgical calculation error:", err);
      }
    }

    if (notificationsToSchedule.length > 0) {
      await LocalNotifications.schedule({
        notifications: notificationsToSchedule
      });
    }

    // A backlog the OS deferred during Doze / App Standby re-appears as a pile of
    // "missed" reminders the moment the app is opened - collapse it into one summary.
    if (opts.collapse !== false) {
      await collapseDeferredPrayerBurst(LocalNotifications, language);
    }

    localStorage.setItem('prayerScheduleSyncedAt', String(Date.now()));
    localStorage.setItem('prayerScheduleLanguage', language);
    console.log(`Prayer notifications scheduled (${notificationsToSchedule.length} alarms).`);
    return true;
  } catch (error) {
    console.error("Error scheduling notifications:", error);
    return false;
  }
}

// Creates the reminder channel. Importance 5 (IMPORTANCE_HIGH) is what allows the
// heads-up banner plus sound, and on Android 8+ the *channel* decides this - without
// it every reminder landed on the plugin's IMPORTANCE_DEFAULT "default" channel.
async function setupNotificationChannels() {
  const LocalNotifications = getLocalNotifications();
  if (!LocalNotifications) {
    console.log("LocalNotifications plugin not available, skipping channel setup");
    return false;
  }
  try {
    await LocalNotifications.createChannel({
      id: PRAYER_CHANNEL_ID,
      name: 'Prayer & Feast Reminders',
      description: 'Daily readings, Angelus, prayer times and feast day reminders',
      importance: 5, // 5 = IMPORTANCE_HIGH (sound + heads-up)
      visibility: 1, // 1 = public (visible on the lock screen)
      vibration: true,
      lights: true,
      lightColor: '#FFC107'
    });
    return true;
  } catch (error) {
    console.warn("Could not create the prayer notification channel:", error);
    return false;
  }
}

// Removes the id layout of older versions, the alarms of slots the user switched off,
// plus any of our own alarms whose trigger time has already passed - a past alarm
// can only ever come back as a late batch.
async function pruneStalePrayerNotifications(LocalNotifications) {
  try {
    const { notifications } = await LocalNotifications.getPending();
    if (!notifications || notifications.length === 0) return;
    const now = Date.now();
    const enabledSlots = enabledPrayerSlots();
    const stale = [];
    for (const pending of notifications) {
      if (LEGACY_PRAYER_IDS.indexOf(pending.id) !== -1) {
        stale.push({ id: pending.id });
        continue;
      }
      if (!isPrayerNotificationId(pending.id) || pending.id === PRAYER_SUMMARY_ID) continue;
      // A slot that has just been switched off in the settings.
      if (!enabledSlots.has(Math.floor(pending.id / PRAYER_ID_BASE))) {
        stale.push({ id: pending.id });
        continue;
      }
      // The trigger time is derived from the id itself, so this does not depend on how
      // the native side serialises dates: an overdue alarm can only come back as a
      // late batch, and it is re-created by the schedule() call below when still wanted.
      const expected = prayerTriggerFromId(pending.id);
      const noSaint = expected && Math.floor(pending.id / PRAYER_ID_BASE) === SAINT_SLOT && !saintReminder(expected);
      if (!expected || noSaint || expected.getTime() <= now) stale.push({ id: pending.id });
    }
    if (stale.length > 0) {
      await LocalNotifications.cancel({ notifications: stale });
    }
  } catch (error) {
    console.warn("Could not prune stale prayer notifications:", error);
  }
}

// When Doze / App Standby has deferred a batch, the user meets several "missed"
// reminders at once on open. Replace that pile with a single summary notification.
async function collapseDeferredPrayerBurst(LocalNotifications, language) {
  try {
    const { notifications } = await LocalNotifications.getDeliveredNotifications();
    if (!notifications || notifications.length === 0) return;
    const mine = notifications.filter((n) =>
      n.id !== PRAYER_SUMMARY_ID &&
      !n.groupSummary &&
      (isPrayerNotificationId(n.id) || LEGACY_PRAYER_IDS.indexOf(n.id) !== -1)
    );
    if (mine.length < 3) return;
    const titles = mine.map((n) => n.title).filter(Boolean);
    await LocalNotifications.removeDeliveredNotifications({ notifications: mine.map((n) => ({ id: n.id })) });
    await LocalNotifications.schedule({
      notifications: [
        {
          id: PRAYER_SUMMARY_ID,
          title: language === 'sw' ? `Sala ${titles.length} zilizopita` : `${titles.length} missed reminders`,
          body: titles.join(' • '),
          largeBody: titles.join('\n'),
          channelId: PRAYER_CHANNEL_ID,
          smallIcon: 'notification_icon',
          largeIcon: 'ic_launcher_foreground'
        }
      ]
    });
  } catch (error) {
    console.warn("Could not collapse the deferred prayer burst:", error);
  }
}

// Single entry point for arming reminders: permission -> exact-alarm permission ->
// channel -> schedule. Returns true when the reminders are actually scheduled.
let prayerNotificationsBusy = false;

async function initNotifications(options) {
  if (prayerNotificationsBusy) return false;
  prayerNotificationsBusy = true;
  try {
    const LocalNotifications = getLocalNotifications();
    if (!LocalNotifications) return false;
    // Recorded either way so the resume handler below cannot turn into a loop.
    localStorage.setItem('prayerScheduleSyncedAt', String(Date.now()));
    const granted = await requestNotificationPermission();
    if (!granted) {
      console.log("Notifications are disabled for this app, skipping scheduling");
      return false;
    }
    await ensureExactAlarmPermission(!!(options && options.forceExactAlarm));
    // Baseline for the resume handler, which re-arms when the permission is granted
    // from system settings while the app is in the background.
    localStorage.setItem('prayerExactAlarmState', await getExactAlarmState());
    return await scheduleDailyPrayerNotifications(options);
  } finally {
    prayerNotificationsBusy = false;
  }
}

// Rolling one-shot alarms cover a finite window, so re-arm them when the app is
// opened again - but not on every resume, that would be pointless churn.
async function refreshPrayerNotificationsIfStale() {
  const last = parseInt(localStorage.getItem('prayerScheduleSyncedAt') || '0', 10);
  if (last && Date.now() - last < PRAYER_RESYNC_MS) return false;
  return initNotifications();
}

function getExactAlarmState() {
  const LocalNotifications = getLocalNotifications();
  if (!LocalNotifications) return Promise.resolve('unavailable');
  return LocalNotifications.checkExactNotificationSetting()
    .then((state) => (state && state.exact_alarm) || 'denied')
    .catch(() => 'denied');
}

// AlarmManager cancels an app's exact alarms when the permission is revoked, and it
// does NOT upgrade the alarms that were armed *while* it was denied - they stay
// inexact. So a fresh grant must be followed by a re-arm, otherwise the reminders
// already in the pipeline keep the old batched timing for the rest of the window.
async function rearmPrayerNotifications() {
  localStorage.removeItem('prayerScheduleSyncedAt');
  return initNotifications({ forceExactAlarm: false });
}

// ===========================
// NOTIFICATION SETTINGS FUNCTIONS
// ===========================

function loadNotificationSettings() {
  // Load stored notification settings, default to true if not set
  migrateReadingsNotificationSetting();
  document.getElementById('notificationMorning').checked = localStorage.getItem("notifyMorning") !== "false";
  document.getElementById('notificationMidday').checked = localStorage.getItem("notifyMidday") !== "false";
  document.getElementById('notificationReadings').checked = localStorage.getItem("notifyReadings") !== "false";
  document.getElementById('notificationEvening').checked = localStorage.getItem("notifyEvening") !== "false";
  document.getElementById('notificationNight').checked = localStorage.getItem("notifyNight") !== "false";
  document.getElementById('notificationSaints').checked = localStorage.getItem("notifySaints") !== "false";
  refreshAlarmPermissionButton();
}

// Android 14+ ships with "Alarms & reminders" denied, and without it every reminder
// becomes an inexact alarm that Doze may hold for hours. The row is always visible so
// the user can see the current state (and turn it on) instead of the button silently
// disappearing - a build without the plugin, or an unknown state, must not hide it.
function setAlarmPermissionLabel(button, en, sw, disabled) {
  button.dataset.en = en;
  button.dataset.sw = sw;
  const lang = localStorage.getItem("language") || "sw";
  button.textContent = lang === 'sw' ? sw : en;
  button.disabled = !!disabled;
  button.style.cursor = disabled ? 'default' : 'pointer';
}

async function refreshAlarmPermissionButton() {
  const button = document.getElementById('alarmPermissionBtn');
  if (!button) return;
  if (IS_IOS) { button.style.display = 'none'; return; }   // an Android-only permission
  const LocalNotifications = getLocalNotifications();
  if (!LocalNotifications) {
    // Browser preview / build without the plugin.
    setAlarmPermissionLabel(
      button,
      'Enable notifications',
      'Washa arifa',
      true
    );
    return;
  }
  try {
    const state = await LocalNotifications.checkExactNotificationSetting();
    if (state && state.exact_alarm === 'granted') {
      setAlarmPermissionLabel(button, '✔ Notifications are on - alarms & reminders allowed', '✔ Arifa zimewashwa - kengele na vikumbusho zimeruhusiwa', true);
    } else {
      setAlarmPermissionLabel(button, 'Enable notifications - allow alarms & reminders', 'Washa arifa - ruhusu kengele na vikumbusho', false);
    }
  } catch (error) {
    setAlarmPermissionLabel(button, 'Enable notifications - allow alarms & reminders', 'Washa arifa - ruhusu kengele na vikumbusho', false);
  }
}

async function saveNotificationSettings() {
  try {
    // Save notification preferences to localStorage
    localStorage.setItem("notifyMorning", document.getElementById('notificationMorning').checked);
    localStorage.setItem("notifyMidday", document.getElementById('notificationMidday').checked);
    localStorage.setItem("notifyReadings", document.getElementById('notificationReadings').checked);
    localStorage.setItem("notifyEvening", document.getElementById('notificationEvening').checked);
    localStorage.setItem("notifyNight", document.getElementById('notificationNight').checked);
    localStorage.setItem("notifySaints", document.getElementById('notificationSaints').checked);

    // Re-schedule notifications with new settings (asks for the OS permission
    // if it is still missing - sidestepping the alarm permission used to be silent).
    const scheduled = await initNotifications();

    if (!scheduled) {
      // Keep the modal open: the preferences were stored, but the reminders are NOT
      // active, and the old code closed the window without saying so.
      refreshAlarmPermissionButton();
      const lang = localStorage.getItem("language") || "sw";
      alert(lang === 'sw'
        ? "Mipango imehifadhiwa, lakini arifa za programu hii zimezuiwa. Washa arifa katika Mipangilio ya simu → Programu → Sala Za Kikatoliki → Arifa."
        : "Settings saved, but notifications are blocked for this app. Enable them in your phone's Settings → Apps → Sala Za Kikatoliki → Notifications.");
      return;
    }

    // Close the modal
    document.getElementById('notificationModal').classList.remove('show');
  } catch (error) {
    console.error("Error saving notification settings:", error);
  }
}

// ==========================================
// PART 7: APPLICATION INITIALIZATION
// ==========================================

// Rolling one-shot alarms cover a finite window and Android clears them on reboot, so
// re-arm them every time the app comes back to the foreground (throttled to 6 hours).
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  // If the user granted "Alarms & reminders" in system settings while the app was in
  // the background (AlarmManager broadcasts
  // ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED for that), the alarms already
  // armed stay inexact - so that transition has to bypass the 6h throttle and re-arm.
  getExactAlarmState().then((state) => {
    const previous = localStorage.getItem('prayerExactAlarmState');
    localStorage.setItem('prayerExactAlarmState', state);
    if (state === 'granted' && previous && previous !== 'granted') {
      return rearmPrayerNotifications();
    }
    return refreshPrayerNotificationsIfStale();
  });
});

document.addEventListener("DOMContentLoaded", async () => {
  initializeAppSelects();
  const LocalNotifications = getLocalNotifications();
  if (LocalNotifications && typeof LocalNotifications.addListener === 'function') {
    // addListener() does not always return a Promise (it does not in the bundler-less
    // Capacitor bridge), so never chain .catch on it directly - that threw a TypeError
    // here and aborted the whole start-up handler ("Loading Calendar..." forever).
    try {
      Promise.resolve(LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
        const id = Number(action && action.notification && action.notification.id);
        // A tap can start the app, so wait until the pages are ready
        if (document.readyState === "complete") openReminder(id);
        else window.addEventListener("load", () => setTimeout(() => openReminder(id), 0), { once: true });
      })).catch((error) => console.warn("Could not register notification tap handler:", error));
    } catch (error) {
      console.warn("Could not register notification tap handler:", error);
    }
  }

  // Arm/re-arm the reminders (permission + channel + alarms). The nested
  // setupNotificationChannels() that used to live here never ran: Capacitor 8 does not
  // expose a bare `LocalNotifications` global, so the channel was never created and
  // every reminder fell back to the plugin's IMPORTANCE_DEFAULT "default" channel.
  // Skipped on first run while the setup modal is open - the save handler arms them.
  if (localStorage.getItem("userName") && localStorage.getItem("language")) {
    initNotifications();
  }

  // === 7.1 RESTORE USER SETTINGS ===
  const isDark = localStorage.getItem("darkMode") === "true";
  const savedSize = localStorage.getItem("fontSize");
  let language = localStorage.getItem("language");
  const userName = localStorage.getItem("userName");

  // Apply Dark Mode State to Checkbox immediately
  const darkModeCheckbox = document.getElementById("darkMode");
  if (darkModeCheckbox) darkModeCheckbox.checked = isDark;

  // Apply Font Size
  if (savedSize) {
    document.documentElement.style.fontSize = savedSize;
    const fontSlider = document.getElementById("fontSizeSlider");
    if (fontSlider) fontSlider.value = parseInt(savedSize);
  }

  // === 7.2 INITIALIZE UI & CONTENT ===
  function updateAboutLabel() {
    const lang = localStorage.getItem('language') || 'en';
    const aboutLbl = document.getElementById('aboutLabel');
    if (aboutLbl) aboutLbl.textContent = aboutLbl.dataset[lang];
  }

  // Update display
  updateLiturgicalDisplay();
  updateAboutLabel();

  // === 7.3 SETUP USER & MODAL ===
  // Decided once, on the first launch of this version: a saved name means the
  // app was already in use. Contact details are shown to new users only.
  if (!localStorage.getItem("installType")) {
    localStorage.setItem("installType", userName ? "existing" : "new");
  }
  if (localStorage.getItem("installType") === "existing") {
    document.documentElement.classList.add("existing-user");
  }

  const setupModal = document.getElementById("setupModal");
  const releaseNotesModal = document.getElementById("releaseNotesModal");
  // The notice and who sees it come from release.js (npm run release)
  const release = window.RELEASE;
  const releaseNotesSeenKey = release
    ? "releaseNotesVersion" + release.version.replace(/\./g, "_") + "Seen" : "";

  // The guide opens by itself only for people who come from version 4 or older. Every
  // version leaves its "seen" key on the phone, so a key of version 5 or later means the
  // new design is known, and 5.0 -> 5.1 and all later updates show only the notice.
  const cameFromOldDesign = !Object.keys(localStorage)
    .some(key => /^releaseNotesVersion([5-9]|[1-9]\d)/.test(key));

  const showReleaseNotes = () => {
    const lang = localStorage.getItem("language") === "sw" ? "sw" : "en";
    if (!releaseNotesModal || !release) return;
    if (release.audience !== "both" && release.audience !== lang) return;
    if (localStorage.getItem(releaseNotesSeenKey) === "true") return;

    const fill = (el, en, sw) => {
      el.dataset.en = en;
      el.dataset.sw = sw;
      el.textContent = lang === "sw" ? sw : en;
      return el;
    };
    fill(document.getElementById("releaseNotesTitle"),
      "What's New in Version " + release.version,
      "Mambo mapya katika Toleo la " + release.version);
    const list = releaseNotesModal.querySelector(".release-notes-list");
    list.textContent = "";
    list.append(
      ...release.notes.map(note => fill(document.createElement("li"), note.en, note.sw)));
    const wish = newYearWish(localStorage.getItem("userName"), lang);
    if (wish) document.getElementById("releaseNotesTitle").before(wish);
    releaseNotesModal.classList.add("show");
  };

  const finishNotice = () => {
    localStorage.setItem(releaseNotesSeenKey, "true");
    releaseNotesModal.classList.remove("show");
    if (cameFromOldDesign) openGuide();
  };
  document.getElementById("dismissReleaseNotesBtn").addEventListener("click", finishNotice);

  if (!userName || !language) {
    if (setupModal) setupModal.style.display = "flex";
    holdPage(true);
    matchSystemBars();
  } else {
    const langSelect = document.getElementById("languageSelect");
    if (langSelect) langSelect.value = language;
    updateLanguage(language);
    updateGreeting(userName, language);
    showReleaseNotes();
    // An update written for the other language shows no notice; the guide still comes
    if (release && cameFromOldDesign && !releaseNotesModal.classList.contains("show")) finishNotice();
  }

  // === 7.4 INITIALIZE UI ELEMENTS ===
  showCategory('home');
  loadTodaysVerse();
  const backBtn = document.getElementById('backToToday');
  if (backBtn) backBtn.classList.add('active');
  updateMysteryLabel();
  updateMysteryButtons();

  // === 7.5 EVENT LISTENERS - USER SETUP ===
  window.addEventListener("scroll", () => document.documentElement.classList.toggle("scrolled", scrollY > 10), { passive: true });

  // While the name is typed, keep the Save button above the keyboard; Enter saves too
  const nameInput = document.getElementById("userNameInput"), saveName = document.getElementById("saveUserDetailsBtn");
  const showSave = () => { if (document.activeElement === nameInput) saveName.scrollIntoView({ block: "end" }); };
  if (!IS_IOS) window.addEventListener("resize", showSave);
  // An iPhone lays the keyboard over the page. MainViewController.swift calls this as the
  // keyboard starts to move, so the name screen glides just above it, in the same time.
  window.keyboardMoves = (height, ms) => {
    const panel = setupModal.querySelector(".setupmodal-content");
    const bottom = panel.offsetTop + panel.offsetHeight - setupModal.scrollTop;
    const lift = height ? Math.max(0, bottom + 16 - (innerHeight - height)) : 0;
    panel.style.transitionDuration = (ms || 250) + "ms";
    panel.style.transform = lift ? `translateY(${-lift}px)` : "";
  };
  const setupLang = document.getElementById("languageSelectSetup");
  setupLang.addEventListener("change", () => { nameInput.placeholder = nameInput.dataset[setupLang.value]; });
  nameInput.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); nameInput.blur(); saveName.click(); } });

  document.getElementById('saveUserDetailsBtn').addEventListener('click', async () => {
    const name = document.getElementById("userNameInput").value.trim();
    const selectedLanguage = document.getElementById("languageSelectSetup").value;
    // --- WORD LIMIT LOGIC ---
    const maxWords = 4; 
    // Split by spaces and filter out empty strings to get actual word count
    const nameWordCount = name.split(/\s+/).filter(word => word.length > 0).length;

    if (nameWordCount > maxWords) {
      const errorMsg = selectedLanguage === 'sw' 
        ? `Jina lisiwe na maneno zaidi ya ${maxWords}.` 
        : `Name must not exceed ${maxWords} words.`;
      alert(errorMsg);
      return; // Stop the function here
    }
    // ------------------------
    
    if (name && selectedLanguage) {
      localStorage.setItem("userName", name);
      localStorage.setItem("language", selectedLanguage);
      language = selectedLanguage;
      updateLanguage(language);
      updateGreeting(name, language);
      nameInput.blur();
      await askTextSize();
      setupModal.classList.add("closing");   // fades away, see styles.css
      setTimeout(() => {
        setupModal.style.display = "none";
        holdPage(false);
        matchSystemBars();
      }, 250);
      updateLiturgicalDisplay();

      // === SCHEDULE NOTIFICATIONS AFTER USER SETUP ===
      // Permission is requested here (a fresh install has no permission yet), then the
      // reminders are armed while the app is in the foreground.
      const remindersScheduled = await initNotifications({ forceExactAlarm: true });

      // Show the small in-app welcome modal (only selected language) after setup
      try {
        const welcomeModal = document.getElementById('welcomeModal');
        const welcomeTitle = document.getElementById('welcomeTitle');
        const welcomeBody = document.getElementById('welcomeBody');
        if (welcomeTitle && welcomeBody && welcomeModal) {
          if (selectedLanguage === 'sw') {
            welcomeTitle.textContent = `Karibu, ${name}!`;
            welcomeBody.textContent = `Kwa Pamoja Tusali kwa Mungu Wetu ili Tukue Kiimani na Kiroho.`;
          } else {
            welcomeTitle.textContent = `Welcome, ${name}!`;
            welcomeBody.textContent = `Together We Pray To Our God so as to grow in faith and spirituality.`;
          }
          welcomeModal.classList.add('show');
          const closeWelcome = () => {
            welcomeModal.classList.add('closing');
            setTimeout(() => {
              welcomeModal.classList.remove('show', 'closing');
              // New people get the guide in place of the "What's New" notice
              localStorage.setItem(releaseNotesSeenKey, "true");
              openGuide(true);
            }, 800); // duration of exit animation
          };
          const wish = newYearWish(name, selectedLanguage);
          if (wish) {   // a blessing needs time, so it waits for a tap
            const ok = document.createElement("button");
            ok.type = "button";
            ok.id = "closeWelcomeBtn";
            ok.textContent = selectedLanguage === 'sw' ? "Sawa" : "OK";
            ok.addEventListener("click", closeWelcome, { once: true });
            welcomeBody.after(wish, ok);
          } else setTimeout(closeWelcome, 3000);
        }
      } catch (e) { console.warn('welcome modal show failed', e); }

      // === SCHEDULE NOTIFICATIONS AFTER USER SETUP ===
      const LocalNotifications = getLocalNotifications();
      if (!LocalNotifications) {
        console.warn('LocalNotifications plugin unavailable, skipping welcome notification');
        return;
      }
      if (!remindersScheduled) {
        console.log('Reminders not scheduled (permission denied?), skipping welcome notification');
        return;
      }

      // Schedule welcome notification
      const now = new Date();
      now.setSeconds(now.getSeconds() + 3);

      const welcomeMsgs = {
        en: {
          title: "Welcome to the Catholic Prayers App! 🙏",
          body: "We will notify you of daily prayers and feast days. Let's grow in faith together!"
        },
        sw: {
          title: "Karibu Sala Za Kikatoliki! 🙏",
          body: "Tutakujulisha kuhusu sala za kila siku pamoja na sikukuu mbalimbali za Kanisa. Tuwe pamoja tukue katika imani!"
        }
      };

      const msg = welcomeMsgs[selectedLanguage] || welcomeMsgs.en;

      await LocalNotifications.schedule({
        notifications: [
          {
            id: 999,
            title: msg.title,
            body: msg.body,
            channelId: PRAYER_CHANNEL_ID,
            schedule: { at: now, allowWhileIdle: true },
            smallIcon: 'notification_icon',
            largeIcon: 'ic_launcher_foreground'
          }
        ]
      });
    } else {
      alert("Tafadhali jaza Jina Lako / Please enter your name.");
    }
  });

  // === 7.6 EVENT LISTENERS - NAVIGATION & PRAYERS ===
  document.querySelector('.categories').addEventListener('click', (event) => {
    const btn = event.target.closest('.category');
    if (btn && btn.dataset.categoryId) showCategory(btn.dataset.categoryId);
  });

  document.getElementById('prayer-content').addEventListener('click', (event) => {
    const btn = event.target.closest('.prayer-button');
    if (btn) {
      if (btn.id === 'rosary-mysteries-toggle') toggleMysteries();
      // Novena rows navigate to the detail view; they have no .content sibling
      else if (btn.classList.contains('novena-nav')) { if (window.Novenas) Novenas.open(btn.dataset.novena); }
      else togglePrayer(btn);
    }
  });

  document.getElementById('searchInput').addEventListener('keyup', searchPrayers);
  document.addEventListener('click', (event) => {
    const results = document.getElementById('searchResults');
    if (results && !results.contains(event.target) && event.target !== document.getElementById('searchInput')) {
      results.classList.add('hidden');
    }
  });

  // === 7.7 EVENT LISTENERS - SETTINGS & THEME ===
  document.getElementById('settingsBtn').addEventListener('click', toggleSettings);
  document.getElementById('languageSelect').addEventListener('change', (e) => changeLanguage(e.target.value));

  document.getElementById('theme').addEventListener('change', (e) => changeTheme(e.target.value));

  document.getElementById('darkMode').addEventListener('change', toggleDarkMode);
  document.getElementById('fontSizeSlider').addEventListener('input', (e) => {
    setTextSize(e.target.value);
  });

  document.getElementById('guideBtn').addEventListener('click', () => {
    document.getElementById('settings').classList.remove('show');
    openGuide();
  });

  // Notification Settings Button
  document.getElementById('notificationSettingsBtn').addEventListener('click', () => {
    document.getElementById('settings').classList.remove('show');
    document.getElementById('notificationModal').classList.add('show');
    loadNotificationSettings();
  });

  // Close Notification Modal
  document.getElementById('closeNotification').addEventListener('click', () => {
    document.getElementById('notificationModal').classList.remove('show');
  });

  // Save Notification Settings
  document.getElementById('saveNotificationSettingsBtn').addEventListener('click', saveNotificationSettings);
  document.getElementById('alarmPermissionBtn').addEventListener('click', async () => {
    // Ask for "Alarms & reminders" again on demand - the system screen only opens
    // while the app is in the foreground, i.e. exactly here.
    const before = await getExactAlarmState();
    await ensureExactAlarmPermission(true);
    const after = await getExactAlarmState();
    refreshAlarmPermissionButton();
    if (after === 'granted' && before !== 'granted') {
      // The alarms armed while it was denied are still inexact - rebuild them.
      await rearmPrayerNotifications();
      refreshAlarmPermissionButton();
    }
  });

  // Close notification modal when clicking outside
  document.getElementById('notificationModal').addEventListener('click', (e) => {
    if (e.target.id === 'notificationModal') {
      document.getElementById('notificationModal').classList.remove('show');
    }
  });

  document.addEventListener('click', (event) => {
    const settings = document.getElementById('settings');
    if (settings && !settings.contains(event.target) && !document.getElementById('settingsBtn').contains(event.target)) {
      settings.classList.remove('show');
    }
  });

  // === 7.8 EVENT LISTENERS - VERSES & ROSARY ===
  document.querySelector('.verse-theme-selector').addEventListener('click', (event) => {
    const btn = event.target.closest('.verse-theme');
    if (btn) {
      const theme = btn.dataset.theme;
      localStorage.setItem('selectedVerseTheme', theme);
      document.querySelectorAll('.verse-theme').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      if (backBtn) backBtn.classList.remove('active');
      const options = themedVerses[theme];
      setVerseContent(options[Math.floor(Math.random() * options.length)]);
    }
  });

  if (backBtn) backBtn.addEventListener('click', () => {
    localStorage.removeItem('selectedVerseTheme');
    document.querySelectorAll('.verse-theme').forEach(b => b.classList.remove('active'));
    backBtn.classList.add('active');
    loadTodaysVerse();
  });

  document.querySelector('.mystery-set-selector').addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-set]');
    if (btn) renderMysteries(btn.dataset.set === 'Today' ? getTodaySet() : btn.dataset.set);
  });

  document.querySelector('.rosary-categories').addEventListener('click', (event) => {
    const btn = event.target.closest('.category');
    if (btn && btn.dataset.categoryId) {
      document.querySelectorAll('.rosary-categories .category').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      showCategory(btn.dataset.categoryId);
    }
  });

  // === 7.9 EVENT LISTENERS - MODALS (ABOUT & FEAST) ===
  const aboutBtn = document.getElementById('aboutBtn');
  const aboutModal = document.getElementById('aboutModal');
  const closeAbout = document.getElementById('closeAbout');
  const aboutTitle = document.getElementById('aboutTitle');
  const aboutText = document.getElementById('aboutText');
  const langSel = document.getElementById('languageSelect');

  function showAboutModal() {
    document.getElementById('settings').classList.remove('show');
    const lang = localStorage.getItem('language') || 'en';
    if (aboutTitle) aboutTitle.textContent = aboutTitle.dataset[lang];
    if (aboutText) aboutText.textContent = aboutText.dataset[lang];
    if (aboutModal) aboutModal.style.display = 'flex';
  }
  if (aboutBtn) aboutBtn.addEventListener('click', showAboutModal);
  if (closeAbout) closeAbout.addEventListener('click', () => aboutModal.style.display = 'none');
  if (aboutModal) aboutModal.addEventListener('click', (e) => { if (e.target === aboutModal) aboutModal.style.display = 'none'; });
  if (langSel) langSel.addEventListener('change', () => {
    if (aboutModal && aboutModal.style.display === 'flex') showAboutModal();
    updateAboutLabel();
  });

  // FEAST MODAL HANDLERS
  const feastModal = document.getElementById('feastModal');
  const closeFeast = document.getElementById('closeFeast');
  const litInfoDiv = document.getElementById('liturgical-info');

  // Close when clicking the "X"
  if (closeFeast) {
    closeFeast.onclick = function () {
      feastModal.style.display = 'none';
    }
  }

  // Close when clicking outside the box
  window.onclick = function (event) {
    if (event.target === feastModal) {
      feastModal.style.display = 'none';
    }
    const aboutModal = document.getElementById('aboutModal');
    if (event.target === aboutModal) {
      aboutModal.style.display = 'none';
    }
  }

  // Open Modal when clicking the Header (Red/Green info bar)
  if (litInfoDiv) {
    litInfoDiv.addEventListener('click', () => {
      const currentLang = localStorage.getItem('language') || 'en';

      // Retrieve stored data
      const title = currentLang === 'sw' ? litInfoDiv.dataset.titleSw : litInfoDiv.dataset.titleEn;
      const desc = currentLang === 'sw' ? litInfoDiv.dataset.infoSw : litInfoDiv.dataset.infoEn;

      if (title) {
        openFeast(title, desc || (currentLang === 'sw' ? "Hakuna maelezo." : "No details available."), litInfoDiv.dataset.story);
      }
    });
  }
});
