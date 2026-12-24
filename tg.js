/* Palov v0.50: Telegram-only glue for the best-chefs list. Loaded by index.html only inside a
 * Telegram Mini App (after telegram-web-app.js). The game calls window.PalovTG.* through
 * JavaScriptBridge (scripts/autoload/game.gd tg_call). The list UI itself is tg-top.js. */
/* Rescue for players stuck on 0.50-0.55 (Dec 22: Telegram on a PC still opened 0.53). Those pages are served
 * from their own old service worker, which never asks the site for a newer one, and they have no update
 * check. But they do load this file from the network, so it is the one door in: drop the old worker and its
 * copies, then open the new page. Pages since 0.56 carry PALOV_VERSION and check by themselves. */
(function () {
  if (window.PALOV_VERSION) return;
  var KEY = "palov_rescue";
  try { if (sessionStorage.getItem(KEY)) return; sessionStorage.setItem(KEY, "1"); } catch (e) { if (/[?&]v=/.test(location.search)) return; }
  var none = function () {}, jobs = [];
  if (navigator.serviceWorker) jobs.push(navigator.serviceWorker.getRegistrations().then(function (rs) {
    return Promise.all(rs.map(function (r) { return r.unregister(); }));
  }).catch(none));
  if (window.caches) jobs.push(caches.keys().then(function (ks) {
    return Promise.all(ks.map(function (k) { return caches.delete(k); }));
  }).catch(none));
  Promise.all(jobs).then(function () {
    location.replace(location.pathname + "?v=" + Date.now() + location.hash);
  });
})();
(function () {
  var API = "https://palov-top.testoviy02202000.workers.dev";   // Cloudflare Worker (server/worker.js)
  // Never put a group id in a link the player sends on: the friend may open it in another group,
  // and that group's list would then be tied to the first one.
  var BOT_LINK = "https://t.me/PalovUzBot/play?startapp=g";
  var tg = window.Telegram && Telegram.WebApp;
  if (!tg || !tg.initData) return;

  function post(path, body) {
    body.initData = tg.initData;
    return fetch(API + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { if (!r.ok && r.status !== 401) throw new Error("http " + r.status); return r.json(); });
  }
  function haptic(kind) {
    try {
      if (kind === "success") tg.HapticFeedback.notificationOccurred("success");
      else tg.HapticFeedback.selectionChanged();
    } catch (e) {}
  }
  function shareLink(text, url) {
    var u = "https://t.me/share/url?url=" + encodeURIComponent(url) + "&text=" + encodeURIComponent(text);
    try { tg.openTelegramLink(u); } catch (e) { window.open(u, "_blank"); }
  }
  var uiLoading = null;
  function loadUI() {
    if (window.PalovTop) return Promise.resolve();
    if (!uiLoading) uiLoading = new Promise(function (ok, bad) {
      var s = document.createElement("script");
      s.src = "tg-top.js?v=55"; s.onload = ok; s.onerror = bad;
      document.head.appendChild(s);
    });
    return uiLoading;
  }

  // v0.59: a small note over the game (no dialog, it goes away by itself).
  // Several notes wait for each other.
  var notes = [];
  function note(text) { if (notes.push(text) === 1) nextNote(); }
  function nextNote() {
    var text = notes[0], d = document.createElement("div");
    d.textContent = text;
    d.style.cssText = "position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:99999;max-width:86vw;" +
      "box-sizing:border-box;padding:12px 18px;border-radius:14px;background:#2a1a10;color:#fff4dc;border:1px solid #b8862f;" +
      "font:600 15px/1.35 system-ui,sans-serif;text-align:center;pointer-events:none";
    document.body.appendChild(d);
    setTimeout(function () { d.remove(); notes.shift(); if (notes.length) nextNote(); }, 5000);
  }

  // "Beat my osh": the share link carries the dish and the score, nothing about who sent it.
  var user = (tg.initDataUnsafe && tg.initDataUnsafe.user) || {};
  var DISH = { toy_osh: "Toshkent to‘y oshi", samarqand_osh: "Samarqand oshi", qozon_kabob: "Qozon kabob", yilik_shorva: "Yilik sho‘rva" };
  var rival = /^b_([a-z_]+)_(\d{1,3})$/.exec((tg.initDataUnsafe && tg.initDataUnsafe.start_param) || "");
  rival = rival && DISH[rival[1]] && +rival[2] <= 100 ? { dish: rival[1], score: +rival[2] } : null;
  function greetRival() {
    if (rival) note("Do‘stingiz natijasi: " + DISH[rival.dish] + ", " + rival.score + "%. Oshpaz rejimida yengib ko‘ring!");
  }
  function versusRival(dish, score) {
    if (!rival || rival.dish !== dish) return;
    note(score > rival.score ? "Do‘stingizni yengdingiz! Siz " + score + "%, do‘stingiz " + rival.score + "%."
      : score === rival.score ? "Do‘stingiz bilan teng: " + score + "%."
      : "Siz " + score + "%, do‘stingiz " + rival.score + "%. Yana urinib ko‘ring!");
  }

  // v0.59: a result is kept on the phone until the server has it. It used to vanish without a word
  // when the connection dropped at the wrong moment.
  var KEY = "palov_unsent", MIN_PLAY_S = 180, sending = false, retries = 0, mem = null;
  function me() { var u = tg.initDataUnsafe && tg.initDataUnsafe.user; return u ? u.id : 0; }
  function unsent() {
    if (mem) return mem;   // storage is blocked on this phone: keep them at least while the game is open
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; }
  }
  function keep(list) {
    list = list.slice(-20);
    try { localStorage.setItem(KEY, JSON.stringify(list)); mem = null; } catch (e) { mem = list; }
  }
  function drop(id) { keep(unsent().filter(function (r) { return r.id !== id; })); }
  // Returns the rows still waiting for this Telegram user.
  function mine() { return unsent().filter(function (r) { return r.uid === me(); }); }
  function flush(tell) {
    if (sending) return;
    var r = mine()[0];
    if (!r) { retries = 0; return; }
    sending = true;
    fetch(API + "/submit", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dish: r.dish, score: r.score, play_s: r.play_s, initData: tg.initData }) })
      .then(function (res) {
        if (res.status === 400) { drop(r.id); return true; }   // the server will never take this one
        if (!res.ok) throw new Error("http " + res.status);
        drop(r.id); haptic("success");
        res.json().then(function (a) {   // New Year contest place; the owner sees the username only for the prize
          if (a.ny) note("Yangi yil bellashuvida " + a.ny + "-o‘rindasiz. " + (user.username ? "Sovrin uchun username’ingizni faqat tashkilotchi ko‘radi."
            : "Sovrin olish uchun Telegram’da username qo‘ying."));
        }).catch(function () {});
        if (r.late) note("Natijangiz ro‘yxatga yuborildi: " + r.score + "%");
        return true;
      })
      .then(function () { sending = false; retries = 0; flush(false); })
      .catch(function () {
        sending = false;
        keep(unsent().map(function (x) { if (x.id === r.id) x.late = true; return x; }));
        if (tell) note("Natija hali yuborilmadi. Internet qaytganda o‘zi yuboriladi.");
        if (retries < 5) setTimeout(function () { flush(false); }, 4000 * Math.pow(2, retries++));
      });
  }
  window.addEventListener("online", function () { retries = 0; flush(false); });

  // v0.64: numbers for the owner's /stat page (server/worker.js "/ev"): opened, menu, dish, last step, finished.
  // Nothing waits for it and nothing is shown if the server is silent. Each message holds the whole visit.
  var COOK = "palov_cook", AWAY_MS = 30 * 60000;
  function rid() { return (Date.now().toString(36) + Math.random().toString(36).slice(2) + "00000000").slice(0, 16); }
  var L = window.PalovLoad || {}, visit = { s: rid(), m: 0, f: 0 }, cook = null;
  var due = 0, again = 0, hiddenAt = 0;
  function device() {
    var p = String(tg.platform || ""), ua = navigator.userAgent;
    if (p === "ios" || /iPhone|iPad/.test(ua)) return "ios";
    return /^android/.test(p) || /Android/.test(ua) ? "android" : "pc";
  }
  function count() {
    clearTimeout(due); due = 0;
    try {
      fetch(API + "/ev", { method: "POST", keepalive: true, priority: "low", body: JSON.stringify({   // plain text: no extra CORS question
        initData: tg.initData, s: visit.s, d: device(), v: window.PALOV_VERSION, m: visit.m, f: visit.f, c: cook }) })
        .then(function (r) { if (r.ok) again = 0; else if (r.status >= 500) throw 0; })
        .catch(function () { if (!due && again < 3) due = setTimeout(count, 15000 * ++again); });
    } catch (e) {}
  }
  function soon() { if (!due) due = setTimeout(count, 20000); }
  function sawMenu() {
    if (visit.m) return false;
    var t = L.times || {};
    visit.m = t.menu && !t.away ? t.menu : -1;   // -1 = seen, but the time is not known
    greetRival();
    visit.f = t.came > 1e6 ? 1 : 0;              // the files came from the internet, not from the phone's own store
    return true;
  }
  L.heard = function (name) { if (name === "main_menu" && sawMenu()) count(); };
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { hiddenAt = Date.now(); if (due) count(); return; }
    if (hiddenAt && Date.now() - hiddenAt > AWAY_MS) { visit = { s: rid(), m: visit.m ? -1 : 0, f: 0 }; count(); }   // Telegram keeps the game open for days
  });
  if (L.times && L.times.menu !== undefined) sawMenu();
  count();

  window.PalovAPI = {
    top: function (dish, board, period) { return post("/top", { dish: dish, board: board, period: period || "week" }); },
    invite: function () { haptic("light"); shareLink("Palov: kim eng mazali osh pishiradi? Meni yengib ko‘r!", BOT_LINK); },
    haptic: haptic,
    hasUser: !!user.username,
  };
  window.PalovTG = {
    inTG: function () { return true; },
    submit: function (dish, score, playS) {
      versusRival(dish, score);
      if (!(playS >= MIN_PLAY_S)) { note("Ro‘yxatga faqat 3 daqiqadan uzoq pishirilgan taom kiradi."); return; }
      var r = { id: Date.now() + "_" + Math.random(), uid: me(), dish: dish, score: score, play_s: playS };
      var list = unsent(); list.push(r); keep(list);
      retries = 0;
      flush(true);
    },
    show: function (dish) {
      loadUI().then(function () { window.PalovTop.show(dish || "toy_osh", "week"); }).catch(function () {});
    },
    // A dish begins (resumed = "Davom etish": still the same cook), its step, its result screen.
    cook: function (dish, chef, resumed) {
      var old = null;
      if (resumed) try { old = JSON.parse(localStorage.getItem(COOK)); } catch (e) {}
      cook = old && old.dish === dish && old.chef === chef ? old : { i: rid(), dish: dish, chef: chef, step: "" };
      try { localStorage.setItem(COOK, JSON.stringify(cook)); } catch (e) {}
    },
    step: function (id) {
      if (!cook || cook.step === id) return;
      var first = !cook.step;
      cook.step = id;
      if (first) count(); else soon();
    },
    done: function () { if (cook && !cook.done) { cook.done = 1; count(); } },
    // The bot link opens the game right inside Telegram; the site link threw the friend out to a browser.
    share: function (text) {
      var m = /(\d{1,3})%/.exec(text), dish = cook && DISH[cook.dish] ? cook.dish : "";
      if (!m || !dish) { shareLink(text, BOT_LINK); return; }
      shareLink(text.replace("Sen ham uddalaysanmi?", "Meni yengib ko‘r!"), BOT_LINK.replace(/=g$/, "=b_" + dish + "_" + m[1]));
    },
  };
  flush(false);   // results left over from last time
})();
