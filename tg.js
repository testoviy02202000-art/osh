/* Palov v0.50: Telegram-only glue for the best-chefs list. Loaded by index.html only inside a
 * Telegram Mini App (after telegram-web-app.js). The game calls window.PalovTG.* through
 * JavaScriptBridge (scripts/autoload/game.gd tg_call). The list UI itself is tg-top.js. */
(function () {
  var API = "https://palov-top.testoviy02202000.workers.dev";   // Cloudflare Worker (server/worker.js)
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
      s.src = "tg-top.js?v=54"; s.onload = ok; s.onerror = bad;
      document.head.appendChild(s);
    });
    return uiLoading;
  }

  function inviteLink() {
    var sp = tg.initDataUnsafe && tg.initDataUnsafe.start_param;
    if (sp && /^g_-\d+$/.test(sp)) return "https://t.me/PalovUzBot/play?startapp=" + sp;
    return BOT_LINK;
  }

  window.PalovAPI = {
    top: function (dish, board, period) { return post("/top", { dish: dish, board: board, period: period || "week" }); },
    invite: function () { haptic("light"); shareLink("Palov: kim eng mazali osh pishiradi? Meni yengib ko‘r!", inviteLink()); },
    haptic: haptic,
  };
  window.PalovTG = {
    inTG: function () { return true; },
    submit: function (dish, score, playS) {
      post("/submit", { dish: dish, score: score, play_s: playS })
        .then(function (r) { if (r && r.ok) haptic("success"); })
        .catch(function () {});
    },
    show: function (dish) {
      loadUI().then(function () { window.PalovTop.show(dish || "toy_osh", "week"); }).catch(function () {});
    },
    share: function (text, link) { shareLink(text, link); },
  };
})();
