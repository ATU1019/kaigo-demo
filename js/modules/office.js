/* ③ バックオフィス（施設単位の管理）
 * すべて「表示中の施設」（KD.facilityId()）単位。データキーは office_ で始める。
 * 注意: 画面ごとに root 直下へラッパー要素を作り、そこにイベントを付ける（#main に付けると画面遷移のたびに重なるため）。
 */
(function () {
  const { esc, $ } = KD;
  const T = KD.today;
  const fid = () => KD.facilityId();
  const DOWS = '日月火水木金土';
  /** 'YYYY-MM-DD' をローカル日付に */
  const pd = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  const addMonthsYmd = (s, n) => { const d = pd(s); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return KD.ymd(d); };
  const dueTag = (n, soon = 30) => (n < 0 ? `<span class="tag rose">期限切れ ${-n}日</span>` : n <= soon ? `<span class="tag warm">あと${n}日</span>` : `<span class="tag gray">あと${n}日</span>`);
  const hashStr = (s) => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const fyStart = () => `${T.getMonth() + 1 >= 4 ? T.getFullYear() : T.getFullYear() - 1}-04-01`;
  const fyEnd = () => KD.ymd(KD.addDays(pd(addMonthsYmd(fyStart(), 12)), -1));
  const copyText = (t) => {
    try { navigator.clipboard.writeText(t).then(() => KD.toast('クリップボードにコピーしました'), () => KD.toast('コピーできませんでした')); } catch { KD.toast('コピーできませんでした'); }
  };
  /** root 直下にラッパーを作る。他画面が #main に付けたイベントへ伝わらないよう、ここで伝播を止める */
  const mount = (root, html) => {
    root.innerHTML = `<div class="of">${html}</div>`;
    const el = root.firstElementChild;
    setTimeout(() => ['click', 'change', 'input'].forEach((t) => el.addEventListener(t, (e) => e.stopPropagation())), 0);
    return el;
  };
  const isCare = (s) => s.role === '介護職員' || s.role === '看護職員';

  /* ---------- このモジュール専用の見た目 ---------- */
  if (!document.getElementById('of-style')) {
    const st = document.createElement('style');
    st.id = 'of-style';
    st.textContent = `
.of-shift{border-collapse:separate;border-spacing:0;font-size:12px;width:max-content}
.of-shift th,.of-shift td{border-bottom:1px solid var(--line);border-right:1px solid #eef1ef;padding:0;text-align:center;min-width:27px;height:30px}
.of-shift thead th{background:var(--green-mist);font-size:10.5px;color:var(--muted);line-height:1.25;padding:3px 0}
.of-shift th.sat{color:var(--blue)} .of-shift th.sun{color:var(--rose)}
.of-shift .nm{position:sticky;left:0;background:#fff;text-align:left;padding:3px 8px;min-width:138px;white-space:nowrap;z-index:1;line-height:1.3}
.of-shift thead .nm{background:var(--green-mist);z-index:2}
.of-shift .sum{background:#fafbfa;font-weight:700;min-width:36px}
.of-shift .over{background:var(--rose-soft);color:var(--rose)}
.of-shift tfoot td{font-weight:700;background:#fafbfa}
.of-shift tfoot td.short{background:var(--rose-soft);color:var(--rose)}
.of-cell{cursor:pointer;font-weight:800;position:relative;user-select:none}
.of-cell:hover{outline:2px solid var(--green);outline-offset:-2px}
.k-e{background:#fff4d9;color:#8a6510}.k-d{background:#fff;color:var(--ink)}.k-l{background:var(--blue-soft);color:var(--blue)}
.k-n{background:#3d4275;color:#fff}.k-a{background:#dcdff0;color:#3d4275}.k-o{background:#f1f3f2;color:#a3ada8;font-weight:600}
.of-wish::after{content:"";position:absolute;top:2px;right:2px;width:6px;height:6px;border-radius:50%;background:var(--rose)}
.of-bad{box-shadow:inset 0 0 0 2px var(--rose)}
.of-legend{display:flex;gap:6px;flex-wrap:wrap;font-size:11.5px}
.of-legend span{border-radius:6px;padding:1px 7px;border:1px solid var(--line)}
.of-cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin-top:8px}
.of-cal .dw{font-size:11px;text-align:center;color:var(--muted);font-weight:700}
.of-cal button{border:1px solid var(--line);background:#fff;border-radius:8px;padding:7px 0;cursor:pointer;font-weight:700;font-size:13px}
.of-cal button.on{background:var(--rose);border-color:var(--rose);color:#fff}
.of-cal button.we{color:var(--blue)}
.of-rooms{display:grid;grid-template-columns:repeat(auto-fill,minmax(58px,1fr));gap:5px}
.of-room{border-radius:8px;padding:4px 3px;font-size:11px;text-align:center;border:1px solid #cfe6da;background:var(--green-soft);color:var(--green-deep);line-height:1.3;min-height:40px}
.of-room b{display:block;font-size:11.5px}
.of-room.v{background:#fff;border:1.5px dashed var(--warm);color:var(--warm-deep);cursor:pointer}
.of-room.p{background:var(--blue-soft);border-color:#b9d0ec;color:var(--blue);cursor:pointer}
.of-room.c{background:var(--gold-soft);border-color:#ecdcae;color:var(--gold);cursor:pointer}
.of-mtx td.c{cursor:pointer;text-align:center;font-weight:700;white-space:nowrap}
.of-mtx td.c.ok{background:var(--green-soft);color:var(--green-deep)}
.of-mtx td.c.part{background:var(--warm-soft);color:var(--warm-deep)}
.of-mtx td.c.no{background:var(--rose-soft);color:var(--rose)}
.of-mtx td.c.na{color:#b8c0bc;cursor:default}
.of-mtx th{white-space:normal;min-width:64px;line-height:1.3}
.of-st{display:inline-flex;border:1px solid var(--line);border-radius:9px;overflow:hidden}
.of-st button{border:0;background:#fff;padding:4px 10px;cursor:pointer;font-weight:700;font-size:12px;color:var(--muted)}
.of-st button+button{border-left:1px solid var(--line)}
.of-st button.on.s0{background:var(--green);color:#fff}.of-st button.on.s1{background:var(--warm);color:#fff}.of-st button.on.s2{background:var(--rose);color:#fff}
.of-doc{display:flex;align-items:center;gap:10px;padding:9px 10px;border:1px solid var(--line);border-radius:10px;background:#fff;cursor:pointer;width:100%;text-align:left;margin-bottom:6px}
.of-doc.on{border-color:var(--green);background:var(--green-mist);box-shadow:inset 0 0 0 1px var(--green)}
.of-doc .grow{flex:1;min-width:0}
.of-kin{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.of-kin .field{margin:0}
.of-kin input{text-align:right}
@media (max-width:860px){.of-kin{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media print{.of .tbl-wrap{overflow:visible}}
`;
    document.head.appendChild(st);
  }

  /* =====================================================================
   * 1. シフト作成
   * ===================================================================== */
  const CODES = ['早', '日', '遅', '夜', '明', '休'];
  const CODE_CLS = { 早: 'e', 日: 'd', 遅: 'l', 夜: 'n', 明: 'a', 休: 'o' };
  const SHIFT_TIME = { 早: '7:00〜16:00', 日: '9:00〜18:00', 遅: '11:00〜20:00', 夜: '16:30〜翌9:30', 明: '夜勤明け', 休: '公休' };
  const NIGHT_MIN = 4, NIGHT_MAX = 5, SENJU_MAX = 10;
  /* 配置の目安（夜勤者数／日中に介護・看護職員が何人いるか） */
  const SHIFT_REQ = { f1: { night: 2, day: 5 }, f2: { night: 1, day: 4 }, f3: { night: 1, day: 3 } };
  const shiftReq = (f) => SHIFT_REQ[f] || { night: 1, day: 3 };
  const nightMax = (s) => (s.senju ? SENJU_MAX : NIGHT_MAX);
  const nextMonth = () => { const d = new Date(T.getFullYear(), T.getMonth() + 1, 1); const y = d.getFullYear(), m = d.getMonth() + 1; return { y, m, days: new Date(y, m, 0).getDate(), ym: `${y}-${String(m).padStart(2, '0')}` }; };
  const dowOf = (nm, day) => new Date(nm.y, nm.m - 1, day).getDay();
  const offTarget = (s, D) => (s.employment === '常勤' ? (D >= 30 ? 9 : 8) : Math.max(9, D - Math.round(D * (s.fte || 0.6) * 0.72)));

  /* 夜勤専従（勤務表にだけ登録している職員。夜勤のみ・月10回まで） */
  KD.seed('office_senju', () => {
    const names = { f1: ['大村 恭子', '松井 剛', '原田 さゆり', '西村 保', '岡 典子'], f2: ['石井 学', '前田 久美'], f3: ['小野 洋子', '野口 武'] };
    const out = [];
    Object.entries(names).forEach(([f, ns]) => ns.forEach((n, i) => out.push({ id: `ns-${f}-${i + 1}`, facilityId: f, name: n, role: '介護職員', employment: '夜勤専従', fte: 0.8, night: true, senju: true, quals: [i % 2 ? '実務者研修' : '介護福祉士'] })));
    return out;
  });
  const shiftStaff = (f = fid()) => KD.staff(f).concat(KD.db.list('office_senju', (s) => s.facilityId === f));

  /** 簡易の自動作成：希望休 → 夜勤（夜・明・休） → 公休（人の多い日に） → 早・日・遅 */
  function autoAssign(staff, nm, wishes, rq) {
    const D = nm.days, g = {}, nights = {};
    staff.forEach((s) => { g[s.id] = Array(D).fill(null); nights[s.id] = 0; (wishes[s.id] || []).forEach((d) => { if (d >= 1 && d <= D) g[s.id][d - 1] = '休'; }); });
    const ns = staff.filter((s) => s.night);
    // 夜勤の割り当て余力に対して少ない人から（常勤は月4〜5回、専従は月10回までを目安に均等化）
    const ratio = (s) => nights[s.id] / (s.senju ? SENJU_MAX : NIGHT_MIN + 0.5);
    for (let d = 0; d < D; d++) {
      let need = rq.night;
      const cands = ns
        .filter((s) => g[s.id][d] === null && (d === D - 1 || g[s.id][d + 1] === null) && nights[s.id] < nightMax(s))
        .sort((a, b) => ratio(a) - ratio(b) || ((ns.indexOf(a) * 5 + d) % ns.length) - ((ns.indexOf(b) * 5 + d) % ns.length));
      for (const s of cands) {
        if (need <= 0) break;
        g[s.id][d] = '夜'; if (d + 1 < D) g[s.id][d + 1] = '明'; if (!s.senju && d + 2 < D && g[s.id][d + 2] === null) g[s.id][d + 2] = '休';
        nights[s.id]++; need--;
      }
    }
    // 夜勤専従は夜勤以外を休みに
    staff.filter((s) => s.senju).forEach((s) => { g[s.id] = g[s.id].map((c) => c || '休'); });
    const care = staff.filter((s) => isCare(s) && !s.senju);
    const cnt = (s, k) => g[s.id].filter((c) => c === k).length;
    const near = (row, d) => { let m = 5; row.forEach((c, i) => { if ((c === '休' || c === '明') && i !== d) m = Math.min(m, Math.abs(i - d)); }); return m; };
    // d を休みにしたとき切れる連続勤務の長さ（長いほど優先して休みを入れる）
    const runThrough = (row, d) => { let l = 0, r = 0; for (let i = d - 1; i >= 0 && row[i] !== '休'; i--) l++; for (let i = d + 1; i < row.length && row[i] !== '休'; i++) r++; return l + r + 1; };
    for (let guard = 0; guard < 40; guard++) {
      let moved = false;
      for (const s of staff) {
        if (s.senju || cnt(s, '休') >= offTarget(s, D)) continue;
        let best = -1, bs = -1e9;
        for (let d = 0; d < D; d++) {
          if (g[s.id][d] !== null) continue;
          let sc;
          if (isCare(s)) sc = care.filter((c) => g[c.id][d] === null).length - rq.day;
          else { const w = dowOf(nm, d + 1); sc = w === 0 || w === 6 ? 8 : 0; }
          sc += near(g[s.id], d) * 0.7 + Math.max(0, runThrough(g[s.id], d) - 5) * 2;
          if (sc > bs) { bs = sc; best = d; }
        }
        if (best >= 0) { g[s.id][best] = '休'; moved = true; }
      }
      if (!moved) break;
    }
    const order = ['早', '遅', '日'];
    for (let d = 0; d < D; d++) {
      care.filter((s) => g[s.id][d] === null).forEach((s, i) => { g[s.id][d] = order[(i + d) % 3]; });
      staff.filter((s) => g[s.id][d] === null).forEach((s) => { g[s.id][d] = '日'; });
    }
    return g;
  }

  function analyzeShift(sh, staff, nm, rq) {
    const D = nm.days, rows = {}, alerts = [];
    staff.forEach((s) => {
      const r = sh.cells[s.id] || Array(D).fill('日');
      const c = (k) => r.filter((x) => x === k).length;
      let run = 0, maxRun = 0;
      r.forEach((x) => { if (x === '休') run = 0; else { run++; maxRun = Math.max(maxRun, run); } });
      rows[s.id] = { nights: c('夜'), offs: c('休'), work: D - c('休') - c('明'), wishNG: (sh.wishes[s.id] || []).filter((d) => r[d - 1] !== '休'), maxRun, noAke: r.filter((x, i) => x === '夜' && i + 1 < D && r[i + 1] !== '明').length };
    });
    const days = [];
    for (let d = 0; d < D; d++) {
      days.push({
        night: staff.filter((s) => (sh.cells[s.id] || [])[d] === '夜').length,
        day: staff.filter((s) => isCare(s) && !s.senju && ['早', '日', '遅'].includes((sh.cells[s.id] || [])[d])).length,
      });
    }
    const dl = (list) => list.slice(0, 6).map((d) => `${nm.m}/${d}(${DOWS[dowOf(nm, d)]})`).join('、') + (list.length > 6 ? ` ほか${list.length - 6}日` : '');
    const nShort = days.map((x, i) => (x.night < rq.night ? i + 1 : 0)).filter(Boolean);
    const dShort = days.map((x, i) => (x.day < rq.day ? i + 1 : 0)).filter(Boolean);
    if (nShort.length) alerts.push({ level: 'bad', title: '夜勤者の不足', text: `${dl(nShort)}（必要 ${rq.night}人）` });
    if (dShort.length) alerts.push({ level: 'warn', title: '日中の人数不足', text: `${dl(dShort)}（介護・看護 ${rq.day}人以上が目安）` });
    staff.forEach((s) => {
      const R = rows[s.id];
      if (R.nights > nightMax(s)) alerts.push({ level: 'bad', title: '夜勤回数の上限超過', text: `${s.name}さん：${R.nights}回（上限 月${nightMax(s)}回）` });
      if (R.nights > 0 && !s.night) alerts.push({ level: 'bad', title: '夜勤できない職員', text: `${s.name}さん（${s.role}・${s.employment}）に夜勤が${R.nights}回入っています` });
      if (R.wishNG.length) alerts.push({ level: 'warn', title: '希望休が未反映', text: `${s.name}さん：${R.wishNG.map((d) => `${nm.m}/${d}`).join('、')} が勤務になっています` });
      if (R.noAke) alerts.push({ level: 'warn', title: '夜勤明けの設定漏れ', text: `${s.name}さん：夜勤の翌日が「明」になっていない日が${R.noAke}日` });
      if (R.maxRun >= 6 && !s.senju) alerts.push({ level: 'warn', title: '連続勤務', text: `${s.name}さん：最大${R.maxRun}連勤（6連勤以上）` });
    });
    return { rows, days, alerts };
  }

  /** 表示中の施設の来月分。なければ「手作業で作った下書き」（わざと崩れた箇所あり）を用意 */
  function getShift(f, nm, staff) {
    const id = `${f}-${nm.ym}`;
    let sh = KD.db.list('office_shift').find((x) => x.id === id);
    if (sh) {
      staff.forEach((s) => { if (!sh.cells[s.id]) sh.cells[s.id] = Array(nm.days).fill(s.senju ? '休' : '日'); });
      return sh;
    }
    const r = KD.rng(hashStr(id)), rq = shiftReq(f), wishes = {}, submitted = {}, notes = {};
    staff.forEach((s) => {
      if (r() < 0.62) {
        const set = new Set(); const n = 1 + Math.floor(r() * 3);
        while (set.size < n) set.add(1 + Math.floor(r() * nm.days));
        wishes[s.id] = [...set].sort((a, b) => a - b); submitted[s.id] = true;
        if (r() < 0.4) notes[s.id] = KD.pick(r, ['子どもの学校行事のため', '通院のため', '家族の法事', '資格試験の受験日', '帰省のため']);
      } else if (r() < 0.4) submitted[s.id] = true;
    });
    const cells = autoAssign(staff, nm, wishes, rq);
    // ここから「手作業の下書き」にありがちな崩れを入れる
    const ns = staff.filter((s) => s.night && !s.senju);
    const s1 = ns[0];
    if (s1) {
      const row = cells[s1.id];
      for (let d = 1; d < nm.days - 2 && row.filter((x) => x === '夜').length < NIGHT_MAX + 1; d++) {
        if (['早', '日', '遅'].includes(row[d]) && ['早', '日', '遅'].includes(row[d + 1]) && row[d - 1] !== '夜') { row[d] = '夜'; row[d + 1] = '明'; d += 2; }
      }
    }
    const ng = staff.find((s) => isCare(s) && !s.night && !s.senju);
    if (ng) { const row = cells[ng.id]; const wk = (x) => ['早', '日', '遅'].includes(x); const d = row.findIndex((x, i) => i > 3 && wk(x) && wk(row[i + 1])); if (d > 0) { row[d] = '夜'; row[d + 1] = '明'; } }
    const ws = staff.find((s) => (wishes[s.id] || []).length && !s.senju);
    if (ws) cells[ws.id][wishes[ws.id][0] - 1] = '日';
    const nightDay = 9;
    const who = staff.find((s) => cells[s.id][nightDay] === '夜' && !s.senju);
    if (who) { cells[who.id][nightDay] = '日'; if (cells[who.id][nightDay + 1] === '明') cells[who.id][nightDay + 1] = '日'; }
    sh = KD.db.add('office_shift', { id, facilityId: f, ym: nm.ym, cells, wishes, submitted, notes, status: '下書き（手作業）' });
    return sh;
  }

  KD.page({
    id: 'office/shift', area: 'office', group: '人・勤務', nav: 'シフト作成', title: 'シフト作成（月間勤務表）', ai: false,
    desc: '来月の勤務表を、希望休を守りながら自動で作成。夜勤回数の上限や、日ごとの夜勤者数・日中の人数の不足をその場で知らせます。',
    render(root) {
      const p = this, f = fid(), fac = KD.facility(), staff = shiftStaff(f), nm = nextMonth(), rq = shiftReq(f);
      const sh = getShift(f, nm, staff);
      const deadline = new Date(T.getFullYear(), T.getMonth(), 15);
      let mode = 'shift', formSid = (staff.find((s) => !sh.submitted[s.id]) || staff[0]).id, formSel = new Set(sh.wishes[formSid] || []), formNote = sh.notes[formSid] || '';
      const el = mount(root, KD.pageHead(p, `<button class="btn" data-oact="print">印刷</button><button class="btn" data-oact="fix">確定して職員に公開</button><button class="btn primary" data-oact="auto">⚙ 自動作成（希望休を守る）</button>`) + `
        <div id="sKpi" class="grid g4"></div>
        <div id="sAlert" class="mt"></div>
        <div class="card mt">
          <div class="row" style="margin-bottom:8px"><h2 style="margin:0">${nm.y}年${nm.m}月 勤務表</h2><span id="sStatus"></span>
            <div class="chips right no-print" id="sMode"></div></div>
          <div class="of-legend" style="margin-bottom:8px">${CODES.map((c) => `<span class="k-${CODE_CLS[c]}"><b>${c}</b> ${SHIFT_TIME[c]}</span>`).join('')}<span style="border:0">● 赤い点＝希望休 ／ 赤枠＝ルール違反</span></div>
          <div id="sGrid" class="tbl-wrap"></div>
          <p class="small muted" style="margin:8px 0 0">セルをクリックすると 早→日→遅→夜→明→休 の順に切り替わります。「希望休を入力」に切り替えると、クリックで希望休の印をつけ外しできます。</p>
        </div>
        <div class="grid g2 mt"><div class="card" id="sForm"></div><div class="card" id="sInfo"></div></div>`);

      const draw = () => {
        const A = analyzeShift(sh, staff, nm, rq);
        const subN = staff.filter((s) => sh.submitted[s.id]).length;
        const wishN = KD.sum(staff.map((s) => (sh.wishes[s.id] || []).length));
        $('#sKpi', el).innerHTML = KD.kpi('対象月', `${nm.m}月`, '', `${nm.days}日間・${esc(fac.name)}`)
          + KD.kpi('勤務表の職員', staff.length, '人', `夜勤可 ${staff.filter((s) => s.night).length}人（うち夜勤専従 ${staff.filter((s) => s.senju).length}人）`)
          + KD.kpi('希望休の提出', subN, `/${staff.length}人`, `${wishN}日分を受付・締切 ${KD.md(deadline)}`)
          + KD.kpi('アラート', A.alerts.length, '件', A.alerts.length ? '下の一覧を確認してください' : 'すべて基準内です');
        $('#sAlert', el).innerHTML = A.alerts.length
          ? `<div class="stack" style="--g:6px">${A.alerts.slice(0, 8).map((a) => `<div class="alert ${a.level}" style="margin-top:6px"><b>${a.title}</b><span>${esc(a.text)}</span></div>`).join('')}${A.alerts.length > 8 ? `<div class="small muted mt">ほか ${A.alerts.length - 8} 件</div>` : ''}</div>`
          : `<div class="alert ok"><b>問題なし</b><span>夜勤回数（月${NIGHT_MIN}〜${NIGHT_MAX}回）・夜勤者数・日中の人数・希望休、すべて基準を満たしています。</span></div>`;
        $('#sStatus', el).innerHTML = `<span class="tag ${sh.status.startsWith('確定') ? '' : sh.status.startsWith('自動') ? 'blue' : 'gold'}">${esc(sh.status)}</span>`;
        $('#sMode', el).innerHTML = [['shift', '勤務を切替'], ['wish', '希望休を入力']].map(([k, l]) => `<button class="chip ${mode === k ? 'on' : ''}" data-omode="${k}">${l}</button>`).join('');
        let h = '<table class="of-shift"><thead><tr><th class="nm">職員</th>';
        for (let d = 1; d <= nm.days; d++) { const w = dowOf(nm, d); h += `<th class="${w === 0 ? 'sun' : w === 6 ? 'sat' : ''}">${d}<br>${DOWS[w]}</th>`; }
        h += '<th class="sum">夜勤</th><th class="sum">公休</th><th class="sum">勤務</th></tr></thead><tbody>';
        staff.forEach((s) => {
          const row = sh.cells[s.id], R = A.rows[s.id], wish = new Set(sh.wishes[s.id] || []);
          h += `<tr><td class="nm"><b>${esc(s.name)}</b><div class="small muted">${esc(s.role)}・${esc(s.employment)}${s.night ? ' ・<span style="color:#3d4275;font-weight:700">夜勤可</span>' : ''}</div></td>`;
          row.forEach((c, i) => {
            const d = i + 1, bad = (wish.has(d) && c !== '休') || (c === '夜' && !s.night);
            h += `<td class="of-cell k-${CODE_CLS[c] || 'd'}${wish.has(d) ? ' of-wish' : ''}${bad ? ' of-bad' : ''}" data-os="${s.id}" data-od="${d}" title="${esc(s.name)} ${nm.m}/${d} ${c}（${SHIFT_TIME[c] || ''}）${wish.has(d) ? '・希望休' : ''}">${c}</td>`;
          });
          h += `<td class="sum ${R.nights > nightMax(s) || (R.nights && !s.night) ? 'over' : ''}">${s.night || R.nights ? R.nights : '—'}</td><td class="sum">${R.offs}</td><td class="sum">${R.work}</td></tr>`;
        });
        h += `</tbody><tfoot><tr><td class="nm">夜勤者数（必要${rq.night}）</td>${A.days.map((x) => `<td class="${x.night < rq.night ? 'short' : ''}">${x.night}</td>`).join('')}<td colspan="3"></td></tr>`;
        h += `<tr><td class="nm">日中の介護・看護（目安${rq.day}）</td>${A.days.map((x) => `<td class="${x.day < rq.day ? 'short' : ''}">${x.day}</td>`).join('')}<td colspan="3"></td></tr></tfoot></table>`;
        $('#sGrid', el).innerHTML = h;
        drawInfo();
      };

      const drawForm = () => {
        const first = dowOf(nm, 1), s = staff.find((x) => x.id === formSid);
        let cal = [...DOWS].map((x) => `<div class="dw">${x}</div>`).join('') + '<span></span>'.repeat(first);
        for (let d = 1; d <= nm.days; d++) { const w = dowOf(nm, d); cal += `<button class="${formSel.has(d) ? 'on' : ''} ${w === 0 || w === 6 ? 'we' : ''}" data-owd="${d}">${d}</button>`; }
        $('#sForm', el).innerHTML = `<h2>📱 希望休の入力 <span class="tag blue">職員のスマホ画面</span></h2>
          <div class="field"><label>氏名</label><select class="input" id="wStaff">${staff.map((x) => `<option value="${x.id}" ${x.id === formSid ? 'selected' : ''}>${esc(x.name)}（${esc(x.role)}）${sh.submitted[x.id] ? ' ✓提出済' : ''}</option>`).join('')}</select></div>
          <div class="small muted">${nm.y}年${nm.m}月の希望休をタップ（月3日まで／締切 ${KD.md(deadline)}）${s && s.senju ? '・夜勤専従' : ''}</div>
          <div class="of-cal">${cal}</div>
          <div class="field mt"><label>ひとこと（任意）</label><input class="input" id="wNote" value="${esc(formNote)}" placeholder="例：子どもの学校行事のため"></div>
          <button class="btn primary" data-oact="wsubmit">希望休を提出する（${formSel.size}日）</button>`;
      };

      const drawInfo = () => {
        const notYet = staff.filter((s) => !sh.submitted[s.id]);
        const withNote = staff.filter((s) => sh.notes[s.id]);
        $('#sInfo', el).innerHTML = `<h2>配置の目安とルール</h2>
          <ul class="small" style="margin:0 0 10px;padding-left:1.2em">
            <li>夜勤者：毎日 <b>${rq.night}人</b>以上（${esc(fac.type)}）</li>
            <li>日中（早・日・遅）の介護・看護職員：<b>${rq.day}人</b>以上が目安</li>
            <li>夜勤は1人 月<b>${NIGHT_MIN}〜${NIGHT_MAX}回</b>（夜勤専従は月${SENJU_MAX}回まで）。夜勤できるのは「夜勤可」の職員のみ</li>
            <li>夜勤の翌日は「明」、6連勤以上は避ける。常勤の公休は月${offTarget({ employment: '常勤' }, nm.days)}日</li>
          </ul>
          <p class="small muted" style="margin:-4px 0 10px">※ デモでは職員を抜粋して表示しているため、人数の目安も小さくしています。</p>
          <h3>希望休の提出状況</h3>
          <div class="small">${notYet.length ? `未提出 ${notYet.length}人：${notYet.map((s) => `<span class="tag gray" style="margin:2px">${esc(s.name)}</span>`).join('')}` : '<span class="tag">全員提出済み</span>'}</div>
          ${withNote.length ? `<h3 class="mt">ひとこと</h3><div class="small">${withNote.slice(0, 5).map((s) => `<div>・${esc(s.name)}：${esc(sh.notes[s.id])}（${(sh.wishes[s.id] || []).map((d) => `${nm.m}/${d}`).join('、')}）</div>`).join('')}</div>` : ''}
          ${notYet.length ? `<button class="btn sm mt" data-oact="remind">未提出の${notYet.length}人にリマインド</button>` : ''}`;
      };

      KD.on(el, 'click', '[data-os]', (e, c) => {
        const sid = c.dataset.os, d = +c.dataset.od, row = sh.cells[sid];
        if (mode === 'wish') {
          const set = new Set(sh.wishes[sid] || []);
          set.has(d) ? set.delete(d) : set.add(d);
          sh.wishes[sid] = [...set].sort((a, b) => a - b); sh.submitted[sid] = true;
          if (sid === formSid) { formSel = new Set(sh.wishes[sid]); drawForm(); }
        } else {
          row[d - 1] = CODES[(CODES.indexOf(row[d - 1]) + 1) % CODES.length];
          if (sh.status.startsWith('確定')) sh.status = '確定後に修正';
        }
        KD.db.save(); draw();
      });
      KD.on(el, 'click', '[data-omode]', (e, b) => { mode = b.dataset.omode; draw(); });
      KD.on(el, 'click', '[data-owd]', (e, b) => {
        const d = +b.dataset.owd;
        if (formSel.has(d)) formSel.delete(d);
        else { if (formSel.size >= 3) { KD.toast('希望休は月3日までです'); return; } formSel.add(d); }
        drawForm();
      });
      KD.on(el, 'change', '#wStaff', (e, s) => { formSid = s.value; formSel = new Set(sh.wishes[formSid] || []); formNote = sh.notes[formSid] || ''; drawForm(); });
      KD.on(el, 'input', '#wNote', (e, i) => { formNote = i.value; });
      KD.on(el, 'click', '[data-oact]', async (e, b) => {
        const a = b.dataset.oact;
        if (a === 'wsubmit') {
          sh.wishes[formSid] = [...formSel].sort((x, y) => x - y); sh.submitted[formSid] = true;
          if (formNote) sh.notes[formSid] = formNote; else delete sh.notes[formSid];
          KD.db.save(); draw(); drawForm();
          KD.toast(`希望休を受け付けました（${formSel.size}日）。勤務表に赤い点で表示されます`);
        } else if (a === 'auto') {
          b.disabled = true; b.textContent = '作成中…';
          await KD.sleep(700);
          sh.cells = autoAssign(staff, nm, sh.wishes, rq); sh.status = '自動作成（未確定）';
          KD.db.save(); draw();
          b.disabled = false; b.textContent = '⚙ 自動作成（希望休を守る）';
          const A = analyzeShift(sh, staff, nm, rq);
          KD.toast(`自動作成しました：希望休 ${KD.sum(staff.map((s) => (sh.wishes[s.id] || []).length))}日分を反映／アラート ${A.alerts.length}件`, 3200);
        } else if (a === 'fix') {
          const A = analyzeShift(sh, staff, nm, rq);
          const doFix = () => { sh.status = `確定（${KD.md(T)}）`; KD.db.save(); draw(); KD.toast('勤務表を確定し、職員のスマホに公開しました（デモ）'); };
          if (A.alerts.some((x) => x.level === 'bad')) KD.modal({ title: 'アラートが残っています', body: `<p>重要なアラートが ${A.alerts.filter((x) => x.level === 'bad').length} 件あります。このまま確定しますか？</p>`, actions: [{ label: 'もどる' }, { label: 'このまま確定', cls: 'danger', onClick: doFix }] });
          else doFix();
        } else if (a === 'print') window.print();
        else if (a === 'remind') KD.toast(`未提出の職員にリマインドを送りました（デモ）`);
      });
      draw(); drawForm();
    },
  });

  /* =====================================================================
   * 2. 勤怠・残業の集計、有給残管理
   * ===================================================================== */
  const hm = (min) => { if (min == null) return '—'; const nx = min >= 1440; const m = nx ? min - 1440 : min; return `${nx ? '翌' : ''}${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
  const PUNCH_PLAN = { 早: [420, 960], 日: [540, 1080], 遅: [660, 1200], 夜: [990, 1990] };
  KD.seed('office_punches', () => {
    const r = KD.rng(515), out = [];
    KD.db.list('staff').forEach((s) => {
      for (let d = -6; d <= 0; d++) {
        if (r() < (s.employment === '常勤' ? 0.28 : 0.45)) continue;
        const sc = !isCare(s) ? '日' : KD.pick(r, s.night ? ['早', '日', '遅', '夜'] : ['早', '日', '遅']);
        const [st, en] = PUNCH_PLAN[sc];
        const inMin = st - (4 + Math.floor(r() * 14));
        let outMin = en + (s.overtime >= 18 ? 20 + Math.floor(r() * 80) : Math.floor(r() * 25));
        if (d === 0 && (sc === '遅' || sc === '夜')) outMin = null; // 勤務中
        const miss = d < 0 && r() < 0.06;
        out.push({ id: `pu-${s.id}-${d + 7}`, facilityId: s.facilityId, sid: s.id, date: KD.daysFromToday(d), shift: sc, in: inMin, out: miss ? null : outMin, missing: miss, fixed: false });
      }
    });
    return out;
  });
  /** 年度内の月別残業（4月〜今月）。今月は staff.overtime */
  const otHistory = (s) => {
    const r = KD.rng(hashStr(s.id) + 11), months = [];
    let d = pd(fyStart());
    while (d <= T) { months.push({ y: d.getFullYear(), m: d.getMonth() + 1 }); d = new Date(d.getFullYear(), d.getMonth() + 1, 1); }
    return months.map((m, i) => (i === months.length - 1 ? s.overtime : Math.round(Math.max(0, s.overtime * (0.55 + r() * 0.5) + (r() - 0.5) * 4))));
  };
  const grantDays = (years) => (years < 1.5 ? 10 : years < 2.5 ? 11 : years < 3.5 ? 12 : years < 4.5 ? 14 : years < 5.5 ? 16 : years < 6.5 ? 18 : 20);
  /** 有給：付与基準日（入社6か月後の応当日）・年5日の取得義務の期限 */
  const leaveInfo = (s) => {
    const first = pd(addMonthsYmd(s.hired, 6));
    if (first > T) return { target: false, note: '付与前（入社6か月未満）' };
    let start = new Date(T.getFullYear(), first.getMonth(), 1);
    if (start > T) start = new Date(T.getFullYear() - 1, first.getMonth(), 1);
    const deadline = KD.addDays(new Date(start.getFullYear() + 1, start.getMonth(), 1), -1);
    const years = (start - first) / (365.25 * 86400000) + 0.5;
    const full = grantDays(years);
    const grant = s.employment === '常勤' ? full : Math.floor(full * (s.fte || 0.6));
    const target = grant >= 10;
    const need = target ? Math.max(0, 5 - s.paidUsed) : 0;
    return { target, grant, start: KD.ymd(start), deadline: KD.ymd(deadline), need, left: KD.diffDays(deadline), note: target ? '' : `比例付与 ${grant}日（義務の対象外）` };
  };

  KD.page({
    id: 'office/attendance', area: 'office', group: '人・勤務', nav: '勤怠・残業・有給', title: '勤怠・残業の集計と有給残の管理', ai: false,
    desc: '月次の残業を一覧にし、36協定の目安（月45時間）に近い職員を早めに把握。年5日の有給取得義務の未達者もアラートで知らせます。',
    render(root) {
      const p = this, f = fid(), fac = KD.facility();
      let tab = 'ot', punchDay = KD.daysFromToday(-1);
      const el = mount(root, KD.pageHead(p, `<button class="btn" data-oact="csv">給与ソフト用に出力</button>`) + `<div id="aKpi" class="grid g4"></div><div id="aAlert" class="mt"></div>
        <div class="grid g-side mt"><div class="card"><div class="tabs" id="aTabs"></div><div id="aBody"></div></div>
        <div class="card"><h2>施設の平均残業（月・1人あたり）</h2><div id="aChart"></div><p class="small muted" style="margin:6px 0 0">点線は注意ライン 20時間。36協定の原則の上限は 月45時間・年360時間です。</p></div></div>`);
      const draw = () => {
        const staff = KD.staff(f);
        const ot = staff.map((s) => ({ s, cur: s.overtime, fy: KD.sum(otHistory(s)) })).sort((a, b) => b.cur - a.cur);
        const lv = staff.map((s) => ({ s, ...leaveInfo(s) }));
        const over20 = ot.filter((x) => x.cur >= 20), over45 = ot.filter((x) => x.cur >= 45 || x.fy >= 360);
        const lvNG = lv.filter((x) => x.target && x.need > 0).sort((a, b) => a.left - b.left);
        const punches = KD.db.list('office_punches', (x) => x.facilityId === f);
        const miss = punches.filter((x) => x.missing && !x.fixed);
        $('#aKpi', el).innerHTML = KD.kpi('今月の平均残業', (KD.avg(ot.map((x) => x.cur))).toFixed(1), '時間', `${esc(fac.name)}・${staff.length}人`)
          + KD.kpi('月20時間以上', over20.length, '人', over45.length ? `うち45時間超・年360時間超のおそれ ${over45.length}人` : '45時間超はなし')
          + KD.kpi('有給 年5日の未達', lvNG.length, '人', lvNG.length ? `最短の期限 ${KD.md(lvNG[0].deadline)}` : '全員達成見込み')
          + KD.kpi('打刻漏れ（直近7日）', miss.length, '件', miss.length ? '打刻タブで修正' : 'なし');
        const al = [];
        ot.filter((x) => x.cur >= 30).forEach((x) => al.push(`<div class="alert ${x.cur >= 45 ? 'bad' : 'warn'}" style="margin-top:6px"><b>残業</b><span>${esc(x.s.name)}さん（${esc(x.s.role)}）：今月 ${x.cur}時間・年度累計 ${x.fy}時間。${x.cur >= 45 ? '36協定の月45時間を超えています（特別条項の手続きを確認）' : '月末までに45時間に届くおそれ。業務の割り振りを見直してください'}</span></div>`));
        lvNG.filter((x) => x.left <= 120).forEach((x) => al.push(`<div class="alert ${x.left <= 60 ? 'bad' : 'warn'}" style="margin-top:6px"><b>有給</b><span>${esc(x.s.name)}さん：取得 ${x.s.paidUsed}日（あと${x.need}日）。期限 ${KD.jdate(x.deadline)}まで残り${x.left}日</span></div>`));
        $('#aAlert', el).innerHTML = al.join('') || '<div class="alert ok"><b>OK</b><span>残業・有給とも、注意が必要な職員はいません。</span></div>';
        $('#aTabs', el).innerHTML = [['ot', `残業（${over20.length}）`], ['leave', `有給（未達${lvNG.length}）`], ['punch', `打刻（漏れ${miss.length}）`]].map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-otab="${k}">${l}</button>`).join('');
        let body = '';
        if (tab === 'ot') {
          body = KD.table(['職員', '職種', '今月の残業', '', '年度累計', '状態'], ot.map((x) => {
            const c = x.cur >= 45 ? 'var(--rose)' : x.cur >= 20 ? 'var(--warm)' : '';
            const tag = x.cur >= 45 || x.fy >= 360 ? '<span class="tag rose">36協定 超過のおそれ</span>' : x.cur >= 20 ? '<span class="tag warm">要注意</span>' : '<span class="tag">適正</span>';
            return [`${KD.avatar(x.s.name, 24)} ${esc(x.s.name)}`, `${esc(x.s.role)}<div class="small muted">${x.s.employment}</div>`, `<b>${x.cur}</b>h`, `<div style="width:110px">${KD.meter(x.cur / 45, c)}</div>`, `${x.fy}h <span class="small muted">/360</span>`, tag];
          }), { numCols: [2, 4] });
        } else if (tab === 'leave') {
          body = KD.table(['職員', '付与日数', '取得済', '残日数', '年5日の義務', '期限', ''], lv.sort((a, b) => (b.need || 0) - (a.need || 0)).map((x) => [
            esc(x.s.name), x.target || x.grant ? `${x.grant}日` : '—', `${x.s.paidUsed}日`, `${x.s.paidLeft}日`,
            !x.target ? `<span class="tag gray">${esc(x.note)}</span>` : x.need ? `<span class="tag ${x.left <= 60 ? 'rose' : 'warm'}">あと${x.need}日</span>` : '<span class="tag">達成</span>',
            x.target ? `${KD.md(x.deadline)}<div class="small muted">残り${x.left}日</div>` : '—',
            x.target && x.need ? `<button class="btn sm" data-oleave="${x.s.id}">取得日を登録</button>` : '',
          ]), { numCols: [1, 2, 3] });
        } else {
          const days = [...new Set(punches.map((x) => x.date))].sort().reverse();
          const list = punches.filter((x) => x.date === punchDay).sort((a, b) => a.in - b.in);
          body = `<div class="chips" style="margin-bottom:10px">${days.map((d) => `<button class="chip ${d === punchDay ? 'on' : ''}" data-oday="${d}">${KD.md(d)}${punches.some((x) => x.date === d && x.missing && !x.fixed) ? ' ⚠' : ''}</button>`).join('')}</div>`
            + KD.table(['職員', '勤務', '出勤', '退勤', '残業', '状態'], list.map((x) => {
              const s = KD.staffById(x.sid) || { name: '?' };
              const otMin = x.out != null ? Math.max(0, x.out - PUNCH_PLAN[x.shift][1]) : 0;
              const state = x.missing && !x.fixed ? `<span class="tag rose">退勤の打刻漏れ</span> <button class="btn sm" data-ofix="${x.id}">修正</button>` : x.fixed ? '<span class="tag blue">修正済（承認待ち）</span>' : x.out == null ? '<span class="tag blue">勤務中</span>' : '<span class="tag">正常</span>';
              return [esc(s.name), `<span class="tag gray">${x.shift}</span>`, hm(x.in), hm(x.out), x.out != null ? `${Math.floor(otMin / 60)}:${String(otMin % 60).padStart(2, '0')}` : '—', state];
            }), { numCols: [2, 3, 4] });
        }
        $('#aBody', el).innerHTML = body;
        const mon = KD.monthly(f);
        const max = Math.max(...mon.map((m) => m.overtime));
        KD.chart.bar($('#aChart', el), { labels: mon.map((m) => m.label), series: [{ name: '平均残業', data: mon.map((m) => m.overtime), colors: mon.map((m) => (m.overtime >= 20 ? '#e8875a' : '#2a6db2')) }], unit: 'h', yMax: Math.max(25, Math.ceil(max / 5) * 5 + 5), lines: [{ value: 20, label: '20h' }] });
      };
      KD.on(el, 'click', '[data-otab]', (e, b) => { tab = b.dataset.otab; draw(); });
      KD.on(el, 'click', '[data-oday]', (e, b) => { punchDay = b.dataset.oday; draw(); });
      KD.on(el, 'click', '[data-oleave]', (e, b) => {
        const s = KD.staffById(b.dataset.oleave);
        KD.modal({ title: `${s.name}さんの有給取得日を登録`, body: `<div class="field"><label>取得日</label><input class="input" type="date" id="lvDate" value="${KD.daysFromToday(7)}"></div><p class="small muted">シフト作成画面の「休」にも反映する運用を想定しています。</p>`,
          actions: [{ label: 'やめる' }, { label: '登録する', cls: 'primary', onClick: () => { KD.db.update('staff', s.id, { paidUsed: s.paidUsed + 1, paidLeft: Math.max(0, s.paidLeft - 1) }); KD.toast('有給の取得予定を登録しました'); draw(); } }] });
      });
      KD.on(el, 'click', '[data-ofix]', (e, b) => {
        const x = KD.db.find('office_punches', b.dataset.ofix); const s = KD.staffById(x.sid);
        const def = PUNCH_PLAN[x.shift][1] + 15;
        KD.modal({ title: `打刻の修正：${s.name}さん ${KD.md(x.date)}`, body: `<div class="field"><label>退勤時刻（${x.shift}勤）</label><input class="input" id="fxT" value="${hm(def)}"></div><div class="field"><label>理由</label><select class="input"><option>打刻忘れ</option><option>カードの不具合</option><option>急変対応で打刻できず</option></select></div>`,
          actions: [{ label: 'やめる' }, { label: '修正を申請', cls: 'primary', onClick: (m) => { const v = $('#fxT', m).value.replace('翌', ''); const [hh, mm] = v.split(':').map(Number); let mins = (hh || 0) * 60 + (mm || 0); if (x.shift === '夜' && mins < 720) mins += 1440; KD.db.update('office_punches', x.id, { out: mins, fixed: true }); KD.toast('修正を申請しました（施設長の承認待ち）'); draw(); } }] });
      });
      KD.on(el, 'click', '[data-oact]', () => KD.toast('勤怠データを給与ソフト取込用のCSVに出力しました（デモ）'));
      draw();
    },
  });

  /* =====================================================================
   * 3. 稼働率・空床・入退所の管理
   * ===================================================================== */
  const ROOM_LAYOUT = {
    f1: { units: ['東1', '東2', '東3', '東4', '西1', '西2', '西3', '西4'], per: 10, base: 101 },
    f2: { units: ['2階', '3階'], per: 25, base: 201 },
    f3: { units: ['さくら', 'もみじ'], per: 9, base: 1 },
  };
  const roomList = (f) => { const L = ROOM_LAYOUT[f] || { units: ['全室'], per: KD.db.find('facilities', f).capacity, base: 1 }; const out = []; L.units.forEach((u, ui) => { for (let i = 0; i < L.per; i++) out.push({ no: L.base + ui * L.per + i, unit: u }); }); return out; };
  const ROOM_STATUS = { v: '空床', c: '清掃・修繕中', p: '入所予定' };
  KD.seed('office_rooms', () => {
    const out = [];
    KD.db.list('facilities').forEach((fac) => {
      const r = KD.rng(hashStr(fac.id) + 3), lt = KD.latest(fac.id);
      const vacant = fac.capacity - Math.round((fac.capacity * lt.occupancy) / 100);
      const used = new Set(KD.db.list('residents', (x) => x.facilityId === fac.id).map((x) => x.room));
      const pool = roomList(fac.id).filter((x) => !used.has(x.no));
      for (let i = 0; i < vacant && pool.length; i++) {
        const x = pool.splice(Math.floor(r() * pool.length), 1)[0];
        const st = i === 0 && vacant > 2 ? 'p' : i === 1 ? 'c' : 'v';
        out.push({ id: `rm-${fac.id}-${x.no}`, facilityId: fac.id, no: x.no, status: st, since: KD.daysFromToday(-(3 + Math.floor(r() * 30))), plan: st === 'p' ? { name: '増田 千代', date: KD.daysFromToday(6) } : null });
      }
    });
    return out;
  });
  KD.seed('office_waiting', () => {
    const FAM = ['青木', '石田', '上野', '岡本', '片山', '北村', '久保', '小松', '坂口', '島田', '杉本', '高木', '戸田', '中島', '西川', '野村', '浜田', '平野', '福田', '三浦'];
    const GIV = ['よし子', '正夫', 'ツル', '和夫', '敏子', '光子', '昭', '信子', '久雄', 'チヨ'];
    const out = [];
    KD.db.list('facilities').forEach((fac, fi) => {
      const r = KD.rng(900 + fi), n = Math.min(8, KD.latest(fac.id).waiting);
      for (let i = 0; i < n; i++) {
        const care = fac.id === 'f1' ? 3 + Math.floor(r() * 3) : 1 + Math.floor(r() * 4);
        out.push({ id: `wt-${fac.id}-${i}`, facilityId: fac.id, name: `${FAM[(i * 3 + fi * 7) % FAM.length]} ${GIV[(i + fi) % GIV.length]}`, age: 78 + Math.floor(r() * 16), care,
          applied: KD.daysFromToday(-(20 + Math.floor(r() * 400))), score: Math.round(40 + care * 8 + r() * 25), from: KD.pick(r, ['在宅（独居）', '在宅（家族介護）', '老健', '病院（退院調整中）', '他施設']), status: i === 0 ? '入所予定' : KD.pick(r, ['面談済', '面談済', '未面談', '判定待ち']) });
      }
    });
    return out;
  });

  KD.page({
    id: 'office/occupancy', area: 'office', group: '施設の運営', nav: '稼働率・空床・入退所', title: '稼働率・空床・入退所の管理', ai: false,
    desc: '12か月の稼働率と入退所の推移、居室ごとの空き状況、待機者をひとつの画面で。空床の日数と機会損失もひと目でわかります。',
    render(root) {
      const p = this, f = fid(), fac = KD.facility();
      const el = mount(root, KD.pageHead(p, `<button class="btn" data-oact="print">印刷</button>`) + `<div id="oKpi" class="grid g4"></div><div id="oAlert"></div>
        <div class="grid g2 mt"><div class="card"><h2>稼働率の推移（12か月）</h2><div id="oC1"></div></div><div class="card"><h2>入所・退所の件数</h2><div id="oC2"></div></div></div>
        <div class="card mt"><div class="row" style="margin-bottom:8px"><h2 style="margin:0">居室の空き状況</h2><span class="small muted">空床をクリックすると、入所予定の登録ができます</span>
          <div class="of-legend right"><span class="of-room" style="min-height:0">入居中</span><span class="of-room v" style="min-height:0">空床</span><span class="of-room c" style="min-height:0">清掃・修繕中</span><span class="of-room p" style="min-height:0">入所予定</span></div></div><div id="oRooms"></div></div>
        <div class="card mt"><h2>待機者（申込者）一覧</h2><div id="oWait"></div></div>`);
      const draw = () => {
        const mon = KD.monthly(f), lt = mon[mon.length - 1], prev = mon[mon.length - 2];
        const rooms = KD.db.list('office_rooms', (x) => x.facilityId === f);
        const wait = KD.db.list('office_waiting', (x) => x.facilityId === f);
        const vacDays = KD.sum(rooms.filter((x) => x.status !== 'p').map((x) => -KD.diffDays(x.since)));
        const perBedDay = (lt.revenue + lt.fee) / Math.max(1, (fac.capacity * lt.occupancy) / 100) / 30;
        $('#oKpi', el).innerHTML = KD.kpi('今月の稼働率', lt.occupancy.toFixed(1), '%', `前月 ${prev.occupancy.toFixed(1)}%（${lt.occupancy - prev.occupancy >= 0 ? '+' : ''}${(lt.occupancy - prev.occupancy).toFixed(1)}pt）`)
          + KD.kpi('空床', rooms.length, `/${fac.capacity}床`, rooms.length ? `入所予定 ${rooms.filter((x) => x.status === 'p').length}・清掃中 ${rooms.filter((x) => x.status === 'c').length}` : '満床')
          + KD.kpi('今月の入所／退所', `${lt.admissions}／${lt.discharges}`, '件', `12か月計 入所${KD.sum(mon.map((m) => m.admissions))}・退所${KD.sum(mon.map((m) => m.discharges))}`)
          + KD.kpi('待機者', lt.waiting, '人', `面談済 ${wait.filter((x) => x.status === '面談済').length}人（一覧は上位${wait.length}人）`);
        const last3 = mon.slice(-4).map((m) => m.occupancy), drop = last3[0] - last3[last3.length - 1];
        $('#oAlert', el).innerHTML = (drop >= 3 ? `<div class="alert warn mt"><b>稼働率の低下</b><span>直近3か月で ${drop.toFixed(1)}pt 下がっています。退所が入所を上回っており、空床の埋め戻しが追いついていません。待機者の面談・判定を前倒ししましょう。</span></div>` : '')
          + (vacDays ? `<div class="alert info mt"><b>空床の機会損失</b><span>空床の延べ日数 ${vacDays}日 × 1床1日あたり約${KD.yen(perBedDay)} ＝ 約${KD.man(vacDays * perBedDay)}。空床期間を1週間縮めると、1床あたり約${KD.man(perBedDay * 7)}の改善です。</span></div>` : '');
        KD.chart.line($('#oC1', el), { labels: mon.map((m) => m.label), series: [{ name: '稼働率', data: mon.map((m) => m.occupancy), color: '#2a6db2' }], unit: '%', yMin: 100 - 4 * Math.ceil((100 - Math.min(...mon.map((m) => m.occupancy)) + 2) / 4), yMax: 100, bands: [{ from: 95, to: 100, color: '#e9f4ee' }] });
        KD.chart.bar($('#oC2', el), { labels: mon.map((m) => m.label), series: [{ name: '入所', data: mon.map((m) => m.admissions), color: '#1f7a57' }, { name: '退所', data: mon.map((m) => m.discharges), color: '#e8875a' }], unit: '件' });
        const resByRoom = {}; KD.residents(f).forEach((x) => (resByRoom[x.room] = x));
        const rmap = {}; rooms.forEach((x) => (rmap[x.no] = x));
        const all = roomList(f); let html = '';
        [...new Set(all.map((x) => x.unit))].forEach((u) => {
          html += `<div class="small" style="font-weight:700;margin:8px 0 4px">${esc(u)}</div><div class="of-rooms">`;
          all.filter((x) => x.unit === u).forEach((x) => {
            const v = rmap[x.no], res = resByRoom[x.no];
            if (v) html += `<div class="of-room ${v.status}" data-oroom="${v.id}" title="${ROOM_STATUS[v.status]}"><b>${x.no}</b>${v.status === 'p' ? esc(v.plan.name.split(' ')[0]) + ' ' + KD.md(v.plan.date).replace(/\(.\)/, '') : `${ROOM_STATUS[v.status].slice(0, 2)} ${-KD.diffDays(v.since)}日`}</div>`;
            else html += `<div class="of-room" title="${res ? esc(res.name) + '様' : '入居中'}"><b>${x.no}</b>${res ? esc(res.name.split(' ')[0]) : '入居中'}</div>`;
          });
          html += '</div>';
        });
        if (fac.shortStay) html += `<p class="small muted" style="margin:10px 0 0">※ このほか短期入所 ${fac.shortStay}床（本日の利用 ${fac.shortStay - 2}床）</p>`;
        $('#oRooms', el).innerHTML = html;
        $('#oWait', el).innerHTML = KD.table(['申込者', '年齢', '要介護', '現在の場所', '申込日', '優先度', '状況', ''], wait.slice().sort((a, b) => b.score - a.score).map((w) => [
          `<b>${esc(w.name)}</b> 様`, `${w.age}歳`, KD.careLabel(w.care), esc(w.from), `${KD.md(w.applied)}<div class="small muted">${-KD.diffDays(w.applied)}日待ち</div>`, `<b>${w.score}</b>点`,
          `<span class="tag ${w.status === '入所予定' ? 'blue' : w.status === '未面談' ? 'warm' : 'gray'}">${w.status}</span>`,
          w.status === '未面談' ? `<button class="btn sm" data-ointv="${w.id}">面談を記録</button>` : '',
        ]), { numCols: [1, 5] }) + `<p class="small muted" style="margin:8px 0 0">優先度は入所指針の評価項目（要介護度・介護者の状況・在宅生活の困難さ）からの点数（デモ）。</p>`;
      };
      KD.on(el, 'click', '[data-oroom]', (e, b) => {
        const v = KD.db.find('office_rooms', b.dataset.oroom);
        const cands = KD.db.list('office_waiting', (x) => x.facilityId === f && x.status !== '入所予定').sort((a, c) => c.score - a.score);
        const mm = KD.modal({ title: `${v.no}号室（${ROOM_STATUS[v.status]}・${-KD.diffDays(v.since)}日）`, body: `
          <div class="field"><label>状態</label><select class="input" id="rmSt">${Object.entries(ROOM_STATUS).map(([k, l]) => `<option value="${k}" ${k === v.status ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
          <div class="field"><label>入所予定者（待機者から選ぶ）</label><select class="input" id="rmW"><option value="">—</option>${cands.map((w) => `<option value="${w.id}">${esc(w.name)}様（${KD.careLabel(w.care)}・${w.score}点）</option>`).join('')}</select></div>
          <div class="field"><label>入所予定日</label><input class="input" type="date" id="rmD" value="${KD.daysFromToday(7)}"></div>
          <div class="row"><button class="btn sm" data-x="in">入居済みにする（空床を解除）</button></div>`,
          actions: [{ label: '閉じる' }, { label: '保存', cls: 'primary', onClick: (m) => {
            const wid = $('#rmW', m).value, st = $('#rmSt', m).value;
            if (wid) { const w = KD.db.find('office_waiting', wid); KD.db.update('office_waiting', wid, { status: '入所予定' }); KD.db.update('office_rooms', v.id, { status: 'p', plan: { name: w.name, date: $('#rmD', m).value } }); }
            else KD.db.update('office_rooms', v.id, { status: st, plan: st === 'p' ? v.plan || { name: '（未定）', date: $('#rmD', m).value } : null });
            KD.toast('居室の状態を保存しました'); draw();
          } }] });
        mm.addEventListener('click', (e2) => { if (e2.target.dataset && e2.target.dataset.x === 'in') { KD.db.remove('office_rooms', v.id); mm.remove(); KD.toast(`${v.no}号室を入居中にしました`); draw(); } });
      });
      KD.on(el, 'click', '[data-ointv]', (e, b) => { KD.db.update('office_waiting', b.dataset.ointv, { status: '面談済' }); KD.toast('面談済みにしました'); draw(); });
      KD.on(el, 'click', '[data-oact]', () => window.print());
      draw();
    },
  });

  /* =====================================================================
   * 4. 物品・おむつ・食材の在庫と発注
   * ===================================================================== */
  // [品目, 分類, 単位, 特養80床での1日使用量, 発注単位, 納期(日), 仕入先, 単価(円)]
  const INV_ITEMS = [
    ['テープ止めおむつ S', 'おむつ・パッド', '枚', 8, 80, 3, 'あおば衛材', 62],
    ['テープ止めおむつ M', 'おむつ・パッド', '枚', 30, 80, 3, 'あおば衛材', 68],
    ['テープ止めおむつ L', 'おむつ・パッド', '枚', 14, 64, 3, 'あおば衛材', 76],
    ['リハビリパンツ M', 'おむつ・パッド', '枚', 22, 84, 3, 'あおば衛材', 58],
    ['尿とりパッド（夜用）', 'おむつ・パッド', '枚', 60, 120, 3, 'あおば衛材', 34],
    ['尿とりパッド（日中用）', 'おむつ・パッド', '枚', 90, 180, 3, 'あおば衛材', 18],
    ['使い捨て手袋（M）', '衛生・感染対策', '枚', 600, 1000, 4, 'みなと医療器', 4],
    ['使い捨てエプロン', '衛生・感染対策', '枚', 120, 500, 4, 'みなと医療器', 9],
    ['手指消毒液（1L）', '衛生・感染対策', '本', 1.2, 12, 4, 'みなと医療器', 980],
    ['次亜塩素酸ナトリウム（5L）', '衛生・感染対策', '本', 0.25, 4, 4, 'みなと医療器', 1650],
    ['トロミ剤（2.5kg）', '食事・栄養', '袋', 0.12, 4, 5, 'ひかり栄養', 9800],
    ['栄養補助ゼリー', '食事・栄養', '個', 12, 96, 5, 'ひかり栄養', 145],
    ['米（30kg）', '食材', '袋', 0.45, 2, 2, 'しずはた米穀', 12800],
    ['冷凍野菜ミックス（1kg）', '食材', '袋', 6, 20, 2, '駿河フーズ', 420],
    ['ソフト食・ムース素材', '食材', 'kg', 3, 10, 3, '駿河フーズ', 1900],
    ['口腔ケアスポンジ', '衛生・感染対策', '本', 40, 500, 4, 'みなと医療器', 12],
  ];
  KD.seed('office_inventory', () => {
    const out = [];
    KD.db.list('facilities').forEach((fac) => {
      const r = KD.rng(hashStr(fac.id) + 41), k = fac.capacity / 80;
      INV_ITEMS.forEach(([name, cat, unit, perDay80, lot, lead, supplier, price], i) => {
        let pdv = perDay80 * k;
        if (cat === 'おむつ・パッド') pdv *= fac.id === 'f3' ? 0.35 : fac.id === 'f2' ? 0.6 : 1;
        pdv = pdv >= 10 ? Math.round(pdv) : Math.round(pdv * 100) / 100;
        const reorder = Math.ceil(pdv * (lead + 3));
        let days = 4 + r() * 20;
        if ((fac.id === 'f2' && name.includes('おむつ M')) || i === 4 || i === 8 || (fac.id === 'f1' && i === 10)) days = 1.5 + r() * 3; // 発注点割れを用意
        out.push({ id: `iv-${fac.id}-${i}`, facilityId: fac.id, name, cat, unit, perDay: pdv, lot, lead, supplier, price, reorder, stock: Math.max(1, Math.round(pdv * days)), onOrder: null });
      });
    });
    return out;
  });
  const fmtQ = (n) => (n >= 10 ? Math.round(n).toLocaleString('ja-JP') : Math.round(n * 10) / 10);
  const suggestQty = (it) => Math.max(it.lot, Math.ceil((it.perDay * 14 + it.reorder - it.stock) / it.lot) * it.lot);

  KD.page({
    id: 'office/inventory', area: 'office', group: '施設の運営', nav: '在庫・発注', title: '物品・おむつ・食材の在庫と発注', ai: false,
    desc: '1日の使用量から「あと何日もつか」を計算。発注点を割った品目を知らせ、仕入先ごとの発注書をまとめて作成します。',
    render(root) {
      const p = this, f = fid();
      let cat = 'すべて';
      const items = () => KD.db.list('office_inventory', (x) => x.facilityId === f);
      const sel = new Set(items().filter((x) => x.stock <= x.reorder && !x.onOrder).map((x) => x.id));
      const el = mount(root, KD.pageHead(p, `<button class="btn" data-oact="count">棚卸を入力</button><button class="btn primary" data-oact="po">発注書を作成</button>`) + `<div id="iKpi" class="grid g4"></div><div id="iAlert" class="mt"></div>
        <div class="grid g-side mt"><div class="card"><div class="chips" id="iCats" style="margin-bottom:10px"></div><div id="iTbl"></div></div>
        <div class="card"><h2>残り日数が少ない品目</h2><div id="iChart"></div><p class="small muted">発注点 ＝ 1日使用量 ×（納期＋予備3日）。推奨発注量は「2週間分＋発注点」まで補充する量を発注単位で切り上げ。</p></div></div>`);
      const draw = () => {
        const list = items(), low = list.filter((x) => x.stock <= x.reorder), crit = list.filter((x) => x.stock / x.perDay < 3);
        const ord = list.filter((x) => x.onOrder);
        $('#iKpi', el).innerHTML = KD.kpi('管理品目', list.length, '品目', `${KD.esc(KD.facility().name)}`) + KD.kpi('発注点割れ', low.length, '品目', low.length ? '発注が必要です' : 'なし') + KD.kpi('3日以内に在庫切れ', crit.length, '品目', crit.length ? crit.map((x) => x.name).slice(0, 2).join('・') : 'なし') + KD.kpi('発注中', ord.length, '品目', ord.length ? `最短の入荷 ${KD.md(ord.map((x) => x.onOrder.eta).sort()[0])}` : '—');
        $('#iAlert', el).innerHTML = low.filter((x) => !x.onOrder).map((x) => `<div class="alert ${x.stock / x.perDay < 3 ? 'bad' : 'warn'}" style="margin-top:6px"><b>発注点割れ</b><span>${esc(x.name)}：在庫 ${fmtQ(x.stock)}${x.unit}（約${(x.stock / x.perDay).toFixed(1)}日分）。納期${x.lead}日のため、今日中の発注をおすすめします。</span></div>`).join('');
        const cats = ['すべて', ...new Set(list.map((x) => x.cat))];
        $('#iCats', el).innerHTML = cats.map((c) => `<button class="chip ${c === cat ? 'on' : ''}" data-ocat="${c}">${c}</button>`).join('');
        $('#iTbl', el).innerHTML = KD.table(['', '品目', '在庫', '1日使用量', '残り日数', '発注点', '状態', ''], list.filter((x) => cat === 'すべて' || x.cat === cat).map((x) => {
          const d = x.stock / x.perDay, c = d < 3 ? 'var(--rose)' : x.stock <= x.reorder ? 'var(--warm)' : '';
          return [`<input type="checkbox" data-ochk="${x.id}" ${sel.has(x.id) ? 'checked' : ''}>`, `<b>${esc(x.name)}</b><div class="small muted">${esc(x.cat)}・${esc(x.supplier)}</div>`, `${fmtQ(x.stock)}${x.unit}`, `${fmtQ(x.perDay)}${x.unit}`,
            `<b style="color:${c || 'inherit'}">${d.toFixed(1)}日</b><div style="width:80px">${KD.meter(d / 21, c)}</div>`, `${fmtQ(x.reorder)}`,
            x.onOrder ? `<span class="tag blue">発注中 ${KD.md(x.onOrder.eta)}着</span>` : x.stock <= x.reorder ? '<span class="tag rose">発注点割れ</span>' : '<span class="tag">十分</span>',
            `<button class="btn sm" data-oin="${x.id}">${x.onOrder ? '入荷' : '入庫'}</button>`];
        }), { numCols: [2, 3, 5] });
        KD.chart.hbar($('#iChart', el), list.slice().sort((a, b) => a.stock / a.perDay - b.stock / b.perDay).slice(0, 8).map((x) => { const d = x.stock / x.perDay; return { label: x.name.replace(/（.+?）/, ''), value: Math.round(d * 10) / 10, color: d < 3 ? '#b5575a' : x.stock <= x.reorder ? '#e8875a' : '#1f7a57' }; }), { unit: '日', max: 21 });
        const po = $('[data-oact="po"]', el); if (po) po.textContent = `発注書を作成（${sel.size}品目）`;
      };
      KD.on(el, 'click', '[data-ocat]', (e, b) => { cat = b.dataset.ocat; draw(); });
      KD.on(el, 'change', '[data-ochk]', (e, c) => { c.checked ? sel.add(c.dataset.ochk) : sel.delete(c.dataset.ochk); draw(); });
      KD.on(el, 'click', '[data-oin]', (e, b) => {
        const x = KD.db.find('office_inventory', b.dataset.oin);
        if (x.onOrder) { KD.db.update('office_inventory', x.id, { stock: x.stock + x.onOrder.qty, onOrder: null }); KD.toast(`${x.name} を ${x.onOrder.qty}${x.unit} 入荷しました`); draw(); return; }
        KD.modal({ title: `入庫：${x.name}`, body: `<div class="field"><label>数量（${x.unit}）</label><input class="input" type="number" id="inQ" value="${x.lot}"></div>`, actions: [{ label: 'やめる' }, { label: '入庫する', cls: 'primary', onClick: (m) => { KD.db.update('office_inventory', x.id, { stock: x.stock + (+$('#inQ', m).value || 0) }); KD.toast('入庫しました'); draw(); } }] });
      });
      KD.on(el, 'click', '[data-oact]', (e, b) => {
        if (b.dataset.oact === 'count') {
          const list = items();
          KD.modal({ title: '棚卸（実在庫の入力）', wide: true, body: `<p class="small muted">実際に数えた数を入れると、帳簿の在庫を置き換えます。</p>${KD.table(['品目', '帳簿在庫', '実在庫'], list.map((x) => [esc(x.name), `${fmtQ(x.stock)}${x.unit}`, `<input class="input" style="max-width:120px" type="number" data-cnt="${x.id}" value="${x.stock}">`]), { numCols: [1] })}`,
            actions: [{ label: 'やめる' }, { label: '棚卸を確定', cls: 'primary', onClick: (m) => { let n = 0; m.querySelectorAll('[data-cnt]').forEach((i) => { const x = KD.db.find('office_inventory', i.dataset.cnt); const v = +i.value; if (x && v !== x.stock) { KD.db.update('office_inventory', x.id, { stock: v }); n++; } }); KD.toast(`棚卸を確定しました（差異 ${n}品目）`); draw(); } }] });
          return;
        }
        const list = items().filter((x) => sel.has(x.id));
        if (!list.length) { KD.toast('発注する品目にチェックを入れてください'); return; }
        const bySup = {}; list.forEach((x) => (bySup[x.supplier] = bySup[x.supplier] || []).push(x));
        const fac = KD.facility(); let total = 0;
        const body = `<div class="small muted">発注日 ${KD.jdate(T)} ／ 発注元 ${esc(KD.CORP.name)} ${esc(fac.name)}（担当：${esc(KD.me().name)}）</div>` + Object.entries(bySup).map(([sup, xs]) => {
          const sub = KD.sum(xs.map((x) => suggestQty(x) * x.price)); total += sub;
          return `<h3 class="mt">${esc(sup)} 御中 <span class="small muted">納期 ${xs[0].lead}日（${KD.md(KD.addDays(T, xs[0].lead))}着希望）</span></h3>` + KD.table(['品目', '数量', '単価', '金額'], xs.map((x) => [esc(x.name), `${fmtQ(suggestQty(x))}${x.unit}`, KD.yen(x.price), KD.yen(suggestQty(x) * x.price)]).concat([['<b>小計</b>', '', '', `<b>${KD.yen(sub)}</b>`]]), { numCols: [1, 2, 3] });
        }).join('') + `<p class="right" style="text-align:right;font-weight:800;margin-top:10px">合計（税別） ${KD.yen(total)}</p>`;
        KD.modal({ title: `発注書（${Object.keys(bySup).length}社・${list.length}品目）`, body, wide: true, actions: [{ label: '閉じる' }, { label: '印刷', onClick: () => { window.print(); return false; } }, { label: 'FAX・メールで送信済みにする', cls: 'primary', onClick: () => {
          list.forEach((x) => KD.db.update('office_inventory', x.id, { onOrder: { qty: suggestQty(x), eta: KD.daysFromToday(x.lead) } }));
          sel.clear(); KD.toast(`${list.length}品目を発注済みにしました`); draw();
        } }] });
      });
      draw();
    },
  });

  /* =====================================================================
   * 5. 研修受講記録と委員会議事録
   * ===================================================================== */
  const TRAININGS = [
    { key: 'abuse', name: '虐待防止', freq: 1, note: '年1回以上＋新規採用時' },
    { key: 'restraint', name: '身体拘束適正化', freq: 2, note: '年2回以上＋新規採用時' },
    { key: 'infection', name: '感染症の予防・まん延防止', freq: 2, note: '年2回以上（訓練を含む）' },
    { key: 'accident', name: '事故発生防止', freq: 2, note: '年2回以上' },
    { key: 'bcpInf', name: 'BCP（感染症）', freq: 2, note: '研修・訓練 年2回以上' },
    { key: 'bcpDis', name: 'BCP（自然災害）', freq: 2, note: '研修・訓練 年2回以上' },
    { key: 'dementia', name: '認知症介護基礎研修', freq: 1, once: true, target: (s) => s.quals.includes('無資格'), note: '医療・福祉の資格がない職員（義務）' },
    { key: 'suction', name: '喀痰吸引（フォローアップ）', freq: 1, target: (s) => s.quals.includes('喀痰吸引等研修') || s.role === '看護職員', note: '吸引を行う職員のみ' },
  ];
  const isTarget = (t, s) => (t.target ? t.target(s) : true);
  KD.seed('office_trainrec', () => {
    const r = KD.rng(1203), out = [], fs = fyStart();
    const span = Math.max(30, KD.diffDays(T, fs));
    KD.db.list('staff').forEach((s) => {
      TRAININGS.forEach((t) => {
        if (!isTarget(t, s)) return;
        let n;
        if (t.once) n = r() < 0.4 ? 1 : 0;
        else if (t.freq === 2) { const x = r(); n = x < 0.3 ? 2 : x < 0.82 ? 1 : 0; }
        else n = r() < 0.8 ? 1 : 0;
        for (let i = 0; i < n; i++) out.push({ id: KD.uid(), facilityId: s.facilityId, sid: s.id, key: t.key, date: t.once ? KD.daysFromToday(-(200 + Math.floor(r() * 500))) : KD.ymd(KD.addDays(pd(fs), Math.floor((span * (i + r())) / Math.max(1, n)))), how: KD.pick(r, ['集合研修', '動画研修', '動画研修', '施設内OJT']) });
      });
    });
    return out;
  });
  /** 年度内（一度きりの研修は期間を問わず）の受講回数 */
  const trainCount = (f, sid, t) => KD.db.list('office_trainrec', (x) => x.facilityId === f && x.sid === sid && x.key === t.key && (t.once || x.date >= fyStart())).length;
  const trainingGaps = (f) => TRAININGS.map((t) => {
    const tg = KD.staff(f).filter((s) => isTarget(t, s));
    return { t, targets: tg, none: tg.filter((s) => trainCount(f, s.id, t) === 0), part: tg.filter((s) => { const c = trainCount(f, s.id, t); return c > 0 && c < t.freq; }) };
  });

  const COMMITTEES = [
    { key: 'restraint', name: '身体拘束適正化検討委員会', months: 3, note: '3か月に1回以上（未実施は減算）' },
    { key: 'infection', name: '感染対策委員会', months: 3, note: 'おおむね3か月に1回以上' },
    { key: 'accident', name: '事故防止検討委員会', months: 3, note: '定期開催（当法人は3か月ごと）' },
    { key: 'abuse', name: '虐待防止検討委員会', months: 6, note: '定期開催（当法人は半年ごと）' },
    { key: 'bedsore', name: '褥瘡予防対策委員会', months: 3, note: '定期開催（3か月ごと）' },
    { key: 'productivity', name: '生産性向上委員会', months: 3, note: '利用者の安全・介護の質・職員の負担軽減（2027年3月末まで経過措置）' },
  ];
  const COMM_TOPICS = {
    restraint: [['身体拘束の実施状況（0件）を確認', 'センサーマット使用者2名の必要性を再評価', 'スピーチロック（言葉の拘束）の言い換え例を共有'], '拘束0件を継続。センサー1名は使用終了、言い換え例をフロアに掲示する。'],
    infection: [['インフルエンザ・ノロウイルス流行期の対策', '面会時の手指消毒と体調確認の徹底', '嘔吐物処理キットの配置・使い方の確認'], '各フロアに処理キットを追加配置。12月中に嘔吐物処理の訓練を行う。'],
    accident: [['前期のヒヤリハット・事故の分析', '夜間帯の転倒対策（巡視・センサーの見直し）', '再発防止策の実施状況の確認'], '夜間の転倒が多い入居者3名の巡視時間を変更。1か月後に効果を確認。'],
    abuse: [['不適切ケアのセルフチェック結果の共有', '虐待防止研修の受講状況', '相談窓口と通報の流れの再周知'], 'セルフチェックで多かった「待たせる声かけ」を研修テーマにする。'],
    bedsore: [['褥瘡ハイリスク者の確認（ブレーデンスケール）', '体位変換・除圧の実施状況', '栄養状態の評価（管理栄養士より）'], '仙骨部に発赤のある1名に高機能マットを導入。2週間ごとに評価。'],
    productivity: [['見守りセンサーの導入効果の検証', '記録の音声入力の試行結果', '介護助手への業務切り出し'], '夜間巡視をセンサー併用に変更する案を、次回までに職員アンケートで確認。'],
  };
  const COMM_LAST = { f1: { restraint: 104, infection: 40, accident: 25, abuse: 150, bedsore: 60, productivity: 70 }, f2: { restraint: 70, infection: 96, accident: 20, abuse: 200, bedsore: 50, productivity: 120 }, f3: { restraint: 50, infection: 85, accident: 30, abuse: 120, bedsore: 75, productivity: null } };
  KD.seed('office_committee', () => {
    const out = [];
    KD.db.list('facilities').forEach((fac) => {
      const st = KD.db.list('staff', (s) => s.facilityId === fac.id);
      COMMITTEES.forEach((c) => {
        const last = (COMM_LAST[fac.id] || {})[c.key];
        if (last == null) return;
        for (let i = 2; i >= 0; i--) {
          const [topics, decision] = COMM_TOPICS[c.key];
          out.push({ id: KD.uid(), facilityId: fac.id, key: c.key, date: KD.daysFromToday(-(last + i * c.months * 30)), attendees: st.slice(0, 5).map((s) => s.name).join('、'), topics: topics.join('／'), decision, by: st[1] ? st[1].name : '' });
        }
      });
    });
    return out;
  });
  const committeeStatus = (f) => COMMITTEES.map((c) => {
    const ms = KD.db.list('office_committee', (x) => x.facilityId === f && x.key === c.key).sort((a, b) => (a.date < b.date ? 1 : -1));
    const last = ms[0];
    const due = last ? addMonthsYmd(last.date, c.months) : null;
    return { c, ms, last, due, left: due ? KD.diffDays(due) : -1, none: !last };
  });

  KD.page({
    id: 'office/training', area: 'office', group: '施設の運営', nav: '研修・委員会', title: '研修受講記録と委員会議事録', ai: false,
    desc: '法定研修の受講状況を職員×研修のマトリクスで管理し、未受講者を自動で抽出。委員会の開催間隔と議事録もここで管理します。',
    render(root) {
      const p = this, f = fid();
      const el = mount(root, KD.pageHead(p, `<button class="btn" data-oact="bulk">研修の実施を登録</button><button class="btn primary" data-oact="minutes">＋ 議事録を追加</button>`) + `<div id="tKpi" class="grid g4"></div><div id="tAlert" class="mt"></div>
        <div class="card mt"><div class="row" style="margin-bottom:8px"><h2 style="margin:0">法定研修の受講状況（${pd(fyStart()).getFullYear()}年度）</h2><span class="small muted">セルをクリックすると今日の日付で受講を登録します</span></div><div id="tMtx" class="tbl-wrap"></div></div>
        <div class="grid g2 mt"><div class="card"><h2>委員会の開催状況</h2><div id="tComm"></div></div><div class="card"><h2>議事録</h2><div id="tMin"></div></div></div>`);
      const draw = () => {
        const staff = KD.staff(f), gaps = trainingGaps(f), cs = committeeStatus(f);
        let cells = 0, done = 0;
        gaps.forEach((g) => g.targets.forEach((s) => { cells++; if (trainCount(f, s.id, g.t) >= g.t.freq) done++; }));
        const noneStaff = new Set(); gaps.forEach((g) => g.none.forEach((s) => noneStaff.add(s.id)));
        const overdue = cs.filter((x) => x.left < 0);
        const dm = gaps.find((g) => g.t.key === 'dementia');
        const leftFy = KD.diffDays(fyEnd());
        $('#tKpi', el).innerHTML = KD.kpi('年度の受講完了率', Math.round((done / Math.max(1, cells)) * 100), '%', `${done}/${cells}（必要回数を満たした数）`) + KD.kpi('未受講がある職員', noneStaff.size, `/${staff.length}人`, `年度末まであと${leftFy}日`) + KD.kpi('認知症介護基礎研修', dm.none.length, '人未受講', `対象（無資格者）${dm.targets.length}人`) + KD.kpi('開催期限切れの委員会', overdue.length, '件', overdue.length ? overdue.map((x) => x.c.name.replace(/検討|対策/g, '')).slice(0, 2).join('・') : 'なし');
        const al = [];
        overdue.forEach((x) => al.push(`<div class="alert bad" style="margin-top:6px"><b>委員会</b><span>${esc(x.c.name)}：${x.none ? '未設置・開催記録なし' : `前回 ${KD.md(x.last.date)}から${-KD.diffDays(x.last.date)}日`}（${esc(x.c.note)}）</span></div>`));
        gaps.filter((g) => g.none.length).forEach((g) => al.push(`<div class="alert warn" style="margin-top:6px"><b>未受講</b><span>${esc(g.t.name)}：${g.none.length}人（${g.none.slice(0, 4).map((s) => esc(s.name)).join('、')}${g.none.length > 4 ? ' ほか' : ''}）${g.t.once ? '' : `・${esc(g.t.note)}`}</span></div>`));
        $('#tAlert', el).innerHTML = al.join('');
        $('#tMtx', el).innerHTML = `<table class="tbl of-mtx"><thead><tr><th>職員</th>${TRAININGS.map((t) => `<th title="${esc(t.note)}">${esc(t.name)}<div class="small" style="font-weight:500">${t.once ? '1回' : `年${t.freq}回`}</div></th>`).join('')}</tr></thead><tbody>${staff.map((s) => `<tr><td class="nowrap"><b>${esc(s.name)}</b><div class="small muted">${esc(s.role)}</div></td>${TRAININGS.map((t) => {
          if (!isTarget(t, s)) return '<td class="c na">—</td>';
          const n = trainCount(f, s.id, t), cl = n >= t.freq ? 'ok' : n > 0 ? 'part' : 'no';
          return `<td class="c ${cl}" data-otr="${s.id}|${t.key}" title="クリックで受講を登録">${t.once ? (n ? '修了' : '未') : `${n}/${t.freq}`}</td>`;
        }).join('')}</tr>`).join('')}</tbody></table>`;
        $('#tComm', el).innerHTML = KD.table(['委員会', '前回', '次回期限', ''], cs.map((x) => [`<b>${esc(x.c.name)}</b><div class="small muted">${esc(x.c.note)}</div>`, x.last ? KD.md(x.last.date) : '—', x.none ? '<span class="tag rose">未設置</span>' : `${KD.md(x.due)}<br>${dueTag(x.left)}`, `<button class="btn sm" data-oaddm="${x.c.key}">議事録</button>`]));
        const mins = KD.db.list('office_committee', (x) => x.facilityId === f).slice().sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 8);
        $('#tMin', el).innerHTML = mins.map((m) => `<div style="padding:8px 0;border-bottom:1px solid var(--line);cursor:pointer" data-omin="${m.id}"><div class="row"><b>${esc((COMMITTEES.find((c) => c.key === m.key) || {}).name)}</b><span class="small muted right">${KD.jdate(m.date)}</span></div><div class="small muted">${esc(m.topics)}</div></div>`).join('') || '<div class="empty">議事録がありません</div>';
      };
      const minutesModal = (key) => {
        const st = KD.staff(f);
        KD.modal({ title: '委員会の議事録を追加', wide: true, body: `
          <div class="grid g2"><div class="field"><label>委員会</label><select class="input" id="mK">${COMMITTEES.map((c) => `<option value="${c.key}" ${c.key === key ? 'selected' : ''}>${c.name}</option>`).join('')}</select></div>
          <div class="field"><label>開催日</label><input class="input" type="date" id="mD" value="${KD.ymd(T)}"></div></div>
          <div class="field"><label>出席者</label><input class="input" id="mA" value="${esc(st.slice(0, 5).map((s) => s.name).join('、'))}"></div>
          <div class="field"><label>議題</label><textarea class="input" id="mT">${esc(COMM_TOPICS[key || 'restraint'][0].join('\n'))}</textarea></div>
          <div class="field"><label>決定事項・次回までの対応</label><textarea class="input" id="mDc">${esc(COMM_TOPICS[key || 'restraint'][1])}</textarea></div>`,
          actions: [{ label: 'やめる' }, { label: '保存', cls: 'primary', onClick: (m) => {
            KD.db.add('office_committee', { facilityId: f, key: $('#mK', m).value, date: $('#mD', m).value, attendees: $('#mA', m).value, topics: $('#mT', m).value.split('\n').filter(Boolean).join('／'), decision: $('#mDc', m).value, by: KD.me().name });
            KD.toast('議事録を保存しました'); draw();
          } }] });
      };
      KD.on(el, 'click', '[data-otr]', (e, c) => {
        const [sid, key] = c.dataset.otr.split('|');
        KD.db.add('office_trainrec', { facilityId: f, sid, key, date: KD.ymd(T), how: '動画研修' });
        KD.toast(`${KD.staffById(sid).name}さん：${TRAININGS.find((t) => t.key === key).name} の受講を登録しました`); draw();
      });
      KD.on(el, 'click', '[data-oaddm]', (e, b) => minutesModal(b.dataset.oaddm));
      KD.on(el, 'click', '[data-omin]', (e, b) => {
        const m = KD.db.find('office_committee', b.dataset.omin);
        KD.modal({ title: `${(COMMITTEES.find((c) => c.key === m.key) || {}).name}（${KD.jdate(m.date)}）`, body: `<p><b>出席者</b><br>${esc(m.attendees)}</p><p><b>議題</b></p><ul>${m.topics.split('／').map((t) => `<li>${esc(t)}</li>`).join('')}</ul><p><b>決定事項</b><br>${esc(m.decision)}</p><p class="small muted">記録者：${esc(m.by)}</p>`, actions: [{ label: '閉じる' }, { label: '印刷', onClick: () => { window.print(); return false; } }] });
      });
      KD.on(el, 'click', '[data-oact]', (e, b) => {
        if (b.dataset.oact === 'minutes') { minutesModal('restraint'); return; }
        const st = KD.staff(f);
        const md = KD.modal({ title: '研修の実施を一括登録', wide: true, body: `
          <div class="grid g2"><div class="field"><label>研修</label><select class="input" id="bK">${TRAININGS.map((t) => `<option value="${t.key}">${t.name}</option>`).join('')}</select></div>
          <div class="field"><label>実施日</label><input class="input" type="date" id="bD" value="${KD.ymd(T)}"></div></div>
          <div class="field"><label>方法</label><select class="input" id="bH"><option>集合研修</option><option>動画研修</option><option>施設内OJT</option><option>外部研修</option></select></div>
          <div class="small muted" style="margin-bottom:6px">受講者（未受講の人に最初からチェック）</div>
          <div class="grid g3" id="bList"></div>`,
          actions: [{ label: 'やめる' }, { label: '登録する', cls: 'primary', onClick: (m) => {
            const key = $('#bK', m).value; let n = 0;
            m.querySelectorAll('[data-bs]:checked').forEach((c) => { KD.db.add('office_trainrec', { facilityId: f, sid: c.dataset.bs, key, date: $('#bD', m).value, how: $('#bH', m).value }); n++; });
            KD.toast(`${n}人の受講を登録しました`); draw();
          } }] });
        const fill = () => { const t = TRAININGS.find((x) => x.key === $('#bK', md).value); $('#bList', md).innerHTML = st.filter((s) => isTarget(t, s)).map((s) => `<label class="small"><input type="checkbox" data-bs="${s.id}" ${trainCount(f, s.id, t) < t.freq ? 'checked' : ''}> ${esc(s.name)}</label>`).join(''); };
        $('#bK', md).addEventListener('change', fill); fill();
      });
      draw();
    },
  });

  /* =====================================================================
   * 6. ★ 運営指導前の書類チェックリストと不足洗い出し
   * ===================================================================== */
  const ST3 = ['済', '一部', '未'];
  // [区分, キー, 項目, 連携データ, 担当の職種]
  const INSPECT_ITEMS = [
    ['人員', 'shiftdoc', '勤務表（予定・実績、職種別・4週分）', 'shift', '施設長'],
    ['人員', 'license', '資格証の写し（介護福祉士・看護師・介護支援専門員 等）', '', '生活相談員'],
    ['人員', 'contract', '雇用契約書・労働条件通知書', '', '施設長'],
    ['人員', 'fte', '常勤換算・人員配置（3:1）の計算表', '', '施設長'],
    ['運営', 'rules', '運営規程（最新の料金・定員を反映）', '', '施設長'],
    ['運営', 'important', '重要事項説明書（説明・同意・交付の記録）', '', '生活相談員'],
    ['運営', 'keiyaku', '入所（入居）契約書', '', '生活相談員'],
    ['運営', 'careplan', '施設サービス計画（ケアプラン）の説明・同意・交付', '', '介護支援専門員'],
    ['運営', 'restraint', '身体拘束適正化委員会の記録（3か月に1回以上）', 'committee:restraint', '施設長'],
    ['運営', 'infcomm', '感染対策委員会の記録', 'committee:infection', '看護職員'],
    ['運営', 'training', '研修の実施記録（虐待防止・身体拘束・感染症・事故防止）', 'training', '生活相談員'],
    ['運営', 'bcp', '業務継続計画（BCP）と研修・訓練の記録', 'docs:bcp', '施設長'],
    ['運営', 'abuse', '虐待防止の指針・委員会・担当者の選任', 'docs:abuse', '施設長'],
    ['運営', 'accident', '事故報告書・再発防止策の記録', 'incidents', '介護支援専門員'],
    ['運営', 'complaint', '苦情の受付・対応記録', '', '生活相談員'],
    ['運営', 'drill', '非常災害対策計画・避難訓練の記録（年2回）', 'maint', '施設長'],
    ['運営', 'publish', '重要事項のウェブサイト掲載（2025年度から義務）', '', '施設長'],
    ['報酬', 'kasan', '加算の届出（体制届）と算定要件の根拠', '', '施設長'],
    ['報酬', 'life', '科学的介護推進体制加算（LIFE）の提出記録', '', '介護支援専門員'],
    ['報酬', 'shogu', '介護職員等処遇改善加算の計画書・実績報告・職員への周知', '', '施設長'],
    ['報酬', 'kinou', '個別機能訓練計画書と実施記録', '', '機能訓練指導員'],
    ['報酬', 'yakin', '夜勤職員配置加算の算定根拠（夜勤の実績）', 'shift', '施設長'],
    ['報酬', 'koukuu', '口腔衛生管理・栄養管理の計画と記録', '', '介護支援専門員'],
  ];
  const INSPECT_DAYS = { f1: 38, f2: 75, f3: 120 };
  KD.seed('office_inspect', () => KD.db.list('facilities').map((fac) => {
    const r = KD.rng(hashStr(fac.id) + 77), states = {};
    INSPECT_ITEMS.forEach(([, key]) => { const x = r(); states[key] = x < 0.62 ? '済' : x < 0.86 ? '一部' : '未'; });
    states.publish = '未'; states.life = fac.id === 'f1' ? '一部' : states.life; states.rules = '済';
    return { id: fac.id, facilityId: fac.id, date: KD.daysFromToday(INSPECT_DAYS[fac.id] || 60), states, memos: {} };
  }));

  /** 他の画面のデータから、項目ごとの「気になる点」を集める */
  function inspectEvidence(f) {
    const ev = {};
    const cs = committeeStatus(f);
    cs.forEach((x) => {
      const key = x.c.key === 'restraint' ? 'restraint' : x.c.key === 'infection' ? 'infcomm' : x.c.key === 'abuse' ? 'abuse' : null;
      if (key && x.left < 0) (ev[key] = ev[key] || []).push(x.none ? `${x.c.name}の開催記録がありません` : `${x.c.name}：前回 ${KD.md(x.last.date)}から${-KD.diffDays(x.last.date)}日（期限 ${KD.md(x.due)} 超過）`);
    });
    const tgs = trainingGaps(f).filter((g) => g.none.length);
    if (tgs.length) ev.training = [`未受講あり：${tgs.slice(0, 4).map((g) => `${g.t.name} ${g.none.length}人`).join('・')}${tgs.length > 4 ? ` ほか${tgs.length - 4}研修` : ''}`];
    docStatus(f).filter((d) => d.left < 0).forEach((d) => {
      const key = d.key.includes('BCP') ? 'bcp' : d.key === 'abuse' ? 'abuse' : null;
      if (key) (ev[key] = ev[key] || []).push(`${d.name} の年次見直しが期限切れ（${-d.left}日）`);
    });
    const open = KD.db.list('incidents', (x) => x.facilityId === f && x.status !== '完了');
    if (open.length) ev.accident = [`再発防止策が「対策検討中」の事故・ヒヤリハット ${open.length}件`];
    maintStatus(f).filter((m) => m.left < 0 && (m.name.includes('訓練') || m.name.includes('消防'))).forEach((m) => (ev.drill = ev.drill || []).push(`${m.name} が期限切れ（${-m.left}日）`));
    const nm = nextMonth(), sh = KD.db.list('office_shift').find((x) => x.id === `${f}-${nm.ym}`);
    if (sh) { const A = analyzeShift(sh, shiftStaff(f), nm, shiftReq(f)); const bad = A.alerts.filter((a) => a.level === 'bad'); if (bad.length) (ev.shiftdoc = ev.shiftdoc || []).push(`来月の勤務表に重要アラート ${bad.length}件（${bad.map((a) => a.title).slice(0, 2).join('・')}）`); }
    return ev;
  }
  /** 手入力の状態と、連携データの気になる点を合わせた「実際の状態」 */
  const effState = (manual, evid) => (evid && evid.length && manual === '済' ? '一部' : manual);

  function inspectPlanText(f, insp, ev, tone) {
    const fac = KD.facility(), st = KD.staff(f);
    const byRole = (role) => (st.find((s) => s.role === role) || st[0]).name;
    const left = KD.diffDays(insp.date);
    const rows = INSPECT_ITEMS.map(([cat, key, label, , role]) => ({ cat, key, label, role, s: effState(insp.states[key], ev[key]), ev: ev[key] || [] }));
    const cnt = (s) => rows.filter((x) => x.s === s).length;
    const ready = Math.round(((cnt('済') + cnt('一部') * 0.5) / rows.length) * 100);
    const A_KEYS = ['restraint', 'abuse', 'bcp', 'training', 'infcomm', 'shogu', 'yakin', 'kasan', 'publish'];
    const isA = (x) => (x.cat === '報酬' && x.s === '未') || (A_KEYS.includes(x.key) && (x.s === '未' || x.ev.length));
    const A = rows.filter((x) => x.s !== '済' && isA(x));
    const B = rows.filter((x) => x.s === '未' && !isA(x));
    const C = rows.filter((x) => x.s === '一部' && !isA(x));
    const dA = KD.addDays(T, Math.max(3, Math.min(7, left - 21))), dB = KD.addDays(T, Math.max(7, Math.min(21, Math.round(left / 2)))), dC = KD.addDays(pd(insp.date), -7);
    const why = (x) => ({
      restraint: '3か月に1回以上の開催がないと身体拘束廃止未実施減算の対象', abuse: '指針・委員会・研修・担当者のいずれかが欠けると高齢者虐待防止措置未実施減算の対象', bcp: '計画の策定・見直しがないと業務継続計画未策定減算の対象',
      training: '研修記録は受講日・内容・受講者の名簿をそろえる', infcomm: '委員会の開催と結果の周知が必要', shogu: '要件を満たさないと返還の対象', yakin: '算定根拠（夜勤時間数）が示せないと返還の対象', kasan: '算定根拠が示せないと返還の対象', publish: '未掲載の場合は減算の対象となる見込み',
    }[x.key] || (x.cat === '報酬' ? '算定根拠の不備は返還につながる' : '指導で文書指摘になりやすい'));
    const line = (x, d) => `- **${x.label}**（${x.s}）：${x.ev.length ? x.ev.join('／') + '。' : ''}${why(x)}。→ 担当 ${byRole(x.role)}（${x.role}）／**${KD.md(d)}まで**`;
    const head = `# ${fac.name} 運営指導の準備状況（${KD.md(T)}時点）\n運営指導（予定 ${KD.jdate(insp.date)}）まで**あと${left}日**。確認項目${rows.length}件のうち、済${cnt('済')}件・一部${cnt('一部')}件・未${cnt('未')}件（準備率 約${ready}%）です。他の画面のデータ（研修・委員会・BCP・事故・勤務表）からも${Object.keys(ev).length}項目で不足を見つけました。`;
    if (tone === 'short') {
      return `${head}\n# 最優先（${KD.md(dA)}まで）\n${A.length ? A.map((x) => `- ${x.label}${x.ev.length ? '：' + x.ev[0] : ''}`).join('\n') : '- 減算・返還につながる不足はありません'}\n# そのほか\n- 未着手 ${B.length}件は${KD.md(dB)}まで、一部不足 ${C.length}件は${KD.md(dC)}までに整える`;
    }
    if (tone === 'staff') {
      const roles = [...new Set([...A, ...B, ...C].map((x) => x.role))];
      return `# 【お願い】運営指導（${KD.md(insp.date)}）に向けた書類の準備\n${fac.name}の皆さま、お疲れさまです。運営指導まであと${left}日です。担当ごとに、次の書類をそろえてください。\n` + roles.map((role) => {
        const xs = [...A, ...B, ...C].filter((x) => x.role === role);
        return `# ${byRole(role)}さん（${role}）\n` + xs.map((x) => `- ${x.label}${x.ev.length ? `（${x.ev[0]}）` : ''} … **${KD.md(A.includes(x) ? dA : B.includes(x) ? dB : dC)}まで**`).join('\n');
      }).join('\n') + `\n# 進め方\n- そろった書類は「運営指導」フォルダに項目番号順で保存し、この画面で「済」にしてください\n- ${KD.md(dC)}に施設長が最終確認を行います`;
    }
    return `${head}
# 優先度A：減算・返還につながるもの（${KD.md(dA)}まで）
${A.length ? A.map((x) => line(x, dA)).join('\n') : '- 該当なし。減算・返還につながる大きな不足は見つかりませんでした。'}
# 優先度B：未着手の書類（${KD.md(dB)}まで）
${B.length ? B.map((x) => line(x, dB)).join('\n') : '- 該当なし'}
# 優先度C：一部そろっていないもの（${KD.md(dC)}まで）
${C.length ? C.map((x) => `- ${x.label}：不足分（同意日・署名・最新版への差し替え）を確認。担当 ${byRole(x.role)}`).join('\n') : '- 該当なし'}
# 当日までの進め方
- ${KD.md(T)}：この一覧を職員に共有し、担当と期限を確定する
- ${KD.md(dA)}：優先度Aの対応状況を施設長が確認（未開催の委員会は臨時開催で記録を整える）
- ${KD.md(dB)}：未着手の書類をそろえ、自己点検シートを記入
- ${KD.md(dC)}：通しで最終確認（原本の保管場所・持ち出し準備）
- 当日は、勤務表・資格証・ケアプランの同意書を最初に求められることが多いため、すぐ出せる場所に置く`;
  }

  KD.page({
    id: 'office/inspection', area: 'office', group: '書類・ルール', nav: '運営指導の書類チェック', title: '運営指導前の書類チェックリストと不足洗い出し', ai: true,
    desc: '人員・運営・報酬の確認項目を「済／一部／未」で管理。研修や委員会、BCPなど他の画面のデータも根拠にして、AIが不足と対応の優先順位・期限を整理します。',
    render(root) {
      const p = this, f = fid();
      const insp = KD.db.find('office_inspect', f) || KD.db.add('office_inspect', { id: f, facilityId: f, date: KD.daysFromToday(60), states: {}, memos: {} });
      let tone = 'std', lastText = '';
      const el = mount(root, KD.pageHead(p, `<label class="small muted row" style="gap:6px">運営指導の予定日 <input class="input" type="date" id="iDate" value="${insp.date}" style="width:auto"></label>`) + `<div id="cKpi" class="grid g4"></div>
        <div class="grid g-side mt"><div class="card"><h2>確認項目チェックリスト</h2><div id="cList"></div></div>
        <div class="stack"><div class="card"><h2>★ 不足と対応の優先順位</h2>
          <div class="chips" id="cTone" style="margin-bottom:10px"></div>
          <button class="btn ai" data-oact="gen" style="width:100%;justify-content:center">AIで不足を洗い出す</button>
          <div class="mt">${KD.ai.box('AIの対応計画', '<div class="ai-placeholder">チェックリストと、研修・委員会・BCP・事故・勤務表のデータを読み込み、「いつまでに・誰が・何を」を整理します。</div>')}</div>
          <div class="row mt no-print"><button class="btn sm" data-oact="copy">コピー</button><button class="btn sm" data-oact="save">保存</button><button class="btn sm" data-oact="print">印刷</button></div></div>
          <div class="card"><h2>他の画面から見つかった不足</h2><div id="cEv"></div></div></div></div>`);
      const draw = () => {
        const ev = inspectEvidence(f);
        const rows = INSPECT_ITEMS.map(([cat, key, label, link]) => ({ cat, key, label, link, m: insp.states[key] || '未', ev: ev[key] }));
        const eff = rows.map((x) => effState(x.m, x.ev));
        const c = (s) => eff.filter((x) => x === s).length;
        const left = KD.diffDays(insp.date);
        $('#cKpi', el).innerHTML = KD.kpi('運営指導まで', left, '日', KD.jdate(insp.date)) + KD.kpi('済', c('済'), `/${rows.length}項目`, `準備率 約${Math.round(((c('済') + c('一部') * 0.5) / rows.length) * 100)}%`) + KD.kpi('一部不足', c('一部'), '項目', 'データ連携で自動判定を含む') + KD.kpi('未着手', c('未'), '項目', c('未') ? '優先順位はAIで確認' : 'なし');
        let h = '';
        ['人員', '運営', '報酬'].forEach((cat) => {
          h += `<h3 class="mt" style="margin-top:12px">${cat}に関する書類</h3>`;
          h += KD.table(['項目', '状態', ''], rows.filter((x) => x.cat === cat).map((x) => {
            const e = effState(x.m, x.ev);
            return [`${esc(x.label)}${x.ev ? `<div class="small" style="color:var(--rose)">⚠ ${x.ev.map(esc).join('／')}</div>` : ''}${x.link ? '<div class="small muted">データ連携あり</div>' : ''}`,
              `<div class="of-st">${ST3.map((s, i) => `<button class="${x.m === s ? 'on s' + i : ''}" data-ost="${x.key}|${s}">${s}</button>`).join('')}</div>`,
              e !== x.m ? '<span class="tag warm nowrap">データ上は一部</span>' : ''];
          }));
        });
        $('#cList', el).innerHTML = h;
        $('#cEv', el).innerHTML = Object.keys(ev).length ? `<ul class="small" style="margin:0;padding-left:1.2em">${Object.entries(ev).map(([k, v]) => `<li><b>${esc((INSPECT_ITEMS.find((x) => x[1] === k) || [])[2] || k)}</b><br>${v.map(esc).join('<br>')}</li>`).join('')}</ul>` : '<div class="alert ok"><b>OK</b><span>他の画面のデータに不足は見つかりません。</span></div>';
        $('#cTone', el).innerHTML = [['std', '標準（優先度別）'], ['short', '短く'], ['staff', '職員への指示文']].map(([k, l]) => `<button class="chip ${tone === k ? 'on' : ''}" data-otone="${k}">${l}</button>`).join('');
      };
      const gen = async () => { const out = $('.ai-out', el); lastText = inspectPlanText(f, insp, inspectEvidence(f), tone); await KD.ai.write(out, lastText, { thinkLabel: 'チェックリストと研修・委員会・BCPの記録を照合しています', think: 1200 }); };
      KD.on(el, 'click', '[data-ost]', (e, b) => { const [k, s] = b.dataset.ost.split('|'); insp.states[k] = s; KD.db.save(); draw(); });
      KD.on(el, 'click', '[data-otone]', (e, b) => { tone = b.dataset.otone; draw(); if (lastText) gen(); });
      KD.on(el, 'change', '#iDate', (e, i) => { if (i.value) { insp.date = i.value; KD.db.save(); draw(); } });
      KD.on(el, 'click', '[data-oact]', (e, b) => {
        const a = b.dataset.oact;
        if (a === 'gen') gen();
        else if (!lastText) KD.toast('先に「AIで不足を洗い出す」を押してください');
        else if (a === 'copy') copyText(lastText);
        else if (a === 'save') { KD.db.add('office_inspect_plans', { facilityId: f, date: KD.ymd(T), text: lastText, tone }); KD.toast('対応計画を保存しました'); }
        else if (a === 'print') window.print();
      });
      draw();
    },
  });

  /* =====================================================================
   * 7. ★ BCP・各種指針・マニュアルの作成と年次見直し
   * ===================================================================== */
  const DOCS = [
    ['BCP-inf', '感染症BCP（業務継続計画）', 12, '施設長'],
    ['BCP-dis', '自然災害BCP（業務継続計画）', 12, '施設長'],
    ['abuse', '高齢者虐待防止のための指針', 12, '施設長'],
    ['restraint', '身体拘束等の適正化のための指針', 12, '施設長'],
    ['accident', '事故発生の防止のための指針', 12, '介護支援専門員'],
    ['infection', '感染症の予防及びまん延防止のための指針', 12, '看護職員'],
    ['harassment', '職場におけるハラスメント対策の方針', 12, '施設長'],
    ['disaster', '非常災害対策計画（消防計画）', 12, '施設長'],
    ['emergency', '緊急時（急変・事故）対応マニュアル', 12, '看護職員'],
  ];
  const DOC_LAST = [380, 340, 200, 300, 150, 330, 420, 120, 60];
  const FAC_PROFILE = {
    f1: { flood: '想定浸水深 0.5〜3.0m（河川の氾濫・架空の想定）', tsunami: '津波浸水想定区域外', building: '鉄筋コンクリート造 2階建て（居室は1・2階）', hospital: 'みらい協力病院（架空）', stock: '3日分' },
    f2: { flood: '想定浸水深 0.5m未満（内水氾濫・架空の想定）', tsunami: '津波浸水想定区域外', building: '鉄筋コンクリート造 4階建て（居室は2・3階）', hospital: '駿河みなと病院（架空）', stock: '3日分' },
    f3: { flood: '想定浸水深 1.0〜2.0m（架空の想定）', tsunami: '津波浸水想定 0.3〜1.0m（架空の想定）', building: '木造 平屋建て', hospital: 'やいづ協力クリニック（架空）', stock: '3日分' },
  };
  KD.seed('office_docs', () => {
    const out = [];
    KD.db.list('facilities').forEach((fac, fi) => DOCS.forEach(([key, name, cycle, owner], i) => {
      const last = KD.daysFromToday(-(DOC_LAST[i] + ((fi * 37 + i * 13) % 50) - (fi ? 20 : 0)));
      out.push({ id: `dc-${fac.id}-${key}`, facilityId: fac.id, key, name, cycle, owner, last, ver: 2 + ((i + fi) % 3) });
    }));
    return out;
  });
  KD.seed('office_profile', () => KD.db.list('facilities').map((fac) => ({ id: fac.id, facilityId: fac.id, ...(FAC_PROFILE[fac.id] || FAC_PROFILE.f1) })));
  const docStatus = (f) => KD.db.list('office_docs', (x) => x.facilityId === f).map((d) => { const due = addMonthsYmd(d.last, d.cycle); return { ...d, due, left: KD.diffDays(due) }; });

  function docText(d, P, mode) {
    const fac = P.fac, st = KD.staff(fac.id), nights = shiftReq(fac.id).night;
    const tg = trainingGaps(fac.id), cs = committeeStatus(fac.id);
    const tr = (key) => tg.find((g) => g.t.key === key) || { targets: [], none: [], part: [] };
    const cm = (key) => cs.find((x) => x.c.key === key) || {};
    const base = `${fac.name}（${fac.type}・定員${fac.capacity}名${fac.shortStay ? `、短期入所${fac.shortStay}床` : ''}）／所在地 ${fac.area}／職員 ${st.length}名・夜勤 ${nights}名体制`;
    const T_ = {
      'BCP-inf': { toc: ['総則（目的・基本方針・推進体制）', '平時の対策（体制整備・感染防止・備蓄・研修と訓練）', '初動対応（感染疑い者の発生〜第一報）', '感染拡大防止の体制（ゾーニング・職員の確保・業務の優先順位）', '関係機関・ご家族との連絡', '職員の健康管理と心のケア', '見直しと訓練の記録'],
        pts: [`推進体制：責任者 ${fac.manager}（施設長）、感染対策担当は看護職員。夜間は夜勤 ${nights}名＋オンコール看護師で初動`, `備蓄：マスク・ガウン・手袋・消毒液を${P.stock}以上（在庫・発注画面の数値と連動して確認）`, `ゾーニング：陽性者は居室で療養し、${fac.id === 'f1' ? 'ユニット単位' : 'フロア単位'}で動線を分ける`, `職員が3割欠けた場合に続ける業務（食事・排泄・服薬・安否確認）と、減らす業務（入浴は清拭に、レクは中止）を事前に決める`, `協力医療機関（${P.hospital}）と、往診・入院調整の連絡手順を確認（2024年度改定で連携体制の整備が義務化）`, `研修・訓練は年2回以上。今年度 BCP（感染症）を2回受講済みの職員は ${tr('bcpInf').targets.length - tr('bcpInf').none.length - tr('bcpInf').part.length}/${tr('bcpInf').targets.length}人`] },
      'BCP-dis': { toc: ['総則（目的・想定する災害・基本方針）', '施設の立地とリスク（浸水・津波・土砂災害・地震）', '平時の対策（建物・設備の安全、備蓄、連絡網）', '発災時の初動（安否確認・避難判断・職員の参集）', '避難の方法（垂直避難・施設外避難）', '業務の優先順位と職員体制', '他施設・地域との連携（福祉避難所）', '研修・訓練と見直し'],
        pts: [`立地のリスク：${P.flood}。${P.tsunami}`, `建物：${P.building}。${/平屋/.test(P.building) ? '垂直避難ができないため、早めの施設外避難（法人内の他施設へ）を基本にする' : '浸水が見込まれる場合は上階への垂直避難を基本にする'}`, `避難の判断：警戒レベル3（高齢者等避難）で避難開始。夜間（夜勤 ${nights}名）は応援職員の参集を待たずに開始できる手順にする`, `備蓄：食料・飲料水・おむつ・薬を${P.stock}（目標7日分）、非常用電源で吸引器・冷蔵庫を動かせるか確認`, `職員の参集：徒歩・自転車で30分以内に来られる職員をリスト化（連絡網は年1回更新）`, `訓練は年2回以上（うち1回は夜間想定）。設備点検・訓練の期限は「修繕・点検の期限管理」画面と連動`] },
      abuse: { toc: ['基本的な考え方', '虐待防止検討委員会の設置と運営', '職員研修の実施', '虐待またはその疑いが生じた場合の対応', '相談・通報の体制（担当者）', '入居者・ご家族への指針の閲覧', 'その他（不適切ケアの防止）'],
        pts: ['身体的・心理的・性的・経済的虐待、介護放棄の5類型と、「不適切ケア」も防止の対象と明記', `虐待防止の担当者：${fac.manager}（施設長）。委員会は${cm('abuse').last ? `前回 ${KD.md(cm('abuse').last.date)}開催` : '未開催'}・定期開催（半年ごと）`, `研修は年1回以上＋新規採用時。今年度の未受講 ${tr('abuse').none.length}人`, '疑いを発見した職員は、ためらわずに担当者へ報告（報告した職員が不利益を受けないことを明記）', '市町村への通報は担当者が行い、事実確認・再発防止策を委員会で検討'] },
      restraint: { toc: ['基本的な考え方（身体拘束をしないケア）', '身体拘束適正化検討委員会', '緊急やむを得ない場合の3要件と手続き', '記録と家族への説明', '職員研修', '見直しの方法'],
        pts: ['「切迫性」「非代替性」「一時性」の3要件をすべて満たす場合のみ。判断は委員会（または施設長を含む複数職員）で行う', `委員会は3か月に1回以上（${cm('restraint').last ? `前回 ${KD.md(cm('restraint').last.date)}` : '記録なし'}）。未実施の場合は身体拘束廃止未実施減算の対象`, '実施した場合は、態様・時間・心身の状況・理由を記録し、ご家族へ説明', `研修は年2回以上＋新規採用時（2回目が未受講の職員 ${tr('restraint').none.length + tr('restraint').part.length}人）`, 'センサーマット・4点柵・ミトン・スピーチロック（言葉の拘束）の扱いも明記'] },
      accident: { toc: ['基本的な考え方', '事故防止検討委員会', 'ヒヤリハット・事故報告の流れ', '事故発生時の対応（受診・家族連絡・行政報告）', '再発防止策の検討と周知', '職員研修'],
        pts: [`直近6か月の事故・ヒヤリハット ${KD.db.list('incidents', (x) => x.facilityId === fac.id).length}件。多い種類と時間帯を委員会で分析`, '受診を伴う事故は市町村へ報告（様式・期限を明記）', '再発防止策は1か月後に効果を確認し、記録に残す', '研修は年2回以上＋新規採用時', '安全対策担当者を置き、外部の安全対策研修を受講（安全対策体制加算の要件）'] },
      infection: { toc: ['基本的な考え方', '感染対策委員会', '平常時の対策（標準予防策・健康管理）', '発生時の対応（報告・まん延防止）', '職員研修と訓練', '関係機関との連携'],
        pts: [`感染対策委員会はおおむね3か月に1回以上（${cm('infection').last ? `前回 ${KD.md(cm('infection').last.date)}` : '記録なし'}）`, '標準予防策（手指衛生・個人防護具・嘔吐物処理）を手順書に', `発生時は ${P.hospital} と保健所へ連絡。同じ症状が10名以上または全体の半数以上で保健所へ報告`, '研修・訓練は年2回以上＋新規採用時'] },
      harassment: { toc: ['方針（職場のハラスメントを許さない）', '対象となる行為（パワハラ・セクハラ・カスハラ）', '相談窓口', '相談後の対応と再発防止', '入居者・ご家族からのハラスメントへの対応', '研修'],
        pts: ['相談窓口：施設長と法人本部（匿名でも可）', '入居者・ご家族からの暴言・暴力（カスタマーハラスメント）も対象に含め、1人で抱えない手順にする', '相談者・協力者への不利益な取扱いを禁止'] },
      disaster: { toc: ['目的と適用範囲', '防火管理者と自衛消防組織', '火災予防の点検', '避難訓練（年2回以上、うち夜間想定）', '地震・風水害への備え', '消防設備の点検'],
        pts: [`防火管理者：${fac.manager}`, `夜間は夜勤 ${nights}名での初期消火・通報・避難誘導の分担を決める`, `${P.flood}。風水害時の避難判断は自然災害BCPと統一`, '消防設備点検（機器6か月・総合1年）の結果を添付'] },
      emergency: { toc: ['目的', '急変時の連絡体制（日中・夜間）', '救急要請の判断と手順', '事故発生時の対応', 'ご家族への連絡', '記録'],
        pts: ['夜間はオンコール看護師へ連絡、意識なし・呼吸停止は迷わず119番', `協力医療機関：${P.hospital}`, '救急隊へ渡す情報シート（既往歴・服薬・ACP）を各入居者分そろえる'] },
    }[d.key];
    if (!T_) return '';
    if (mode === 'new') {
      return `# ${d.name}（ひな形）\n${base}\n# 目次\n${T_.toc.map((t, i) => `- ${i + 1}. ${t}`).join('\n')}\n# 施設に合わせた要点\n${T_.pts.map((x) => `- ${x}`).join('\n')}\n# 次の一手\n- 目次ごとに担当を決め、${KD.md(KD.addDays(T, 21))}までに本文を作成\n- 完成後、委員会で承認し、職員への周知（研修）と掲示・ウェブサイトへの掲載を行う`;
    }
    const since = -KD.diffDays(d.last);
    const chg = [
      `職員名簿・連絡網を現在の職員 ${st.length}名に更新（前回見直しから${Math.floor(since / 30)}か月）`,
      ...T_.pts.slice(0, 3).map((x) => `${x} → 本文に反映されているか確認`),
      '2024年度介護報酬改定（BCP未策定減算・虐待防止措置未実施減算・協力医療機関との連携）の内容が反映されているか',
    ];
    return `# ${d.name} 見直し案（v${d.ver} → v${d.ver + 1}）\n前回の見直し ${KD.jdate(d.last)}（${since}日前）。${KD.diffDays(addMonthsYmd(d.last, d.cycle)) < 0 ? `**年次見直しの期限を${-KD.diffDays(addMonthsYmd(d.last, d.cycle))}日過ぎています。**` : `次回期限は ${KD.jdate(addMonthsYmd(d.last, d.cycle))}です。`}\n${base}\n# 変更が必要な点\n${chg.map((x) => `- ${x}`).join('\n')}\n# 変えずに残す章\n${T_.toc.slice(0, 3).map((t) => `- ${t}`).join('\n')}\n# 見直しの進め方\n- ${KD.md(KD.addDays(T, 7))}：担当（${d.owner}）が修正案を作成\n- ${KD.md(KD.addDays(T, 14))}：委員会で確認・承認し、議事録に残す\n- ${KD.md(KD.addDays(T, 30))}まで：職員へ周知（研修）し、改訂版を掲示`;
  }

  KD.page({
    id: 'office/bcp', area: 'office', group: '書類・ルール', nav: 'BCP・指針の作成と見直し', title: 'BCP・各種指針・マニュアルの作成と年次見直し', ai: true,
    desc: '施設に必要な計画・指針の最終見直し日と次回期限を一覧に。文書を選ぶと、施設の情報（定員・立地・職員体制）からAIがひな形や見直し案を作ります。',
    render(root) {
      const p = this, f = fid(), fac = KD.facility();
      const prof = KD.db.find('office_profile', f) || KD.db.add('office_profile', { id: f, facilityId: f, ...FAC_PROFILE.f1 });
      let selKey = (docStatus(f).sort((a, b) => a.left - b.left)[0] || {}).key, mode = 'review', lastText = '';
      const el = mount(root, KD.pageHead(p) + `<div id="bKpi" class="grid g4"></div>
        <div class="grid g2 mt"><div class="card"><h2>文書の一覧と見直し期限</h2><div id="bList"></div></div>
        <div class="stack"><div class="card"><h2>施設の情報 <span class="small muted" style="font-weight:500">（AIが文書に差し込みます）</span></h2><div id="bProf"></div></div>
        <div class="card"><h2 id="bTitle">★ AIで作成</h2><div class="chips" id="bMode" style="margin-bottom:10px"></div>
          <button class="btn ai" data-oact="gen" style="width:100%;justify-content:center">AIで作成する</button>
          <div class="mt">${KD.ai.box('AIの下書き', '<div class="ai-placeholder">左の一覧から文書を選び、「ひな形」か「見直し案」を選んで作成します。目次と、施設に合わせた要点を出します。</div>')}</div>
          <div class="row mt no-print"><button class="btn sm" data-oact="copy">コピー</button><button class="btn sm" data-oact="done">見直し完了として登録</button><button class="btn sm" data-oact="print">印刷</button></div></div></div></div>`);
      const draw = () => {
        const ds = docStatus(f).sort((a, b) => a.left - b.left);
        const over = ds.filter((d) => d.left < 0), soon = ds.filter((d) => d.left >= 0 && d.left <= 30);
        $('#bKpi', el).innerHTML = KD.kpi('管理している文書', ds.length, '件', esc(fac.name)) + KD.kpi('見直し期限切れ', over.length, '件', over.length ? over.map((d) => d.name.replace(/（.+?）|のための|等の/g, '')).slice(0, 2).join('・') : 'なし') + KD.kpi('30日以内に期限', soon.length, '件', soon.length ? `最短 ${KD.md(soon[0].due)}` : 'なし') + KD.kpi('BCP', ds.filter((d) => d.key.startsWith('BCP') && d.left >= 0).length, '/2 有効', '未策定・未見直しは減算の対象');
        $('#bList', el).innerHTML = ds.map((d) => `<button class="of-doc ${d.key === selKey ? 'on' : ''}" data-odoc="${d.key}"><span style="font-size:20px">${d.key.startsWith('BCP') ? '🛡' : '📄'}</span><span class="grow"><b>${esc(d.name)}</b><div class="small muted">v${d.ver}・最終見直し ${KD.jdate(d.last)}・担当 ${esc(d.owner)}</div></span><span style="text-align:right">${dueTag(d.left)}<div class="small muted">${KD.md(d.due)}</div></span></button>`).join('');
        const d = ds.find((x) => x.key === selKey);
        $('#bTitle', el).innerHTML = `★ AIで作成：${d ? esc(d.name) : ''}`;
        $('#bMode', el).innerHTML = [['review', '見直し案（前回からの変更点）'], ['new', '新規ひな形（目次＋要点）']].map(([k, l]) => `<button class="chip ${mode === k ? 'on' : ''}" data-obmode="${k}">${l}</button>`).join('');
      };
      const drawProf = () => {
        $('#bProf', el).innerHTML = `<div class="grid g2" style="gap:8px">
          <div class="field" style="margin:0"><label>定員</label><input class="input" value="${fac.capacity}名${fac.shortStay ? `＋短期入所${fac.shortStay}床` : ''}" disabled></div>
          <div class="field" style="margin:0"><label>所在地</label><input class="input" value="${esc(fac.area)}" disabled></div>
          <div class="field" style="margin:0"><label>浸水想定（架空）</label><input class="input" data-opf="flood" value="${esc(prof.flood)}"></div>
          <div class="field" style="margin:0"><label>津波（架空）</label><input class="input" data-opf="tsunami" value="${esc(prof.tsunami)}"></div>
          <div class="field" style="margin:0"><label>建物</label><input class="input" data-opf="building" value="${esc(prof.building)}"></div>
          <div class="field" style="margin:0"><label>協力医療機関</label><input class="input" data-opf="hospital" value="${esc(prof.hospital)}"></div>
          <div class="field" style="margin:0"><label>備蓄</label><select class="input" data-opf="stock">${['3日分', '5日分', '7日分'].map((x) => `<option ${prof.stock === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
          <div class="field" style="margin:0"><label>夜勤体制</label><input class="input" value="夜勤 ${shiftReq(f).night}名＋オンコール看護師" disabled></div></div>`;
      };
      const gen = async () => {
        const d = docStatus(f).find((x) => x.key === selKey); if (!d) return;
        lastText = docText(d, { ...prof, fac }, mode);
        await KD.ai.write($('.ai-out', el), lastText, { thinkLabel: `施設の情報と前回の${d.name}を読み込んでいます`, think: 1100 });
      };
      KD.on(el, 'click', '[data-odoc]', (e, b) => { selKey = b.dataset.odoc; draw(); gen(); });
      KD.on(el, 'click', '[data-obmode]', (e, b) => { mode = b.dataset.obmode; draw(); if (lastText) gen(); });
      KD.on(el, 'change', '[data-opf]', (e, i) => { prof[i.dataset.opf] = i.value; KD.db.save(); KD.toast('施設の情報を保存しました'); });
      KD.on(el, 'click', '[data-oact]', (e, b) => {
        const a = b.dataset.oact;
        if (a === 'gen') { gen(); return; }
        if (!lastText) { KD.toast('先に「AIで作成する」を押してください'); return; }
        if (a === 'copy') copyText(lastText);
        else if (a === 'print') window.print();
        else if (a === 'done') {
          const d = KD.db.list('office_docs').find((x) => x.facilityId === f && x.key === selKey);
          KD.db.update('office_docs', d.id, { last: KD.ymd(T), ver: d.ver + 1 });
          KD.toast(`${d.name} を v${d.ver} として見直し完了に登録しました（次回 ${KD.md(addMonthsYmd(KD.ymd(T), d.cycle))}）`, 3000); draw();
        }
      });
      draw(); drawProf();
    },
  });

  /* =====================================================================
   * 8. 預り金・小口現金の出納管理
   * ===================================================================== */
  const DEP_ITEMS = { 理美容: [2200, 3300], 日用品: [300, 1800], 受診費: [500, 3200], 'おやつ・嗜好品': [200, 900], 衣類: [1500, 4800], 'クリーニング': [600, 1500] };
  KD.seed('office_deposit', () => {
    const r = KD.rng(808), out = [];
    KD.db.list('residents').forEach((res) => {
      out.push({ id: KD.uid(), facilityId: res.facilityId, rid: res.id, date: KD.daysFromToday(-40), type: '入金', item: '前月繰越', amount: 5000 + Math.round(r() * 30) * 500, receipt: true });
      out.push({ id: KD.uid(), facilityId: res.facilityId, rid: res.id, date: KD.daysFromToday(-36), type: '入金', item: `ご家族より預り（${res.family.name}様）`, amount: KD.pick(r, [10000, 20000, 30000]), receipt: true });
      const n = 3 + Math.floor(r() * 5);
      for (let i = 0; i < n; i++) {
        const item = KD.pick(r, Object.keys(DEP_ITEMS)), [lo, hi] = DEP_ITEMS[item];
        out.push({ id: KD.uid(), facilityId: res.facilityId, rid: res.id, date: KD.daysFromToday(-Math.floor(r() * 34)), type: '出金', item, amount: Math.round((lo + r() * (hi - lo)) / 10) * 10, receipt: r() > 0.08 });
      }
    });
    return out;
  });
  KD.seed('office_petty', () => {
    const r = KD.rng(606), out = [], m1 = KD.ymd(new Date(T.getFullYear(), T.getMonth(), 1));
    const ITEMS = [['切手・郵送料', 84, 1200], ['電池・電球', 300, 1600], ['来客用お茶菓子', 500, 1500], ['文具', 200, 1800], ['駐車場代（受診付き添い）', 300, 800], ['宅配便', 800, 1500], ['園芸用品（花壇）', 500, 2400]];
    KD.db.list('facilities').forEach((fac) => {
      out.push({ id: KD.uid(), facilityId: fac.id, date: m1, type: '入金', item: '補充（法人本部より）', amount: 50000, receipt: true });
      const n = Math.min(10, T.getDate() + 2);
      for (let i = 0; i < n; i++) { const [it, lo, hi] = KD.pick(r, ITEMS); out.push({ id: KD.uid(), facilityId: fac.id, date: KD.ymd(KD.addDays(pd(m1), Math.floor(r() * T.getDate()))), type: '出金', item: it, amount: Math.round((lo + r() * (hi - lo)) / 10) * 10, receipt: r() > 0.1 }); }
    });
    return out;
  });
  KD.seed('office_cashcheck', () => KD.db.list('facilities').map((fac) => ({ id: KD.uid(), facilityId: fac.id, kind: '小口現金', date: KD.ymd(KD.addDays(new Date(T.getFullYear(), T.getMonth(), 1), -1)), book: 31240, actual: 31240, diff: 0, by: fac.manager })));
  const DENOMS = [10000, 5000, 1000, 500, 100, 50, 10, 5, 1];
  const sortDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  const ledger = (list) => { let bal = 0; return list.slice().sort(sortDate).map((x) => { bal += x.type === '入金' ? x.amount : -x.amount; return { ...x, bal }; }); };

  KD.page({
    id: 'office/cash', area: 'office', group: 'お金・設備', nav: '預り金・小口現金', title: '預り金・小口現金の出納管理', ai: false,
    desc: '入居者ごとの預り金と施設の小口現金を出納帳で管理。月末は金種表で現金を数え、帳簿残高との差額をその場で確認します。',
    render(root) {
      const p = this, f = fid();
      let tab = 'dep', rid = (KD.residents(f)[0] || {}).id;
      const el = mount(root, KD.pageHead(p) + `<div id="kKpi" class="grid g4"></div><div class="card mt"><div class="tabs" id="kTabs"></div><div id="kBody"></div></div>`);
      const depOf = (id) => KD.db.list('office_deposit', (x) => x.rid === id);
      const draw = () => {
        const res = KD.residents(f);
        const bals = res.map((x) => { const l = ledger(depOf(x.id)); return { r: x, bal: l.length ? l[l.length - 1].bal : 0, out30: KD.sum(l.filter((y) => y.type === '出金' && KD.diffDays(y.date) > -30).map((y) => y.amount)), noRcpt: l.filter((y) => y.type === '出金' && !y.receipt).length }; });
        const pl = ledger(KD.db.list('office_petty', (x) => x.facilityId === f));
        const pBal = pl.length ? pl[pl.length - 1].bal : 0;
        const noR = KD.sum(bals.map((b) => b.noRcpt)) + pl.filter((x) => x.type === '出金' && !x.receipt).length;
        const lastChk = KD.db.list('office_cashcheck', (x) => x.facilityId === f).slice().sort(sortDate).pop();
        $('#kKpi', el).innerHTML = KD.kpi('預り金の残高合計', KD.yen(KD.sum(bals.map((b) => b.bal))), '', `${res.length}人分`) + KD.kpi('小口現金の帳簿残高', KD.yen(pBal), '', '月初 ¥50,000 を補充') + KD.kpi('領収書の添付漏れ', noR, '件', noR ? '出納帳で「未」を確認' : 'なし') + KD.kpi('前回の照合', lastChk ? KD.md(lastChk.date) : '—', '', lastChk ? `${lastChk.kind}・差額 ${KD.yen(lastChk.diff)}` : '未実施');
        $('#kTabs', el).innerHTML = [['dep', '入居者の預り金'], ['petty', '小口現金出納帳'], ['check', '月末の照合']].map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-oktab="${k}">${l}</button>`).join('');
        let h = '';
        if (tab === 'dep') {
          const cur = res.find((x) => x.id === rid) || res[0];
          const l = cur ? ledger(depOf(cur.id)) : [];
          h = `<div class="grid g2"><div>${KD.table(['入居者', '残高', '30日の出金', ''], bals.map((b) => [`<a href="javascript:void 0" data-okres="${b.r.id}" style="font-weight:${b.r.id === rid ? 800 : 500}">${esc(b.r.name)} 様</a><div class="small muted">${b.r.room}号室</div>`, KD.yen(b.bal), KD.yen(b.out30), b.noRcpt ? `<span class="tag rose">領収書 未${b.noRcpt}</span>` : '']), { numCols: [1, 2] })}</div>
            <div>${cur ? `<div class="row" style="margin-bottom:8px"><h3 style="margin:0">${esc(cur.name)} 様の出納帳</h3><button class="btn sm right" data-oact="report">ご家族への報告書</button></div>
              ${KD.table(['日付', '摘要', '入金', '出金', '残高', '領収書'], l.map((x) => [KD.md(x.date), esc(x.item), x.type === '入金' ? KD.yen(x.amount) : '', x.type === '出金' ? KD.yen(x.amount) : '', KD.yen(x.bal), x.type === '出金' ? (x.receipt ? '済' : `<button class="btn sm danger" data-orcpt="${x.id}">未→済</button>`) : '']), { numCols: [2, 3, 4] })}
              <div class="row mt" style="gap:6px"><input class="input" type="date" id="dD" value="${KD.ymd(T)}" style="width:auto"><select class="input" id="dT" style="width:auto"><option>出金</option><option>入金</option></select><select class="input" id="dI" style="width:auto">${Object.keys(DEP_ITEMS).concat(['ご家族より預り']).map((x) => `<option>${x}</option>`).join('')}</select><input class="input" type="number" id="dA" placeholder="金額" style="width:110px"><label class="small"><input type="checkbox" id="dR" checked> 領収書あり</label><button class="btn primary sm" data-oact="addDep">記帳</button></div>` : ''}</div></div>`;
        } else if (tab === 'petty') {
          h = KD.table(['日付', '摘要', '入金', '出金', '残高', '領収書'], pl.map((x) => [KD.md(x.date), esc(x.item), x.type === '入金' ? KD.yen(x.amount) : '', x.type === '出金' ? KD.yen(x.amount) : '', KD.yen(x.bal), x.type === '出金' ? (x.receipt ? '済' : `<button class="btn sm danger" data-oprcpt="${x.id}">未→済</button>`) : '']), { numCols: [2, 3, 4] })
            + `<div class="row mt" style="gap:6px"><input class="input" type="date" id="pD" value="${KD.ymd(T)}" style="width:auto"><input class="input" id="pI" placeholder="摘要（例：切手代）" style="width:220px"><input class="input" type="number" id="pA" placeholder="金額" style="width:110px"><label class="small"><input type="checkbox" id="pR" checked> 領収書あり</label><button class="btn primary sm" data-oact="addPetty">出金を記帳</button></div>`;
        } else {
          const depTotal = KD.sum(bals.map((b) => b.bal));
          const brk = []; let rest = pBal; DENOMS.forEach((d) => { const n = Math.floor(rest / d); brk.push(n); rest -= n * d; });
          h = `<div class="grid g2"><div><h3>小口現金の金種表</h3><p class="small muted" style="margin-top:0">金庫の現金を数えて入力します（初期値は帳簿どおりの例）。</p>
              <div class="of-kin">${DENOMS.map((d, i) => `<div class="field"><label>${d.toLocaleString('ja-JP')}円 ${d >= 1000 ? '札' : '玉'}</label><input class="input" type="number" min="0" data-oden="${d}" value="${brk[i]}"></div>`).join('')}</div>
              <div id="kRes" class="mt"></div><button class="btn primary mt" data-oact="saveChk">照合結果を記録（2名で確認）</button></div>
            <div><h3>預り金の照合</h3><p class="small muted" style="margin-top:0">入居者別の残高合計と、預り金口座（通帳）の残高を比べます。</p>
              <div class="field"><label>入居者別の残高合計（帳簿）</label><input class="input" value="${KD.yen(depTotal)}" disabled></div>
              <div class="field"><label>預り金口座の通帳残高</label><input class="input" type="number" id="bankBal" value="${depTotal}"></div><div id="kBank"></div>
              <h3 class="mt">これまでの照合記録</h3>${KD.table(['日付', '種類', '帳簿', '実際', '差額', '確認者'], KD.db.list('office_cashcheck', (x) => x.facilityId === f).slice().sort(sortDate).reverse().slice(0, 6).map((x) => [KD.md(x.date), x.kind, KD.yen(x.book), KD.yen(x.actual), x.diff ? `<b style="color:var(--rose)">${KD.yen(x.diff)}</b>` : '¥0', esc(x.by)]), { numCols: [2, 3, 4] })}</div></div>`;
        }
        $('#kBody', el).innerHTML = h;
        if (tab === 'check') calc();
      };
      const calc = () => {
        const pl = ledger(KD.db.list('office_petty', (x) => x.facilityId === f)); const book = pl.length ? pl[pl.length - 1].bal : 0;
        const actual = KD.sum([...el.querySelectorAll('[data-oden]')].map((i) => (+i.value || 0) * +i.dataset.oden));
        const diff = actual - book;
        $('#kRes', el).innerHTML = `<div class="alert ${diff ? 'bad' : 'ok'}"><b>${diff ? '差額あり' : '一致'}</b><span>実際 ${KD.yen(actual)} ／ 帳簿 ${KD.yen(book)} ／ 差額 ${diff > 0 ? '+' : ''}${KD.yen(diff).replace('¥-', '-¥')}${diff ? '。領収書の記帳漏れ・おつりの数え間違いを確認してください。' : ''}</span></div>`;
        const bank = $('#bankBal', el);
        if (bank) { const depTotal = KD.sum(KD.residents(f).map((x) => { const l = ledger(depOf(x.id)); return l.length ? l[l.length - 1].bal : 0; })); const d2 = (+bank.value || 0) - depTotal; $('#kBank', el).innerHTML = `<div class="alert ${d2 ? 'bad' : 'ok'}"><b>${d2 ? '不一致' : '一致'}</b><span>差額 ${KD.yen(d2).replace('¥-', '-¥')}</span></div>`; }
        return { book, actual, diff };
      };
      KD.on(el, 'click', '[data-oktab]', (e, b) => { tab = b.dataset.oktab; draw(); });
      KD.on(el, 'click', '[data-okres]', (e, b) => { rid = b.dataset.okres; draw(); });
      KD.on(el, 'input', '[data-oden], #bankBal', () => calc());
      KD.on(el, 'click', '[data-orcpt]', (e, b) => { KD.db.update('office_deposit', b.dataset.orcpt, { receipt: true }); KD.toast('領収書を添付済みにしました'); draw(); });
      KD.on(el, 'click', '[data-oprcpt]', (e, b) => { KD.db.update('office_petty', b.dataset.oprcpt, { receipt: true }); KD.toast('領収書を添付済みにしました'); draw(); });
      KD.on(el, 'click', '[data-oact]', (e, b) => {
        const a = b.dataset.oact;
        if (a === 'addDep') {
          const amt = +$('#dA', el).value; if (!amt) { KD.toast('金額を入力してください'); return; }
          KD.db.add('office_deposit', { facilityId: f, rid, date: $('#dD', el).value, type: $('#dT', el).value, item: $('#dI', el).value, amount: amt, receipt: $('#dR', el).checked });
          KD.toast('出納帳に記帳しました'); draw();
        } else if (a === 'addPetty') {
          const amt = +$('#pA', el).value, it = $('#pI', el).value.trim(); if (!amt || !it) { KD.toast('摘要と金額を入力してください'); return; }
          KD.db.add('office_petty', { facilityId: f, date: $('#pD', el).value, type: '出金', item: it, amount: amt, receipt: $('#pR', el).checked });
          KD.toast('小口現金出納帳に記帳しました'); draw();
        } else if (a === 'saveChk') {
          const c = calc();
          KD.db.add('office_cashcheck', { facilityId: f, kind: '小口現金', date: KD.ymd(T), book: c.book, actual: c.actual, diff: c.diff, by: `${KD.me().name}・${(KD.staff(f)[1] || KD.me()).name}` });
          KD.toast(c.diff ? `差額 ${KD.yen(c.diff)} として記録しました。原因を確認してください` : '照合結果（一致）を記録しました'); draw();
        } else if (a === 'report') {
          const r = KD.resident(rid), l = ledger(depOf(rid)), fac = KD.facility();
          KD.modal({ title: `預り金 出納報告書（${r.name} 様）`, wide: true, body: `<p>${esc(r.family.name)} 様（${esc(r.family.relation)}）<br>いつもお世話になっております。${esc(fac.name)}でお預かりしている金銭の出納をご報告いたします。</p>${KD.table(['日付', '摘要', '入金', '出金', '残高'], l.map((x) => [KD.md(x.date), esc(x.item), x.type === '入金' ? KD.yen(x.amount) : '', x.type === '出金' ? KD.yen(x.amount) : '', KD.yen(x.bal)]), { numCols: [2, 3, 4] })}<p class="right" style="text-align:right">${KD.jdate(T)}　${esc(KD.CORP.name)} ${esc(fac.name)}　施設長 ${esc(fac.manager)}</p><p class="small muted">領収書の写しを同封いたします。</p>`,
            actions: [{ label: '閉じる' }, { label: '印刷', cls: 'primary', onClick: () => { window.print(); return false; } }] });
        }
      });
      draw();
    },
  });

  /* =====================================================================
   * 9. 修繕・設備点検・契約更新の期限管理
   * ===================================================================== */
  // [項目, 区分, 周期(か月), 業者, 期限(今日から何日後), メモ]
  const MAINT_ITEMS = [
    ['消防用設備等点検（機器点検）', '法定点検', 6, '東海防災設備', -12, '消防法。結果は総合点検とあわせて消防署へ報告'],
    ['消防用設備等点検（総合点検・消防署へ報告）', '法定点検', 12, '東海防災設備', 170, '特定防火対象物のため1年ごとに報告'],
    ['防火・避難訓練（夜間想定を含む）', '法定点検', 6, '自主（防火管理者）', 9, '年2回以上。うち1回は夜間想定'],
    ['エレベーター定期検査（建築基準法）', '法定点検', 12, 'あおば昇降機サービス', 24, '検査済証を掲示'],
    ['エレベーター保守点検', '設備点検', 1, 'あおば昇降機サービス', 5, 'フルメンテナンス契約'],
    ['受水槽の清掃・水質検査', '法定点検', 12, '清流水質センター', -3, '簡易専用水道の管理（年1回）'],
    ['浴槽水のレジオネラ属菌検査', '法定点検', 12, 'ひかり衛生検査', 18, '年1回以上（循環式浴槽は自治体の基準を確認）'],
    ['空調フィルター清掃', '設備点検', 3, 'さくら空調', 41, '共用部・居室'],
    ['非常用発電機の点検・負荷試験', '法定点検', 12, '東海防災設備', 96, '停電時の吸引器・冷蔵庫の電源'],
    ['自家用電気工作物（キュービクル）年次点検', '法定点検', 12, 'みなと電気保安', 130, '停電を伴う点検。日程調整が必要'],
    ['害虫・ねずみ駆除', '設備点検', 6, 'しずおか衛生サービス', 58, ''],
    ['ナースコール保守契約', '契約更新', 12, 'ケアコール電機', 27, '自動更新。条件見直しは1か月前までに連絡'],
    ['介護ベッド・機械浴槽 リース契約', '契約更新', 60, 'みらいリース', 210, '再リースか入れ替えかを検討'],
    ['複合機 リース・保守契約', '契約更新', 60, 'オフィスみなと', -30, '期限切れ。再リースの見積もり待ち'],
    ['介護記録ソフト 保守契約', '契約更新', 12, '（市販ソフト）', 75, ''],
  ];
  KD.seed('office_maint', () => {
    const out = [];
    KD.db.list('facilities').forEach((fac, fi) => MAINT_ITEMS.forEach(([name, cat, cycle, vendor, due, note], i) => {
      if (fac.id === 'f3' && name.includes('エレベーター')) return; // 平屋
      const d = due + (fi ? ((fi * 17 + i * 11) % 40) - 15 : 0);
      out.push({ id: `mt-${fac.id}-${i}`, facilityId: fac.id, name, cat, cycle, vendor, due: KD.daysFromToday(d), last: addMonthsYmd(KD.daysFromToday(d), -cycle), note, history: [] });
    }));
    return out;
  });
  KD.seed('office_repair', () => [
    { id: 'rp1', facilityId: 'f1', date: KD.daysFromToday(0), place: '西ユニット 浴室', text: 'シャワーの出が悪い（申し送りより）', status: '業者手配済', vendor: '駿河設備工業' },
    { id: 'rp2', facilityId: 'f1', date: KD.daysFromToday(-9), place: '112号室', text: '網戸の破れ', status: '対応待ち', vendor: '' },
    { id: 'rp3', facilityId: 'f2', date: KD.daysFromToday(-4), place: '3階 食堂', text: 'エアコンの異音', status: '業者手配済', vendor: 'さくら空調' },
    { id: 'rp4', facilityId: 'f3', date: KD.daysFromToday(-2), place: '玄関', text: '自動ドアの開閉が遅い', status: '対応待ち', vendor: '' },
  ]);
  const maintStatus = (f) => KD.db.list('office_maint', (x) => x.facilityId === f).map((m) => ({ ...m, left: KD.diffDays(m.due) })).sort((a, b) => a.left - b.left);

  KD.page({
    id: 'office/maintenance', area: 'office', group: 'お金・設備', nav: '修繕・点検・契約の期限', title: '修繕・設備点検・契約更新の期限管理', ai: false,
    desc: '消防設備やエレベーター、受水槽、レジオネラ検査などの法定点検と、保守・リース契約の期限を一覧で管理。期限切れと30日以内を強調します。',
    render(root) {
      const p = this, f = fid();
      let filt = 'all';
      const el = mount(root, KD.pageHead(p, `<button class="btn" data-oact="repair">＋ 修繕依頼</button><button class="btn primary" data-oact="add">＋ 点検・契約を追加</button>`) + `<div id="mKpi" class="grid g4"></div><div id="mAlert" class="mt"></div>
        <div class="grid g-side mt"><div class="card"><div class="chips" id="mChips" style="margin-bottom:10px"></div><div id="mTbl"></div></div>
        <div class="stack"><div class="card"><h2>今後6か月の期限</h2><div id="mChart"></div></div><div class="card"><h2>修繕の依頼</h2><div id="mRep"></div></div></div></div>`);
      const draw = () => {
        const ms = maintStatus(f), over = ms.filter((m) => m.left < 0), soon = ms.filter((m) => m.left >= 0 && m.left <= 30);
        $('#mKpi', el).innerHTML = KD.kpi('期限切れ', over.length, '件', over.length ? over[0].name.slice(0, 14) + '…' : 'なし') + KD.kpi('30日以内', soon.length, '件', soon.length ? `最短 ${KD.md(soon[0].due)}` : 'なし') + KD.kpi('管理している項目', ms.length, '件', `法定点検 ${ms.filter((m) => m.cat === '法定点検').length}件`) + KD.kpi('修繕の対応中', KD.db.list('office_repair', (x) => x.facilityId === f && x.status !== '完了').length, '件', '申し送りから登録');
        $('#mAlert', el).innerHTML = over.map((m) => `<div class="alert bad" style="margin-top:6px"><b>期限切れ</b><span>${esc(m.name)}（${esc(m.vendor)}）：期限 ${KD.md(m.due)}から${-m.left}日経過。${m.cat === '法定点検' ? '法定点検のため、至急日程を調整してください。' : '契約条件を確認してください。'}</span></div>`).join('');
        $('#mChips', el).innerHTML = [['all', 'すべて'], ['over', `期限切れ（${over.length}）`], ['soon', `30日以内（${soon.length}）`], ['法定点検', '法定点検'], ['設備点検', '設備点検'], ['契約更新', '契約更新']].map(([k, l]) => `<button class="chip ${filt === k ? 'on' : ''}" data-omf="${k}">${l}</button>`).join('');
        const rows = ms.filter((m) => filt === 'all' || (filt === 'over' ? m.left < 0 : filt === 'soon' ? m.left >= 0 && m.left <= 30 : m.cat === filt));
        $('#mTbl', el).innerHTML = KD.table(['項目', '区分', '業者', '前回', '期限', ''], rows.map((m) => [`<b>${esc(m.name)}</b>${m.note ? `<div class="small muted">${esc(m.note)}</div>` : ''}`, `<span class="tag ${m.cat === '法定点検' ? 'blue' : m.cat === '契約更新' ? 'gold' : 'gray'}">${m.cat}</span>`, esc(m.vendor), KD.md(m.last), `${KD.md(m.due)}<br>${dueTag(m.left)}`, `<button class="btn sm" data-odone="${m.id}">${m.cat === '契約更新' ? '更新済み' : '完了登録'}</button>`]));
        const months = []; for (let i = 0; i < 6; i++) { const d = new Date(T.getFullYear(), T.getMonth() + i, 1); months.push({ y: d.getFullYear(), m: d.getMonth() + 1 }); }
        const inM = (x, mm) => { const d = pd(x.due); return d.getFullYear() === mm.y && d.getMonth() + 1 === mm.m; };
        KD.chart.bar($('#mChart', el), { labels: months.map((x) => `${x.m}月`), stacked: true, series: ['法定点検', '設備点検', '契約更新'].map((c, i) => ({ name: c, data: months.map((mm) => ms.filter((x) => x.cat === c && (inM(x, mm) || (mm === months[0] && x.left < 0))).length), color: ['#2a6db2', '#9aa6a0', '#b8892b'][i] })), unit: '件', height: 180 });
        const reps = KD.db.list('office_repair', (x) => x.facilityId === f);
        $('#mRep', el).innerHTML = reps.length ? reps.map((x) => `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><div class="row"><b>${esc(x.place)}</b><span class="tag ${x.status === '完了' ? '' : x.status === '業者手配済' ? 'blue' : 'warm'} right">${x.status}</span></div><div class="small">${esc(x.text)}</div><div class="row small muted">${KD.md(x.date)}${x.vendor ? '・' + esc(x.vendor) : ''}${x.status !== '完了' ? `<button class="btn sm right" data-orep="${x.id}">${x.status === '対応待ち' ? '業者手配' : '完了'}</button>` : ''}</div></div>`).join('') : '<div class="empty">修繕の依頼はありません</div>';
      };
      KD.on(el, 'click', '[data-omf]', (e, b) => { filt = b.dataset.omf; draw(); });
      KD.on(el, 'click', '[data-orep]', (e, b) => { const x = KD.db.find('office_repair', b.dataset.orep); KD.db.update('office_repair', x.id, { status: x.status === '対応待ち' ? '業者手配済' : '完了' }); KD.toast('修繕の状態を更新しました'); draw(); });
      KD.on(el, 'click', '[data-odone]', (e, b) => {
        const m = KD.db.find('office_maint', b.dataset.odone);
        KD.modal({ title: `${m.cat === '契約更新' ? '契約更新' : '完了登録'}：${m.name}`, body: `
          <div class="field"><label>${m.cat === '契約更新' ? '更新日' : '実施日'}</label><input class="input" type="date" id="dnD" value="${KD.ymd(T)}"></div>
          <div class="field"><label>結果</label><select class="input" id="dnR"><option>異常なし</option><option>指摘あり（要修繕）</option><option>条件変更あり</option></select></div>
          <div class="field"><label>メモ・報告書の保管場所</label><input class="input" id="dnM" placeholder="例：事務所キャビネット B-2"></div>
          <p class="small muted">次回の期限は、周期（${m.cycle}か月）から自動で計算します。</p>`,
          actions: [{ label: 'やめる' }, { label: '登録する', cls: 'primary', onClick: (md) => {
            const d = $('#dnD', md).value || KD.ymd(T), res = $('#dnR', md).value;
            KD.db.update('office_maint', m.id, { last: d, due: addMonthsYmd(d, m.cycle), history: (m.history || []).concat([{ date: d, result: res, memo: $('#dnM', md).value }]) });
            if (res.startsWith('指摘')) KD.db.add('office_repair', { facilityId: f, date: d, place: m.name, text: `点検で指摘あり：${$('#dnM', md).value || '内容を確認'}`, status: '対応待ち', vendor: m.vendor });
            KD.toast(`登録しました。次回の期限は ${KD.md(addMonthsYmd(d, m.cycle))}です`); draw();
          } }] });
      });
      KD.on(el, 'click', '[data-oact]', (e, b) => {
        if (b.dataset.oact === 'repair') {
          KD.modal({ title: '修繕の依頼', body: `<div class="field"><label>場所</label><input class="input" id="rpP" placeholder="例：東ユニット トイレ"></div><div class="field"><label>内容</label><textarea class="input" id="rpT" placeholder="例：手すりのぐらつき"></textarea></div>`,
            actions: [{ label: 'やめる' }, { label: '登録', cls: 'primary', onClick: (md) => { const pl = $('#rpP', md).value.trim(), t = $('#rpT', md).value.trim(); if (!pl || !t) { KD.toast('場所と内容を入力してください'); return false; } KD.db.add('office_repair', { facilityId: f, date: KD.ymd(T), place: pl, text: t, status: '対応待ち', vendor: '' }); KD.toast('修繕の依頼を登録しました'); draw(); } }] });
          return;
        }
        KD.modal({ title: '点検・契約を追加', body: `
          <div class="field"><label>項目名</label><input class="input" id="adN" placeholder="例：送迎車の車検"></div>
          <div class="grid g2"><div class="field"><label>区分</label><select class="input" id="adC"><option>法定点検</option><option>設備点検</option><option>契約更新</option></select></div>
          <div class="field"><label>周期（か月）</label><input class="input" type="number" id="adY" value="12"></div></div>
          <div class="grid g2"><div class="field"><label>業者</label><input class="input" id="adV"></div><div class="field"><label>次回の期限</label><input class="input" type="date" id="adD" value="${KD.daysFromToday(60)}"></div></div>`,
          actions: [{ label: 'やめる' }, { label: '追加', cls: 'primary', onClick: (md) => {
            const n = $('#adN', md).value.trim(); if (!n) { KD.toast('項目名を入力してください'); return false; }
            const cyc = +$('#adY', md).value || 12, due = $('#adD', md).value || KD.daysFromToday(60);
            KD.db.add('office_maint', { facilityId: f, name: n, cat: $('#adC', md).value, cycle: cyc, vendor: $('#adV', md).value, due, last: addMonthsYmd(due, -cyc), note: '', history: [] });
            KD.toast('追加しました'); draw();
          } }] });
      });
      draw();
    },
  });
})();
