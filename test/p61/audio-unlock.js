/* Palov v0.54: reliable Web Audio unlock & recovery for Android/iOS Telegram WebViews.
 * Must load inside <head> BEFORE Godot's index.js creates its AudioContext. */
(function () {
  if (window.PalovAudio) return;
  var OrigAC = window.AudioContext || window.webkitAudioContext;
  if (!OrigAC) return;

  var ctxs = [];
  var dirty = true;
  var silentAudioPlayed = false;
  // Tiny 0.01s silent PCM WAV (8-bit mono 8kHz) to unlock iOS WKWebView playback audio session.
  var SILENT_WAV = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

  function track(ctx) {
    if (!ctx || ctxs.indexOf(ctx) >= 0) return ctx;
    ctxs.push(ctx);
    try {
      ctx.addEventListener("statechange", function () {
        if (ctx.state === "running") {
          api.gen += 1;
          dirty = false;
        } else if (ctx.state === "suspended" || ctx.state === "interrupted") {
          dirty = true;
        }
      });
    } catch (e) {}
    return ctx;
  }

  function WrappedAC() {
    var args = Array.prototype.slice.call(arguments);
    var ctx;
    if (args.length === 0) ctx = new OrigAC();
    else if (args.length === 1) ctx = new OrigAC(args[0]);
    else ctx = new (Function.prototype.bind.apply(OrigAC, [null].concat(args)))();
    return track(ctx);
  }
  WrappedAC.prototype = OrigAC.prototype;
  try { Object.setPrototypeOf(WrappedAC, OrigAC); } catch (e) {}
  window.AudioContext = WrappedAC;
  if (window.webkitAudioContext) window.webkitAudioContext = WrappedAC;

  function playSilentElement() {
    if (silentAudioPlayed) return;
    silentAudioPlayed = true;
    try {
      if (navigator.audioSession && navigator.audioSession.type !== "playback") {
        navigator.audioSession.type = "playback";
      }
    } catch (e) {}
    try {
      var a = document.createElement("audio");
      a.setAttribute("playsinline", "");
      a.setAttribute("webkit-playsinline", "");
      a.src = SILENT_WAV;
      a.volume = 0.01;
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }

  function resumeAll(withSilentBuffer) {
    var anyPending = false;
    for (var i = 0; i < ctxs.length; i++) {
      var c = ctxs[i];
      try {
        if (c.state !== "running") {
          anyPending = true;
          if (c.resume) {
            var pr = c.resume();
            if (pr && pr.catch) pr.catch(function () {});
          }
          if (withSilentBuffer) {
            var buf = c.createBuffer(1, 1, 22050);
            var src = c.createBufferSource();
            src.buffer = buf;
            src.connect(c.destination);
            src.start(0);
          }
        }
      } catch (e) {}
    }
    if (!anyPending && ctxs.length > 0) dirty = false;
  }

  function unlock() {
    playSilentElement();
    if (!dirty && api.isRunning()) return;
    resumeAll(true);
  }

  function onWake() {
    dirty = true;
    resumeAll(false);
  }

  var api = {
    gen: 0,
    unlock: unlock,
    state: function () {
      if (!ctxs.length) return "none";
      return ctxs[ctxs.length - 1].state || "unknown";
    },
    isRunning: function () {
      if (!ctxs.length) return false;
      for (var i = 0; i < ctxs.length; i++) {
        if (ctxs[i].state === "running") return true;
      }
      return false;
    },
  };
  window.PalovAudio = api;

  var evs = ["touchstart", "touchend", "pointerdown", "pointerup", "click", "keydown"];
  for (var i = 0; i < evs.length; i++) {
    window.addEventListener(evs[i], unlock, { capture: true, passive: true });
  }
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) onWake();
    else dirty = true;
  });
  window.addEventListener("pageshow", onWake);
  window.addEventListener("focus", onWake);

  // Also wake when Telegram Mini App becomes active again.
  function hookTG() {
    try {
      var twa = window.Telegram && window.Telegram.WebApp;
      if (twa && typeof twa.onEvent === "function") {
        twa.onEvent("activated", onWake);
        return true;
      }
    } catch (e) {}
    return false;
  }
  if (!hookTG()) {
    window.addEventListener("load", hookTG, { once: true });
  }
})();
