/* 介護まるごとAI デモ — 共通の仕組み
 * KD.page({...}) で画面を登録、#/<id> で表示。データは KD.db（localStorage に保存）。
 */
(function () {
  const KD = (window.KD = {});
  const LS_KEY = 'kd-demo-v1';

  /* ---------- 小道具 ---------- */
  KD.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  KD.$ = (sel, root = document) => root.querySelector(sel);
  KD.$$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  /** イベント委任: KD.on(root, 'click', '[data-x]', (e, el) => ...) */
  KD.on = (root, type, sel, fn) => root.addEventListener(type, (e) => { const el = e.target.closest(sel); if (el && root.contains(el)) fn(e, el); });
  KD.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  KD.uid = () => Math.random().toString(36).slice(2, 10);
  KD.sum = (a) => a.reduce((s, x) => s + (+x || 0), 0);
  KD.avg = (a) => (a.length ? KD.sum(a) / a.length : 0);
  KD.yen = (n) => '¥' + Math.round(n).toLocaleString('ja-JP');
  KD.man = (n) => (Math.round(n / 1000) / 10).toLocaleString('ja-JP') + '万円'; // 円→万円(小数1桁)
  KD.pct = (n, d = 1) => (Math.round(n * 10 ** d) / 10 ** d).toFixed(d) + '%';

  /* 再現できる乱数（デモデータを毎回同じにする） */
  KD.rng = (seed) => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  KD.pick = (r, arr) => arr[Math.floor(r() * arr.length)];

  /* ---------- 日付 ---------- */
  KD.today = new Date(); KD.today.setHours(0, 0, 0, 0);
  KD.addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  KD.ymd = (d) => { d = new Date(d); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  KD.daysFromToday = (n) => KD.ymd(KD.addDays(KD.today, n));
  const DOW = '日月火水木金土';
  KD.md = (d) => { d = new Date(d); return `${d.getMonth() + 1}/${d.getDate()}(${DOW[d.getDay()]})`; };
  KD.jdate = (d) => { d = new Date(d); return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`; };
  KD.diffDays = (a, b = KD.today) => Math.round((new Date(KD.ymd(a)) - new Date(KD.ymd(b))) / 86400000);
  /** 直近 n か月のラベル（古い→新しい）例: ['7月','8月',...] */
  KD.lastMonths = (n) => { const out = []; for (let i = n - 1; i >= 0; i--) { const d = new Date(KD.today.getFullYear(), KD.today.getMonth() - i, 1); out.push({ y: d.getFullYear(), m: d.getMonth() + 1, label: `${d.getMonth() + 1}月` }); } return out; };

  /* ---------- データ置き場 ----------
   * KD.seed('key', () => 初期データ) で各モジュールが初期データを登録。
   * KD.db.list('key') で配列を取得、KD.db.add / update / remove で変更（自動保存）。
   */
  const seeds = {};
  let state = {};
  try { state = JSON.parse(localStorage.getItem(LS_KEY) || '{}'); } catch { state = {}; }
  // デモデータは「今日」を基準に作るので、日付が変わったら作り直す（前日の入力は消える）
  if (state._day !== KD.ymd(KD.today)) state = { _day: KD.ymd(KD.today) };
  KD.seed = (key, factory) => { seeds[key] = factory; };
  const ensure = (key) => { if (!(key in state)) { state[key] = seeds[key] ? seeds[key]() : []; } return state[key]; };
  let saveTimer;
  const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => { try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch {} }, 50); };
  KD.db = {
    get: (key) => ensure(key),
    set: (key, val) => { state[key] = val; save(); return val; },
    list: (key, filter) => { const a = ensure(key); return filter ? a.filter(filter) : a; },
    find: (key, id) => ensure(key).find((x) => x.id === id),
    add: (key, obj) => { const a = ensure(key); if (!obj.id) obj.id = KD.uid(); a.unshift(obj); save(); KD.emit('data', key); return obj; },
    update: (key, id, patch) => { const o = ensure(key).find((x) => x.id === id); if (o) { Object.assign(o, patch); save(); KD.emit('data', key); } return o; },
    remove: (key, id) => { const a = ensure(key); const i = a.findIndex((x) => x.id === id); if (i >= 0) { a.splice(i, 1); save(); KD.emit('data', key); } },
    save,
    reset: () => { localStorage.removeItem(LS_KEY); state = { _day: KD.ymd(KD.today) }; },
  };

  /* 簡易イベント */
  const handlers = {};
  KD.listen = (ev, fn) => (handlers[ev] = handlers[ev] || []).push(fn);
  KD.emit = (ev, ...a) => (handlers[ev] || []).forEach((f) => f(...a));

  /* ---------- 施設の切り替え ---------- */
  KD.facilityId = () => localStorage.getItem('kd-fac') || 'f1';
  KD.facility = () => KD.db.find('facilities', KD.facilityId()) || KD.db.list('facilities')[0];
  KD.setFacility = (id) => { localStorage.setItem('kd-fac', id); KD.render(); };
  KD.residents = (fid = KD.facilityId()) => KD.db.list('residents', (r) => r.facilityId === fid && r.status !== '退所');
  KD.staff = (fid = KD.facilityId()) => KD.db.list('staff', (s) => s.facilityId === fid);
  KD.resident = (id) => KD.db.find('residents', id);
  KD.staffById = (id) => KD.db.find('staff', id);
  KD.me = () => KD.staff()[0] || { name: '職員' };

  /* ---------- UI ---------- */
  KD.toast = (msg, ms = 2200) => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), ms); };
  /** KD.modal({title, body:'html', actions:[{label, cls, onClick(modalEl) => false で閉じない}], wide}) → 要素 */
  KD.modal = ({ title, body, actions = [{ label: '閉じる' }], wide }) => {
    const bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal" style="${wide ? 'max-width:900px' : ''}"><div class="modal-h">${KD.esc(title)}<button aria-label="閉じる">×</button></div><div class="modal-b">${body}</div><div class="modal-f"></div></div>`;
    const close = () => bg.remove();
    bg.addEventListener('click', (e) => { if (e.target === bg) close(); });
    KD.$('.modal-h button', bg).onclick = close;
    const f = KD.$('.modal-f', bg);
    actions.forEach((a) => { const b = document.createElement('button'); b.className = 'btn ' + (a.cls || ''); b.textContent = a.label; b.onclick = () => { if (!a.onClick || a.onClick(bg) !== false) close(); }; f.appendChild(b); });
    document.body.appendChild(bg); return bg;
  };
  const AV_COLORS = ['#1f7a57', '#e8875a', '#2a6db2', '#6b4fa0', '#b5575a', '#b8892b', '#3a9a8f', '#7a6a58'];
  KD.avatar = (name, size = 34) => { const c = AV_COLORS[[...String(name)].reduce((s, ch) => s + ch.charCodeAt(0), 0) % AV_COLORS.length]; return `<span class="avatar" style="background:${c};width:${size}px;height:${size}px">${KD.esc(String(name).slice(0, 1))}</span>`; };
  KD.kpi = (label, value, unit = '', sub = '') => `<div class="kpi"><div class="label">${label}</div><div class="value">${value}<small>${unit}</small></div>${sub ? `<div class="sub">${sub}</div>` : ''}</div>`;
  KD.meter = (ratio, color) => `<div class="bar-meter"><i style="width:${Math.max(0, Math.min(100, ratio * 100))}%;${color ? 'background:' + color : ''}"></i></div>`;
  /** 表: KD.table(['列', ...], rows(配列の配列 or html文字列), {numCols:[2,3]}) */
  KD.table = (heads, rows, opt = {}) => `<div class="tbl-wrap"><table class="tbl"><thead><tr>${heads.map((h, i) => `<th class="${(opt.numCols || []).includes(i) ? 'num' : ''}">${h}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map((r) => (typeof r === 'string' ? r : `<tr>${r.map((c, i) => `<td class="${(opt.numCols || []).includes(i) ? 'num' : ''}">${c}</td>`).join('')}</tr>`)).join('') : `<tr><td colspan="${heads.length}" class="empty">データがありません</td></tr>`}</tbody></table></div>`;

  /* ---------- グラフ（SVG） ----------
   * KD.chart.line(el, {labels, series:[{name, data, color}], height, yMin, yMax, unit, bands:[{from,to,color}]})
   * KD.chart.bar(el, {labels, series:[...], stacked, height, unit, horizontal})
   */
  const PAL = ['#1f7a57', '#e8875a', '#2a6db2', '#6b4fa0', '#b5575a', '#b8892b'];
  const niceMax = (v) => { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; };
  const fmtN = (v) => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('ja-JP') : Math.round(v * 10) / 10);
  const legend = (series) => (series.length > 1 ? `<div class="legend">${series.map((s, i) => `<span><i style="background:${s.color || PAL[i]}"></i>${KD.esc(s.name)}</span>`).join('')}</div>` : '');
  KD.chart = {
    line(el, o) {
      const W = 640, H = o.height || 220, L = 44, R = 12, T = 12, B = 26;
      const all = o.series.flatMap((s) => s.data.filter((v) => v != null));
      let lo = o.yMin ?? Math.min(0, ...all), hi = o.yMax ?? niceMax(Math.max(...all) * 1.05);
      if (o.yMin == null && Math.min(...all) > 0 && o.tight) { lo = Math.floor(Math.min(...all) * 0.95); }
      const n = o.labels.length, x = (i) => L + (n <= 1 ? 0 : (i * (W - L - R)) / (n - 1)), y = (v) => T + (H - T - B) * (1 - (v - lo) / (hi - lo || 1));
      let g = '';
      (o.bands || []).forEach((b) => (g += `<rect x="${L}" y="${y(b.to)}" width="${W - L - R}" height="${Math.max(0, y(b.from) - y(b.to))}" fill="${b.color || '#e9f4ee'}" opacity=".7"/>`));
      for (let k = 0; k <= 4; k++) { const v = lo + ((hi - lo) * k) / 4; g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#e3e8e4"/><text x="${L - 6}" y="${y(v) + 4}" font-size="11" text-anchor="end" fill="#5b6b64">${fmtN(v)}</text>`; }
      const step = Math.ceil(n / 12);
      o.labels.forEach((lb, i) => { if (i % step === 0 || i === n - 1) g += `<text x="${x(i)}" y="${H - 6}" font-size="11" text-anchor="middle" fill="#5b6b64">${KD.esc(lb)}</text>`; });
      o.series.forEach((s, si) => {
        const c = s.color || PAL[si]; let d = '', pen = false;
        s.data.forEach((v, i) => { if (v == null) { pen = false; return; } d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); pen = true; });
        g += `<path d="${d}" fill="none" stroke="${c}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" ${s.dash ? 'stroke-dasharray="5 4"' : ''}/>`;
        if (n <= 31) s.data.forEach((v, i) => { if (v != null) g += `<circle cx="${x(i)}" cy="${y(v)}" r="3" fill="#fff" stroke="${c}" stroke-width="2"><title>${KD.esc(o.labels[i])} ${KD.esc(s.name)}: ${fmtN(v)}${o.unit || ''}</title></circle>`; });
      });
      el.innerHTML = `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img">${g}</svg>${legend(o.series)}</div>`;
    },
    bar(el, o) {
      const W = 640, H = o.height || 220, L = 44, R = 12, T = 12, B = 26;
      const n = o.labels.length, ns = o.series.length;
      const totals = o.labels.map((_, i) => (o.stacked ? KD.sum(o.series.map((s) => s.data[i])) : Math.max(...o.series.map((s) => s.data[i]))));
      const hi = o.yMax ?? niceMax(Math.max(...totals) * 1.05);
      const bw = (W - L - R) / n, y = (v) => T + (H - T - B) * (1 - v / hi);
      let g = '';
      for (let k = 0; k <= 4; k++) { const v = (hi * k) / 4; g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#e3e8e4"/><text x="${L - 6}" y="${y(v) + 4}" font-size="11" text-anchor="end" fill="#5b6b64">${fmtN(v)}</text>`; }
      o.labels.forEach((lb, i) => {
        let acc = 0;
        o.series.forEach((s, si) => {
          const v = s.data[i] || 0, c = (s.colors && s.colors[i]) || s.color || PAL[si];
          if (o.stacked) { g += `<rect x="${L + i * bw + bw * 0.18}" y="${y(acc + v)}" width="${bw * 0.64}" height="${y(acc) - y(acc + v)}" fill="${c}" rx="2"><title>${KD.esc(lb)} ${KD.esc(s.name)}: ${fmtN(v)}${o.unit || ''}</title></rect>`; acc += v; }
          else { const w = (bw * 0.7) / ns; g += `<rect x="${L + i * bw + bw * 0.15 + si * w}" y="${y(v)}" width="${w - 2}" height="${y(0) - y(v)}" fill="${c}" rx="3"><title>${KD.esc(lb)} ${KD.esc(s.name)}: ${fmtN(v)}${o.unit || ''}</title></rect>`; }
        });
        g += `<text x="${L + i * bw + bw / 2}" y="${H - 6}" font-size="11" text-anchor="middle" fill="#5b6b64">${KD.esc(lb)}</text>`;
      });
      (o.lines || []).forEach((ln) => (g += `<line x1="${L}" x2="${W - R}" y1="${y(ln.value)}" y2="${y(ln.value)}" stroke="${ln.color || '#b5575a'}" stroke-dasharray="5 4" stroke-width="1.5"/><text x="${W - R}" y="${y(ln.value) - 4}" font-size="11" text-anchor="end" fill="${ln.color || '#b5575a'}">${KD.esc(ln.label || '')}</text>`));
      el.innerHTML = `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img">${g}</svg>${legend(o.series)}</div>`;
    },
    /** 横棒の比較（施設比較など）: KD.chart.hbar(el, [{label, value, color, note}], {max, unit}) */
    hbar(el, items, o = {}) {
      const max = o.max ?? Math.max(...items.map((i) => i.value)) * 1.05;
      el.innerHTML = items.map((it, i) => `<div style="display:grid;grid-template-columns:110px 1fr 70px;gap:10px;align-items:center;margin:7px 0;font-size:13px"><span class="nowrap">${KD.esc(it.label)}</span><div class="bar-meter" style="height:12px"><i style="width:${(it.value / max) * 100}%;background:${it.color || PAL[i % PAL.length]}"></i></div><b class="num" style="text-align:right">${fmtN(it.value)}${o.unit || ''}</b></div>`).join('');
    },
  };

  /* ---------- AI（デモ用） ----------
   * 会場の通信に左右されないよう、画面内のデータから文章を組み立てて「生成」を演出する。
   * KD.ai.write(el, text, {think:ms, speed}) — 考え中→1文字ずつ表示。text は簡易マークダウン（# 見出し / - 箇条書き / **太字**）。
   */
  const mdLite = (t) => {
    const out = []; let list = null;
    t.split('\n').forEach((line) => {
      const b = KD.esc(line).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
      if (/^\s*[-・]\s+/.test(line)) { if (!list) { list = []; } list.push(`<li>${b.replace(/^\s*[-・]\s+/, '')}</li>`); return; }
      if (list) { out.push(`<ul>${list.join('')}</ul>`); list = null; }
      if (/^#+\s/.test(line)) out.push(`<h4>${b.replace(/^#+\s/, '')}</h4>`);
      else if (line.trim()) out.push(`<p>${b}</p>`);
    });
    if (list) out.push(`<ul>${list.join('')}</ul>`);
    return out.join('');
  };
  KD.ai = {
    md: mdLite,
    box: (title = 'AIの下書き', inner = '<div class="ai-placeholder">ボタンを押すと、AIが作成します。</div>') => `<div class="ai-box"><div class="ai-head"><span class="ai-chip">AI</span>${KD.esc(title)}</div><div class="ai-out">${inner}</div></div>`,
    async write(el, text, o = {}) {
      const token = (el._aiToken = KD.uid());
      el.innerHTML = `<span class="thinking"><i></i><i></i><i></i>${KD.esc(o.thinkLabel || 'AIが記録を読み込んでいます')}</span>`;
      await KD.sleep(o.think ?? 900);
      const speed = o.speed ?? Math.max(6, Math.min(22, 2600 / text.length));
      for (let i = 0; i <= text.length; i += 2) {
        if (el._aiToken !== token || !el.isConnected) return;
        let part = text.slice(0, i);
        if ((part.match(/\*\*/g) || []).length % 2) { const k = part.lastIndexOf('**'); part = part.slice(0, k) + part.slice(k + 2); } // 打ちかけの太字記号を隠す
        el.innerHTML = mdLite(part) + '<span class="caret"></span>';
        await KD.sleep(speed);
      }
      el.innerHTML = mdLite(text);
      return text;
    },
    /** チャット返信: KD.ai.reply(chatEl, text) */
    async reply(chatEl, text) {
      const m = document.createElement('div'); m.className = 'msg bot'; chatEl.appendChild(m);
      chatEl.scrollTop = chatEl.scrollHeight;
      await KD.ai.write(m, text, { think: 700, thinkLabel: '入力中', speed: 12 });
      chatEl.scrollTop = chatEl.scrollHeight;
    },
    /** 音声入力。Chrome等なら本物の音声認識、使えなければ用意した例文を「聞き取った」演出で返す */
    listen(onText, fallback) {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SR && location.protocol !== 'file:') {
        try {
          const r = new SR(); r.lang = 'ja-JP'; r.interimResults = true; let done = false;
          r.onresult = (e) => { const t = Array.from(e.results).map((x) => x[0].transcript).join(''); onText(t, e.results[e.results.length - 1].isFinal); if (e.results[e.results.length - 1].isFinal) done = true; };
          r.onerror = () => { if (!done) simulate(); };
          r.start(); return () => r.stop();
        } catch { /* 下の演出へ */ }
      }
      let stop = false;
      const simulate = async () => { for (let i = 1; i <= fallback.length && !stop; i += 2) { onText(fallback.slice(0, i), false); await KD.sleep(45); } if (!stop) onText(fallback, true); };
      simulate(); return () => { stop = true; };
    },
  };

  /* ---------- 画面の登録とルーティング ---------- */
  KD.areas = [
    { id: 'facility', name: '施設（現場・ケア）', short: '施設', color: 'var(--a-facility)', num: '①' },
    { id: 'pr', name: '広報（家族・地域・採用）', short: '広報', color: 'var(--a-pr)', num: '②' },
    { id: 'office', name: 'バックオフィス（管理）', short: 'バックオフィス', color: 'var(--a-office)', num: '③' },
    { id: 'mgmt', name: '経営（法人本部）', short: '経営', color: 'var(--a-mgmt)', num: '④' },
  ];
  KD.pages = [];
  /** KD.page({id:'facility/record', area:'facility', group:'日々の記録', title, ai:true, desc, render(root, params)}) */
  KD.page = (p) => { KD.pages.push(p); };
  KD.go = (id) => { location.hash = '#/' + id; };
  KD.current = () => decodeURIComponent(location.hash.replace(/^#\/?/, ''));

  KD.pageHead = (p, actions = '') => {
    const a = KD.areas.find((x) => x.id === p.area);
    return `<div class="page-head"><div><div class="crumb">${a ? a.num + ' ' + a.name : ''}${p.group ? ' ／ ' + KD.esc(p.group) : ''}</div><h1>${KD.esc(p.title)} ${p.ai ? '<span class="ai-chip">★ AI</span>' : ''}</h1>${p.desc ? `<div class="lead">${p.desc}</div>` : ''}</div><div class="actions">${actions}</div></div>`;
  };

  let cleanup = null;
  KD.render = () => {
    const path = KD.current();
    const [id, q] = path.split('?');
    const params = Object.fromEntries(new URLSearchParams(q || ''));
    const p = KD.pages.find((x) => x.id === (id || 'home')) || KD.pages.find((x) => x.id === 'home');
    if (typeof cleanup === 'function') { try { cleanup(); } catch {} }
    cleanup = null;
    KD.$$('.modal-bg').forEach((m) => m.remove()); // 開いたままのダイアログを閉じる
    // 画面ごとに #main を作り直し、前の画面のイベントが残らないようにする
    const old = KD.$('#main'); const main = old.cloneNode(false); old.replaceWith(main);
    document.title = (p.id === 'home' ? '' : p.title + '｜') + '介護まるごとAI デモ';
    try { cleanup = p.render(main, params); } catch (err) { console.error(err); main.innerHTML = `<div class="alert bad">画面の表示でエラーが起きました：${KD.esc(err.message)}</div>`; }
    KD.$$('.side a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#/' + p.id));
    const on = KD.$('.side a.on'); if (on) { on.closest('details')?.setAttribute('open', ''); }
    document.body.classList.remove('nav-open');
    window.scrollTo(0, 0);
  };

  KD.buildNav = () => {
    const nav = KD.$('#side');
    let html = `<a class="home-link" href="#/home">🏠 ホーム（全体の流れ）</a>`;
    KD.areas.forEach((a) => {
      const ps = KD.pages.filter((p) => p.area === a.id);
      if (!ps.length) return;
      let lastGroup = null;
      html += `<details class="nav-area" open><summary><span class="dot" style="background:${a.color}"></span>${a.num} ${a.short}</summary>`;
      ps.forEach((p) => {
        if (p.group && p.group !== lastGroup) { html += `<div class="nav-group">${KD.esc(p.group)}</div>`; lastGroup = p.group; }
        html += `<a href="#/${p.id}">${KD.esc(p.nav || p.title)}${p.ai ? ' <span class="star">★</span>' : ''}</a>`;
      });
      html += `</details>`;
    });
    nav.innerHTML = html;
  };

  KD.start = () => {
    const sel = KD.$('#facSel');
    sel.innerHTML = KD.db.list('facilities').map((f) => `<option value="${f.id}">${KD.esc(f.name)}</option>`).join('');
    sel.value = KD.facilityId();
    sel.onchange = () => KD.setFacility(sel.value);
    KD.$('#resetBtn').onclick = () => KD.modal({ title: 'デモデータを初期状態に戻す', body: '<p>入力した記録・申し送りなどを消して、最初のデモデータに戻します。</p>', actions: [{ label: 'やめる' }, { label: '初期化する', cls: 'primary', onClick: () => { KD.db.reset(); localStorage.removeItem('kd-fac'); location.hash = '#/home'; location.reload(); } }] });
    KD.$('#menuBtn').onclick = () => document.body.classList.toggle('nav-open');
    KD.buildNav();
    window.addEventListener('hashchange', KD.render);
    KD.render();
  };
})();
