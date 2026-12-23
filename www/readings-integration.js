/**
 * ═══════════════════════════════════════════════════════════════════════
 *  DAILY READINGS  —  readings-integration.js  (v2 — Structural Navigator)
 *
 *  Root cause fix: the old version called engine.getPrecedence(date) with
 *  1 argument but script.js requires 3 (date, anchors, fixedFeast), causing
 *  a silent crash on every lookup and permanent fallback to the API.
 *
 *  This version:
 *  • Navigates readings.js (LITURGICAL_DATA) via EXACT structural paths,
 *    NOT fuzzy title matching — works 100% of the time when data exists
 *  • Properly calls getPrecedence(date, anchors, fixed) with all 3 args
 *  • Checks sanctoral cycle (saints' days) by month+day key
 *  • Checks temporal cycle by season → week → weekday → cycle (I/II/A/B/C)
 *
 *  Languages:
 *  • Swahili always comes from the local database (works offline).
 *  • English is downloaded from evangelizo.org and kept on the device.
 *    If it can't be downloaded, the Swahili readings are shown with a
 *    notice, and English replaces them once the phone is back online.
 * ═══════════════════════════════════════════════════════════════════════
 */

(function () {
  "use strict";

  /* ── 1. GUARD ─────────────────────────────────────────────────────── */
  document.addEventListener("DOMContentLoaded", function () {
    setTimeout(initDailyReadings, 150);
  });

  /* ── 2. STATE ─────────────────────────────────────────────────────── */
  let drCurrentDate = new Date();
  let drIsOpen      = false;
  let drRequest     = 0;      // only the newest request may draw
  let drWaiting     = false;  // showing Swahili while English is wanted
  let drSet = "day";         // which readings are shown: "day" or "vigil"
  let drSetDay = "";         // the day drSet was chosen for
  let drInitialized = false;
  let drOpenRequested = false;

  window.addEventListener("open-daily-readings", function () {
    if (!drInitialized) {
      drOpenRequested = true;
      return;
    }
    drOpenFromNotification();
  });

  /* ── 3. DATE HELPERS (local copies so they never conflict) ────────── */
  function drAddDays(date, n) {
    const d = new Date(date); d.setDate(d.getDate() + n); return d;
  }
  function drStripTime(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }
  function drDayDiff(a, b) {
    return Math.floor((drStripTime(a).getTime() - drStripTime(b).getTime()) / 86400000);
  }
  function drPad2(n) { return String(n).padStart(2, "0"); }

  const DR_WEEKDAY_KEYS = ["sunday","monday","tuesday","wednesday","thursday","friday","saturday"];
  const DR_MONTH_KEYS   = ["01-january","02-february","03-march","04-april","05-may","06-june",
                            "07-july","08-august","09-september","10-october","11-november","12-december"];

  /* ── 4. CYCLE HELPERS ─────────────────────────────────────────────── */
  function drGetLitYear(date, anchors) {
    return date.getTime() >= anchors.advent1.getTime()
      ? date.getFullYear() + 1
      : date.getFullYear();
  }
  function drSundayCycle(litYear) { return ["C","A","B"][litYear % 3]; }
  function drWeekdayCycle(litYear) { return (litYear % 2 === 0) ? "II" : "I"; }

  function drGetCycles(date) {
    if (typeof LiturgicalEngine === "undefined") return { sunday: "A", weekday: "I" };
    const eng = new LiturgicalEngine();
    const anchors = eng.getAnchors(date.getFullYear());
    const litYear = drGetLitYear(date, anchors);
    return { sunday: drSundayCycle(litYear), weekday: drWeekdayCycle(litYear), anchors };
  }

  /* ── 5. STRUCTURAL PATH BUILDER ───────────────────────────────────── */
  /**
   * Returns { section: "temporal_cycle"|"sanctoral_cycle", path: [key, key, ...] }
   * that points to the correct node in LITURGICAL_DATA.
   * Returns null if the date doesn't map to a known path.
   */
  function drBuildPath(date) {
    if (typeof LiturgicalEngine === "undefined") return null;

    const eng     = new LiturgicalEngine();
    const anchors = eng.getAnchors(date.getFullYear());
    const dt      = drStripTime(date).getTime();
    const wd      = date.getDay();
    const wdKey   = DR_WEEKDAY_KEYS[wd];
    const isSun   = wd === 0;
    const litYear = drGetLitYear(date, anchors);
    const sunCy   = drSundayCycle(litYear);
    const wkCy    = drWeekdayCycle(litYear);
    const cy      = isSun ? sunCy : wkCy;   // the right cycle for this day

    // ── TRIDUUM ──────────────────────────────────────────────────────
    const holyThursday = drAddDays(anchors.easter, -3);
    const goodFriday   = drAddDays(anchors.easter, -2);
    if (dt === drStripTime(holyThursday).getTime())
      return { section:"temporal_cycle", path:["triduum","01-sacred-triduum","thursday","fixed"] };
    if (dt === drStripTime(goodFriday).getTime())
      return { section:"temporal_cycle", path:["triduum","01-sacred-triduum","friday","fixed"] };
    if (dt === drStripTime(drAddDays(anchors.easter, -1)).getTime())   // Easter Vigil
      return { section:"temporal_cycle", path:["triduum","01-sacred-triduum","saturday", sunCy] };

    // ── EASTER SEASON ─────────────────────────────────────────────────
    if (dt === drStripTime(anchors.easter).getTime())
      return { section:"temporal_cycle", path:["easter","00-easter-sunday","sunday", sunCy] };

    if (dt > drStripTime(anchors.easter).getTime() &&
        dt <= drStripTime(anchors.pentecost).getTime()) {

      const dae = drDayDiff(date, anchors.easter);   // days after Easter

      if (dt === drStripTime(anchors.pentecost).getTime())
        return { section:"temporal_cycle", path:["easter","08-pentecost","sunday", sunCy] };

      if (dt === drStripTime(anchors.ascension).getTime())
        return { section:"temporal_cycle", path:["easter","07-ascension","sunday", sunCy] };

      if (dae >= 1 && dae <= 6)
        return { section:"temporal_cycle", path:["easter","01-easter-octave", wdKey, wkCy] };

      // weeks 2-7  (week = which 7-day block after Easter Sunday)
      const easterWeek = Math.floor(dae / 7) + 1;
      if (easterWeek >= 2 && easterWeek <= 7) {
        const wk = "week-" + drPad2(easterWeek);
        return { section:"temporal_cycle", path:["easter", wk, wdKey, cy] };
      }
      return null;
    }

    // ── LENT ──────────────────────────────────────────────────────────
    if (dt === drStripTime(anchors.ashWed).getTime())
      return { section:"temporal_cycle", path:["lent","00-ash-wednesday","wednesday","fixed"] };

    if (dt > drStripTime(anchors.ashWed).getTime() &&
        dt < drStripTime(anchors.easter).getTime()) {

      const palmSun  = drAddDays(anchors.easter, -7);
      const holyMon  = drAddDays(palmSun, 1);
      const holyTue  = drAddDays(palmSun, 2);
      const holyWed  = drAddDays(palmSun, 3);

      if (dt === drStripTime(palmSun).getTime())
        return { section:"temporal_cycle", path:["lent","05-palm-sunday","sunday", sunCy] };
      if (dt === drStripTime(holyMon).getTime())
        return { section:"temporal_cycle", path:["lent","06-holy-week","monday","fixed"] };
      if (dt === drStripTime(holyTue).getTime())
        return { section:"temporal_cycle", path:["lent","06-holy-week","tuesday","fixed"] };
      if (dt === drStripTime(holyWed).getTime())
        return { section:"temporal_cycle", path:["lent","06-holy-week","wednesday","fixed"] };

      // Days between Ash Wednesday and first Sunday of Lent (Thu–Sat)
      const firstLentSun = drAddDays(anchors.ashWed, 4);
      if (dt < drStripTime(firstLentSun).getTime())
        return { section:"temporal_cycle", path:["lent","00-days-after-ash-wed", wdKey,"fixed"] };

      // Lent weeks 1–5
      const lentWeek = Math.floor(drDayDiff(date, firstLentSun) / 7) + 1;
      if (lentWeek >= 1 && lentWeek <= 5) {
        const wk = "week-" + drPad2(lentWeek);
        return { section:"temporal_cycle", path:["lent", wk, wdKey, cy] };
      }
      return null;
    }

    // ── CHRISTMAS SEASON ──────────────────────────────────────────────
    const m   = date.getMonth();   // 0-based
    const day = date.getDate();

    // Christmas Day
    if (dt === drStripTime(anchors.christmas).getTime())
      return { section:"temporal_cycle", path:["christmas","01-nativity","fixed","fixed"] };

    // Baptism of the Lord
    if (dt === drStripTime(anchors.baptism).getTime())
      return { section:"temporal_cycle", path:["christmas","08-baptism-of-the-lord","feast", sunCy] };

    // Epiphany
    if (dt === drStripTime(anchors.epiphany).getTime())
      return { section:"temporal_cycle", path:["christmas","06-epiphany","sunday", sunCy] };

    // Weekdays between Epiphany and the Baptism of the Lord
    if (dt > drStripTime(anchors.epiphany).getTime() &&
        dt < drStripTime(anchors.baptism).getTime())
      return { section:"temporal_cycle", path:["christmas","07-days-after-epiphany", wdKey,"fixed"] };

    // Holy Family
    if (dt === drStripTime(anchors.holyFamily).getTime())
      return { section:"temporal_cycle", path:["christmas","02-holy-family","sunday", sunCy] };

    // Dec 29–31 fixed days
    if (m === 11 && day >= 29 && day <= 31)
      return { section:"temporal_cycle", path:["christmas","03-octave-days", "dec-" + day,"fixed"] };

    // Jan 3–7 (days before Epiphany)
    if (m === 0 && day >= 3 && dt < drStripTime(anchors.epiphany).getTime())
      return { section:"temporal_cycle", path:["christmas","05-days-before-epiphany","jan-" + drPad2(day), wkCy] };

    // ── ADVENT ────────────────────────────────────────────────────────
    if (dt >= drStripTime(anchors.advent1).getTime() &&
        dt < drStripTime(anchors.christmas).getTime()) {

      // The morning of 24 December, unless it is the 4th Sunday
      if (!isSun && m === 11 && day === 24)
        return { section:"temporal_cycle", path:["advent","week-04","dec-24","fixed"] };

      // 17–23 December have readings of their own, whatever the weekday
      if (!isSun && m === 11 && day >= 17)
        return { section:"temporal_cycle", path:["advent","dates","dec-" + day,"fixed"] };

      const adventWeek = Math.floor(drDayDiff(date, anchors.advent1) / 7) + 1;
      const wk = "week-" + drPad2(Math.min(adventWeek, 4));
      return { section:"temporal_cycle", path:["advent", wk, wdKey, cy] };
    }

    // ── ORDINARY TIME ─────────────────────────────────────────────────
    // Moveable feasts that have their own DB entries
    if (dt === drStripTime(anchors.holyTrinity).getTime())
      return { section:"temporal_cycle", path:["ordinary","00-trinity-sunday","sunday", sunCy] };
    if (dt === drStripTime(anchors.corpusChristi).getTime())
      return { section:"temporal_cycle", path:["ordinary","00-corpus-christi","sunday", sunCy] };
    if (dt === drStripTime(anchors.sacredHeart).getTime())
      return { section:"temporal_cycle", path:["ordinary","00-sacred-heart","friday", sunCy] };
    if (dt === drStripTime(anchors.christKing).getTime())
      return { section:"temporal_cycle", path:["ordinary","34-christ-the-king","sunday", sunCy] };

    if (dt === drStripTime(anchors.maryMotherChurch).getTime())
      return { section:"temporal_cycle", path:["easter","09-mary-mother-church","monday"] };
    if (dt === drStripTime(anchors.immaculateHeart).getTime())
      return { section:"temporal_cycle", path:["easter","10-immaculate-heart","saturday"] };

    // Regular ordinary time weeks 1-34
    const ordWeek = eng.getOrdinaryWeekNum(date, anchors);
    if (ordWeek >= 1 && ordWeek <= 34) {
      const wk = "week-" + drPad2(ordWeek);
      return { section:"temporal_cycle", path:["ordinary", wk, wdKey, cy] };
    }

    return null;
  }

  /* ── 6. TREE NAVIGATOR ────────────────────────────────────────────── */
  function drNavigate(root, path) {
    let node = root;
    for (const key of path) {
      if (node == null || typeof node !== "object") return null;
      node = node[key];
    }
    return node;
  }

  function drHasReadings(node) {
    return node && Array.isArray(node.readings) && node.readings.length > 0 ? node : null;
  }

  function drExtractReadings(node) {
    if (!node) return null;
    if (Array.isArray(node.readings) && node.readings.length > 0) {
      return node.readings.map(function (r) {
        return { label: r.title || r.label || "", reference: r.reference || "", text: r.text || "" };
      });
    }
    return null;
  }

  /* ── 7. SANCTORAL LOOKUP ──────────────────────────────────────────── */
  // The dated feast kept on this day, when it comes before the season's day.
  // A moved solemnity keeps the readings stored under its own date.
  function drWinningFeastKey(date) {
    if (typeof LiturgicalEngine === "undefined" || typeof LIT_FIXED_DATA === "undefined") return null;
    const eng   = new LiturgicalEngine();
    const key   = eng.getFixedFeastKey(date);
    const fixed = key && LIT_FIXED_DATA[key];
    if (!fixed) return null;
    const anchors = eng.getAnchors(date.getFullYear());
    return eng.getPrecedence(date, anchors, fixed) === fixed ? key : null;
  }

  // Only days with readings of their own are stored; other saints' days
  // use the weekday readings.
  function drGetSantoralDay(date) {
    if (typeof LITURGICAL_DATA === "undefined" || !LITURGICAL_DATA.sanctoral_cycle) return null;
    const key = drWinningFeastKey(date);
    if (!key) return null;
    const [month, day] = key.split("-").map(Number);
    const node = drNavigate(LITURGICAL_DATA.sanctoral_cycle, [DR_MONTH_KEYS[month - 1], drPad2(day)]);
    return drHasReadings(node) ||
           drHasReadings(drNavigate(node, [drGetCycles(date).sunday]));   // e.g. Transfiguration
  }

  /* ── 8. PRIMARY LOCAL LOOKUP ──────────────────────────────────────── */
  // The stored entry of a day: its readings and its verse
  function drFindLocalDay(date) {
    if (typeof LITURGICAL_DATA === "undefined") return null;

    try {
      const feast = drGetSantoralDay(date);
      if (feast) return feast;

      const pathInfo = drBuildPath(date);
      if (!pathInfo) return null;
      const root = LITURGICAL_DATA[pathInfo.section];
      const day  = drHasReadings(drNavigate(root, pathInfo.path));
      if (day) return day;

      const altCycle = pathInfo.path[pathInfo.path.length - 1] === "I" ? "II" : "I";
      return drHasReadings(drNavigate(root, pathInfo.path.slice(0, -1).concat(altCycle)));
    } catch (err) {
      console.warn("[DailyReadings] Local lookup error:", err);
      return null;
    }
  }

  function drFindLocalReadings(date) {
    return drExtractReadings(drFindLocalDay(date));
  }

  // Mstari wa Leo: the line chosen from the day's readings (used by script.js)
  window.drVerseOfTheDay = function (date) {
    const day = drFindLocalDay(date);
    return (day && day.verse) || null;
  };

  /* ── EVENING VIGILS ───────────────────────────────────────────────── */
  // Five feasts have their own readings for Mass on the evening before.
  // Returns that set when `date` is such an evening, otherwise null.
  function drGetVigil(date) {
    if (typeof LITURGICAL_DATA === "undefined" || typeof LiturgicalEngine === "undefined") return null;
    const anchors = new LiturgicalEngine().getAnchors(date.getFullYear());
    const same    = function (d) { return drStripTime(d).getTime() === drStripTime(date).getTime(); };
    const next    = drAddDays(date, 1);

    let name = { "6-24": "baptist", "6-29": "peter-paul", "8-15": "assumption" }[drWinningFeastKey(next)];
    if (same(drAddDays(anchors.christmas, -1))) name = "christmas";
    if (same(drAddDays(anchors.pentecost, -1))) name = "pentecost";
    // A solemnity of the Lord keeps its own evening Mass
    if ([anchors.pentecost, anchors.holyTrinity, anchors.corpusChristi, anchors.sacredHeart].some(same)) return null;
    return (name && LITURGICAL_DATA.vigils[name]) || null;
  }

  function drIsHolySaturday(date) {
    const easter = new LiturgicalEngine().getAnchors(date.getFullYear()).easter;
    return drStripTime(drAddDays(easter, -1)).getTime() === drStripTime(date).getTime();
  }

  /* ── 9. ENGLISH READINGS (online) ─────────────────────────────────── */
  // Only the date and the language code are sent. The feed refuses dates more
  // than 30 days ahead. It follows the United States calendar.
  const DR_FEED      = "https://feed.evangelizo.org/v2/reader.php";
  const DR_STORE     = "drEnglish:";
  const DR_STORE_MAX = 40;    // days kept on the device
  const DR_TIMEOUT   = 10000;

  function drDateKey(date) {   // local date, never toISOString() (that is UTC)
    return date.getFullYear() + drPad2(date.getMonth() + 1) + drPad2(date.getDate());
  }

  function drReadStored(date) {
    try { return JSON.parse(localStorage.getItem(DR_STORE + drDateKey(date))); }
    catch (e) { return null; }
  }

  function drStore(date, day) {
    try {
      localStorage.setItem(DR_STORE + drDateKey(date), JSON.stringify(day));
      Object.keys(localStorage)
        .filter(function (k) { return k.indexOf(DR_STORE) === 0; })
        .sort()
        .slice(0, -DR_STORE_MAX)
        .forEach(function (k) { localStorage.removeItem(k); });
    } catch (e) { console.warn("[DailyReadings] Could not store:", e); }
  }

  function drParseFeed(xml) {
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    function field(tag) {
      const el = doc.getElementsByTagName(tag)[0];
      return el ? el.textContent.trim() : "";
    }
    const readings = [];
    [["reading_text1", "First Reading"],
     ["reading_text2", "Responsorial Psalm"],
     ["reading_text3", "Second Reading"],
     ["reading_gospel", "Gospel"]].forEach(function (part) {
      const text = field(part[0]);
      if (text) readings.push({
        label: part[1],
        reference: field(part[0] + "_st").replace(/\.$/, ""),
        text: text
      });
    });
    // An error page or an empty day must not be shown or stored as readings
    const complete = field("reading_text1") && field("reading_gospel");
    return complete ? { title: field("litugic_t"), readings: readings } : null;
  }

  async function drFetchEnglish(date) {
    const stored = drReadStored(date);
    if (stored) return stored;
    if (navigator.onLine === false) return null;

    const abort = new AbortController();
    const timer = setTimeout(function () { abort.abort(); }, DR_TIMEOUT);
    try {
      const response = await fetch(
        DR_FEED + "?date=" + drDateKey(date) + "&lang=AM&type=xml",
        { signal: abort.signal });
      if (!response.ok) return null;
      const day = drParseFeed(await response.text());
      if (day) drStore(date, day);
      return day;
    } catch (err) {
      console.warn("[DailyReadings] English download failed:", err);
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  /* ── 10. FEAST NAME HELPER ────────────────────────────────────────── */
  function drGetFeastName(date) {
    if (typeof LiturgicalEngine === "undefined") return "";
    try {
      const eng     = new LiturgicalEngine();
      const anchors = eng.getAnchors(date.getFullYear());
      const fixed   = (typeof LIT_FIXED_DATA !== "undefined") ? LIT_FIXED_DATA[eng.getFixedFeastKey(date)] : null;
      const lang    = localStorage.getItem("language") || "sw";
      // script.js version takes 3 args; app.js version takes 1
      const result  = eng.getPrecedence.length >= 2
        ? eng.getPrecedence(date, anchors, fixed)
        : eng.getPrecedence(date);
      return lang === "sw" ? result.name_sw : result.name_en;
    } catch (e) { return ""; }
  }

  /* ── 12. UI HELPERS ───────────────────────────────────────────────── */
  function drT(sw, en) {
    return (localStorage.getItem("language") || "sw") === "sw" ? sw : en;
  }

  function drFormatDate(date) {
    const lang = localStorage.getItem("language") || "sw";
    return date.toLocaleDateString(lang === "sw" ? "sw-TZ" : "en-GB",
      { weekday:"long", year:"numeric", month:"long", day:"numeric" });
  }

  // On a weekday the great feasts still follow the Sunday year (A, B, C), as on the kanga
  function drGreatFeast(date) {
    const eng = new LiturgicalEngine(), key = drWinningFeastKey(date);
    const day = eng.getPrecedence(date, eng.getAnchors(date.getFullYear()));
    return !!FEAST_SCENES[key] || !!(day && (FEAST_SCENES[day.name_en] || day.name_en === "Christmas"));
  }

  function drSetMeta(date, cycle) {
    if (/^I+$/.test(cycle) && drGreatFeast(date)) {
      cycle = drSundayCycle(drGetLitYear(date, new LiturgicalEngine().getAnchors(date.getFullYear())));
    }
    const feast = drGetFeastName(date);
    const elD   = document.getElementById("drDateDisplay");
    const elF   = document.getElementById("drFeastName");
    const elC   = document.getElementById("drCycleInfo");
    if (elD) elD.textContent = drFormatDate(date);
    if (elF) elF.textContent = feast;
    if (elC) elC.textContent = drT("Mwaka " + cycle, "Year " + cycle);
  }

  function drSetLoading(container) {
    container.innerHTML =
      '<p class="dr-loading"><span class="dr-spinner"></span>' +
      drT("Inapakia masomo ya Misa…","Loading Mass readings…") + "</p>";
  }

  function drSetError(container, msg) {
    container.innerHTML = '<p class="dr-error">' + msg + "</p>";
  }

  function escHtml(s) {
    return String(s)
      .replace(/&/g,"&amp;").replace(/</g,"&lt;")
      .replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  }

  function drRenderReadings(container, arr, notice, source) {
    let html = notice ? '<p class="dr-notice" role="status">' + escHtml(notice) + "</p>" : "";

    if (!arr || arr.length === 0) {
      container.innerHTML = html + '<p class="dr-error">' +
        drT("Masomo hayajapatikana kwa siku hii.",
            "No readings found for this day.") + "</p>";
      return;
    }

    arr.forEach(function (r) {
      html +=
        '<div class="dr-reading-block">' +
          '<div class="dr-reading-label">'  + escHtml(r.label     || "") + "</div>" +
          '<div class="dr-reading-ref">'    + escHtml(r.reference || "") + "</div>" +
          '<div class="dr-reading-text">'   + escHtml(r.text      || "").replace(/\r\n|\r|\n/g,"<br>") + "</div>" +
        "</div>";
    });

    if (source) html += '<p class="dr-source">' + escHtml(source) + "</p>";

    container.innerHTML = html;
  }

  function drFallbackNotice(date) {
    const lastDay = drAddDays(drStripTime(new Date()), 30);
    if (drStripTime(date) > lastDay) {
      return "English readings are not published this far ahead. " +
             "Showing the Swahili readings.";
    }
    return "You are seeing the Swahili readings. " +
           "English readings will appear when you are online.";
  }

  // "Asubuhi | Mkesha", shown only in Swahili on the eve of a feast that has a Vigil
  function drShowSets(vigil) {
    const box = document.getElementById("drSets");
    if (!box) return;
    box.hidden = !vigil;
    box.querySelectorAll(".dr-set").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(btn.dataset.set === drSet));
    });
  }

  /* ── 13. MAIN UPDATE ──────────────────────────────────────────────── */
  async function drUpdate(date) {
    const request = ++drRequest;
    const { sunday, weekday } = drGetCycles(date);
    const cycle     = date.getDay() === 0 ? sunday : weekday;
    const container = document.getElementById("drReadingsContainer");
    if (!container) return;

    if (drSetDay !== drDateKey(date)) {   // a new day opens on its own readings
      drSetDay = drDateKey(date);
      drSet = "day";
    }
    // English shows one set a day, the one its feed sends
    const vigil = localStorage.getItem("language") === "en" ? null : drGetVigil(date);
    drShowSets(vigil);
    drSetMeta(date, cycle);
    drWaiting = false;

    if (vigil && drSet === "vigil") {
      const feast = document.getElementById("drFeastName");
      if (feast) feast.textContent = vigil.title;
      drRenderReadings(container, drExtractReadings(vigil));
      return;
    }

    const holySaturday = drIsHolySaturday(date)
      ? drT("Leo hakuna Misa ya mchana. Haya ni masomo ya Mkesha wa Pasaka, usiku wa leo.",
            "There is no daytime Mass today. These are the readings of the Easter Vigil tonight.")
      : "";
    drSetLoading(container);

    try {
      if (localStorage.getItem("language") === "en") {
        const day = await drFetchEnglish(date);
        if (request !== drRequest) return;   // date or language changed meanwhile
        if (day) {
          // The downloaded day names its own celebration
          const feast = document.getElementById("drFeastName");
          if (feast && day.title) feast.textContent = day.title;
          drRenderReadings(container, day.readings, holySaturday, "Source: evangelizo.org");
        } else {
          drWaiting = true;
          drRenderReadings(container, drFindLocalReadings(date),
            (holySaturday + " " + drFallbackNotice(date)).trim());
        }
      } else {
        drRenderReadings(container, drFindLocalReadings(date), holySaturday);
      }
    } catch (err) {
      console.error("[DailyReadings]", err);
      drSetError(container,
        drT("Kosa la ndani katika kupakia masomo.",
            "Internal error loading readings."));
    }
  }

  /* ── 14. TOGGLE ───────────────────────────────────────────────────── */
  function drToggle() {
    const section = document.getElementById("daily-readings-section");
    const panel   = document.getElementById("drPanel");
    const btn     = document.getElementById("drToggleBtn");
    if (!section || !panel) return;

    drIsOpen = !drIsOpen;
    section.classList.toggle("dr-open", drIsOpen);
    panel.setAttribute("aria-hidden",   String(!drIsOpen));
    btn.setAttribute("aria-expanded",   String(drIsOpen));

    // Lazy-load on first open
    if (drIsOpen && !document.querySelector(".dr-reading-block")) {
      return drUpdate(drCurrentDate);
    }
  }

  async function drOpenFromNotification() {
    const today = new Date();
    const dateChanged = drCurrentDate.getFullYear() !== today.getFullYear()
      || drCurrentDate.getMonth() !== today.getMonth()
      || drCurrentDate.getDate() !== today.getDate();
    drCurrentDate = today;

    const section = document.getElementById("daily-readings-section");
    let loading;
    if (!drIsOpen) {
      if (dateChanged) document.getElementById("drReadingsContainer").innerHTML = "";
      loading = drToggle();
    } else if (dateChanged || !document.querySelector(".dr-reading-block")) {
      loading = drUpdate(drCurrentDate);
    }
    section.scrollIntoView({ block: "start" });
    const place = scrollY;
    await loading;   // the page is long enough only once the readings are in
    if (Math.abs(scrollY - place) < 5) section.scrollIntoView({ block: "start" });
  }

  /* ── 15. INIT ─────────────────────────────────────────────────────── */
  function initDailyReadings() {
    const toggleBtn = document.getElementById("drToggleBtn");
    if (!toggleBtn) return;

    const { sunday, weekday } = drGetCycles(drCurrentDate);
    drSetMeta(drCurrentDate, drCurrentDate.getDay() === 0 ? sunday : weekday);

    toggleBtn.addEventListener("click",   drToggle);
    document.querySelectorAll(".dr-set").forEach(function (btn) {
      btn.addEventListener("click", function () {
        drSet = btn.dataset.set;
        drUpdate(drCurrentDate);
      });
    });

    const prevBtn  = document.getElementById("drPrevBtn");
    const todayBtn = document.getElementById("drTodayBtn");
    const nextBtn  = document.getElementById("drNextBtn");

    prevBtn  && prevBtn.addEventListener("click",  function () { drCurrentDate = drAddDays(drCurrentDate,-1); drUpdate(drCurrentDate); });
    todayBtn && todayBtn.addEventListener("click", function () { drCurrentDate = new Date(); drUpdate(drCurrentDate); });
    nextBtn  && nextBtn.addEventListener("click",  function () { drCurrentDate = drAddDays(drCurrentDate, 1); drUpdate(drCurrentDate); });

    // Language switch — re-label UI
    const langSelect = document.getElementById("languageSelect");
    if (langSelect) {
      langSelect.addEventListener("change", function () {
        const isSw = langSelect.value === "sw";
        const labels = {
          drPrevBtn:  ["\u2190 Jana",  "\u2190 Yesterday"],
          drTodayBtn: ["Leo",         "Today"],
          drNextBtn:  ["Kesho \u2192","Tomorrow \u2192"]
        };
        Object.keys(labels).forEach(function (id) {
          const el = document.getElementById(id);
          if (el) el.textContent = isSw ? labels[id][0] : labels[id][1];
        });
        const titleEl = document.querySelector(".dr-title");
        if (titleEl) titleEl.textContent = isSw
          ? "Masomo ya Misa ya Leo"
          : "Daily Mass Readings";
        const { sunday, weekday } = drGetCycles(drCurrentDate);
        const cycle = drCurrentDate.getDay() === 0 ? sunday : weekday;
        drSetMeta(drCurrentDate, cycle);
        // script.js saves the new language first; then redraw the readings
        setTimeout(function () {
          if (drIsOpen) drUpdate(drCurrentDate);
          else document.getElementById("drReadingsContainer").innerHTML = "";
        }, 0);
      });
    }

    // Back online: swap the Swahili stand-in for the English readings
    window.addEventListener("online", function () {
      if (drIsOpen && drWaiting) drUpdate(drCurrentDate);
    });

    drInitialized = true;
    if (drOpenRequested) {
      drOpenRequested = false;
      drOpenFromNotification();
    }
  }

})();