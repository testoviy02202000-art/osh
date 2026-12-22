/* v0.57: only on the private test page (tools/make_test_site.py), never on the live site.
 * Keeps the test build's saves apart from the live game and shows a small meter:
 * is sound really leaving the game, and the longest freeze after each touch. */
(function () {
  try {
    var open = indexedDB.open.bind(indexedDB);
    indexedDB.open = function (n, v) { return v === undefined ? open("palovtest_" + n) : open("palovtest_" + n, v); };
  } catch (e) {}

  var an = null, ctx = null, connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (d) {
    if (d instanceof AudioDestinationNode && d.context instanceof (window.BaseAudioContext || Object)) {
      if (ctx !== d.context) { ctx = d.context; an = ctx.createAnalyser(); an.fftSize = 1024; }
      try { connect.call(this, an); } catch (e) {}
    }
    return connect.apply(this, arguments);
  };

  var last = 0, sinceTap = 0, taps = 0, heard = 0;
  function tick(t) {
    if (last && !document.hidden) sinceTap = Math.max(sinceTap, t - last);
    last = document.hidden ? 0 : t;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  window.addEventListener("pointerdown", function () { taps++; sinceTap = 0; }, { capture: true, passive: true });
  window.addEventListener("load", function () {
    var el = document.createElement("div");
    el.style.cssText = "position:fixed;left:50%;bottom:2px;transform:translateX(-50%);z-index:9999;pointer-events:none;" +
      "background:rgba(0,0,0,.65);color:#ffd88a;font:600 11px system-ui,sans-serif;padding:3px 8px;border-radius:8px;white-space:nowrap";
    document.body.appendChild(el);
    setInterval(function () {
      var lv = 0;
      if (an) { var f = new Float32Array(an.fftSize); an.getFloatTimeDomainData(f); for (var i = 0; i < f.length; i++) lv = Math.max(lv, Math.abs(f[i])); }
      if (lv > 0.002 && ctx.state === "running") heard = Date.now();
      var snd = !ctx ? "yo‘q" : ctx.state !== "running" ? "kutmoqda (ekranga bosing)" : Date.now() - heard < 3000 ? "BOR" : "jim";
      el.textContent = "TEST 0.58 · Ovoz: " + snd + " · Qotish: " + Math.round(sinceTap) + " ms";
    }, 250);
  });
})();
