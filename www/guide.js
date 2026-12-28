// A short guide to the app. Loaded only when it is needed: after the first setup, and
// from the settings. The icons are copied from the page itself.
(function () {
  const NAV = id => `.main-nav [data-category-id="${id}"] svg`;
  const PAGES = [
    { sw: "Menyu iko chini", en: "The menu is at the bottom",
      list: [
        [NAV("readings"), "Masomo", "masomo ya Misa", "Readings", "Mass readings"],
        [NAV("Basic Prayers"), "Sala", "sala muhimu na maalumu", "Prayers", "basic and special prayers"],
        [NAV("Saints"), "Watakatifu", "sala na novena", "Saints", "prayers and novenas"],
        [NAV("Rosary"), "Rozari", "rozari na litania", "Rosary", "rosary and litanies"]] },
    { icon: NAV("readings"), sw: "Masomo ya Misa", en: "Mass readings",
      text: ["Gusa Masomo kwenye menyu iliyo chini. Vitufe vya juu vinakupeleka kwenye somo unalotaka, na vya chini ni Jana na Kesho.",
             "Tap Readings in the menu at the bottom. The buttons at the top take you to a reading, and those at the bottom are Yesterday and Tomorrow."] },
    { icon: "#shareVerse svg", sw: "Mstari wa leo", en: "Verse of the day",
      text: ["Bonyeza mstari na ushikilie ili kuushiriki kama picha, au gusa alama hii. Gusa jina la siku lililo juu ya mstari kusoma habari zake.",
             "Press the verse and hold it to share it as a picture, or tap this sign. Tap the name of the day above the verse to read about it."] },
    { icon: "#settingsBtn svg", sw: "Mipangilio", en: "Settings",
      text: ["Gusa alama hii juu kulia kubadilisha ukubwa wa maandishi, lugha, rangi na vikumbusho. Mwongozo huu pia uko hapo.",
             "Tap this sign at the top right to change the text size, the language, the colours and the reminders. This guide is there too."],
      contact: true }
  ];
  const make = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  };
  const icon = selector => document.querySelector(selector).cloneNode(true);

  window.showGuide = function (firstTime) {
    window.closeGuide();
    const sw = localStorage.getItem("language") !== "en", say = (a, b) => sw ? a : b;
    const box = make("div", "modal show"), card = make("div", "modal-content"), body = make("div", "guide-body");
    const foot = make("div", "guide-foot"), skip = make("button", "guide-skip", say("Ruka", "Skip")), next = make("button", "guide-next");
    box.id = "guide";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-labelledby", "guideTitle");
    foot.append(skip, next);
    card.append(body, foot);
    box.append(card);
    document.body.append(box);

    let at = 0;
    const show = () => {
      const page = PAGES[at], last = at === PAGES.length - 1;
      body.textContent = "";
      body.scrollTop = 0;
      body.append(make("p", "guide-count", `${at + 1} / ${PAGES.length}`));
      if (page.icon) { const sign = make("div", "guide-icon"); sign.append(icon(page.icon)); body.append(sign); }
      const title = make("h2", "", say(page.sw, page.en));
      title.id = "guideTitle";
      title.tabIndex = -1;
      body.append(title);
      if (page.text) body.append(make("p", "", say(page.text[0], page.text[1])));
      if (page.list) page.list.forEach(row => {
        const line = make("p", "guide-row"), words = make("span");
        words.append(make("b", "", say(row[1], row[3])), ": " + say(row[2], row[4]));
        line.append(icon(row[0]), words);
        body.append(line);
      });
      if (page.contact && firstTime) {   // only in the first setup, never for existing users
        const contact = document.querySelector(".release-notes-contact").cloneNode(true);
        contact.querySelectorAll("[id]").forEach(el => el.removeAttribute("id"));
        contact.removeAttribute("aria-labelledby");
        body.append(contact);
      }
      skip.hidden = last;
      next.textContent = last ? say("Sawa", "OK") : say("Endelea", "Continue");
      title.focus({ preventScroll: true });
    };
    next.onclick = () => { if (++at < PAGES.length) show(); else window.closeGuide(); };
    skip.onclick = window.closeGuide;
    show();
  };

  window.closeGuide = function () {
    const box = document.getElementById("guide");
    if (box) box.remove();
  };
})();
