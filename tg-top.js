// tg-top.js — "Palov" Telegram Mini App leaderboard overlay (v0.50; designed by Gemini Neon, wired by Claude)
// Needs window.PalovAPI from tg.js. Exposes window.PalovTop.show(dish, board) / hide().
(function () {
  'use strict';

  const DISHES = [
    ['toy_osh', 'Toshkent to\u2018y oshi'],
    ['samarqand_osh', 'Samarqand oshi'],
    ['qozon_kabob', 'Qozon kabob'],
    ['yilik_shorva', 'Yilik sho\u2018rva']
  ];
  const BOARDS = [
    ['week', 'Bu hafta'],
    ['all', 'Barcha vaqt'],
    ['ny', 'Yangi yil'],
    ['group', 'Guruh']
  ];
  // New Year contest (server/worker.js NY): the tab stays a week longer to show the winners.
  const NY_END = Date.parse('2027-01-01T00:00:00+05:00');
  const nyOn = () => Date.now() < NY_END;
  const nyShown = () => Date.now() < NY_END + 7 * 86400000;
  const AVATAR_COLORS = ['#8f3a2e', '#9c6224', '#2c6e68', '#5c4b7a', '#7a3b52', '#3d6b47', '#8a4f38', '#2e5d78'];
  const CACHE_TTL = 30000;
  const ORNAMENT_SVG =
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='8' viewBox='0 0 24 8'%3E%3Cpath d='M0 4h6l3-3 3 3-3 3-3-3M12 4h6l3-3 3 3-3 3-3-3' fill='none' stroke='%23d9982c' stroke-opacity='.55' stroke-width='1'/%3E%3Ccircle cx='9' cy='4' r='1.1' fill='%233ea89c'/%3E%3Ccircle cx='21' cy='4' r='1.1' fill='%23a3232b'/%3E%3C/svg%3E\")";

  const CSS = `
#pt-ov{position:fixed;inset:0;z-index:9999;display:none;justify-content:center;background:#120d0a;color:#f8f1e4;font-family:-apple-system,Roboto,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased;touch-action:manipulation;overscroll-behavior:contain;user-select:none}
#pt-ov.open{display:flex}
#pt-ov *{box-sizing:border-box}
.pt-shell{width:100%;max-width:480px;height:100%;display:flex;flex-direction:column;background:#120d0a;opacity:0;transform:translateY(10px)}
#pt-ov.open .pt-shell{animation:ptIn 180ms ease-out forwards}
@keyframes ptIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes ptRow{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.pt-hd{display:flex;align-items:center;justify-content:space-between;padding:calc(max(env(safe-area-inset-top,0px),var(--tg-content-safe-area-inset-top,0px)) + 8px) 12px 10px 16px}
.pt-t{margin:0;font-size:20px;font-weight:700;letter-spacing:-.2px;color:#f8f1e4;line-height:1.2}
.pt-sub{margin:2px 0 0;font-size:12px;color:#b9a58c}
.pt-x{width:44px;height:44px;border:1px solid #3a2a1e;border-radius:12px;background:#211812;color:#f8f1e4;font-size:20px;line-height:1;display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0}
.pt-x:active{transform:scale(.94);background:#2c2018}
.pt-orn{height:8px;margin:0 16px 10px;background-image:${ORNAMENT_SVG};background-repeat:repeat-x;background-position:center;opacity:.9}
.pt-ny{display:block;width:calc(100% - 32px);margin:-2px 16px 10px;padding:0;border:0;background:none;color:#b9a58c;font:inherit;font-size:12px;line-height:1.45;text-align:left}
button.pt-ny{cursor:pointer;min-height:28px}
.pt-ny.hid,.pt-chips.hid{display:none}
.pt-tabs{display:flex;gap:6px;margin:0 16px 10px;padding:3px;background:#211812;border:1px solid #3a2a1e;border-radius:12px}
.pt-tab{flex:1;height:34px;padding:0;white-space:nowrap;border:0;border-radius:9px;background:transparent;color:#b9a58c;font-size:13px;font-weight:600;cursor:pointer;transition:opacity 120ms}
.pt-tab.on{background:#d9982c;color:#120d0a}
.pt-tab.hid{display:none}
.pt-subtabs{display:flex;gap:6px;margin:-4px 16px 10px;padding:3px;background:#1a130e;border:1px solid #3a2a1e;border-radius:10px}
.pt-subtabs.hid{display:none}
.pt-subtab{flex:1;height:28px;border:0;border-radius:7px;background:transparent;color:#b9a58c;font-size:12px;font-weight:600;cursor:pointer;transition:opacity 120ms}
.pt-subtab.on{background:#d9982c;color:#120d0a}
.pt-chips{display:flex;gap:8px;padding:0 16px 12px;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}
.pt-chips::-webkit-scrollbar{display:none}
.pt-chip{flex:0 0 auto;padding:7px 13px;border-radius:999px;border:1px solid #3a2a1e;background:#211812;color:#b9a58c;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap}
.pt-chip.on{border-color:#d9982c;background:rgba(217,152,44,.16);color:#f8f1e4}
.pt-body{flex:1;overflow-y:auto;padding:2px 16px 16px;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
.pt-msg{text-align:center;padding:48px 20px;color:#b9a58c;font-size:14px;line-height:1.45}
.pt-err{color:#f8f1e4}
.pt-retry{margin-top:14px;padding:10px 22px;border:1px solid #a3232b;border-radius:10px;background:#a3232b;color:#f8f1e4;font-size:14px;font-weight:600;cursor:pointer}
.pt-pod{display:grid;grid-template-columns:1fr 1.16fr 1fr;gap:8px;align-items:end;margin:6px 0 14px}
.pt-pcard{position:relative;display:flex;flex-direction:column;align-items:center;padding:12px 6px 10px;background:#211812;border:1px solid #3a2a1e;border-radius:14px;text-align:center;min-width:0}
.pt-pcard.r1{padding:16px 8px 12px;border-color:#e7b84a;background:linear-gradient(180deg,#2a1f16 0%,#211812 100%)}
.pt-pcard.r2{border-color:rgba(201,206,214,.45)}
.pt-pcard.r3{border-color:rgba(199,131,74,.45)}
.pt-pcard.me{border-color:#3ea89c;box-shadow:inset 0 0 14px rgba(62,168,156,.22)}
.pt-crown{font-size:16px;line-height:1;margin-bottom:4px}
.pt-av{position:relative;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;font-weight:700;color:#f8f1e4;flex-shrink:0}
.pt-av img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.pt-p1 .pt-av{width:62px;height:62px;font-size:22px;border:2px solid #e7b84a}
.pt-p2 .pt-av{width:48px;height:48px;font-size:18px;border:2px solid #c9ced6}
.pt-p3 .pt-av{width:48px;height:48px;font-size:18px;border:2px solid #c7834a}
.pt-badge{margin-top:-10px;z-index:1;padding:1px 7px;border-radius:999px;font-size:11px;font-weight:800;color:#120d0a;font-variant-numeric:tabular-nums}
.pt-p1 .pt-badge{background:#e7b84a}
.pt-p2 .pt-badge{background:#c9ced6}
.pt-p3 .pt-badge{background:#c7834a}
.pt-pname{width:100%;margin-top:6px;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#f8f1e4}
.pt-pscore{margin-top:4px;font-size:19px;font-weight:800;color:#d9982c;font-variant-numeric:tabular-nums;line-height:1.1}
.pt-p1 .pt-pscore{font-size:22px;color:#e7b84a}
.pt-ptime{margin-top:2px;font-size:11px;color:#b9a58c;font-variant-numeric:tabular-nums}
.pt-list{display:flex;flex-direction:column;gap:7px}
.pt-row{display:flex;align-items:center;gap:10px;padding:9px 12px;background:#211812;border:1px solid #3a2a1e;border-radius:12px;min-width:0}
.pt-row.anim{animation:ptRow 180ms ease-out both}
.pt-row.me{border-left:3px solid #3ea89c;background:#1c2421;box-shadow:inset 0 0 12px rgba(62,168,156,.16)}
.pt-rk{width:28px;font-size:13px;font-weight:700;color:#b9a58c;text-align:center;flex-shrink:0;font-variant-numeric:tabular-nums}
.pt-row .pt-av{width:36px;height:36px;font-size:14px;border:1px solid #3a2a1e}
.pt-info{flex:1;min-width:0}
.pt-name{font-size:14px;font-weight:600;color:#f8f1e4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pt-time{font-size:11px;color:#b9a58c;margin-top:1px;font-variant-numeric:tabular-nums}
.pt-sc{font-size:16px;font-weight:800;color:#f8f1e4;font-variant-numeric:tabular-nums;flex-shrink:0}
.pt-row.me .pt-sc{color:#3ea89c}
.pt-ft{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 16px calc(max(env(safe-area-inset-bottom,0px),var(--tg-content-safe-area-inset-bottom,0px)) + 8px);background:#211812;border-top:1px solid #3a2a1e}
.pt-me{flex:1;min-width:0;font-size:13px;font-weight:600;color:#f8f1e4;line-height:1.3;font-variant-numeric:tabular-nums}
.pt-me.dim{color:#b9a58c;font-weight:500}
.pt-inv{flex-shrink:0;padding:10px 14px;border:0;border-radius:10px;background:#d9982c;color:#120d0a;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap}
.pt-inv:active{transform:scale(.96);opacity:.9}
`;

  const state = {
    open: false,
    dish: 'toy_osh',
    board: 'week',
    groupPeriod: 'week',
    groupAvailable: false,
    reqId: 0,
    cache: Object.create(null)
  };

  let el = null; // DOM refs created lazily on first show()

  const api = () => window.PalovAPI || {};
  const haptic = (k) => { try { api().haptic && api().haptic(k); } catch (_) {} };

  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    const p = (n) => (n < 10 ? '0' + n : '' + n);
    return h > 0 ? `${h}:${p(m)}:${p(r)}` : `${m}:${p(r)}`;
  }

  function fmtScore(v) {
    return Math.round(Number(v) || 0) + '%';
  }

  function colorFor(name) {
    let h = 0;
    const s = String(name || '');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
  }

  function makeEl(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function makeAvatar(name, photo) {
    const label = (String(name || '?').trim().charAt(0) || '?').toUpperCase();
    const wrap = makeEl('div', 'pt-av', label);
    wrap.style.backgroundColor = colorFor(name);
    if (photo && /^(https?:|data:image\/)/i.test(photo)) {
      const img = document.createElement('img');
      img.loading = 'lazy';
      img.decoding = 'async';
      img.alt = '';
      img.src = photo;
      img.onerror = () => img.remove();
      wrap.appendChild(img);
    }
    return wrap;
  }

  function mount() {
    if (el) return;
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    const ov = makeEl('div');
    ov.id = 'pt-ov';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    // Block pointer/touch propagation to WebGL canvas underneath
    ['pointerdown', 'touchstart', 'mousedown', 'wheel'].forEach((ev) =>
      ov.addEventListener(ev, (e) => e.stopPropagation(), { passive: true })
    );

    const shell = makeEl('div', 'pt-shell');

    // Header
    const hd = makeEl('div', 'pt-hd');
    const titles = makeEl('div');
    titles.appendChild(makeEl('h2', 'pt-t', 'Eng yaxshi oshpazlar'));
    titles.appendChild(makeEl('p', 'pt-sub', 'Oshpaz rejimi natijalari'));
    const closeBtn = makeEl('button', 'pt-x', '\u00d7');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Yopish');
    closeBtn.onclick = () => PalovTop.hide();
    hd.append(titles, closeBtn);

    // Uzbek ornament divider
    const orn = makeEl('div', 'pt-orn');

    // Board tabs
    const tabsWrap = makeEl('div', 'pt-tabs');
    const tabBtns = {};
    BOARDS.forEach(([id, label]) => {
      const b = makeEl('button', 'pt-tab' + (id === 'group' ? ' hid' : ''), label);
      b.type = 'button';
      b.onclick = () => {
        if (state.board === id) return;
        haptic('light');
        state.board = id;
        syncControls();
        load();
      };
      tabBtns[id] = b;
      tabsWrap.appendChild(b);
    });

    // Group period switch ("Bu hafta" / "Barcha vaqt") — visible only on Group tab
    const subTabsWrap = makeEl('div', 'pt-subtabs hid');
    const subTabBtns = {};
    [['week', 'Bu hafta'], ['all', 'Barcha vaqt']].forEach(([id, label]) => {
      const b = makeEl('button', 'pt-subtab', label);
      b.type = 'button';
      b.onclick = () => {
        if (state.groupPeriod === id) return;
        haptic('light');
        state.groupPeriod = id;
        syncControls();
        load();
      };
      subTabBtns[id] = b;
      subTabsWrap.appendChild(b);
    });

    // Dish chips
    const chipsWrap = makeEl('div', 'pt-chips');
    const chipBtns = {};
    DISHES.forEach(([id, label]) => {
      const b = makeEl('button', 'pt-chip', label);
      b.type = 'button';
      b.onclick = () => {
        if (state.dish === id) return;
        haptic('light');
        state.dish = id;
        syncControls();
        load();
      };
      chipBtns[id] = b;
      chipsWrap.appendChild(b);
    });

    // One small line about the contest: a link on the other tabs, the rules on its own tab
    const nyLink = makeEl('button', 'pt-ny hid', '\ud83c\udf84 Yangi yil bellashuvi: top 3 ga Telegram Premium \u203a');
    nyLink.type = 'button';
    nyLink.onclick = () => tabBtns.ny.onclick();
    const nyRules = makeEl('div', 'pt-ny hid');

    // Scrollable leaderboard body
    const body = makeEl('div', 'pt-body');

    // Sticky bottom bar
    const ft = makeEl('div', 'pt-ft');
    const meBar = makeEl('div', 'pt-me dim', 'Oshpaz rejimida pishiring va ro\u2018yxatga kiring');
    const invBtn = makeEl('button', 'pt-inv', 'Do\u2018stlarni chaqirish');
    invBtn.type = 'button';
    invBtn.onclick = () => {
      haptic('light');
      try { api().invite && api().invite(); } catch (_) {}
    };
    ft.append(meBar, invBtn);

    shell.append(hd, orn, tabsWrap, subTabsWrap, nyLink, nyRules, chipsWrap, body, ft);
    ov.appendChild(shell);
    document.body.appendChild(ov);

    window.addEventListener('keydown', (e) => {
      if (state.open && e.key === 'Escape') PalovTop.hide();
    });

    el = { ov, tabBtns, subTabsWrap, subTabBtns, chipsWrap, chipBtns, nyLink, nyRules, body, meBar };
  }

  function syncControls() {
    BOARDS.forEach(([id]) => {
      const b = el.tabBtns[id];
      b.classList.toggle('on', state.board === id);
      if (id === 'group') b.classList.toggle('hid', !state.groupAvailable);
      if (id === 'ny') b.classList.toggle('hid', !nyShown());
    });
    const ny = state.board === 'ny';
    el.nyLink.classList.toggle('hid', ny || !nyOn());
    el.nyRules.classList.toggle('hid', !ny);
    el.chipsWrap.classList.toggle('hid', ny); // the contest is one dish
    el.nyRules.textContent = !nyOn() ? 'Toshkent to\u2018y oshi. Bellashuv 31-dekabrda tugadi.' :
      'Toshkent to\u2018y oshi, Oshpaz rejimi, 31-dekabrgacha. Eng yaxshi 3 oshpazga Telegram Premium. Ball teng bo\u2018lsa, tezroq pishirgan yuqorida. ' +
      (api().hasUser === false ? 'Sovrin olish uchun Telegram\u2019da username qo\u2018ying va o\u2018yinni qayta oching.'
        : 'Sovrin uchun username\u2019ingizni faqat tashkilotchi ko\u2018radi.');
    if (el.subTabsWrap) {
      el.subTabsWrap.classList.toggle('hid', state.board !== 'group');
      ['week', 'all'].forEach((id) => {
        el.subTabBtns[id].classList.toggle('on', state.groupPeriod === id);
      });
    }
    DISHES.forEach(([id]) => {
      const b = el.chipBtns[id];
      const on = state.dish === id;
      b.classList.toggle('on', on);
      if (on && b.scrollIntoView) b.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    });
  }

  function renderLoading() {
    el.body.replaceChildren(makeEl('div', 'pt-msg', 'Yuklanmoqda\u2026'));
  }

  function renderError() {
    const box = makeEl('div', 'pt-msg pt-err');
    box.appendChild(makeEl('div', '', 'Internet bilan muammo. Qayta urinib ko\u2018ring'));
    const btn = makeEl('button', 'pt-retry', 'Qayta');
    btn.type = 'button';
    btn.onclick = () => { haptic('light'); load(true); };
    box.appendChild(btn);
    el.body.replaceChildren(box);
  }

  function renderData(data) {
    const rows = Array.isArray(data && data.rows) ? data.rows : [];
    const me = data && data.me ? data.me : null;

    if (typeof (data && data.group) === 'boolean') {
      state.groupAvailable = data.group;
      if (!state.groupAvailable && state.board === 'group') {
        state.board = 'week';
        syncControls();
        load();
        return;
      }
      syncControls();
    }

    // Update sticky bottom bar
    if (me && me.rank != null) {
      el.meBar.className = 'pt-me';
      el.meBar.textContent = `Siz: #${me.rank} \u00b7 ${fmtScore(me.score)}`;
    } else {
      el.meBar.className = 'pt-me dim';
      el.meBar.textContent = 'Oshpaz rejimida pishiring va ro\u2018yxatga kiring';
    }

    if (!rows.length) {
      el.body.replaceChildren(makeEl('div', 'pt-msg', 'Hali hech kim pishirmadi. Birinchi bo\u2018ling!'));
      return;
    }

    const frag = document.createDocumentFragment();

    // Top 3 podium (visual order: #2 left, #1 center, #3 right)
    const pod = makeEl('div', 'pt-pod');
    [1, 0, 2].forEach((idx) => {
      const r = rows[idx];
      if (!r) {
        pod.appendChild(makeEl('div'));
        return;
      }
      const pos = idx + 1;
      const card = makeEl('div', `pt-pcard r${pos} pt-p${pos}${r.me ? ' me' : ''}`);
      if (pos === 1) card.appendChild(makeEl('div', 'pt-crown', '\ud83d\udc51'));
      card.appendChild(makeAvatar(r.name, r.photo));
      card.appendChild(makeEl('div', 'pt-badge', '#' + (r.rank || pos)));
      card.appendChild(makeEl('div', 'pt-pname', String(r.name || '')));
      card.appendChild(makeEl('div', 'pt-pscore', fmtScore(r.score)));
      card.appendChild(makeEl('div', 'pt-ptime', fmtTime(r.play_s)));
      pod.appendChild(card);
    });
    frag.appendChild(pod);

    // Remaining rows from #4
    if (rows.length > 3) {
      const list = makeEl('div', 'pt-list');
      for (let i = 3; i < rows.length; i++) {
        const r = rows[i];
        const animIdx = i - 3;
        const row = makeEl('div', 'pt-row' + (r.me ? ' me' : '') + (animIdx < 10 ? ' anim' : ''));
        if (animIdx < 10) row.style.animationDelay = animIdx * 22 + 'ms';

        row.appendChild(makeEl('div', 'pt-rk', '#' + (r.rank || i + 1)));
        row.appendChild(makeAvatar(r.name, r.photo));

        const info = makeEl('div', 'pt-info');
        info.appendChild(makeEl('div', 'pt-name', String(r.name || '')));
        info.appendChild(makeEl('div', 'pt-time', fmtTime(r.play_s)));
        row.appendChild(info);

        row.appendChild(makeEl('div', 'pt-sc', fmtScore(r.score)));
        list.appendChild(row);
      }
      frag.appendChild(list);
    }

    el.body.replaceChildren(frag);
  }

  function load(forceFresh) {
    const period = state.board === 'group' ? state.groupPeriod : state.board;
    const key = state.dish + ':' + state.board + ':' + period;
    const hit = state.cache[key];
    const hasFresh = !forceFresh && hit && (Date.now() - hit.ts < CACHE_TTL);
    const id = ++state.reqId;

    if (hasFresh) {
      renderData(hit.data); // Instant render from 30s cache, then refresh in background
    } else {
      renderLoading();
    }

    const fn = api().top;
    if (typeof fn !== 'function') {
      if (!hasFresh) renderError();
      return;
    }

    Promise.resolve()
      .then(() => fn(state.dish, state.board, state.board === 'group' ? state.groupPeriod : undefined))
      .then((data) => {
        state.cache[key] = { ts: Date.now(), data };
        if (state.open && id === state.reqId) renderData(data);
      })
      .catch(() => {
        if (state.open && id === state.reqId && !hasFresh) renderError();
      });
  }

  const PalovTop = {
    onClose: null,
    show(dish, board) {
      mount();
      state.dish = DISHES.some(([k]) => k === dish) ? dish : 'toy_osh';
      state.board = BOARDS.some(([k]) => k === board) ? board : 'week';
      if (state.board === 'group' && !state.groupAvailable) state.groupAvailable = true;
      state.open = true;
      syncControls();
      el.ov.classList.add('open');
      load();
    },
    hide() {
      if (!state.open || !el) return;
      state.open = false;
      state.reqId++;
      el.ov.classList.remove('open');
      // Release focus from overlay controls and restore it to Godot WebGL canvas
      if (document.activeElement && el.ov.contains(document.activeElement)) {
        document.activeElement.blur();
      }
      const canvas = document.querySelector('canvas');
      if (canvas && typeof canvas.focus === 'function') {
        try { canvas.focus({ preventScroll: true }); } catch (_) { canvas.focus(); }
      }
      if (typeof PalovTop.onClose === 'function') {
        try { PalovTop.onClose(); } catch (_) {}
      }
    }
  };

  window.PalovTop = PalovTop;
})();
