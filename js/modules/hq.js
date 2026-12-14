/* ④ 経営（法人本部）の後半 — 総務 と 人事・労務（3施設横断の画面）
 * id は 'hq/...'。データキーは 'hq_' で始める（他モジュールと重ならないように）。
 */
(function () {
  const esc = KD.esc;
  const D = (n) => KD.daysFromToday(n);

  /* ================= 共通の小道具 ================= */
  const facs = () => KD.db.list('facilities');
  const fac = (id) => KD.db.find('facilities', id);
  const fshort = (id) => {
    if (id === 'all') return '法人本部';
    const f = fac(id);
    if (!f) return '';
    const parts = f.name.split(' ');
    return parts.length > 1 ? parts.slice(1).join(' ') : f.name;
  };
  const fcolor = (id) => (id === 'all' ? '#6b4fa0' : (fac(id) || {}).color || '#5b6b64');
  const ftag = (id) => `<span class="tag" style="background:${fcolor(id)}1a;color:${fcolor(id)}">${esc(fshort(id))}</span>`;
  const dueTag = (date) => {
    const d = KD.diffDays(date);
    if (d < 0) return `<span class="tag rose">期限切れ ${-d}日</span>`;
    if (d <= 30) return `<span class="tag warm">あと${d}日</span>`;
    if (d <= 90) return `<span class="tag gold">あと${d}日</span>`;
    return `<span class="tag gray">あと${d}日</span>`;
  };
  const fyOf = (d = KD.today) => { d = new Date(d); return d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; };
  const addMonths = (ymd, m) => { const d = new Date(ymd); d.setMonth(d.getMonth() + m); return KD.ymd(d); };
  const sr = (key) => { let h = 7; for (const c of String(key)) h = (h * 31 + c.charCodeAt(0)) % 2147483647; return KD.rng(h || 1); };
  const yen = (n) => KD.yen(n);
  const manYen = (n) => Math.round(n / 10000).toLocaleString('ja-JP') + '万円';
  const tenureY = (s) => (KD.today - new Date(s.hired)) / (365.25 * 86400000);
  const tenureLabel = (s) => { const m = Math.max(0, Math.floor(tenureY(s) * 12)); return m < 12 ? `${m}か月` : `${Math.floor(m / 12)}年${m % 12 ? (m % 12) + 'か月' : ''}`; };
  const facOptions = (sel = '', allLabel = '全施設', withHQ = false) =>
    (allLabel ? `<option value="">${allLabel}</option>` : '') +
    (withHQ ? `<option value="all" ${sel === 'all' ? 'selected' : ''}>法人本部（共通）</option>` : '') +
    facs().map((f) => `<option value="${f.id}" ${sel === f.id ? 'selected' : ''}>${esc(f.name)}</option>`).join('');
  const staffOptions = (sel = '', filterFn) => facs().map((f) => {
    const list = KD.db.list('staff', (s) => s.facilityId === f.id && (!filterFn || filterFn(s)));
    return list.length ? `<optgroup label="${esc(f.name)}">${list.map((s) => `<option value="${s.id}" ${sel === s.id ? 'selected' : ''}>${esc(s.name)}（${esc(s.role)}）</option>`).join('')}</optgroup>` : '';
  }).join('');
  const copyText = (text) => { try { navigator.clipboard.writeText(text); } catch (e) { /* noop */ } KD.toast('コピーしました'); };
  /** ページを #main 直下の使い捨てラッパーに描く（#main にイベントを溜めないため） */
  const mount = (root, p, actions, html) => {
    root.innerHTML = '';
    const w = document.createElement('div');
    w.className = 'hq-page';
    w.innerHTML = KD.pageHead(p, actions) + html;
    root.appendChild(w);
    return w;
  };
  const meterColor = (v, warnAt, badAt) => (v >= badAt ? 'var(--rose)' : v >= warnAt ? 'var(--warm)' : 'var(--green)');
  const LV = [
    { label: '充足', tag: '', alert: 'ok' },
    { label: 'ぎりぎり', tag: 'warm', alert: 'warn' },
    { label: '不足', tag: 'rose', alert: 'bad' },
  ];
  const lvTag = (lv) => `<span class="tag ${LV[lv].tag}">${LV[lv].label}</span>`;
  const aiActions = (extra = '') => `<div class="row mt no-print" data-box="ai-actions" style="display:none">${extra}<button class="btn sm" data-hq="ai-copy">📋 コピー</button><button class="btn sm" data-hq="ai-print">🖨 印刷</button></div>`;
  const AI_EMPTY = '<div class="ai-placeholder">ボタンを押すと、AIが作成します。</div>';

  /* ================= 配置基準の計算（hq/staff・hq/staffing で共用） =================
   * デモ台帳は各施設の代表職員のみ。台帳に載っていない職員分は、直近の月次「充足率」から推計して足し込む。
   */
  const kindOf = (f) => (/特別養護/.test(f.type) ? 'tokuyo' : /有料/.test(f.type) ? 'tokutei' : 'gh');
  const usersOf = (f) => Math.round(f.capacity * ((KD.latest(f.id) || {}).occupancy || 95) / 100);
  const reqOf = (f, u) => {
    const k = kindOf(f);
    if (k === 'tokuyo') return { care: u / 3, nurse: u <= 30 ? 1 : u <= 50 ? 2 : u <= 130 ? 3 : 3 + Math.ceil((u - 130) / 50), night: u <= 25 ? 1 : u <= 60 ? 2 : u <= 80 ? 3 : u <= 100 ? 4 : 4 + Math.ceil((u - 100) / 25), units: 0 };
    if (k === 'tokutei') return { care: u / 3, nurse: u <= 30 ? 1 : 1 + Math.ceil((u - 30) / 50), night: 1, units: 0 };
    const units = Math.ceil(f.capacity / 9);
    return { care: u / 3, nurse: 0, night: units, units };
  };
  const CARE_ROLES = ['介護職員', '看護職員'];
  /** moves: [{sid, to, mode:'move'|'help'}] を当てた職員の配置 */
  const effStaff = (moves = []) => {
    const arr = KD.db.list('staff').map((s) => ({ s, fid: s.facilityId, fte: s.fte, night: s.night, q: true }));
    moves.forEach((m) => {
      const e = arr.find((x) => x.s.id === m.sid && x.q);
      if (!e) return;
      if (m.mode === 'move') e.fid = m.to;
      else { const x = Math.min(0.4, e.fte); e.fte = Math.round((e.fte - x) * 100) / 100; arr.push({ s: e.s, fid: m.to, fte: x, night: false, q: false }); }
    });
    return arr;
  };
  const listedOf = (fid, moves) => {
    const a = effStaff(moves).filter((x) => x.fid === fid);
    const careStaff = a.filter((x) => x.q && x.s.role === '介護職員');
    return {
      care: KD.sum(a.filter((x) => CARE_ROLES.includes(x.s.role)).map((x) => x.fte)),
      nurse: KD.sum(a.filter((x) => x.s.role === '看護職員').map((x) => x.fte)),
      night: a.filter((x) => x.night).length,
      careN: careStaff.length,
      qualN: careStaff.filter((x) => x.s.quals.includes('介護福祉士')).length,
    };
  };
  const NIGHT_TARGET = { f1: 5.0, f2: 4.2, f3: 4.4 };
  /* 職員数は「この1年の平均的な利用者数」に合わせて配置されている前提（稼働率が落ちた施設は人員に余裕が出る） */
  const calib = (fid) => {
    const f = fac(fid), ms = KD.monthly(fid);
    const u = ms.length ? Math.round((f.capacity * KD.avg(ms.map((m) => m.occupancy))) / 100) : usersOf(f);
    const rq = reqOf(f, u), b = listedOf(fid, []);
    const fill = ((KD.latest(fid) || {}).staffFill || 103) / 100;
    return {
      care: Math.max(0, rq.care * fill - b.care),
      nurse: rq.nurse ? Math.max(0, rq.nurse + 0.6 - b.nurse) : 0,
      night: Math.max(0, Math.ceil((rq.night * 30) / (NIGHT_TARGET[fid] || 4.5)) - b.night),
    };
  };
  const calc = (fid, moves = [], uo) => {
    const f = fac(fid), u = uo != null ? uo : usersOf(f), rq = reqOf(f, u), o = calib(fid), c = listedOf(fid, moves);
    const care = c.care + o.care, nurse = c.nurse + o.nurse, night = c.night + o.night;
    const r = { f, kind: kindOf(f), u, rq, care, nurse, night, fill: (care / rq.care) * 100, nightPer: night ? (rq.night * 30) / night : 99, qual: c.careN ? (c.qualN / c.careN) * 100 : 0, c, o };
    r.fillLv = r.fill < 100 ? 2 : r.fill < 105 ? 1 : 0;
    r.nurseLv = rq.nurse === 0 ? 0 : nurse < rq.nurse ? 2 : nurse < rq.nurse + 0.5 ? 1 : 0;
    r.nightLv = r.nightPer > 5.5 ? 2 : r.nightPer > 4.5 ? 1 : 0;
    r.lv = Math.max(r.fillLv, r.nurseLv, r.nightLv);
    return r;
  };
  const qualTier = (q) => (q >= 70 ? 'サービス提供体制強化加算(Ⅰ)水準' : q >= 60 ? '同(Ⅱ)水準' : q >= 50 ? '同(Ⅲ)水準' : '同加算の要件未満');

  /* =====================================================================
   * 総務 1. 契約・許認可の期限管理
   * ===================================================================== */
  const CT_STEPS = {
    '指定・許認可': ['必要書類の確認（運営規程・平面図・勤務表）', '未提出の変更届がないか確認', '更新申請書を指定権者へ提出', '指定更新通知書の受領・掲示'],
    '保険': ['補償内容と事故・請求実績の確認', '相見積・条件交渉', '稟議・決裁', '保険証券の受領・台帳更新'],
    'リース': ['利用状況の確認（継続／返却／買取）', '再リース・入替の見積', '稟議・決裁', '契約書の締結・台帳更新'],
    '委託契約': ['業務評価（品質・事故・苦情）', '仕様書・単価の見直し', '稟議・決裁', '契約書の締結・台帳更新'],
    '消防・保健所': ['点検・届出内容の確認', '業者手配・日程調整', '実施・報告書の受領', '所轄への提出・控えの保管'],
  };
  const CT_CATS = Object.keys(CT_STEPS);
  const ctCycle = (c) => (c.cycle >= 12 ? (c.cycle % 12 ? c.cycle + 'か月' : c.cycle / 12 + '年') + 'ごと' : c.cycle + 'か月ごと');
  const ctAnnual = (c) => (c.cycle >= 12 ? c.amount : (c.amount * 12) / c.cycle);
  KD.seed('hq_contracts', () => {
    const L = (fid, cat, name, party, d, cycle, amount, done = []) => ({ id: KD.uid(), fid, cat, name, party, due: D(d), cycle, amount, done });
    return [
      L('f1', '指定・許認可', '介護老人福祉施設 指定更新（6年）', '静岡市 介護保険課', 74, 72, 0, [0]),
      L('f1', '指定・許認可', '短期入所生活介護 指定更新（6年）', '静岡市 介護保険課', 74, 72, 0, [0]),
      L('f3', '指定・許認可', '認知症対応型共同生活介護 指定更新（6年）', '焼津市 地域包括ケア推進課', 38, 72, 0, [0, 1]),
      L('f2', '指定・許認可', '特定施設入居者生活介護 指定更新（6年）', '静岡市 介護保険課', 812, 72, 0),
      L('all', '保険', '社会福祉事業者 総合賠償責任保険（3施設）', 'みどり損害保険（代理店：しずおか保険サービス）', 21, 12, 1280000, [0]),
      L('all', '保険', '自動車保険 フリート契約（送迎車5台）', 'あおば海上火災（代理店：しずおか保険サービス）', -6, 12, 640000, [0, 1]),
      L('all', '保険', '役員賠償責任保険', 'みどり損害保険', 162, 12, 180000),
      L('f1', '委託契約', '給食業務委託（朝昼夕・行事食）', 'ふじ給食サービス', 55, 12, 18600000),
      L('f2', '委託契約', '清掃業務委託（共用部・日常清掃）', 'クリーンしずおか', 112, 12, 4320000),
      L('f1', '委託契約', '寝具リース・リネン洗濯', 'とうかいリネン', -15, 12, 2160000, [0]),
      L('all', 'リース', '複合機リース（3施設・各1台）', '東海オフィス機器', 88, 60, 1080000),
      L('f2', 'リース', 'ナースコール設備 保守契約', 'あんしん設備サービス', 140, 12, 396000),
      L('f3', 'リース', 'AED レンタル（パッド交換込み）', 'いのちサポート', 236, 60, 66000),
      L('f1', '消防・保健所', '消防用設備等点検（機器点検）・報告', '静岡市消防局 葵消防署', 27, 6, 220000),
      L('f3', '消防・保健所', '消防計画の見直し・夜間想定の避難訓練', '焼津市消防本部', 64, 6, 0),
      L('f1', '消防・保健所', '特定給食施設 栄養管理報告', '静岡市保健所', 190, 12, 0),
      L('f2', '消防・保健所', 'エレベーター定期検査（建築基準法12条）', '静岡市 建築指導課', 9, 12, 88000, [0, 1]),
    ];
  });

  KD.page({
    id: 'hq/contracts', area: 'mgmt', group: '総務', nav: '契約・許認可の期限', title: '契約・許認可の期限管理',
    desc: '介護保険の指定更新（6年）・保険・リース・委託契約・消防や保健所の手続きを、3施設まとめて期限順に管理します。期限切れと90日以内を強調表示します。',
    render(root) {
      const p = this;
      const st = { cat: 'すべて', fid: '', soon: false };
      const w = mount(root, p, '<button class="btn primary" data-hq="add">＋ 契約・許認可を登録</button>', `
        <div data-box="alert"></div>
        <div class="grid g4" data-box="kpi"></div>
        <div class="card mt">
          <div class="row" style="margin-bottom:12px">
            <div class="chips" data-box="chips"></div>
            <select class="input" data-f="fid" style="width:auto;margin-left:auto">${facOptions('', '全施設・本部', true)}</select>
            <label class="row small" style="gap:6px"><input type="checkbox" data-f="soon"> 90日以内・期限切れのみ</label>
          </div>
          <div data-box="list"></div>
        </div>`);
      const box = (n) => KD.$(`[data-box="${n}"]`, w);
      const draw = () => {
        const all = KD.db.list('hq_contracts');
        const dd = (c) => KD.diffDays(c.due);
        const over = all.filter((c) => dd(c) < 0), in30 = all.filter((c) => dd(c) >= 0 && dd(c) <= 30), in90 = all.filter((c) => dd(c) >= 0 && dd(c) <= 90);
        box('alert').innerHTML = over.length ? `<div class="alert bad" style="margin-bottom:14px"><b>期限切れ ${over.length}件</b><span>${over.map((c) => `${esc(fshort(c.fid))}「${esc(c.name)}」（${KD.md(c.due)}）`).join('、')}。至急、更新手続きを進めてください。</span></div>` : '';
        box('kpi').innerHTML = KD.kpi('期限切れ', over.length, '件', '至急対応') + KD.kpi('30日以内', in30.length, '件', '今月中に手続き') + KD.kpi('90日以内', in90.length, '件', '準備を開始') + KD.kpi('管理件数', all.length, '件', `契約額 年 ${manYen(KD.sum(all.map(ctAnnual)))}`);
        box('chips').innerHTML = ['すべて', ...CT_CATS].map((c) => `<button class="chip ${st.cat === c ? 'on' : ''}" data-hq="cat" data-v="${c}">${c}</button>`).join('');
        const list = all
          .filter((c) => (st.cat === 'すべて' || c.cat === st.cat) && (!st.fid || c.fid === st.fid) && (!st.soon || dd(c) <= 90))
          .slice().sort((a, b) => (a.due < b.due ? -1 : 1));
        box('list').innerHTML = KD.table(['期限', '施設', '区分', '契約・許認可', '相手先・所轄', '状態', '更新手続き', ''], list.map((c) => {
          const steps = CT_STEPS[c.cat] || CT_STEPS['委託契約'];
          const ratio = c.done.length / steps.length;
          return `<tr style="${dd(c) < 0 ? 'background:var(--rose-soft)' : ''}">
            <td class="nowrap"><b>${KD.md(c.due)}</b><div class="small muted">${new Date(c.due).getFullYear()}年</div></td>
            <td>${ftag(c.fid)}</td><td><span class="tag blue">${esc(c.cat)}</span></td>
            <td><b>${esc(c.name)}</b><div class="small muted">${c.amount ? (c.cycle >= 12 ? '年額 ' : '1回 ') + yen(c.amount) + '・' : ''}${ctCycle(c)}</div></td>
            <td class="small">${esc(c.party)}</td>
            <td>${dueTag(c.due)}</td>
            <td style="min-width:120px">${KD.meter(ratio, ratio >= 1 ? 'var(--green)' : dd(c) < 0 ? 'var(--rose)' : 'var(--warm)')}<div class="small muted">${c.done.length}/${steps.length} 完了</div></td>
            <td><button class="btn sm" data-hq="open" data-id="${c.id}">手続き</button></td></tr>`;
        }));
      };
      const openCt = (c) => {
        const steps = CT_STEPS[c.cat] || CT_STEPS['委託契約'];
        const m = KD.modal({
          title: c.name,
          body: `<div class="row">${ftag(c.fid)}<span class="tag blue">${esc(c.cat)}</span>${dueTag(c.due)}</div>
            <p class="small muted" style="margin:10px 0">相手先・所轄：${esc(c.party)}／期限：${KD.jdate(c.due)}／更新：${ctCycle(c)}${c.amount ? '／金額：' + yen(c.amount) : ''}</p>
            ${c.cat === '指定・許認可' ? '<div class="alert info" style="margin-bottom:10px"><span>指定の有効期間は6年。満了日までに更新申請が必要です（提出期限は指定権者の通知文で確認）。</span></div>' : ''}
            <h3>更新手続きのチェック</h3>
            ${steps.map((s, i) => `<label class="row" style="padding:8px 0;border-bottom:1px solid var(--line);cursor:pointer"><input type="checkbox" data-step="${i}" ${c.done.includes(i) ? 'checked' : ''}> ${esc(s)}</label>`).join('')}`,
          actions: [
            { label: '閉じる' },
            { label: '更新完了 → 次の期限へ', cls: 'primary', onClick: () => { const next = addMonths(c.due, c.cycle); KD.db.update('hq_contracts', c.id, { due: next, done: [] }); KD.toast(`更新しました。次回期限は ${KD.jdate(next)} です`); draw(); } },
          ],
        });
        m.addEventListener('change', (e) => {
          if (!e.target.matches('[data-step]')) return;
          const done = KD.$$('[data-step]', m).filter((x) => x.checked).map((x) => +x.dataset.step);
          KD.db.update('hq_contracts', c.id, { done });
          draw();
        });
      };
      const addCt = () => {
        KD.modal({
          title: '契約・許認可を登録',
          body: `<div class="grid g2" style="gap:0 14px">
            <div class="field"><label>施設</label><select class="input" id="ctF">${facOptions('all', '', true)}</select></div>
            <div class="field"><label>区分</label><select class="input" id="ctC">${CT_CATS.map((c) => `<option>${c}</option>`).join('')}</select></div></div>
            <div class="field"><label>名称</label><input class="input" id="ctN" value="介護ソフト利用契約（記録・請求）"></div>
            <div class="field"><label>相手先・所轄</label><input class="input" id="ctP" value="ケアシステムしずおか"></div>
            <div class="grid g3" style="gap:0 14px">
              <div class="field"><label>期限</label><input class="input" type="date" id="ctD" value="${D(45)}"></div>
              <div class="field"><label>更新サイクル（か月）</label><input class="input" type="number" id="ctY" value="12"></div>
              <div class="field"><label>金額（円）</label><input class="input" type="number" id="ctA" value="360000"></div></div>`,
          actions: [{ label: 'やめる' }, {
            label: '登録する', cls: 'primary', onClick: (m) => {
              const v = (id) => KD.$('#' + id, m).value;
              if (!v('ctN').trim()) { KD.toast('名称を入力してください'); return false; }
              KD.db.add('hq_contracts', { fid: v('ctF'), cat: v('ctC'), name: v('ctN'), party: v('ctP'), due: v('ctD') || D(30), cycle: +v('ctY') || 12, amount: +v('ctA') || 0, done: [] });
              KD.toast('保存しました'); draw();
            },
          }],
        });
      };
      KD.on(w, 'click', '[data-hq]', (e, el) => {
        const a = el.dataset.hq;
        if (a === 'cat') { st.cat = el.dataset.v; draw(); }
        if (a === 'open') openCt(KD.db.find('hq_contracts', el.dataset.id));
        if (a === 'add') addCt();
      });
      KD.on(w, 'change', '[data-f]', (e, el) => { if (el.dataset.f === 'fid') st.fid = el.value; else st.soon = el.checked; draw(); });
      draw();
    },
  });

  /* =====================================================================
   * 総務 2. 設備・車両・修繕計画
   * ===================================================================== */
  KD.seed('hq_vehicles', () => [
    { id: 'v1', fid: 'f1', name: '車いす対応ワゴン（リフト付・2台積載）', plate: '静岡 800 さ 12-08', year: 2017, shaken: D(23), tenken: D(-4), km: 98420, monthKm: 1380, use: '通院・送迎' },
    { id: 'v2', fid: 'f1', name: '軽ワゴン（スロープ付）', plate: '静岡 580 す 33-71', year: 2021, shaken: D(205), tenken: D(40), km: 54200, monthKm: 900, use: '通院・買い物' },
    { id: 'v3', fid: 'f2', name: '車いす対応ワゴン（スロープ付）', plate: '静岡 800 さ 45-19', year: 2015, shaken: D(12), tenken: D(70), km: 102300, monthKm: 1600, use: '通院・外出行事' },
    { id: 'v4', fid: 'f2', name: '乗用車（7人乗り）', plate: '静岡 300 ほ 82-40', year: 2022, shaken: D(330), tenken: D(150), km: 41200, monthKm: 700, use: '外出行事・業務' },
    { id: 'v5', fid: 'f3', name: '軽自動車（4人乗り）', plate: '静岡 580 ち 19-62', year: 2018, shaken: D(58), tenken: D(-10), km: 67300, monthKm: 640, use: '買い物・通院' },
  ]);
  KD.seed('hq_equipment', () => {
    const cfy = fyOf();
    return [
      { id: 'e1', fid: 'f1', cat: '空調', name: '空調設備（ビル用マルチ・居室系統）', installed: 2009, life: 15, last: D(-120), plan: cfy + 1, cost: 38000000 },
      { id: 'e2', fid: 'f1', cat: '給湯', name: '給湯ボイラー（真空式温水ヒーター×2基）', installed: 2009, life: 15, last: D(-35), plan: cfy, cost: 12500000 },
      { id: 'e3', fid: 'f1', cat: 'エレベーター', name: 'エレベーター（寝台用15人乗り）', installed: 2009, life: 25, last: D(-20), plan: cfy + 7, cost: 22000000 },
      { id: 'e4', fid: 'f1', cat: 'ナースコール', name: 'ナースコール・見守りシステム', installed: 2009, life: 10, last: D(-200), plan: cfy, cost: 9800000 },
      { id: 'e5', fid: 'f1', cat: '特殊浴槽', name: '特殊浴槽（機械浴・ストレッチャー式）', installed: 2016, life: 10, last: D(-60), plan: cfy + 1, cost: 6500000 },
      { id: 'e6', fid: 'f2', cat: '空調', name: '空調設備（パッケージエアコン）', installed: 2015, life: 15, last: D(-90), plan: cfy + 4, cost: 21000000 },
      { id: 'e7', fid: 'f2', cat: '給湯', name: '給湯ボイラー（ガス給湯器 集合設置）', installed: 2015, life: 15, last: D(-150), plan: cfy + 3, cost: 8000000 },
      { id: 'e8', fid: 'f2', cat: 'エレベーター', name: 'エレベーター（11人乗り）', installed: 2015, life: 25, last: D(-45), plan: cfy + 14, cost: 18000000 },
      { id: 'e9', fid: 'f2', cat: 'ナースコール', name: 'ナースコール（PHS連動）', installed: 2015, life: 10, last: D(-30), plan: cfy, cost: 7200000 },
      { id: 'e10', fid: 'f3', cat: '空調', name: 'ルームエアコン（12台）', installed: 2018, life: 13, last: D(-180), plan: cfy + 5, cost: 3600000 },
      { id: 'e11', fid: 'f3', cat: '給湯', name: '給湯器（ヒートポンプ式×2）', installed: 2018, life: 12, last: D(-240), plan: cfy + 4, cost: 2400000 },
      { id: 'e12', fid: 'f3', cat: 'ナースコール', name: 'ナースコール・見守りセンサー', installed: 2018, life: 10, last: D(-75), plan: cfy + 2, cost: 3100000 },
    ];
  });
  KD.seed('hq_repairs', () => {
    const cfy = fyOf();
    return [
      { id: KD.uid(), fid: 'f1', fy: cfy, name: '共用部 照明のLED化', cost: 4200000 },
      { id: KD.uid(), fid: 'f1', fy: cfy + 1, name: '屋上防水改修', cost: 18000000 },
      { id: KD.uid(), fid: 'f1', fy: cfy + 2, name: '外壁塗装・シーリング打替え', cost: 32000000 },
      { id: KD.uid(), fid: 'f1', fy: cfy + 4, name: '給排水管の更生工事', cost: 15000000 },
      { id: KD.uid(), fid: 'f2', fy: cfy + 1, name: '居室クロス・床の計画張替え（10室）', cost: 3000000 },
      { id: KD.uid(), fid: 'f2', fy: cfy + 2, name: '屋上防水改修', cost: 9500000 },
      { id: KD.uid(), fid: 'f3', fy: cfy + 3, name: '外壁塗装', cost: 6800000 },
      { id: KD.uid(), fid: 'f3', fy: cfy, name: '玄関スロープ手すりの交換', cost: 450000 },
    ];
  });

  KD.page({
    id: 'hq/assets', area: 'mgmt', group: '総務', nav: '設備・車両・修繕計画', title: '設備・車両・修繕計画の管理（施設横断）',
    desc: '送迎車両の車検・法定点検・走行距離、大型設備の耐用年数と更新予定、中長期修繕計画（年度×施設）を1画面で確認します。',
    render(root) {
      const p = this;
      const st = { tab: 'car' };
      const cfy = fyOf(), FYS = [0, 1, 2, 3, 4].map((i) => cfy + i), cy = KD.today.getFullYear();
      const w = mount(root, p, '<button class="btn primary" data-hq="add-repair">＋ 修繕計画を追加</button>', `
        <div class="grid g4" data-box="kpi"></div>
        <div class="card mt"><div class="tabs" data-box="tabs"></div><div data-box="body"></div></div>`);
      const box = (n) => KD.$(`[data-box="${n}"]`, w);
      const planItems = () => {
        const eq = KD.db.list('hq_equipment').filter((e) => e.plan).map((e) => ({ fid: e.fid, fy: e.plan, name: e.name + ' 更新', cost: e.cost, src: '設備' }));
        return eq.concat(KD.db.list('hq_repairs').map((r) => ({ ...r, src: '修繕' })));
      };
      const draw = () => {
        const vs = KD.db.list('hq_vehicles'), eqs = KD.db.list('hq_equipment');
        const vAlert = vs.filter((v) => KD.diffDays(v.shaken) <= 30 || KD.diffDays(v.tenken) < 0).length;
        const over = eqs.filter((e) => cy - e.installed >= e.life).length;
        const items = planItems();
        const thisFy = KD.sum(items.filter((x) => x.fy === cfy).map((x) => x.cost));
        const five = KD.sum(items.filter((x) => x.fy >= cfy && x.fy < cfy + 5).map((x) => x.cost));
        box('kpi').innerHTML = KD.kpi('車検・点検の要対応', vAlert, '台', `送迎車両 ${vs.length}台中`) + KD.kpi('耐用年数を超えた設備', over, '件', `大型設備 ${eqs.length}件中`) + KD.kpi(`${cfy}年度の更新・修繕`, Math.round(thisFy / 10000).toLocaleString(), '万円', '予算化が必要') + KD.kpi('5か年の修繕計画', (Math.round(five / 1000000) / 100).toFixed(2), '億円', `${cfy}〜${cfy + 4}年度`);
        box('tabs').innerHTML = [['car', '🚐 送迎車両'], ['eq', '🏢 大型設備'], ['plan', '📅 中長期修繕計画']].map(([k, l]) => `<button class="${st.tab === k ? 'on' : ''}" data-hq="tab" data-v="${k}">${l}</button>`).join('');
        const b = box('body');
        if (st.tab === 'car') {
          b.innerHTML = KD.table(['施設', '車両', '登録番号', '初度登録', '車検満了', '法定12か月点検', '走行距離', '判定', ''], vs.map((v) => {
            const age = cy - v.year, flags = [];
            if (v.km >= 100000) flags.push('<span class="tag rose">10万km超</span>');
            if (age >= 10) flags.push('<span class="tag warm">10年超</span>');
            if (KD.diffDays(v.tenken) < 0) flags.push('<span class="tag rose">点検未実施</span>');
            return `<tr><td>${ftag(v.fid)}</td><td><b>${esc(v.name)}</b><div class="small muted">${esc(v.use)}</div></td><td class="nowrap small">${esc(v.plate)}</td><td class="nowrap">${v.year}年<div class="small muted">${age}年経過</div></td>
              <td class="nowrap">${KD.md(v.shaken)}<br>${dueTag(v.shaken)}</td><td class="nowrap">${KD.md(v.tenken)}<br>${dueTag(v.tenken)}</td>
              <td class="num"><b>${v.km.toLocaleString()}</b> km<div class="small muted">月 ${v.monthKm.toLocaleString()} km</div></td>
              <td>${flags.join(' ') || '<span class="tag">良好</span>'}${flags.length >= 2 ? '<div class="small muted">更新を修繕計画へ</div>' : ''}</td>
              <td class="nowrap"><button class="btn sm" data-hq="km" data-id="${v.id}">距離入力</button> <button class="btn sm" data-hq="tenken" data-id="${v.id}">点検済</button></td></tr>`;
          })) + '<p class="small muted" style="margin:10px 0 0">※ 走行距離は「車両使用簿」（社内ポータルの様式集）から月末に入力。アルコールチェックの記録は安全運転管理者が別途保管。</p>';
        } else if (st.tab === 'eq') {
          b.innerHTML = KD.table(['施設', '種類', '設備', '設置', '耐用年数の消化', '最終点検', '更新予定', '更新費用（見込）'], eqs.slice().sort((a, b2) => (a.plan || 9999) - (b2.plan || 9999)).map((e) => {
            const el = cy - e.installed, ratio = el / e.life, rest = e.life - el;
            return `<tr><td>${ftag(e.fid)}</td><td><span class="tag blue">${esc(e.cat)}</span></td><td><b>${esc(e.name)}</b></td><td class="nowrap">${e.installed}年</td>
              <td style="min-width:150px">${KD.meter(Math.min(1, ratio), ratio >= 1 ? 'var(--rose)' : ratio >= 0.8 ? 'var(--warm)' : 'var(--green)')}<div class="small ${rest <= 0 ? 'down' : 'muted'}">${el}年／目安${e.life}年（${rest <= 0 ? `${-rest}年超過` : `残り${rest}年`}）</div></td>
              <td class="nowrap small">${KD.md(e.last)}</td>
              <td><select class="input" data-eq="${e.id}" style="width:auto;padding:4px 8px">${[...new Set([cfy - 1, ...FYS, cfy + 5, cfy + 7, cfy + 10, cfy + 14, e.plan])].sort().map((y) => `<option value="${y}" ${e.plan === y ? 'selected' : ''}>${y}年度</option>`).join('')}</select></td>
              <td class="num">${manYen(e.cost)}</td></tr>`;
          })) + '<p class="small muted" style="margin:10px 0 0">※ 耐用年数は更新の目安（メーカー推奨・実績から設定）。更新予定年度を変えると、修繕計画の表に反映されます。</p>';
        } else {
          const rows = facs().map((f) => {
            const cells = FYS.map((y) => KD.sum(items.filter((x) => x.fid === f.id && x.fy === y).map((x) => x.cost)));
            return [ftag(f.id), ...cells.map((c) => (c ? manYen(c) : '—')), `<b>${manYen(KD.sum(cells))}</b>`];
          });
          const tot = FYS.map((y) => KD.sum(items.filter((x) => x.fy === y).map((x) => x.cost)));
          rows.push(['<b>法人合計</b>', ...tot.map((c) => `<b>${manYen(c)}</b>`), `<b>${manYen(KD.sum(tot))}</b>`]);
          const peak = FYS[tot.indexOf(Math.max(...tot))];
          b.innerHTML = `<div class="grid g-side"><div>
              ${KD.table(['施設', ...FYS.map((y) => `${y}年度`), '5か年計'], rows, { numCols: [1, 2, 3, 4, 5, 6] })}
              <div id="hqPlanChart" class="mt"></div></div>
            <div><h3>計画の内訳</h3><div style="max-height:420px;overflow:auto">${FYS.map((y) => {
              const its = items.filter((x) => x.fy === y).sort((a, b2) => b2.cost - a.cost);
              return `<div style="margin-bottom:10px"><b class="small">${y}年度</b>${its.map((x) => `<div class="row small" style="padding:4px 0;border-bottom:1px dashed var(--line)">${ftag(x.fid)}<span>${esc(x.name)}</span><span class="tag ${x.src === '設備' ? 'blue' : 'gray'}">${x.src}</span><b class="right">${manYen(x.cost)}</b>${x.src === '修繕' && x.id ? `<button class="btn sm danger" data-hq="del-repair" data-id="${x.id}" title="削除">×</button>` : ''}</div>`).join('') || '<div class="small muted">予定なし</div>'}</div>`;
            }).join('')}</div>
            <div class="alert info mt"><span>大規模修繕は施設整備等積立金の取崩しで対応。<b>${peak}年度</b>に支出が集中しているため、時期の分散や補助金の活用を検討してください。</span></div></div></div>`;
          KD.chart.bar(KD.$('#hqPlanChart', b), { labels: FYS.map((y) => `${y}年度`), stacked: true, unit: '万円', series: facs().map((f) => ({ name: fshort(f.id), color: f.color, data: FYS.map((y) => Math.round(KD.sum(items.filter((x) => x.fid === f.id && x.fy === y).map((x) => x.cost)) / 10000)) })) });
        }
      };
      KD.on(w, 'click', '[data-hq]', (e, el) => {
        const a = el.dataset.hq;
        if (a === 'tab') { st.tab = el.dataset.v; draw(); }
        if (a === 'km') {
          const v = KD.db.find('hq_vehicles', el.dataset.id);
          KD.modal({ title: `走行距離の入力：${v.name}`, body: `<div class="field"><label>現在の走行距離（km）</label><input class="input" type="number" id="kmIn" value="${v.km + v.monthKm}"></div><p class="small muted">前回 ${v.km.toLocaleString()} km</p>`, actions: [{ label: 'やめる' }, { label: '保存', cls: 'primary', onClick: (m) => { const km = +KD.$('#kmIn', m).value; if (km < v.km) { KD.toast('前回より小さい値です'); return false; } KD.db.update('hq_vehicles', v.id, { monthKm: km - v.km || v.monthKm, km }); KD.toast('保存しました'); draw(); } }] });
        }
        if (a === 'tenken') { KD.db.update('hq_vehicles', el.dataset.id, { tenken: addMonths(KD.ymd(KD.today), 12) }); KD.toast('点検済みにしました（次回は12か月後）'); draw(); }
        if (a === 'del-repair') { KD.db.remove('hq_repairs', el.dataset.id); KD.toast('削除しました'); draw(); }
        if (a === 'add-repair') {
          KD.modal({ title: '修繕計画を追加', body: `<div class="grid g2" style="gap:0 14px"><div class="field"><label>施設</label><select class="input" id="rpF">${facOptions('f1', '')}</select></div>
            <div class="field"><label>実施年度</label><select class="input" id="rpY">${FYS.map((y) => `<option value="${y}">${y}年度</option>`).join('')}</select></div></div>
            <div class="field"><label>工事・修繕の内容</label><input class="input" id="rpN" value="浴室の床防滑シート張替え"></div>
            <div class="field"><label>概算費用（円）</label><input class="input" type="number" id="rpC" value="1200000"></div>`,
          actions: [{ label: 'やめる' }, { label: '追加する', cls: 'primary', onClick: (m) => { const v = (id) => KD.$('#' + id, m).value; KD.db.add('hq_repairs', { fid: v('rpF'), fy: +v('rpY'), name: v('rpN') || '修繕', cost: +v('rpC') || 0 }); st.tab = 'plan'; KD.toast('保存しました'); draw(); } }] });
        }
      });
      KD.on(w, 'change', '[data-eq]', (e, el) => { KD.db.update('hq_equipment', el.dataset.eq, { plan: +el.value }); KD.toast('更新予定年度を変更しました'); draw(); });
      draw();
    },
  });

  /* =====================================================================
   * 総務 3. 規程・指針の版管理 ★法改正時の改定案
   * ===================================================================== */
  KD.seed('hq_rules', () => [
    { id: 'rl1', name: '就業規則', cat: '労務', ver: 14, revised: '2024-03-20', effective: '2024-04-01' },
    { id: 'rl2', name: '給与規程', cat: '労務', ver: 11, revised: '2025-03-15', effective: '2025-04-01' },
    { id: 'rl3', name: '育児・介護休業規程', cat: '労務', ver: 8, revised: '2023-03-25', effective: '2023-04-01' },
    { id: 'rl4', name: 'ハラスメント防止規程', cat: '労務', ver: 3, revised: '2022-03-18', effective: '2022-04-01' },
    { id: 'rl5', name: '嘱託職員（継続雇用）規程', cat: '労務', ver: 4, revised: '2021-03-19', effective: '2021-04-01' },
    { id: 'rl6', name: '経理規程', cat: '経理', ver: 9, revised: '2024-03-20', effective: '2024-04-01' },
    { id: 'rl7', name: '決裁権限規程', cat: '経理', ver: 6, revised: '2023-05-22', effective: '2023-06-01' },
    { id: 'rl8', name: '運営規程（特養 みらいの杜）', cat: '運営', ver: 12, revised: '2024-05-20', effective: '2024-06-01' },
    { id: 'rl9', name: '運営規程（介護付き有料 ひだまり）', cat: '運営', ver: 9, revised: '2023-09-25', effective: '2023-10-01' },
    { id: 'rl10', name: '運営規程（グループホーム こもれび）', cat: '運営', ver: 7, revised: '2023-03-27', effective: '2023-04-01' },
    { id: 'rl11', name: '身体的拘束等の適正化のための指針', cat: '指針', ver: 5, revised: '2024-03-21', effective: '2024-04-01' },
    { id: 'rl12', name: '高齢者虐待防止のための指針', cat: '指針', ver: 3, revised: '2023-12-18', effective: '2024-01-01' },
    { id: 'rl13', name: '業務継続計画（BCP）感染症・自然災害', cat: '指針', ver: 4, revised: '2024-03-21', effective: '2024-04-01' },
    { id: 'rl14', name: '感染症の予防及びまん延防止のための指針', cat: '指針', ver: 4, revised: '2024-03-21', effective: '2024-04-01' },
    { id: 'rl15', name: '個人情報保護規程', cat: '総務', ver: 5, revised: '2022-03-18', effective: '2022-04-01' },
  ]);
  const LAWS = [
    {
      id: 'ikukai', short: '育介法', title: '育児・介護休業法の改正（2025年4月・10月施行）', cmp: '2025-04-01', effLabel: '2025年4月1日／10月1日（段階施行）',
      targets: ['育児・介護休業規程', '就業規則'],
      points: ['子の看護休暇の対象を小学校3年生修了まで拡大し、名称を「子の看護等休暇」に', '所定外労働の制限（残業免除）の対象を小学校就学前の子まで拡大', '子の看護等休暇・介護休暇で「勤続6か月未満を労使協定で除外する」仕組みを廃止', '介護離職防止のための個別周知・意向確認、研修や相談窓口などの雇用環境整備', '3歳〜就学前の子を養育する職員への「柔軟な働き方を実現するための措置」（2つ以上）と個別の意向聴取（10月〜）'],
      rows: [
        ['育児・介護休業規程', '第14条（子の看護休暇）', '小学校就学の始期に達するまでの子を養育する職員は、子の看護休暇を取得することができる。', '小学校第3学年修了までの子を養育する職員は、子の看護等休暇を取得することができる。取得事由には、感染症に伴う学級閉鎖等、入園（入学）式及び卒園式への参加を含む。'],
        ['育児・介護休業規程', '第14条第3項', '労使協定により、勤続6か月未満の職員は対象外とする。', '（削除）'],
        ['育児・介護休業規程', '第16条（所定外労働の制限）', '3歳に満たない子を養育する職員が請求した場合、所定労働時間を超えて労働させない。', '小学校就学の始期に達するまでの子を養育する職員が請求した場合、所定労働時間を超えて労働させない。'],
        ['育児・介護休業規程', '第22条（介護休暇）', '労使協定により、勤続6か月未満の職員は対象外とする。', '（削除）'],
        ['育児・介護休業規程', '第30条（柔軟な働き方を実現するための措置）', '（新設）', '3歳から小学校就学前の子を養育する職員に対し、①始業・終業時刻の変更、②短時間勤務、③養育両立支援休暇（年10日）の措置を講じ、対象となる前に個別に周知し意向を確認する。'],
        ['育児・介護休業規程', '第31条（介護に関する個別周知・意向確認）', '（新設）', '家族の介護に直面した旨の申出をした職員に対し、介護休業制度等を個別に周知し、取得の意向を確認する。40歳に達した職員には制度の情報を提供する。'],
        ['就業規則', '第40条（育児・介護休業等）', '育児・介護休業等の取扱いは、育児・介護休業規程による。', '育児・介護休業、子の看護等休暇、介護休暇、柔軟な働き方を実現するための措置等の取扱いは、育児・介護休業規程による。'],
      ],
    },
    {
      id: 'hoshu', short: '報酬改定', title: '介護報酬改定（2024年度）・運営基準の見直しへの対応', cmp: '2024-04-01', effLabel: '2024年4月1日（一部は経過措置あり）',
      targets: ['運営規程（特養 みらいの杜）', '運営規程（介護付き有料 ひだまり）', '運営規程（グループホーム こもれび）', '高齢者虐待防止のための指針', '身体的拘束等の適正化のための指針'],
      points: ['高齢者虐待防止措置（委員会・指針・研修・担当者）が未実施の場合の減算（高齢者虐待防止措置未実施減算）', '業務継続計画未策定減算（BCPの策定と、それに沿った措置）', '利用者の安全と介護サービスの質の確保、職員の負担軽減に資する方策を検討する委員会の設置（3年の経過措置）', '協力医療機関との連携体制の構築（相談・診療体制、入院の受入れ等）', '重要事項等の情報をウェブサイトに掲載（2025年度から）'],
      rows: [
        ['運営規程（3施設共通の条項）', '第18条（虐待の防止のための措置）', '職員に対し虐待防止の研修を実施する。', '虐待防止のための対策を検討する委員会を定期的に開催し結果を職員に周知するとともに、指針の整備、研修の定期的な実施及び担当者の設置を行う。'],
        ['運営規程（3施設共通の条項）', '第19条（業務継続計画の策定等）', '（新設）', '感染症及び非常災害の発生時に業務を継続するための計画を策定し、研修及び訓練を定期的に実施し、必要に応じて計画を見直す。'],
        ['運営規程（3施設共通の条項）', '第20条（生産性向上委員会）', '（新設）', '利用者の安全並びに介護サービスの質の確保及び職員の負担軽減に資する方策を検討するための委員会を定期的に開催する。'],
        ['運営規程（3施設共通の条項）', '第24条（協力医療機関）', '協力医療機関を定める。', '協力医療機関との間で、利用者の病状急変時の相談対応・診療の体制及び入院受入れの体制を確保し、年1回以上その状況を確認し指定権者へ届け出る。'],
        ['運営規程（3施設共通の条項）', '第27条（掲示）', '重要事項を施設内の見やすい場所に掲示する。', '重要事項を施設内の見やすい場所に掲示するとともに、法人のウェブサイトに掲載する。'],
      ],
    },
    {
      id: 'konen', short: '高年齢者雇用', title: '高年齢者雇用安定法（65歳までの雇用確保・70歳までの就業機会確保）', cmp: '2025-04-01', effLabel: '2025年4月1日（継続雇用の対象者基準の経過措置が終了）',
      targets: ['就業規則', '嘱託職員（継続雇用）規程'],
      points: ['継続雇用制度の対象者を労使協定の基準で限定できる経過措置が2025年3月末で終了 → 希望者全員を65歳まで', '70歳までの就業機会の確保（定年延長・継続雇用・業務委託等）は努力義務', '高年齢雇用継続給付の給付率が2025年4月から縮小（最大15%→10%）、嘱託職員の賃金設計に影響'],
      rows: [
        ['就業規則', '第52条（定年等）', '職員の定年は満60歳とし、労使協定で定める基準に該当する者は65歳まで継続雇用する。', '職員の定年は満60歳とし、本人が希望する場合は65歳まで嘱託職員として継続雇用する。'],
        ['就業規則', '第52条第3項', '（新設）', '65歳到達後も、本人の希望と健康状態、業務の状況を踏まえ、70歳まで継続雇用することがある。'],
        ['嘱託職員（継続雇用）規程', '第8条（賃金）', '基本給は定年時の基本給の60%とする。', '基本給は職務内容・責任の程度に応じて定め、定年前の正職員との不合理な待遇差を設けない。'],
      ],
    },
    {
      id: 'kasuhara', short: 'カスハラ', title: 'カスタマーハラスメント対策の義務化（労働施策総合推進法の改正）', cmp: '2025-06-11', effLabel: '公布から1年6か月以内に施行（準備期間中）',
      targets: ['ハラスメント防止規程', '就業規則'],
      points: ['顧客等（介護では利用者・家族等）からの著しい迷惑行為から職員を守るための雇用管理上の措置が事業主の義務に', '方針の明確化と周知、相談体制の整備、発生時の迅速な対応、被害者への配慮', '介護現場のハラスメント対策マニュアル（厚生労働省）も参考に、組織で対応する仕組みづくり'],
      rows: [
        ['ハラスメント防止規程', '第2条（定義）', 'パワーハラスメント、セクシュアルハラスメント、妊娠・出産・育児休業等に関するハラスメントをいう。', '前記に加え、利用者・家族等による、社会通念上許容される範囲を超えた言動により職員の就業環境が害されるもの（カスタマーハラスメント）を含む。'],
        ['ハラスメント防止規程', '第12条（カスタマーハラスメントへの対応）', '（新設）', '法人は対応方針を定めて周知し、相談窓口を設ける。発生時は複数名・管理者が対応し、記録を残す。悪質な場合は契約に基づく対応（サービス提供の見直し等）を検討する。'],
        ['就業規則', '第15条（職員の保護）', '（新設）', '法人は、利用者・家族等からのハラスメントから職員を保護するため必要な措置を講じ、被害を受けた職員の心身の回復に配慮する。'],
      ],
    },
    {
      id: 'saichin', short: '最低賃金', title: '地域別最低賃金の改定（毎年10月前後）', cmp: '2025-10-01', effLabel: '毎年10月前後（都道府県ごとに発効日が異なる）',
      targets: ['給与規程'],
      points: ['非常勤職員の時給下限が最低賃金を下回らないか確認', '夜勤手当・通勤手当など、最低賃金の算入対象外の手当を除いて比較する', '時給表の改定を毎年自動で反映できる書き方に'],
      rows: [
        ['給与規程', '別表2（非常勤職員 時給表）', '介護職員の時給は1,050円以上とする。', '介護職員の時給は、静岡県の地域別最低賃金に50円を加えた額以上とし、最低賃金の改定日から適用する。'],
        ['給与規程', '第9条（時給の改定）', '時給は毎年4月に見直す。', '時給は毎年4月に見直すほか、地域別最低賃金の改定時に必要な改定を行う。'],
      ],
    },
  ];
  const ruleLawState = (r) => LAWS.filter((l) => l.targets.includes(r.name)).map((l) => ({ l, ok: r.revised >= l.cmp }));

  KD.page({
    id: 'hq/rules', area: 'mgmt', group: '総務', nav: '規程・指針の版管理', title: '各種規程・指針の版管理と法改正対応', ai: true,
    desc: '就業規則・給与規程・運営規程・各種指針の版と改定日・施行日を一元管理。法改正トピックを選ぶと、AIが該当規程の新旧対照表つき改定案を作ります。',
    render(root) {
      const p = this;
      const st = { law: 'ikukai', cat: 'すべて', text: '', short: false };
      const w = mount(root, p, '', `
        <div class="grid g4" data-box="kpi"></div>
        <div class="grid g-side mt">
          <div class="card"><h2>規程・指針の一覧</h2><div class="chips" data-box="cats" style="margin-bottom:10px"></div><div data-box="list"></div></div>
          <div class="card"><h2>法改正トピック</h2><div class="stack" data-box="laws"></div></div>
        </div>
        <div class="card mt">
          <h2>★ 改定案の作成 <span class="muted small" style="font-weight:500" data-box="lawname"></span></h2>
          <div data-box="lawinfo"></div>
          <div class="row" style="margin:12px 0">
            <button class="btn ai" data-hq="gen">★ AIで改定案（新旧対照表）を作成</button>
            <button class="btn" data-hq="gen-short">理事会説明用に短く</button>
          </div>
          ${KD.ai.box('AIの改定案（新旧対照表つき）')}
          ${aiActions('<button class="btn sm primary" data-hq="register">✔ 改定版として登録（版を上げる）</button>')}
        </div>`);
      const box = (n) => KD.$(`[data-box="${n}"]`, w);
      const law = () => LAWS.find((l) => l.id === st.law);
      const targetsOf = (l) => KD.db.list('hq_rules').filter((r) => l.targets.includes(r.name));
      const drawList = () => {
        const rules = KD.db.list('hq_rules');
        const need = rules.filter((r) => ruleLawState(r).some((x) => !x.ok));
        box('kpi').innerHTML = KD.kpi('管理中の規程・指針', rules.length, '本', '版・改定日・施行日') + KD.kpi('法改正の反映が必要', need.length, '本', need.slice(0, 2).map((r) => esc(r.name)).join('、') + (need.length > 2 ? ' ほか' : '')) + KD.kpi('直近の改定', KD.md(rules.map((r) => r.revised).sort().pop()), '', '') + KD.kpi('3年以上 見直していない', rules.filter((r) => KD.diffDays(r.revised) < -1095).length, '本', '定期見直しの対象');
        box('cats').innerHTML = ['すべて', '労務', '経理', '運営', '指針', '総務'].map((c) => `<button class="chip ${st.cat === c ? 'on' : ''}" data-hq="cat" data-v="${c}">${c}</button>`).join('');
        box('list').innerHTML = KD.table(['規程・指針', '区分', '版', '改定日', '施行日', '法改正の反映'], rules.filter((r) => st.cat === 'すべて' || r.cat === st.cat).map((r) => [
          `<b>${esc(r.name)}</b>`, `<span class="tag gray">${r.cat}</span>`, `<span class="nowrap">第${r.ver}版</span>`, `<span class="nowrap">${r.revised.replace(/-/g, '/')}</span>`, `<span class="nowrap">${r.effective.replace(/-/g, '/')}</span>`,
          ruleLawState(r).map((x) => `<span class="tag ${x.ok ? '' : 'rose'}" style="margin:1px">${x.ok ? '反映済' : '要改定'}：${x.l.short}</span>`).join(' ') || '<span class="muted small">—</span>',
        ]));
      };
      const drawLaw = () => {
        const l = law();
        box('laws').innerHTML = LAWS.map((x) => {
          const n = targetsOf(x).filter((r) => r.revised < x.cmp).length;
          return `<button class="resident-pill ${x.id === st.law ? 'on' : ''}" data-hq="law" data-v="${x.id}"><span style="flex:1"><b style="font-size:13.5px">${esc(x.title)}</b><span class="small muted" style="display:block">${esc(x.effLabel)}</span></span>${n ? `<span class="tag rose">要改定${n}</span>` : '<span class="tag">対応済</span>'}</button>`;
        }).join('');
        box('lawname').textContent = '— ' + l.title;
        box('lawinfo').innerHTML = `<div class="grid g2"><div><h3>改正のポイント</h3><ul class="small" style="margin:0;padding-left:1.2em">${l.points.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
          <div><h3>該当する規程</h3>${targetsOf(l).map((r) => { const ok = r.revised >= l.cmp; return `<div class="row small" style="padding:4px 0;border-bottom:1px dashed var(--line)"><b>${esc(r.name)}</b><span class="muted">第${r.ver}版（${r.revised.replace(/-/g, '/')}改定）</span><span class="right tag ${ok ? '' : 'rose'}">${ok ? '反映済' : '要改定'}</span></div>`; }).join('')}</div></div>`;
      };
      const build = (short) => {
        const l = law(), today = KD.jdate(KD.today);
        const rules = targetsOf(l), pending = rules.filter((r) => r.revised < l.cmp);
        const byRule = {}; l.rows.forEach((x) => { byRule[x[0]] = (byRule[x[0]] || 0) + 1; });
        const hasWork = rules.some((r) => r.cat === '労務'), hasOps = rules.some((r) => r.cat === '運営');
        const nextMonth = new Date(KD.today.getFullYear(), KD.today.getMonth() + 2, 1);
        if (short) {
          return `# 理事会資料：${l.title}への対応
- **改定が必要な規程**：${pending.length ? pending.map((r) => r.name).join('、') : 'なし（反映済）'}
- **主な変更**：${l.points.slice(0, 2).join('／')}
- **改定箇所**：${l.rows.length}か所（うち新設 ${l.rows.filter((x) => x[2] === '（新設）').length}条）
- **施行予定日**：${KD.jdate(nextMonth)}（法令の施行：${l.effLabel}）
- **お諮りしたいこと**：上記規程の改定の承認`;
        }
        return `# ${l.title} に伴う規程改定案
作成日：${today}／作成：法人本部 総務課（AI下書き）

## 1. 改正の概要
${l.points.map((x) => '- ' + x).join('\n')}

## 2. 改定対象の規程（${rules.length}本、うち未反映 ${pending.length}本）
${rules.map((r) => `- **${r.name}**（現行 第${r.ver}版・${r.revised.replace(/-/g, '/')}改定）→ ${r.revised >= l.cmp ? '反映済。表現の確認のみ' : `第${r.ver + 1}版へ改定`}`).join('\n')}

## 3. 改定のポイント（新旧対照表は下記）
${Object.entries(byRule).map(([k, n]) => `- ${k}：${n}か所（${l.rows.filter((x) => x[0] === k).map((x) => x[1].replace(/（.+）/, '')).join('・')}）`).join('\n')}

## 4. 手続きとスケジュール案
- ${KD.md(KD.addDays(KD.today, 7))}　改定案を各施設長・人事担当で確認
${hasWork ? `- ${KD.md(KD.addDays(KD.today, 14))}　職員の過半数代表者から意見聴取（意見書）\n` : ''}- ${KD.md(KD.addDays(KD.today, 21))}　理事会で承認
${hasWork ? '- 承認後すみやかに　就業規則の変更届を労働基準監督署へ提出\n' : ''}${hasOps ? '- 変更後10日以内　運営規程の変更届を指定権者（静岡市・焼津市）へ提出\n' : ''}- ${KD.jdate(nextMonth)}　施行。全職員へ周知（社内ポータル・朝礼・掲示）

## 5. 留意事項
- 法令の施行：${l.effLabel}。施行済みの改正は、**現行規程が法令を下回る状態**のため早めの改定を。
- 条番号は当法人の現行版に合わせて調整してください。最終確認は社会保険労務士等の専門家へ。`;
      };
      const tableHtml = () => {
        const l = law();
        return `<h4>新旧対照表</h4><div class="tbl-wrap"><table class="tbl"><thead><tr><th>規程</th><th>条項</th><th style="width:36%">現行</th><th style="width:36%">改定案</th></tr></thead><tbody>${l.rows.map((x) => `<tr><td class="small"><b>${esc(x[0])}</b></td><td class="small nowrap">${esc(x[1])}</td><td class="small" style="color:var(--muted)">${esc(x[2])}</td><td class="small" style="background:var(--gold-soft)"><b>${esc(x[3])}</b></td></tr>`).join('')}</tbody></table></div>`;
      };
      const gen = async (short) => {
        st.short = short;
        const out = KD.$('.ai-out', w);
        box('ai-actions').style.display = 'none';
        st.text = build(short);
        const text = st.text;
        await KD.ai.write(out, text, { thinkLabel: 'AIが現行規程と改正内容を照合しています' });
        if (!out.isConnected || st.text !== text) return;
        if (!short) out.insertAdjacentHTML('beforeend', tableHtml());
        box('ai-actions').style.display = '';
      };
      KD.on(w, 'click', '[data-hq]', (e, el) => {
        const a = el.dataset.hq;
        if (a === 'cat') { st.cat = el.dataset.v; drawList(); }
        if (a === 'law') { st.law = el.dataset.v; st.text = ''; drawLaw(); KD.$('.ai-out', w).innerHTML = AI_EMPTY; box('ai-actions').style.display = 'none'; }
        if (a === 'gen') gen(false);
        if (a === 'gen-short') gen(true);
        if (a === 'ai-copy') copyText(st.text + (st.short ? '' : '\n\n【新旧対照表】\n' + law().rows.map((x) => `${x[0]} ${x[1]}\n 現行：${x[2]}\n 改定：${x[3]}`).join('\n')));
        if (a === 'ai-print') window.print();
        if (a === 'register') {
          const l = law();
          const eff = KD.ymd(new Date(KD.today.getFullYear(), KD.today.getMonth() + 2, 1));
          const targets = targetsOf(l).filter((r) => r.revised < l.cmp);
          if (!targets.length) { KD.toast('この改正は反映済みです'); return; }
          targets.forEach((r) => KD.db.update('hq_rules', r.id, { ver: r.ver + 1, revised: KD.ymd(KD.today), effective: eff }));
          KD.toast(`${targets.length}本の規程を改定版として登録しました（施行 ${KD.md(eff)}）`);
          drawList(); drawLaw();
        }
      });
      drawList(); drawLaw();
    },
  });

  /* =====================================================================
   * 総務 4. 運営指導・監査の対応履歴と改善進捗
   * ===================================================================== */
  KD.seed('hq_audits', () => {
    const F = (level, item, detail, due, progress, log = []) => ({ id: KD.uid(), level, item, detail, due, progress, log });
    return [
      { id: KD.uid(), fid: 'f2', date: D(-42), kind: '運営指導', by: '静岡市 介護保険課', scope: '介護サービスの実施状況／最低基準等の運営体制／報酬請求', result: '文書指導2件・口頭指導1件',
        findings: [
          F('文書指導', '重要事項説明書の利用料金表が報酬改定後の単位数に更新されていない', '改定後の単位数・加算に合わせた料金表へ修正し、既契約者へ説明・同意を得ること。', D(-5), 80, [{ date: D(-30), text: '料金表の改定案を作成' }, { date: D(-12), text: '入居者・家族への説明を開始（32/46件）' }]),
          F('文書指導', 'サービス提供体制強化加算の算定根拠（勤続年数の割合）の確認書類が不十分', '前年度（3月を除く）の平均で要件を満たすことを示す計算書を毎年度作成・保存すること。', D(15), 40, [{ date: D(-20), text: '人事台帳から勤続年数一覧を出力' }]),
          F('口頭指導', '虐待防止委員会の結果が職員へ周知された記録がない', '委員会の議事概要を回覧・掲示し、周知した記録を残すこと。', D(45), 20, []),
        ] },
      { id: KD.uid(), fid: 'f1', date: '2023-11-14', kind: '運営指導', by: '静岡市 介護保険課', scope: '運営体制・報酬請求', result: '文書指導1件・口頭指導1件',
        findings: [
          F('文書指導', '身体的拘束等の適正化のための指針の見直しが行われていない', '委員会で指針を見直し、改定日を明記すること。', '2024-01-31', 100, [{ date: '2024-01-22', text: '指針を第5版に改定、改善報告書を提出' }]),
          F('口頭指導', 'BCPの研修・訓練の実施記録が不十分', '年2回以上の研修・訓練の実施記録（参加者・内容・振り返り）を残すこと。', D(20), 60, [{ date: D(-60), text: '研修記録の様式を作成' }, { date: D(-14), text: '机上訓練（感染症編）を実施、記録作成' }]),
        ] },
      { id: KD.uid(), fid: 'f3', date: D(-128), kind: '消防立入検査', by: '焼津市消防本部', scope: '消防用設備・防火管理', result: '口頭指導1件',
        findings: [F('口頭指導', '夜間を想定した避難訓練の実施記録がない', '夜勤職員の少ない時間帯を想定した避難訓練を実施し、記録を保存すること。', D(30), 50, [{ date: D(-40), text: '訓練計画を作成、消防署へ事前通報' }])] },
      { id: KD.uid(), fid: 'f3', date: '2024-06-18', kind: '運営指導', by: '焼津市 地域包括ケア推進課', scope: '地域密着型サービスの運営体制', result: '口頭指導1件',
        findings: [F('口頭指導', '運営推進会議の記録が公表されていない', '会議の記録を作成し、公表（掲示・ウェブ等）すること。', '2024-08-31', 100, [{ date: '2024-08-20', text: '記録をホームページに掲載' }])] },
      { id: KD.uid(), fid: 'f1', date: D(-210), kind: '保健所立入検査', by: '静岡市保健所', scope: '特定給食施設（栄養管理・衛生管理）', result: '指摘なし', findings: [] },
    ];
  });

  KD.page({
    id: 'hq/audit', area: 'mgmt', group: '総務', nav: '運営指導・監査の対応', title: '運営指導・監査の対応履歴と指摘事項の改善進捗',
    desc: '各施設の運営指導・監査・立入検査の記録と、文書指導／口頭指導の改善報告の期限・進捗を法人本部でまとめて追いかけます。',
    render(root) {
      const p = this;
      const st = { fid: '', open: true };
      const w = mount(root, p, '<button class="btn primary" data-hq="add">＋ 指導・検査の記録を追加</button>', `
        <div class="grid g4" data-box="kpi"></div>
        <div class="grid g3 mt" data-box="facs"></div>
        <div class="card mt">
          <div class="row" style="margin-bottom:10px"><h2 style="margin:0">指摘事項と改善の進捗</h2>
            <select class="input" data-f="fid" style="width:auto;margin-left:auto">${facOptions('')}</select>
            <label class="row small" style="gap:6px"><input type="checkbox" data-f="open" checked> 未完了のみ</label></div>
          <div data-box="list"></div>
        </div>
        <div class="card mt"><h2>対応履歴</h2><div data-box="hist"></div></div>`);
      const box = (n) => KD.$(`[data-box="${n}"]`, w);
      const allFindings = () => KD.db.list('hq_audits').flatMap((a) => a.findings.map((f) => ({ a, f })));
      const draw = () => {
        const audits = KD.db.list('hq_audits').slice().sort((a, b) => (a.date < b.date ? 1 : -1));
        const fs = allFindings(), open = fs.filter((x) => x.f.progress < 100);
        box('kpi').innerHTML = KD.kpi('未完了の指摘', open.length, '件', `文書指導 ${open.filter((x) => x.f.level === '文書指導').length}件`) + KD.kpi('改善報告の期限切れ', open.filter((x) => KD.diffDays(x.f.due) < 0).length, '件', '指定権者へ連絡を') + KD.kpi('30日以内に期限', open.filter((x) => KD.diffDays(x.f.due) >= 0 && KD.diffDays(x.f.due) <= 30).length, '件', '') + KD.kpi('平均進捗', open.length ? Math.round(KD.avg(open.map((x) => x.f.progress))) : 100, '%', '未完了分');
        box('facs').innerHTML = facs().map((f) => {
          const last = audits.find((a) => a.fid === f.id && a.kind === '運営指導');
          const y = last ? (-KD.diffDays(last.date) / 365).toFixed(1) : null;
          const op = open.filter((x) => x.a.fid === f.id);
          return `<div class="card" style="border-top:4px solid ${f.color}"><h3>${esc(f.name)}</h3>
            <div class="small">前回の運営指導：<b>${last ? KD.jdate(last.date) : '記録なし'}</b>${y ? `（${y}年前）` : ''}</div>
            <div class="small muted">運営指導は指定の有効期間（6年）内に1回以上が原則。${y && +y >= 2 ? '<b style="color:var(--warm-deep)">次回に備え、書類の自主点検を</b>' : ''}</div>
            <div class="row" style="margin-top:8px">${op.length ? `<span class="tag rose">未完了 ${op.length}件</span>` : '<span class="tag">未完了なし</span>'}${op.some((x) => KD.diffDays(x.f.due) < 0) ? '<span class="tag rose">期限切れあり</span>' : ''}</div></div>`;
        }).join('');
        const list = fs.filter((x) => (!st.fid || x.a.fid === st.fid) && (!st.open || x.f.progress < 100)).sort((a, b) => (a.f.due < b.f.due ? -1 : 1));
        box('list').innerHTML = KD.table(['施設', '指導・検査', '区分', '指摘事項', '改善報告の期限', '進捗', ''], list.map(({ a, f }) => `<tr>
          <td>${ftag(a.fid)}</td><td class="small nowrap">${a.date.replace(/-/g, '/')}<br>${esc(a.kind)}</td>
          <td><span class="tag ${f.level === '文書指導' ? 'rose' : 'gold'}">${f.level}</span></td>
          <td><b>${esc(f.item)}</b><div class="small muted">${esc(f.detail)}</div></td>
          <td class="nowrap">${KD.md(f.due)}<br>${f.progress >= 100 ? '<span class="tag">完了</span>' : dueTag(f.due)}</td>
          <td style="min-width:120px">${KD.meter(f.progress / 100, f.progress >= 100 ? 'var(--green)' : KD.diffDays(f.due) < 0 ? 'var(--rose)' : 'var(--warm)')}<div class="small muted">${f.progress}%・履歴${f.log.length}件</div></td>
          <td><button class="btn sm" data-hq="upd" data-a="${a.id}" data-f="${f.id}">進捗を更新</button></td></tr>`));
        box('hist').innerHTML = `<div class="stack">${audits.map((a) => `<div class="row" style="align-items:flex-start;border-left:3px solid ${fcolor(a.fid)};padding-left:12px">
          <div style="min-width:96px"><b>${a.date.replace(/-/g, '/')}</b><div class="small muted">${esc(a.kind)}</div></div>
          <div style="flex:1;min-width:200px">${ftag(a.fid)} <b>${esc(a.by)}</b><div class="small muted">対象：${esc(a.scope)}</div><div class="small">結果：${esc(a.result)}</div>
          ${a.findings.flatMap((f) => f.log.map((l) => ({ ...l, item: f.item }))).sort((x, y) => (x.date < y.date ? 1 : -1)).slice(0, 3).map((l) => `<div class="small muted">・${l.date.replace(/-/g, '/')} ${esc(l.text)}（${esc(l.item.slice(0, 18))}…）</div>`).join('')}</div></div>`).join('')}</div>`;
      };
      const openUpd = (aid, fid) => {
        const a = KD.db.find('hq_audits', aid), f = a.findings.find((x) => x.id === fid);
        const m = KD.modal({
          title: '改善の進捗を更新',
          body: `<div class="row">${ftag(a.fid)}<span class="tag ${f.level === '文書指導' ? 'rose' : 'gold'}">${f.level}</span>${f.progress >= 100 ? '<span class="tag">完了</span>' : dueTag(f.due)}</div>
            <p><b>${esc(f.item)}</b><br><span class="small muted">${esc(f.detail)}</span></p>
            <div class="field"><label>進捗 <b id="pgV">${f.progress}%</b></label><input type="range" min="0" max="100" step="10" value="${f.progress}" id="pgR"></div>
            <div class="field"><label>対応内容（履歴に追加）</label><textarea class="input" id="pgT" placeholder="例：委員会の議事概要を全職員へ回覧し、確認サインを回収"></textarea></div>
            <h3>これまでの対応</h3>${f.log.length ? f.log.map((l) => `<div class="small" style="padding:4px 0;border-bottom:1px dashed var(--line)">${l.date.replace(/-/g, '/')}　${esc(l.text)}</div>`).join('') : '<div class="small muted">まだありません</div>'}`,
          actions: [{ label: 'やめる' }, {
            label: '保存', cls: 'primary', onClick: (mm) => {
              const pg = +KD.$('#pgR', mm).value, t = KD.$('#pgT', mm).value.trim();
              f.progress = pg;
              if (t) f.log.push({ date: KD.ymd(KD.today), text: t });
              else if (pg >= 100) f.log.push({ date: KD.ymd(KD.today), text: '改善報告書を提出し完了' });
              KD.db.update('hq_audits', a.id, { findings: a.findings });
              KD.toast(pg >= 100 ? '完了にしました' : '保存しました'); draw();
            },
          }],
        });
        m.addEventListener('input', (e) => { if (e.target.id === 'pgR') KD.$('#pgV', m).textContent = e.target.value + '%'; });
      };
      const addAudit = () => {
        KD.modal({
          title: '指導・検査の記録を追加',
          body: `<div class="grid g3" style="gap:0 14px"><div class="field"><label>施設</label><select class="input" id="adF">${facOptions('f1', '')}</select></div>
            <div class="field"><label>実施日</label><input class="input" type="date" id="adD" value="${KD.ymd(KD.today)}"></div>
            <div class="field"><label>種類</label><select class="input" id="adK"><option>運営指導</option><option>監査</option><option>消防立入検査</option><option>保健所立入検査</option></select></div></div>
            <div class="field"><label>実施者</label><input class="input" id="adB" value="静岡市 介護保険課"></div>
            <h3>指摘事項（あれば）</h3>
            <div class="grid g2" style="gap:0 14px"><div class="field"><label>区分</label><select class="input" id="adL"><option>文書指導</option><option>口頭指導</option></select></div>
            <div class="field"><label>改善報告の期限</label><input class="input" type="date" id="adU" value="${D(30)}"></div></div>
            <div class="field"><label>指摘の内容</label><input class="input" id="adI" placeholder="例：個別機能訓練計画の3か月ごとの見直し記録が不足"></div>`,
          actions: [{ label: 'やめる' }, {
            label: '追加する', cls: 'primary', onClick: (m) => {
              const v = (id) => KD.$('#' + id, m).value;
              const item = v('adI').trim();
              KD.db.add('hq_audits', { fid: v('adF'), date: v('adD') || KD.ymd(KD.today), kind: v('adK'), by: v('adB'), scope: '—', result: item ? `${v('adL')}1件` : '指摘なし', findings: item ? [{ id: KD.uid(), level: v('adL'), item, detail: '改善内容を記録してください。', due: v('adU') || D(30), progress: 0, log: [] }] : [] });
              KD.toast('保存しました'); draw();
            },
          }],
        });
      };
      KD.on(w, 'click', '[data-hq]', (e, el) => {
        if (el.dataset.hq === 'upd') openUpd(el.dataset.a, el.dataset.f);
        if (el.dataset.hq === 'add') addAudit();
      });
      KD.on(w, 'change', '[data-f]', (e, el) => { if (el.dataset.f === 'fid') st.fid = el.value; else st.open = el.checked; draw(); });
      draw();
    },
  });

  /* =====================================================================
   * 総務 5. 稟議・申請ワークフロー
   * ===================================================================== */
  const RG_ROUTE = ['起案', '施設長', '本部長', '理事長'];
  const RG_KINDS = ['購入', '修繕', '採用', '研修参加', '契約', 'その他'];
  const HQ_PEOPLE = { 本部長: '大石 正樹', 理事長: '村松 和子' };
  const routeLen = (r) => (r.kind === '採用' || r.amount >= 500000 ? 4 : r.amount >= 100000 ? 3 : 2);
  const approverName = (r, role) => (role === '施設長' ? (r.fid === 'all' ? '法人本部 事務長' : (fac(r.fid) || {}).manager) : HQ_PEOPLE[role] || '');
  KD.seed('hq_ringi', () => {
    const stf = (fid, i) => ((KD.db.list('staff', (s) => s.facilityId === fid)[i] || {}).name || '職員');
    const mk = (no, fid, kind, title, amount, ai, daysAgo, stage, status, reason, extra = []) => {
      const r = { id: KD.uid(), no: `R-${fyOf()}-${no}`, fid, kind, title, amount, applicant: fid === 'all' ? '海野 由香（本部総務）' : stf(fid, ai), date: D(-daysAgo), stage, status, reason, log: [] };
      r.log.push({ date: r.date, who: r.applicant, role: '起案', act: '起案' });
      for (let i = 1; i < stage; i++) r.log.push({ date: D(-daysAgo + i * 2), who: approverName(r, RG_ROUTE[i]), role: RG_ROUTE[i], act: '承認' });
      extra.forEach((x) => r.log.push(x));
      if (status === '決裁済') r.log.push({ date: D(-daysAgo + stage * 2), who: '', role: '', act: '決裁' });
      return r;
    };
    return [
      mk(123, 'f2', 'その他', '記録用タブレットの追加購入（6台）', 420000, 1, 5, 2, '進行中', '介護記録のタブレット入力を全フロアに広げるため。1フロア3台体制にすると、記録のための詰所待ちがなくなる。'),
      mk(122, 'f3', '購入', 'リビング用 加湿空気清浄機（2台）', 78000, 1, 3, 1, '進行中', '冬季の感染症対策。ユニットのリビングに各1台設置する。'),
      mk(121, 'f1', '修繕', '西ユニット浴室 シャワー水栓の交換', 186000, 1, 1, 1, '進行中', '申し送りで報告のあったシャワーの出水不良。業者点検の結果、水栓本体の交換が必要。'),
      mk(119, 'f3', '研修参加', '認知症介護実践リーダー研修への派遣（1名）', 42000, 4, 8, 1, '進行中', 'ユニットリーダー候補の育成。認知症専門ケア加算の算定要件にもつながる。'),
      mk(118, 'f1', '購入', '介護ベッド（3モーター）5台の更新', 1450000, 1, 9, 2, '進行中', '導入から15年が経過し、背上げモーターの故障が続いている。介護テクノロジー導入の補助金を併用予定。'),
      mk(115, 'f2', '採用', '介護職員（常勤）採用のための人材紹介会社の利用', 880000, 1, 12, 3, '進行中', '稼働率の回復に向け、夜勤可能な常勤介護職員を1名採用したい。紹介手数料は理論年収の30%。'),
      mk(116, 'f1', '修繕', '給湯ボイラー1号機の部品交換', 620000, 1, 16, 2, '差戻し', '異音と着火不良。メーカー点検で燃焼部品の交換を推奨された。', [{ date: D(-13), who: HQ_PEOPLE['本部長'], role: '本部長', act: '差戻し', comment: '今年度にボイラー更新の計画があります。部品交換と前倒し更新の比較見積を2社以上で取り直してください。' }]),
      mk(110, 'f2', '購入', '見守りセンサー（ベッドセンサー）10台', 980000, 1, 40, 4, '決裁済', '夜間の転倒リスク低減と巡視負担の軽減。生産性向上推進体制加算の取得も視野に。'),
      mk(112, 'all', '研修参加', '法人全体BCP訓練の外部講師謝礼', 60000, 0, 30, 2, '決裁済', '3施設合同の机上訓練（自然災害編）。'),
    ];
  });

  KD.page({
    id: 'hq/ringi', area: 'mgmt', group: '総務', nav: '稟議・申請', title: '法人内の稟議・申請ワークフロー',
    desc: '購入・修繕・採用・研修参加などの稟議を、起案→施設長→本部長→理事長の承認ルートで回します。金額により決裁者が変わります（決裁権限規程）。',
    render(root) {
      const p = this;
      const st = { tab: '進行中' };
      const w = mount(root, p, '<button class="btn primary" data-hq="new">＋ 新規起案</button>', `
        <div class="grid g4" data-box="kpi"></div>
        <div class="card mt"><div class="tabs" data-box="tabs"></div>
          <p class="small muted" style="margin:-4px 0 12px">決裁権限：10万円未満＝施設長／50万円未満＝本部長／50万円以上・採用＝理事長</p>
          <div class="stack" data-box="list"></div></div>`);
      const box = (n) => KD.$(`[data-box="${n}"]`, w);
      const stepper = (r) => {
        const n = routeLen(r);
        return RG_ROUTE.slice(0, n).map((s, i) => {
          const done = i < r.stage, cur = i === r.stage && r.status === '進行中', back = i === r.stage && r.status === '差戻し';
          return `<span class="tag ${done ? '' : cur ? 'warm' : back ? 'rose' : 'gray'}" style="padding:3px 10px">${done ? '✓ ' : cur ? '● ' : back ? '↩ ' : ''}${s}${i > 0 ? `<span style="font-weight:500;opacity:.8">（${esc(approverName(r, s))}）</span>` : ''}</span>`;
        }).join('<span class="muted" style="margin:0 2px">→</span>');
      };
      const draw = () => {
        const all = KD.db.list('hq_ringi');
        const wait = all.filter((r) => r.status === '進行中');
        const doneR = all.filter((r) => r.status === '決裁済');
        const days = doneR.map((r) => KD.diffDays(r.log[r.log.length - 1].date, r.date)).filter((d) => d >= 0);
        box('kpi').innerHTML = KD.kpi('承認待ち', wait.length, '件', `うち理事長決裁 ${wait.filter((r) => routeLen(r) === 4).length}件`) + KD.kpi('承認待ちの金額', Math.round(KD.sum(wait.map((r) => r.amount)) / 10000).toLocaleString(), '万円', '') + KD.kpi('差戻し', all.filter((r) => r.status === '差戻し').length, '件', '起案者の再提出待ち') + KD.kpi('平均決裁日数', days.length ? KD.avg(days).toFixed(1) : '—', '日', '起案から決裁まで');
        const tabs = [['進行中', wait.length], ['差戻し', all.filter((r) => r.status === '差戻し').length], ['決裁済', doneR.length], ['すべて', all.length]];
        box('tabs').innerHTML = tabs.map(([t, n]) => `<button class="${st.tab === t ? 'on' : ''}" data-hq="tab" data-v="${t}">${t}（${n}）</button>`).join('');
        const list = all.filter((r) => st.tab === 'すべて' || r.status === st.tab);
        box('list').innerHTML = list.length ? list.map((r) => {
          const nextRole = RG_ROUTE[r.stage];
          const back = r.log.filter((l) => l.act === '差戻し').pop();
          return `<div style="border:1px solid var(--line);border-radius:12px;padding:12px 14px;${r.status === '差戻し' ? 'background:var(--rose-soft)' : ''}">
            <div class="row"><span class="small muted">${esc(r.no)}</span>${ftag(r.fid)}<span class="tag blue">${esc(r.kind)}</span>
              <span class="tag ${r.status === '決裁済' ? '' : r.status === '差戻し' ? 'rose' : 'warm'}">${r.status}</span><b class="right num" style="font-size:16px">${yen(r.amount)}</b></div>
            <div style="font-weight:800;margin:6px 0 2px">${esc(r.title)}</div>
            <div class="small muted">起案：${esc(r.applicant)}・${KD.md(r.date)}　${esc(r.reason.slice(0, 60))}${r.reason.length > 60 ? '…' : ''}</div>
            <div class="row" style="margin-top:8px;gap:4px">${stepper(r)}</div>
            ${back && r.status === '差戻し' ? `<div class="alert bad" style="margin-top:8px"><b>差戻し理由</b><span>${esc(back.comment || '')}（${esc(back.who)}）</span></div>` : ''}
            <div class="row" style="margin-top:10px">
              ${r.status === '進行中' ? `<button class="btn sm primary" data-hq="ok" data-id="${r.id}">✔ ${nextRole}として承認</button><button class="btn sm danger" data-hq="back" data-id="${r.id}">↩ 差戻し</button>` : ''}
              ${r.status === '差戻し' ? `<button class="btn sm" data-hq="resub" data-id="${r.id}">修正して再提出</button>` : ''}
              <button class="btn sm" data-hq="detail" data-id="${r.id}">詳細・履歴</button></div></div>`;
        }).join('') : '<div class="empty">該当する稟議はありません</div>';
      };
      KD.on(w, 'click', '[data-hq]', (e, el) => {
        const a = el.dataset.hq, r = el.dataset.id ? KD.db.find('hq_ringi', el.dataset.id) : null;
        if (a === 'tab') { st.tab = el.dataset.v; draw(); }
        if (a === 'ok') {
          const role = RG_ROUTE[r.stage], log = r.log.concat([{ date: KD.ymd(KD.today), who: approverName(r, role), role, act: '承認' }]);
          const stage = r.stage + 1, fin = stage >= routeLen(r);
          if (fin) log.push({ date: KD.ymd(KD.today), who: '', role: '', act: '決裁' });
          KD.db.update('hq_ringi', r.id, { stage, log, status: fin ? '決裁済' : '進行中' });
          KD.toast(fin ? `決裁しました：${r.title}` : `${role}の承認をしました。次は${RG_ROUTE[stage]}です`); draw();
        }
        if (a === 'back') {
          KD.modal({ title: '差戻し', body: `<p><b>${esc(r.title)}</b>（${yen(r.amount)}）</p><div class="field"><label>差戻しの理由（起案者に通知されます）</label><textarea class="input" id="bkT">見積書を2社以上添付してください。</textarea></div>`,
            actions: [{ label: 'やめる' }, { label: '差し戻す', cls: 'danger', onClick: (m) => { const role = RG_ROUTE[r.stage]; KD.db.update('hq_ringi', r.id, { status: '差戻し', log: r.log.concat([{ date: KD.ymd(KD.today), who: approverName(r, role), role, act: '差戻し', comment: KD.$('#bkT', m).value }]) }); KD.toast('差し戻しました'); draw(); } }] });
        }
        if (a === 'resub') { KD.db.update('hq_ringi', r.id, { status: '進行中', stage: 1, log: r.log.concat([{ date: KD.ymd(KD.today), who: r.applicant, role: '起案', act: '再提出' }]) }); KD.toast('再提出しました'); st.tab = '進行中'; draw(); }
        if (a === 'detail') {
          KD.modal({ title: `${r.no}　${r.title}`, body: `<div class="row">${ftag(r.fid)}<span class="tag blue">${esc(r.kind)}</span><b class="right">${yen(r.amount)}</b></div>
            <h3 class="mt">起案理由</h3><p class="small">${esc(r.reason)}</p>
            <h3>承認ルート</h3><div class="row" style="gap:4px">${stepper(r)}</div>
            <h3 class="mt">履歴</h3>${r.log.map((l) => `<div class="small" style="padding:5px 0;border-bottom:1px dashed var(--line)">${l.date.replace(/-/g, '/')}　<b>${esc(l.act)}</b>　${esc(l.role)} ${esc(l.who)}${l.comment ? `<div class="muted">「${esc(l.comment)}」</div>` : ''}</div>`).join('')}` });
        }
        if (a === 'new') {
          const m = KD.modal({
            title: '新規起案',
            body: `<div class="grid g2" style="gap:0 14px"><div class="field"><label>施設</label><select class="input" id="nwF">${facOptions(KD.facilityId(), '', true)}</select></div>
              <div class="field"><label>種別</label><select class="input" id="nwK">${RG_KINDS.map((k) => `<option>${k}</option>`).join('')}</select></div></div>
              <div class="field"><label>件名</label><input class="input" id="nwT" value="車いす（自走式・軽量）3台の購入"></div>
              <div class="field"><label>金額（税込・円）</label><input class="input" type="number" id="nwA" value="186000"></div>
              <div class="field"><label>起案理由</label><textarea class="input" id="nwR">老朽化した車いすの入替え。タイヤとブレーキの不具合が続いており、移乗時の安全確保のため。</textarea></div>
              <div class="alert info" id="nwRoute"></div>`,
            actions: [{ label: 'やめる' }, {
              label: '起案する', cls: 'primary', onClick: (mm) => {
                const v = (id) => KD.$('#' + id, mm).value;
                if (!v('nwT').trim()) { KD.toast('件名を入力してください'); return false; }
                const fid = v('nwF'), applicant = fid === 'all' ? '海野 由香（本部総務）' : (KD.staff(fid)[1] || {}).name || '職員';
                const maxNo = Math.max(...KD.db.list('hq_ringi').map((x) => +String(x.no).split('-').pop() || 0));
                KD.db.add('hq_ringi', { no: `R-${fyOf()}-${maxNo + 1}`, fid, kind: v('nwK'), title: v('nwT'), amount: +v('nwA') || 0, applicant, date: KD.ymd(KD.today), stage: 1, status: '進行中', reason: v('nwR'), log: [{ date: KD.ymd(KD.today), who: applicant, role: '起案', act: '起案' }] });
                st.tab = '進行中'; KD.toast('起案しました。施設長へ通知しました'); draw();
              },
            }],
          });
          const upd = () => { const n = routeLen({ kind: KD.$('#nwK', m).value, amount: +KD.$('#nwA', m).value || 0 }); KD.$('#nwRoute', m).innerHTML = `<span>承認ルート：<b>${RG_ROUTE.slice(0, n).join(' → ')}</b>（決裁者：${RG_ROUTE[n - 1]}）</span>`; };
          m.addEventListener('input', upd); m.addEventListener('change', upd); upd();
        }
      });
      draw();
    },
  });

  /* =====================================================================
   * 総務 6. 社内ポータル
   * ===================================================================== */
  KD.seed('hq_notices', () => [
    { id: KD.uid(), date: D(0), cat: '重要', title: '年末年始の勤務体制と緊急連絡網について', from: '法人本部 総務課', target: 'all', reads: 9, readMe: false, body: '12/29〜1/3は事務所を休日体制で運営します。緊急時は各施設長→本部長の順に連絡してください。最新の緊急連絡網を様式集に掲載しました。' },
    { id: KD.uid(), date: D(-1), cat: '感染症', title: '冬季の感染症対策（インフルエンザ・ノロウイルス）の徹底', from: '感染対策委員会', target: 'all', reads: 22, readMe: false, body: '面会時の検温・マスク着用のお願いを再開します。嘔吐物処理キットの配置場所を各ユニットで確認してください。発生時はBCP（感染症編）に沿って本部へ第一報を。' },
    { id: KD.uid(), date: D(-2), cat: '人事', title: '年末調整書類の提出期限（今月20日）', from: '法人本部 人事', target: 'all', reads: 31, readMe: true, body: '扶養控除等申告書・保険料控除申告書を各施設の事務担当へ提出してください。' },
    { id: KD.uid(), date: D(-3), cat: '総務', title: '職員駐車場の利用ルール変更', from: 'ひだまり 事務', target: 'f2', reads: 10, readMe: true, body: '来月から南側区画を来客・面会者専用とします。' },
    { id: KD.uid(), date: D(-4), cat: '研修', title: '法定研修「高齢者虐待防止・身体拘束適正化」受講のお願い', from: '研修委員会', target: 'all', reads: 35, readMe: true, body: '動画（30分）視聴後、確認テストに回答してください。未受講者は今月末までに。' },
    { id: KD.uid(), date: D(-6), cat: '総務', title: 'ストレスチェックの実施（年1回）', from: '衛生委員会', target: 'all', reads: 38, readMe: true, body: '結果は本人にのみ通知されます。高ストレス者には産業医面談をご案内します。' },
    { id: KD.uid(), date: D(-8), cat: '行事', title: 'クリスマス会・忘年会の日程', from: 'みらいの杜 行事係', target: 'f1', reads: 15, readMe: true, body: '入居者クリスマス会は12月24日14時〜ホールにて。職員忘年会は別途ご案内します。' },
  ]);
  const DOCS = {
    '介護マニュアル': [['食事介助・誤嚥防止マニュアル', 'pdf'], ['排泄介助マニュアル', 'pdf'], ['入浴介助マニュアル（機械浴を含む）', 'pdf'], ['移乗・移動介助マニュアル', 'pdf'], ['看取り介護マニュアル', 'pdf']],
    '感染症・BCP': [['感染症対策マニュアル', 'pdf'], ['ノロウイルス嘔吐物処理の手順（掲示用）', 'pdf'], ['業務継続計画（BCP）自然災害編', 'docx'], ['業務継続計画（BCP）感染症編', 'docx'], ['緊急連絡網', 'xlsx']],
    '記録・報告様式': [['事故報告書', 'xlsx'], ['ヒヤリハット報告書', 'xlsx'], ['身体拘束に関する説明書・同意書', 'docx'], ['身体拘束 経過観察・再検討記録', 'xlsx'], ['苦情受付・対応記録', 'docx']],
    '人事・労務様式': [['休暇届', 'xlsx'], ['時間外勤務命令簿', 'xlsx'], ['育児・介護休業申出書', 'docx'], ['通勤経路届', 'docx'], ['研修受講報告書', 'docx']],
    '経理・総務様式': [['立替金精算書', 'xlsx'], ['物品購入依頼書', 'xlsx'], ['車両使用簿（走行距離・アルコールチェック）', 'xlsx'], ['稟議書（紙で回す場合）', 'docx']],
  };
  KD.seed('hq_events', () => [
    { id: KD.uid(), date: D(3), title: '衛生委員会', fid: 'all', place: '本部会議室・オンライン' },
    { id: KD.uid(), date: D(5), title: '法人全体研修「虐待防止・身体拘束適正化」', fid: 'all', place: 'オンライン併用' },
    { id: KD.uid(), date: D(9), title: '夜間想定 避難訓練', fid: 'f1', place: 'みらいの杜' },
    { id: KD.uid(), date: D(13), title: '入居者クリスマス会', fid: 'f3', place: 'こもれび リビング' },
    { id: KD.uid(), date: D(15), title: '第4回 理事会', fid: 'all', place: '本部会議室' },
    { id: KD.uid(), date: D(-2), title: '施設長会議', fid: 'all', place: '本部会議室' },
    { id: KD.uid(), date: D(24), title: '新年 互礼会（3施設合同）', fid: 'all', place: 'ひだまり 多目的室' },
    { id: KD.uid(), date: D(36), title: 'BCP合同訓練（自然災害編）', fid: 'all', place: '3施設' },
  ]);

  KD.page({
    id: 'hq/portal', area: 'mgmt', group: '総務', nav: '社内ポータル', title: '社内ポータル（お知らせ・マニュアル・行事予定）',
    desc: '法人からのお知らせを既読数つきで配信し、マニュアル・様式集と行事予定を3施設で共有します。',
    render(root) {
      const p = this;
      const st = { cat: '介護マニュアル', q: '' };
      const w = mount(root, p, '<button class="btn primary" data-hq="post">＋ お知らせを投稿</button><button class="btn" data-hq="ev-add">＋ 行事を追加</button>', `
        <div class="grid g-side">
          <div class="stack">
            <div class="card"><h2>お知らせ <span class="tag rose" data-box="unread"></span></h2><div data-box="notices"></div></div>
            <div class="card"><h2>マニュアル・様式集</h2>
              <div class="row" style="margin-bottom:10px"><input class="input" data-f="q" placeholder="🔍 キーワードで探す（例：事故、BCP、休暇）" style="flex:1;min-width:200px"></div>
              <div class="chips" data-box="dcats" style="margin-bottom:10px"></div><div data-box="docs"></div></div>
          </div>
          <div class="stack"><div class="card"><h2>行事予定</h2><div data-box="cal"></div><div data-box="events" class="mt"></div></div></div>
        </div>`);
      const box = (n) => KD.$(`[data-box="${n}"]`, w);
      const total = (t) => (t === 'all' ? KD.db.list('staff').length : KD.staff(t).length) || 1;
      const docMeta = (name) => { const r = sr(name); return { updated: D(-Math.floor(r() * 400) - 3), size: (0.2 + r() * 3).toFixed(1) + ' MB' }; };
      const drawNotices = () => {
        const ns = KD.db.list('hq_notices').slice().sort((a, b) => (a.date < b.date ? 1 : -1));
        box('unread').textContent = `未読 ${ns.filter((n) => !n.readMe).length}`;
        box('notices').innerHTML = ns.map((n) => {
          const t = total(n.target), r = Math.min(n.reads, t);
          return `<div class="row" data-hq="notice" data-id="${n.id}" style="cursor:pointer;padding:9px 4px;border-bottom:1px solid var(--line);align-items:flex-start">
            <span class="tag ${n.cat === '重要' ? 'rose' : n.cat === '感染症' ? 'warm' : n.cat === '研修' ? 'blue' : 'gray'}">${n.cat}</span>
            <div style="flex:1;min-width:180px"><div style="font-weight:${n.readMe ? 500 : 800}">${n.readMe ? '' : '<span style="color:var(--rose)">●</span> '}${esc(n.title)}</div><div class="small muted">${KD.md(n.date)}・${esc(n.from)}・${n.target === 'all' ? '全職員' : esc(fshort(n.target))}</div></div>
            <div style="width:120px"><div class="small muted" style="text-align:right">既読 <b>${r}</b>/${t}</div>${KD.meter(r / t, r / t < 0.5 ? 'var(--warm)' : '')}</div></div>`;
        }).join('');
      };
      const drawDocs = () => {
        box('dcats').innerHTML = Object.keys(DOCS).map((c) => `<button class="chip ${!st.q && st.cat === c ? 'on' : ''}" data-hq="dcat" data-v="${c}">${c}（${DOCS[c].length}）</button>`).join('');
        const list = Object.entries(DOCS).flatMap(([c, arr]) => arr.map(([n, ext]) => ({ c, n, ext, ...docMeta(n) }))).filter((d) => (st.q ? (d.n + d.c).includes(st.q) : d.c === st.cat));
        const icon = { pdf: ['PDF', 'rose'], docx: ['Word', 'blue'], xlsx: ['Excel', ''] };
        box('docs').innerHTML = list.length ? KD.table(['', '名称', '更新日', 'サイズ', ''], list.map((d) => [`<span class="tag ${icon[d.ext][1]}">${icon[d.ext][0]}</span>`, `<b>${esc(d.n)}</b>${st.q ? `<div class="small muted">${esc(d.c)}</div>` : ''}`, `<span class="nowrap small">${d.updated.replace(/-/g, '/')}</span>`, `<span class="small nowrap">${d.size}</span>`, `<button class="btn sm" data-hq="dl" data-v="${esc(d.n)}.${d.ext}">⬇ ダウンロード</button>`])) : '<div class="empty">見つかりませんでした</div>';
      };
      const drawEvents = () => {
        const evs = KD.db.list('hq_events').slice().sort((a, b) => (a.date < b.date ? -1 : 1));
        const y = KD.today.getFullYear(), m = KD.today.getMonth(), first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate();
        let cal = `<div class="small" style="font-weight:800;margin-bottom:4px">${y}年${m + 1}月</div><div class="cal">${'日月火水木金土'.split('').map((d) => `<div class="dow">${d}</div>`).join('')}`;
        for (let i = 0; i < first.getDay(); i++) cal += '<div></div>';
        for (let d = 1; d <= days; d++) {
          const ymd = KD.ymd(new Date(y, m, d)), es = evs.filter((e) => e.date === ymd);
          cal += `<div class="day ${d === KD.today.getDate() ? 'today' : ''}" style="min-height:44px"><div class="d">${d}</div>${es.map((e) => `<span class="ev" title="${esc(e.title)}" style="background:${fcolor(e.fid)}1f;color:${fcolor(e.fid)}">${esc(e.title.slice(0, 5))}</span>`).join('')}</div>`;
        }
        box('cal').innerHTML = cal + '</div>';
        box('events').innerHTML = evs.filter((e) => KD.diffDays(e.date) >= 0).map((e) => `<div class="row" style="padding:7px 0;border-bottom:1px dashed var(--line)"><b class="nowrap" style="min-width:74px">${KD.md(e.date)}</b><div style="flex:1;min-width:140px"><div style="font-weight:700;font-size:13.5px">${esc(e.title)}</div><div class="small muted">${ftag(e.fid)} ${esc(e.place)}</div></div><span class="tag gray">${KD.diffDays(e.date) === 0 ? '今日' : 'あと' + KD.diffDays(e.date) + '日'}</span></div>`).join('');
      };
      KD.on(w, 'click', '[data-hq]', (e, el) => {
        const a = el.dataset.hq;
        if (a === 'notice') {
          const n = KD.db.find('hq_notices', el.dataset.id);
          if (!n.readMe) { KD.db.update('hq_notices', n.id, { readMe: true, reads: Math.min(total(n.target), n.reads + 1) }); drawNotices(); }
          KD.modal({ title: n.title, body: `<div class="row"><span class="tag">${n.cat}</span><span class="small muted">${KD.jdate(n.date)}・${esc(n.from)}</span></div><p style="margin-top:12px">${esc(n.body)}</p><div class="small muted">既読 ${Math.min(n.reads, total(n.target))}/${total(n.target)}人</div>`, actions: [{ label: '確認しました', cls: 'primary' }] });
        }
        if (a === 'dcat') { st.cat = el.dataset.v; st.q = ''; KD.$('[data-f="q"]', w).value = ''; drawDocs(); }
        if (a === 'dl') KD.toast(`「${el.dataset.v}」をダウンロードしました（デモ）`);
        if (a === 'post') {
          KD.modal({ title: 'お知らせを投稿', body: `<div class="grid g2" style="gap:0 14px"><div class="field"><label>区分</label><select class="input" id="ntC">${['重要', '感染症', '人事', '研修', '総務', '行事'].map((c) => `<option>${c}</option>`).join('')}</select></div>
            <div class="field"><label>配信先</label><select class="input" id="ntT"><option value="all">全職員</option>${facs().map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join('')}</select></div></div>
            <div class="field"><label>件名</label><input class="input" id="ntH" value="インフルエンザ予防接種の日程（職員向け）"></div>
            <div class="field"><label>本文</label><textarea class="input" id="ntB">嘱託医による職員向け予防接種を実施します。希望者は各施設の看護職員へ申し出てください。</textarea></div>`,
          actions: [{ label: 'やめる' }, { label: '配信する', cls: 'primary', onClick: (m) => { const v = (id) => KD.$('#' + id, m).value; KD.db.add('hq_notices', { date: KD.ymd(KD.today), cat: v('ntC'), title: v('ntH') || 'お知らせ', from: '法人本部 総務課', target: v('ntT'), reads: 1, readMe: true, body: v('ntB') }); KD.toast('配信しました'); drawNotices(); } }] });
        }
        if (a === 'ev-add') {
          KD.modal({ title: '行事を追加', body: `<div class="field"><label>行事名</label><input class="input" id="evT" value="ご家族向け 介護相談会"></div><div class="grid g2" style="gap:0 14px"><div class="field"><label>日付</label><input class="input" type="date" id="evD" value="${D(10)}"></div><div class="field"><label>施設</label><select class="input" id="evF">${facOptions('all', '', true)}</select></div></div><div class="field"><label>場所</label><input class="input" id="evP" value="ホール"></div>`,
            actions: [{ label: 'やめる' }, { label: '追加する', cls: 'primary', onClick: (m) => { const v = (id) => KD.$('#' + id, m).value; KD.db.add('hq_events', { date: v('evD') || D(7), title: v('evT') || '行事', fid: v('evF'), place: v('evP') }); KD.toast('保存しました'); drawEvents(); } }] });
        }
      });
      KD.on(w, 'input', '[data-f="q"]', (e, el) => { st.q = el.value.trim(); drawDocs(); });
      drawNotices(); drawDocs(); drawEvents();
    },
  });

  /* =====================================================================
   * 人事・労務 7. 職員台帳・応援／異動シミュレーション
   * ===================================================================== */
  const TRAININGS = ['喀痰吸引等研修（第3号）', '認知症介護実践者研修', 'ユニットリーダー研修', '看取り介護研修', 'BCP研修・訓練', '介護技術（ノーリフティング）研修', '腰痛予防研修', '接遇・コミュニケーション研修'];
  const staffExtra = (s) => {
    const r = sr('ex' + s.id), hy = +s.hired.slice(0, 4);
    const tr = [];
    ['感染症対策研修（法定）', '高齢者虐待防止研修（法定）', '身体拘束適正化研修（法定）'].forEach((t, i) => tr.push({ date: D(-30 - i * 41 - Math.floor(r() * 60)), name: t, hours: i === 0 ? 2 : 1 }));
    if (s.quals.includes('無資格')) tr.push({ date: D(-200 - Math.floor(r() * 100)), name: '認知症介護基礎研修', hours: 6 });
    const n = 2 + Math.floor(r() * 2);
    for (let i = 0; i < n; i++) tr.push({ date: D(-300 - Math.floor(r() * 900)), name: KD.pick(r, TRAININGS), hours: KD.pick(r, [3, 6, 12, 24]) });
    tr.sort((a, b) => (a.date < b.date ? 1 : -1));
    const f = fac(s.facilityId), opened = (f && f.opened) || '2000-01';
    const hist = [];
    if (s.hired.slice(0, 7) < opened) {
      hist.push({ date: s.hired, text: `入職（${fshort('f1')}・介護職員）` });
      hist.push({ date: opened + '-01', text: `異動：${fshort('f1')} → ${fshort(s.facilityId)}（開設に伴う配置）` });
    } else hist.push({ date: s.hired, text: `入職（${fshort(s.facilityId)}・${s.role === '施設長' ? '生活相談員' : s.role}）` });
    if (s.quals.includes('介護福祉士') && hy < 2023) hist.push({ date: `${Math.min(2025, hy + 3 + Math.floor(r() * 3))}-04-01`, text: '介護福祉士 登録' });
    if (s.role === '施設長') hist.push({ date: `${Math.min(2024, hy + 8)}-04-01`, text: `${fshort(s.facilityId)} 施設長に就任` });
    hist.sort((a, b) => (a.date < b.date ? -1 : 1));
    return { tr, hist };
  };

  KD.page({
    id: 'hq/staff', area: 'mgmt', group: '人事・労務', nav: '職員台帳・異動シミュレーション', title: '職員台帳と施設間の応援・異動シミュレーション',
    desc: '3施設の全職員を資格・研修歴・異動歴つきで一元管理。職員を選んで移動先を決めると、両施設の配置基準の充足・夜勤体制・有資格者比率がどう変わるかを即時に表示します。',
    render(root) {
      const p = this;
      const st = { q: '', fid: '', role: '', qual: '', moves: [] };
      const roles = [...new Set(KD.db.list('staff').map((s) => s.role))];
      const quals = [...new Set(KD.db.list('staff').flatMap((s) => s.quals))];
      const w = mount(root, p, '<a class="btn" href="#/hq/staffing">配置基準の充足チェックへ</a>', `
        <div class="grid g4" data-box="kpi"></div>
        <div class="card mt">
          <h2>🔁 応援・異動シミュレーション</h2>
          <div class="row" style="align-items:flex-end">
            <div class="field" style="margin:0;flex:2;min-width:200px"><label>職員</label><select class="input" id="smS">${staffOptions('', (s) => s.role !== '施設長')}</select></div>
            <div class="field" style="margin:0;flex:1;min-width:140px"><label>形態</label><select class="input" id="smM"><option value="move">異動（全量）</option><option value="help">応援（週2日・0.4人分）</option></select></div>
            <div class="field" style="margin:0;flex:1;min-width:160px"><label>移動先</label><select class="input" id="smT">${facOptions('f1', '')}</select></div>
            <button class="btn primary" data-hq="sim-add">シミュレーションに追加</button>
            <button class="btn" data-hq="sim-clear">リセット</button>
          </div>
          <div data-box="moves" class="row" style="margin-top:10px"></div>
          <div data-box="sim" class="mt"></div>
        </div>
        <div class="card mt">
          <h2>職員台帳 <span class="muted small" data-box="count" style="font-weight:500"></span></h2>
          <div class="row" style="margin-bottom:10px">
            <input class="input" data-f="q" placeholder="🔍 氏名で検索" style="flex:1;min-width:160px">
            <select class="input" data-f="fid" style="width:auto">${facOptions('')}</select>
            <select class="input" data-f="role" style="width:auto"><option value="">全職種</option>${roles.map((r) => `<option>${r}</option>`).join('')}</select>
            <select class="input" data-f="qual" style="width:auto"><option value="">全資格</option>${quals.map((r) => `<option>${r}</option>`).join('')}</select>
          </div>
          <div data-box="list"></div>
          <p class="small muted" style="margin:8px 0 0">※ デモの台帳は各施設の代表職員のみ掲載しています。配置基準の計算では、勤務表から取り込んだ残りの職員分（常勤換算）を加えています。</p>
        </div>`);
      const box = (n) => KD.$(`[data-box="${n}"]`, w);
      const drawKpi = () => {
        const all = KD.db.list('staff');
        const care = all.filter((s) => s.role === '介護職員');
        box('kpi').innerHTML = KD.kpi('台帳の職員数', all.length, '人', `常勤 ${all.filter((s) => s.employment === '常勤').length}・非常勤 ${all.filter((s) => s.employment !== '常勤').length}`) + KD.kpi('介護福祉士の比率', care.length ? Math.round((care.filter((s) => s.quals.includes('介護福祉士')).length / care.length) * 100) : 0, '%', '介護職員のうち') + KD.kpi('夜勤に入れる職員', all.filter((s) => s.night).length, '人', '台帳掲載分') + KD.kpi('外国人職員', all.filter((s) => s.foreign).length, '人', '特定技能など');
      };
      const drawList = () => {
        const list = KD.db.list('staff').filter((s) => (!st.q || s.name.includes(st.q)) && (!st.fid || s.facilityId === st.fid) && (!st.role || s.role === st.role) && (!st.qual || s.quals.includes(st.qual)));
        box('count').textContent = `— ${list.length}人`;
        box('list').innerHTML = KD.table(['氏名', '施設', '職種', '資格', '雇用', '常勤換算', '勤続', '夜勤', ''], list.map((s) => [
          `<span class="row" style="gap:8px;flex-wrap:nowrap">${KD.avatar(s.name, 28)}<b class="nowrap">${esc(s.name)}</b>${s.foreign ? '<span class="tag blue">外国籍</span>' : ''}</span>`,
          ftag(s.facilityId), `<span class="nowrap">${esc(s.role)}</span>`, s.quals.map((q) => `<span class="tag ${q === '無資格' ? 'gray' : q === '介護福祉士' ? '' : 'blue'}" style="margin:1px">${esc(q)}</span>`).join(''),
          s.employment, s.fte.toFixed(1), `<span class="nowrap">${tenureLabel(s)}</span>`, s.night ? '○' : '—',
          `<button class="btn sm" data-hq="detail" data-id="${s.id}">詳細</button>`,
        ]), { numCols: [5] });
      };
      const diffCell = (b, a, fmt, betterUp = true) => {
        const d = a - b, good = betterUp ? d > 0.001 : d < -0.001, bad = betterUp ? d < -0.001 : d > 0.001;
        return Math.abs(d) < 0.001 ? `<b>${fmt(a)}</b>` : `${fmt(b)} → <b class="${good ? 'up' : bad ? 'down' : ''}">${fmt(a)}</b>`;
      };
      const lvChange = (b, a) => lvTag(b) + (a !== b ? ' → ' + lvTag(a) : '');
      const drawSim = () => {
        box('moves').innerHTML = st.moves.length ? st.moves.map((m, i) => { const s = KD.staffById(m.sid); return `<span class="tag warm" style="padding:4px 10px">${esc(s.name)}：${esc(fshort(s.facilityId))} → ${esc(fshort(m.to))}（${m.mode === 'move' ? '異動' : '応援0.4'}）<button data-hq="sim-del" data-i="${i}" style="border:0;background:none;cursor:pointer;color:inherit;font-weight:800" aria-label="外す">×</button></span>`; }).join('') : '<span class="small muted">職員と移動先を選んで「シミュレーションに追加」を押してください。複数人の組み合わせも試せます。</span>';
        const touched = new Set(st.moves.flatMap((m) => [KD.staffById(m.sid).facilityId, m.to]));
        const ids = facs().map((f) => f.id);
        const B = {}, A = {};
        ids.forEach((id) => { B[id] = calc(id, []); A[id] = calc(id, st.moves); });
        const rows = [
          ['利用者数（推計）', (b) => `${b.u}人`],
          ['看護・介護職員（3:1）', (b, a) => `必要 ${b.rq.care.toFixed(1)}人<br>現員 ${diffCell(b.care, a.care, (v) => v.toFixed(1) + '人')}<br>${lvChange(b.fillLv, a.fillLv)}`],
          ['充足率', (b, a) => diffCell(b.fill, a.fill, (v) => v.toFixed(1) + '%')],
          ['看護職員', (b, a) => (b.rq.nurse ? `必要 ${b.rq.nurse}人<br>現員 ${diffCell(b.nurse, a.nurse, (v) => v.toFixed(1) + '人')}` : '<span class="muted small">基準なし</span>')],
          ['夜勤可能者／1人あたり月の夜勤', (b, a) => `${diffCell(b.night, a.night, (v) => v + '人')}<br>${diffCell(b.nightPer, a.nightPer, (v) => v.toFixed(1) + '回', false)}<br>${lvChange(b.nightLv, a.nightLv)}`],
          ['介護福祉士の比率（介護職員）', (b, a) => `${diffCell(b.qual, a.qual, (v) => v.toFixed(0) + '%')}<div class="small muted">${qualTier(a.qual)}</div>`],
        ];
        box('sim').innerHTML = `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>項目</th>${ids.map((id) => `<th style="${touched.has(id) ? 'background:var(--warm-soft)' : ''}">${esc(fac(id).name)}${touched.has(id) ? ' <span class="tag warm">変化あり</span>' : ''}</th>`).join('')}</tr></thead><tbody>
          ${rows.map(([label, fn]) => `<tr><td class="small"><b>${label}</b></td>${ids.map((id) => `<td class="small">${fn(B[id], A[id])}</td>`).join('')}</tr>`).join('')}
          <tr><td class="small"><b>総合判定</b></td>${ids.map((id) => `<td>${lvChange(B[id].lv, A[id].lv)}</td>`).join('')}</tr>
          </tbody></table></div>
          ${st.moves.length ? (() => {
            const worse = ids.filter((id) => A[id].lv > B[id].lv), better = ids.filter((id) => A[id].lv < B[id].lv);
            const fillUp = ids.filter((id) => A[id].fill - B[id].fill > 0.05);
            return `<div class="alert ${worse.length ? 'warn' : 'ok'} mt"><span>${better.length ? `${better.map((id) => fshort(id)).join('・')}の判定が改善します。` : fillUp.length ? `${fillUp.map((id) => fshort(id)).join('・')}の充足率が上がります（判定は変わらず）。` : ''}${worse.length ? `一方で${worse.map((id) => fshort(id)).join('・')}が基準ぎりぎり／不足になります。応援の日数や夜勤の組み方を調整してください。` : '送り出し側も判定を維持できます。'}</span></div>`;
          })() : ''}`;
      };
      const openDetail = (s) => {
        const ex = staffExtra(s);
        KD.modal({
          title: `${s.name}（${s.role}）`, wide: true,
          body: `<div class="row">${KD.avatar(s.name, 44)}<div><b style="font-size:17px">${esc(s.name)}</b><div class="small muted">${esc(fac(s.facilityId).name)}・${esc(s.role)}・${s.employment}（常勤換算 ${s.fte.toFixed(1)}）・${s.age}歳・勤続${tenureLabel(s)}</div></div></div>
            <div class="row mt">${s.quals.map((q) => `<span class="tag">${esc(q)}</span>`).join('')}${s.night ? '<span class="tag blue">夜勤可</span>' : ''}${s.foreign ? '<span class="tag blue">外国籍</span>' : ''}</div>
            <div class="grid g3 mt">${KD.kpi('今月の残業', s.overtime, '時間', '')}${KD.kpi('有給 取得／残', `${s.paidUsed}/${s.paidLeft}`, '日', '年5日の取得義務')}${KD.kpi('入職', s.hired.slice(0, 7).replace('-', '/'), '', '')}</div>
            <div class="grid g2 mt"><div><h3>研修歴</h3>${KD.table(['受講日', '研修', '時間'], ex.tr.map((t) => [`<span class="nowrap">${t.date.replace(/-/g, '/')}</span>`, esc(t.name), t.hours + 'h']))}</div>
            <div><h3>異動・経歴</h3>${ex.hist.map((h) => `<div class="row small" style="padding:6px 0;border-bottom:1px dashed var(--line)"><b class="nowrap">${h.date.slice(0, 7).replace('-', '/')}</b><span>${esc(h.text)}</span></div>`).join('')}
            ${s.paidUsed < 5 ? `<div class="alert warn mt"><span>有給の取得が年5日に届いていません（あと${5 - s.paidUsed}日）。計画的付与を検討してください。</span></div>` : ''}</div></div>`,
          actions: [{ label: '閉じる' }, s.role === '施設長' ? null : { label: 'この職員で異動シミュレーション', cls: 'primary', onClick: () => { KD.$('#smS', w).value = s.id; const to = facs().find((f) => f.id !== s.facilityId); KD.$('#smT', w).value = to.id; KD.$('#smS', w).scrollIntoView({ behavior: 'smooth', block: 'center' }); } }].filter(Boolean),
        });
      };
      KD.on(w, 'click', '[data-hq]', (e, el) => {
        const a = el.dataset.hq;
        if (a === 'detail') openDetail(KD.staffById(el.dataset.id));
        if (a === 'sim-add') {
          const sid = KD.$('#smS', w).value, to = KD.$('#smT', w).value, mode = KD.$('#smM', w).value, s = KD.staffById(sid);
          if (!s) return;
          if (s.facilityId === to) { KD.toast('移動先が現在の施設と同じです'); return; }
          st.moves = st.moves.filter((m) => m.sid !== sid).concat([{ sid, to, mode }]);
          drawSim();
        }
        if (a === 'sim-del') { st.moves.splice(+el.dataset.i, 1); drawSim(); }
        if (a === 'sim-clear') { st.moves = []; drawSim(); }
      });
      KD.on(w, 'input', 'input[data-f]', (e, el) => { st[el.dataset.f] = el.value.trim(); drawList(); });
      KD.on(w, 'change', 'select[data-f]', (e, el) => { st[el.dataset.f] = el.value; drawList(); });
      // 見せどころ：ひだまりの夜勤可能な常勤介護職員 → みらいの杜 を初期選択にしておく
      const ex = KD.db.list('staff').find((s) => s.facilityId === 'f2' && s.role === '介護職員' && s.night && s.employment === '常勤');
      if (ex) { KD.$('#smS', w).value = ex.id; KD.$('#smT', w).value = 'f1'; }
      drawKpi(); drawList(); drawSim();
    },
  });

  /* =====================================================================
   * 人事・労務 8. 配置基準の充足チェック（全施設）
   * ===================================================================== */
  KD.page({
    id: 'hq/staffing', area: 'mgmt', group: '人事・労務', nav: '配置基準の充足チェック', title: '配置基準の充足チェック（全施設まとめて）',
    desc: '利用者数（定員×稼働率）と職員の常勤換算から、看護・介護職員3:1、看護職員数、夜勤職員の基準を施設ごとに計算し、充足／ぎりぎり／不足を表示します。',
    render(root) {
      const p = this;
      const st = { users: {} };
      const w = mount(root, p, '<a class="btn" href="#/hq/staff">🔁 応援・異動シミュレーションへ</a>', `
        <div data-box="alerts"></div>
        <div class="grid g3" data-box="cards"></div>
        <div class="grid g2 mt">
          <div class="card"><h2>1人あたり残業時間の推移（12か月）</h2><div id="hqFillChart"></div><p class="small muted" style="margin:6px 0 0">配置がぎりぎりの施設は、欠員や急な休みを残業で埋めるため残業が先に増えます。充足率100%＝基準ちょうど、105%未満は欠員1人で基準割れのおそれ。</p></div>
          <div class="card"><h2>基準の考え方（2024年度改定後）</h2><ul class="small" style="margin:0;padding-left:1.2em;line-height:1.9">
            <li><b>特養</b>：看護・介護職員 利用者3:1（常勤換算）。看護職員は利用者51〜130人で3人以上。夜勤は利用者61〜80人で3人以上（従来型）。</li>
            <li><b>介護付き有料（特定施設）</b>：看護・介護職員 3:1。看護職員は30人以下1人、以降50人ごとに+1。夜間は常時1人以上。見守り機器等の活用など生産性向上の取組を条件に <b>3:0.9 の特例</b>あり。</li>
            <li><b>グループホーム</b>：日中 利用者3:1（介護従業者）、夜間は<b>ユニットごとに1人</b>。</li>
            <li>夜勤の回数は「1人あたり月4.5回以下」を目安に評価（2交代・16時間夜勤を想定）。</li></ul></div>
        </div>`);
      const box = (n) => KD.$(`[data-box="${n}"]`, w);
      const line = (label, need, have, unit, lv, extra = '', ratio = null) => `<div style="padding:9px 0;border-bottom:1px solid var(--line)">
        <div class="row"><b class="small">${label}</b><span class="right">${lvTag(lv)}</span></div>
        <div class="row small" style="gap:14px"><span class="muted">${need != null ? `必要 <b style="color:var(--ink)">${need}</b>${unit}` : ''}</span><span class="muted">現員 <b style="color:var(--ink)">${have}</b>${unit}</span>${extra}</div>
        ${KD.meter(ratio != null ? ratio : Math.min(1, +have / +need / 1.2 || 0), lv === 2 ? 'var(--rose)' : lv === 1 ? 'var(--warm)' : 'var(--green)')}</div>`;
      const drawAlerts = (rs) => {
        box('alerts').innerHTML = rs.filter((r) => r.lv > 0).map((r) => {
          const msgs = [];
          if (r.fillLv) msgs.push(`看護・介護職員が常勤換算で${r.care >= r.rq.care ? 'あと' + (r.care - r.rq.care).toFixed(1) + '人分の余裕しかありません' : ' ' + (r.rq.care - r.care).toFixed(1) + '人 不足しています'}`);
          if (r.nurseLv) msgs.push(`看護職員 ${r.nurse < r.rq.nurse ? (r.rq.nurse - r.nurse).toFixed(1) + '人不足' : 'ぎりぎり'}`);
          if (r.nightLv) msgs.push(`夜勤が1人あたり月${r.nightPer.toFixed(1)}回`);
          return `<div class="alert ${LV[r.lv].alert}" style="margin-bottom:10px"><b>${esc(r.f.name)}</b><span>${msgs.join('／')}。${r.lv === 2 ? '人員基準欠如による減算のおそれがあります。他施設からの応援や採用の前倒しを検討してください。' : ''}</span></div>`;
        }).join('') || '<div class="alert ok" style="margin-bottom:10px"><span>全施設で配置基準を満たしています。</span></div>';
      };
      const card = (r) => {
        const def = usersOf(r.f);
        return `<div class="card" style="border-top:4px solid ${r.f.color}" data-card="${r.f.id}">
          <div class="row"><h2 style="margin:0">${esc(r.f.name)}</h2><span class="right">${lvTag(r.lv)}</span></div>
          <div class="small muted">${esc(r.f.type)}・定員${r.f.capacity}人${r.rq.units ? `・${r.rq.units}ユニット` : ''}</div>
          <div class="field" style="margin:10px 0 4px"><label>利用者数（試算）：<b>${r.u}人</b> <span class="muted">（今月の稼働率から ${def}人）</span></label>
            <input type="range" min="${Math.round(r.f.capacity * 0.7)}" max="${r.f.capacity}" value="${r.u}" data-users="${r.f.id}"></div>
          ${line(r.kind === 'gh' ? '介護従業者（日中 3:1）' : '看護・介護職員（3:1）', r.rq.care.toFixed(1), r.care.toFixed(1), '人', r.fillLv, `<span class="${r.care >= r.rq.care ? 'up' : 'down'}"><b>${r.care >= r.rq.care ? '+' : ''}${(r.care - r.rq.care).toFixed(1)}</b>人（${r.fill.toFixed(1)}%）</span>`)}
          ${r.rq.nurse ? line('看護職員', r.rq.nurse, r.nurse.toFixed(1), '人', r.nurseLv, `<span class="${r.nurse >= r.rq.nurse ? 'up' : 'down'}"><b>${r.nurse >= r.rq.nurse ? '+' : ''}${(r.nurse - r.rq.nurse).toFixed(1)}</b>人</span>`) : '<div class="small muted" style="padding:9px 0;border-bottom:1px solid var(--line)">看護職員：人員基準なし（医療連携体制加算は訪問看護等との連携で算定）</div>'}
          ${line(`夜勤（1晩 ${r.rq.night}人${r.kind === 'gh' ? '＝ユニットごと1人' : ''}）`, null, r.night, '人', r.nightLv, `<span class="muted">1人あたり月 <b style="color:var(--ink)">${r.nightPer.toFixed(1)}</b>回（目安4.5回以下）</span>`, Math.min(1, 4.5 / r.nightPer))}
          <div class="small muted" style="margin-top:8px">介護福祉士比率（台帳）${r.qual.toFixed(0)}% — ${qualTier(r.qual)}</div></div>`;
      };
      const draw = () => {
        const rs = facs().map((f) => calc(f.id, [], st.users[f.id]));
        drawAlerts(rs);
        box('cards').innerHTML = rs.map(card).join('');
        KD.chart.line(KD.$('#hqFillChart', w), { labels: KD.monthly('f1').map((m) => m.label), series: facs().map((f) => ({ name: fshort(f.id), color: f.color, data: KD.monthly(f.id).map((m) => m.overtime) })), yMin: 0, yMax: 30, unit: '時間', bands: [{ from: 15, to: 30, color: '#fdf0e8' }] });
      };
      // スライダー操作中は数字だけ、離したら（change）カードを描き直す
      KD.on(w, 'input', '[data-users]', (e, el) => { const lb = el.closest('.field').querySelector('b'); if (lb) lb.textContent = el.value + '人'; });
      KD.on(w, 'change', '[data-users]', (e, el) => { st.users[el.dataset.users] = +el.value; draw(); });
      draw();
    },
  });

  /* =====================================================================
   * 人事・労務 9. 採用管理 ★離職リスクの兆候分析
   * ===================================================================== */
  const AP_STAGES = ['応募', '書類選考', '面接', '内定', '入職', '辞退・不採用'];
  const AP_ROUTES = [
    { name: 'ハローワーク', fixed: 0, per: 0 },
    { name: '求人サイト（掲載型）', fixed: 540000, per: 0 },
    { name: '人材紹介会社', fixed: 0, per: 850000 },
    { name: '自社採用サイト', fixed: 120000, per: 0 },
    { name: '職員紹介', fixed: 0, per: 50000 },
    { name: 'SNS（Instagram等）', fixed: 60000, per: 0 },
  ];
  KD.seed('hq_applicants', () => {
    const r = KD.rng(2611), out = [];
    const FN = ['石原', '片山', '野口', '平野', '堀', '岡本', '菅原', '西村', '原田', '久保', '桜井', '関', '藤井', '宮崎', '中島', '小野', '安藤', '横山', '杉本', '水野', '川口', '今井', '大野', '高木', '新井', '荒木'];
    const GN = ['結衣', '翼', '真理', '大樹', '舞', '涼', '彩花', '拓也', '明美', '悠斗', '早苗', '和也', 'ティエン', 'アン', '香織', '修', '玲奈', '隆', '絵美', '颯太', '典子', '康平', 'ロサ', '智子', '勇気', '光'];
    for (let i = 0; i < 26; i++) {
      const ago = 4 + Math.floor(r() * 165);
      const fid = KD.pick(r, ['f1', 'f1', 'f1', 'f2', 'f2', 'f3']);
      const route = KD.pick(r, ['ハローワーク', 'ハローワーク', '求人サイト（掲載型）', '求人サイト（掲載型）', '求人サイト（掲載型）', '人材紹介会社', '人材紹介会社', '自社採用サイト', '職員紹介', 'SNS（Instagram等）']);
      const stage = ago > 60 ? KD.pick(r, ['入職', '入職', '辞退・不採用', '辞退・不採用', '内定']) : ago > 25 ? KD.pick(r, ['面接', '内定', '辞退・不採用', '入職']) : KD.pick(r, ['応募', '書類選考', '面接', '面接']);
      out.push({ id: KD.uid(), name: `${FN[i]} ${GN[i]}`, fid, role: KD.pick(r, ['介護職員（常勤）', '介護職員（常勤）', '介護職員（パート）', '看護職員', '夜勤専従', '介護職員（特定技能）']), route, date: D(-ago), stage, qual: KD.pick(r, ['介護福祉士', '実務者研修', '初任者研修', '無資格', '看護師']) });
    }
    return out;
  });
  const riskOf = (s) => {
    const r = sr('risk' + s.id), nights = s.night ? 3 + Math.floor(r() * 5) : 0, absent = r() < 0.2 ? 1 + Math.floor(r() * 3) : 0;
    const tm = Math.floor(tenureY(s) * 12), f = [];
    const add = (pt, label, key) => f.push({ pt, label, key });
    if (s.overtime >= 20) add(25, `残業 月${s.overtime}時間`, 'ot'); else if (s.overtime >= 12) add(12, `残業 月${s.overtime}時間`, 'ot');
    if (s.paidUsed <= 2) add(15, `有給取得 ${s.paidUsed}日`, 'pl'); else if (s.paidUsed / (s.paidUsed + s.paidLeft) < 0.3) add(7, `有給取得 ${s.paidUsed}日`, 'pl');
    if (nights >= 6) add(15, `夜勤 月${nights}回`, 'nt'); else if (nights >= 5) add(7, `夜勤 月${nights}回`, 'nt');
    if (tm < 12) add(20, `入職${tm}か月`, 'new'); else if (tm < 36) add(8, `勤続${Math.floor(tm / 12)}年`, 'new');
    if (absent >= 2) add(15, `直近30日の急な欠勤 ${absent}回`, 'ab'); else if (absent === 1) add(5, '直近30日の急な欠勤 1回', 'ab');
    const lt = KD.latest(s.facilityId);
    if (lt && lt.overtime >= 15) add(8, '施設全体の残業が増加中', 'fac');
    return { s, score: Math.min(100, KD.sum(f.map((x) => x.pt))), f, nights, absent, tm };
  };

  KD.page({
    id: 'hq/hiring', area: 'mgmt', group: '人事・労務', nav: '採用管理・離職リスク', title: '採用管理（施設横断）と離職リスクの兆候分析', ai: true,
    desc: '応募から入職までを3施設まとめて管理し、応募経路ごとの採用数とコストを比較。勤怠データから離職の兆候がある職員を早めに見つけ、AIが面談の準備を手伝います。',
    render(root) {
      const p = this;
      const st = { tab: 'pipe', fid: '', sel: null, tone: 'memo', text: '' };
      const w = mount(root, p, '<button class="btn primary" data-hq="ap-add">＋ 応募者を登録</button>', '<div class="tabs" data-box="tabs"></div><div data-box="body"></div>');
      const box = (n) => KD.$(`[data-box="${n}"]`, w);
      const routeStats = (aps) => AP_ROUTES.map((rt) => {
        const a = aps.filter((x) => x.route === rt.name), hired = a.filter((x) => x.stage === '入職').length;
        const cost = rt.fixed + rt.per * hired;
        return { ...rt, n: a.length, iv: a.filter((x) => ['面接', '内定', '入職'].includes(x.stage)).length, hired, cost, unit: hired ? cost / hired : null };
      });
      const drawPipe = () => {
        const allAps = KD.db.list('hq_applicants');
        const aps = allAps.filter((a) => !st.fid || a.fid === st.fid);
        const rsAll = routeStats(allAps);
        const hired = aps.filter((a) => a.stage === '入職').length, cost = KD.sum(rsAll.map((x) => x.cost)), hiredAll = KD.sum(rsAll.map((x) => x.hired));
        const b = box('body');
        b.innerHTML = `<div class="grid g4">${KD.kpi('今年度の応募', aps.length, '件', st.fid ? fshort(st.fid) : '3施設合計')}${KD.kpi('選考中', aps.filter((a) => ['応募', '書類選考', '面接', '内定'].includes(a.stage)).length, '件', '')}${KD.kpi('入職', hired, '人', `入職率 ${aps.length ? Math.round((hired / aps.length) * 100) : 0}%`)}${KD.kpi('採用単価（法人）', hiredAll ? Math.round(cost / hiredAll / 10000) : '—', '万円/人', `採用費 ${manYen(cost)}`)}</div>
          <div class="card mt"><div class="row" style="margin-bottom:10px"><h2 style="margin:0">採用パイプライン</h2><select class="input" data-f="fid" style="width:auto;margin-left:auto">${facOptions(st.fid)}</select></div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px">${AP_STAGES.map((sg) => {
              const its = aps.filter((a) => a.stage === sg).sort((x, y) => (x.date < y.date ? 1 : -1));
              return `<div style="background:${sg === '入職' ? 'var(--green-mist)' : sg === '辞退・不採用' ? '#f6f6f5' : 'var(--cream)'};border:1px solid var(--line);border-radius:12px;padding:8px">
                <div class="row small" style="font-weight:800;margin-bottom:6px">${sg}<span class="tag gray right">${its.length}</span></div>
                <div style="max-height:300px;overflow:auto">${its.map((a) => `<div style="background:#fff;border:1px solid var(--line);border-radius:9px;padding:6px 8px;margin-bottom:6px;font-size:12.5px">
                  <b>${esc(a.name)}</b> ${ftag(a.fid)}<div class="muted">${esc(a.role)}・${esc(a.qual)}</div><div class="muted">${esc(a.route)}・${KD.md(a.date)}</div>
                  ${sg !== '入職' && sg !== '辞退・不採用' ? `<div class="row" style="gap:4px;margin-top:4px"><button class="btn sm" data-hq="ap-next" data-id="${a.id}">${AP_STAGES[AP_STAGES.indexOf(sg) + 1]}へ →</button><button class="btn sm danger" data-hq="ap-drop" data-id="${a.id}">辞退</button></div>` : ''}</div>`).join('') || '<div class="small muted">—</div>'}</div></div>`;
            }).join('')}</div></div>
          <div class="grid g2 mt">
            <div class="card"><h2>応募経路別の成果とコスト（法人全体）</h2>${KD.table(['経路', '応募', '面接', '入職', '費用', '1人あたり'], rsAll.map((x) => [esc(x.name), x.n, x.iv, `<b>${x.hired}</b>`, x.cost ? manYen(x.cost) : '0円', x.unit != null ? manYen(x.unit) : '—']), { numCols: [1, 2, 3, 4, 5] })}
              <p class="small muted" style="margin:8px 0 0">人材紹介は理論年収の約30%（1人あたり約85万円）で試算。ハローワーク・職員紹介は費用対効果が高い傾向です。</p></div>
            <div class="card"><h2>施設別の採用状況</h2>${KD.table(['施設', '応募', '内定', '入職', '採用費（推計）'], facs().map((f) => {
              const a = allAps.filter((x) => x.fid === f.id);
              const c = KD.sum(a.filter((x) => x.stage === '入職').map((x) => (AP_ROUTES.find((r) => r.name === x.route) || {}).per || 0)) + KD.sum(AP_ROUTES.map((r) => (r.fixed * a.filter((x) => x.route === r.name).length) / Math.max(1, allAps.filter((x) => x.route === r.name).length)));
              return [ftag(f.id), a.length, a.filter((x) => x.stage === '内定').length, `<b>${a.filter((x) => x.stage === '入職').length}</b>`, manYen(c)];
            }), { numCols: [1, 2, 3, 4] })}<div id="hqRouteChart" class="mt"></div></div></div>`;
        KD.chart.bar(KD.$('#hqRouteChart', b), { labels: rsAll.map((x) => x.name.replace(/（.+）/, '')), series: [{ name: '応募', data: rsAll.map((x) => x.n), color: '#2a6db2' }, { name: '入職', data: rsAll.map((x) => x.hired), color: '#1f7a57' }], height: 180, unit: '人' });
      };
      const buildRisk = (x, tone) => {
        const s = x.s, keys = x.f.map((f) => f.key), name = s.name.split(' ')[0];
        const avgOt = Math.max(1, KD.avg(KD.db.list('staff').map((y) => y.overtime)));
        const sign = x.f.filter((f) => f.key !== 'fac').map((f) => '- ' + f.label + (f.key === 'ot' ? `（法人平均の約${(s.overtime / avgOt).toFixed(1)}倍）` : f.key === 'pl' ? `（年5日の取得義務まであと${Math.max(0, 5 - s.paidUsed)}日）` : '')).join('\n') || '- 目立った数値の変化はありません';
        const bg = [];
        if (keys.includes('ot') || keys.includes('fac')) bg.push('欠員や急な休みのカバーが集中し、業務量が増えている可能性');
        if (keys.includes('pl')) bg.push('シフトの都合や「周りに悪い」という気持ちで休みを取りにくい可能性');
        if (keys.includes('nt')) bg.push('夜勤が続き、睡眠や体調、家庭との両立に負担がある可能性');
        if (keys.includes('new')) bg.push('職場や利用者さんとの関係づくり・仕事の覚え方に不安がある可能性');
        if (keys.includes('ab')) bg.push('体調や家庭の事情（育児・介護など）に変化がある可能性');
        const qs = ['最近の仕事で「うまくいったこと」「しんどかったこと」をひとつずつ教えてください。'];
        if (keys.includes('ot') || keys.includes('fac')) qs.push('残業が増えている時間帯や業務はどこですか？ 分担を変えられそうなところは？');
        if (keys.includes('pl')) qs.push('休みたい日や、まとまった休みの希望はありますか？ 一緒に計画を立てましょう。');
        if (keys.includes('nt')) qs.push('夜勤の回数や間隔は、今の生活に合っていますか？');
        if (keys.includes('new')) qs.push('困ったときに相談しやすい先輩はいますか？ 教わり方で変えてほしい点は？');
        if (keys.includes('ab')) qs.push('（理由は聞かずに）体調やご家庭のことで、働き方の配慮が必要なことはありますか？');
        qs.push('これから挑戦してみたいこと、身につけたい資格はありますか？');
        const acts = [];
        if (keys.includes('ot') || keys.includes('fac')) acts.push(`${fshort(s.facilityId)}の人員の余裕を確認し、他施設からの応援を検討（職員台帳の異動シミュレーション）`);
        if (keys.includes('pl')) acts.push('有給の計画的付与で、来月中に1日以上の取得を確保');
        if (keys.includes('nt')) acts.push('夜勤回数の上限（月4〜5回）を守るよう勤務表を調整');
        if (keys.includes('new')) acts.push('プリセプター（教育担当）との振り返り面談を月1回設定');
        acts.push('2〜4週間後に短いフォロー面談（10分程度）');
        if (tone === 'short') {
          return `# ${s.name}さん 面談のポイント（上長向け）
- **兆候**：${x.f.map((f) => f.label).join('、') || 'なし'}（スコア ${x.score}）
- **聞くこと**：${qs.slice(1, 3).join(' ') || qs[0]}
- **組織の対応**：${acts.slice(0, 2).join('／')}
- 本人を責めず、「気にかけている」ことを伝える場にしてください。`;
        }
        return `# ${s.name}さん（${fshort(s.facilityId)}・${s.role}）面談の準備メモ
作成日：${KD.jdate(KD.today)}／兆候スコア ${x.score}

## 勤怠データに見えている兆候
${sign}

## 背景として考えられること（決めつけない）
${bg.map((v) => '- ' + v).join('\n') || '- 特記事項なし'}

## 面談で聞くとよいこと
${qs.map((q) => '- 「' + q + '」').join('\n')}

## 面談で避けたいこと
- 欠勤や残業の理由を問い詰める、他の職員と比べる
- 「スコアが高いから呼んだ」と伝えること（データは声かけのきっかけに使う）
- その場で結論や約束を急ぐこと

## 組織としてできること
${acts.map((v) => '- ' + v).join('\n')}

${name}さんが「話してよかった」と思える場にすることが目的です。`;
      };
      const drawRisk = () => {
        const all = KD.db.list('staff').filter((s) => s.role !== '施設長' && (!st.fid || s.facilityId === st.fid)).map(riskOf).sort((a, b) => b.score - a.score);
        const top = all.slice(0, 10);
        if (!st.sel || !all.find((x) => x.s.id === st.sel)) st.sel = top[0] && top[0].s.id;
        const b = box('body');
        b.innerHTML = `<div class="alert info" style="margin-bottom:14px"><b>ご注意</b><span>このスコアは残業・有給・夜勤・勤続・欠勤のデータから機械的に出した<b>「声をかけるきっかけ」</b>です。人事評価や処遇には使いません。本人を責める材料にせず、閲覧は施設長と本部人事に限定してください。</span></div>
          <div class="grid g4">${KD.kpi('兆候あり（50点以上）', all.filter((x) => x.score >= 50).length, '人', '早めの面談を')}${KD.kpi('注意（30〜49点）', all.filter((x) => x.score >= 30 && x.score < 50).length, '人', '様子を見守る')}${KD.kpi('有給5日未満', all.filter((x) => x.s.paidUsed < 5).length, '人', '年5日の取得義務')}${KD.kpi('直近12か月の退職', KD.sum(facs().filter((f) => !st.fid || f.id === st.fid).flatMap((f) => KD.monthly(f.id).map((m) => m.resign))), '人', '月次データより')}</div>
          <div class="grid g-side mt">
            <div class="card"><div class="row" style="margin-bottom:10px"><h2 style="margin:0">兆候スコアの上位10人</h2><select class="input" data-f="fid" style="width:auto;margin-left:auto">${facOptions(st.fid)}</select></div>
              ${KD.table(['職員', 'スコア', '兆候', ''], top.map((x) => `<tr style="${x.s.id === st.sel ? 'background:var(--warm-soft)' : ''}"><td><span class="row" style="gap:8px;flex-wrap:nowrap">${KD.avatar(x.s.name, 28)}<span><b class="nowrap">${esc(x.s.name)}</b><div class="small muted nowrap">${esc(fshort(x.s.facilityId))}・${esc(x.s.role)}</div></span></span></td>
                <td style="min-width:110px"><b>${x.score}</b>${KD.meter(x.score / 100, meterColor(x.score, 30, 50))}</td>
                <td>${x.f.map((f) => `<span class="tag ${f.pt >= 15 ? 'rose' : f.pt >= 8 ? 'warm' : 'gray'}" style="margin:1px">${esc(f.label)}</span>`).join('') || '<span class="muted small">—</span>'}</td>
                <td><button class="btn sm ${x.s.id === st.sel ? 'ai' : ''}" data-hq="risk-sel" data-id="${x.s.id}">選ぶ</button></td></tr>`))}</div>
            <div class="card"><h2>★ 面談の準備</h2><div data-box="risk-who" class="small muted" style="margin-bottom:8px"></div>
              <div class="chips" style="margin-bottom:10px"><button class="chip ${st.tone === 'memo' ? 'on' : ''}" data-hq="tone" data-v="memo">面談準備メモ</button><button class="chip ${st.tone === 'short' ? 'on' : ''}" data-hq="tone" data-v="short">上長向けに短く</button></div>
              <button class="btn ai" data-hq="risk-gen" style="width:100%;justify-content:center">★ AIで「兆候と面談で聞くこと」を作成</button>
              <div class="mt">${KD.ai.box('AIの面談準備メモ')}</div>
              ${aiActions('<button class="btn sm primary" data-hq="risk-save">面談予定に登録</button>')}</div></div>`;
        const x = all.find((y) => y.s.id === st.sel);
        box('risk-who').innerHTML = x ? `対象：<b style="color:var(--ink)">${esc(x.s.name)}</b>（${esc(fshort(x.s.facilityId))}）スコア ${x.score}` : '';
      };
      const draw = () => {
        box('tabs').innerHTML = [['pipe', '採用パイプライン'], ['risk', '★ 離職リスクの兆候']].map(([k, l]) => `<button class="${st.tab === k ? 'on' : ''}" data-hq="tab" data-v="${k}">${l}</button>`).join('');
        if (st.tab === 'pipe') drawPipe(); else drawRisk();
      };
      KD.on(w, 'click', '[data-hq]', async (e, el) => {
        const a = el.dataset.hq;
        if (a === 'tab') { st.tab = el.dataset.v; draw(); }
        if (a === 'ap-next') { const ap = KD.db.find('hq_applicants', el.dataset.id); const nx = AP_STAGES[AP_STAGES.indexOf(ap.stage) + 1]; KD.db.update('hq_applicants', ap.id, { stage: nx }); KD.toast(`${ap.name}さんを「${nx}」に進めました`); draw(); }
        if (a === 'ap-drop') { const ap = KD.db.find('hq_applicants', el.dataset.id); KD.db.update('hq_applicants', ap.id, { stage: '辞退・不採用' }); KD.toast('辞退・不採用にしました'); draw(); }
        if (a === 'ap-add') {
          KD.modal({ title: '応募者を登録', body: `<div class="grid g2" style="gap:0 14px"><div class="field"><label>氏名</label><input class="input" id="apN" value="森下 あかり"></div><div class="field"><label>応募先</label><select class="input" id="apF">${facOptions(KD.facilityId(), '')}</select></div>
            <div class="field"><label>職種</label><select class="input" id="apR">${['介護職員（常勤）', '介護職員（パート）', '看護職員', '夜勤専従', '介護職員（特定技能）'].map((x) => `<option>${x}</option>`).join('')}</select></div>
            <div class="field"><label>応募経路</label><select class="input" id="apW">${AP_ROUTES.map((x) => `<option>${x.name}</option>`).join('')}</select></div>
            <div class="field"><label>資格</label><select class="input" id="apQ">${['介護福祉士', '実務者研修', '初任者研修', '無資格', '看護師'].map((x) => `<option>${x}</option>`).join('')}</select></div></div>`,
          actions: [{ label: 'やめる' }, { label: '登録する', cls: 'primary', onClick: (m) => { const v = (id) => KD.$('#' + id, m).value; KD.db.add('hq_applicants', { name: v('apN') || '応募者', fid: v('apF'), role: v('apR'), route: v('apW'), date: KD.ymd(KD.today), stage: '応募', qual: v('apQ') }); st.tab = 'pipe'; KD.toast('保存しました'); draw(); } }] });
        }
        if (a === 'risk-sel') { st.sel = el.dataset.id; drawRisk(); }
        if (a === 'tone') { st.tone = el.dataset.v; KD.$$('[data-hq="tone"]', w).forEach((c) => c.classList.toggle('on', c.dataset.v === st.tone)); }
        if (a === 'risk-gen') {
          const x = riskOf(KD.staffById(st.sel));
          st.text = buildRisk(x, st.tone);
          box('ai-actions').style.display = 'none';
          await KD.ai.write(KD.$('.ai-out', w), st.text, { thinkLabel: 'AIが勤怠データを読み込んでいます' });
          const aa = box('ai-actions'); if (aa) aa.style.display = '';
        }
        if (a === 'ai-copy') copyText(st.text);
        if (a === 'ai-print') window.print();
        if (a === 'risk-save') {
          const s = KD.staffById(st.sel);
          KD.db.add('hq_events', { date: D(3), title: `${s.name}さん 面談`, fid: s.facilityId, place: fshort(s.facilityId) + ' 相談室' });
          KD.toast(`面談を ${KD.md(D(3))} に登録しました（社内ポータルの行事予定に表示）`);
        }
      });
      KD.on(w, 'change', '[data-f="fid"]', (e, el) => { st.fid = el.value; st.sel = null; draw(); });
      draw();
    },
  });

  /* =====================================================================
   * 人事・労務 10. 処遇改善加算の配分計算と計画書・実績報告の下書き
   * ===================================================================== */
  const SG_RATES = {
    tokuyo: { 'Ⅰ': 14.0, 'Ⅱ': 13.6, 'Ⅲ': 11.3, 'Ⅳ': 9.0 },
    tokutei: { 'Ⅰ': 12.8, 'Ⅱ': 12.2, 'Ⅲ': 11.0, 'Ⅳ': 8.8 },
    gh: { 'Ⅰ': 18.6, 'Ⅱ': 17.8, 'Ⅲ': 15.5, 'Ⅳ': 12.5 },
  };
  const SG_CATS = [['a', '経験・技能のある介護職員'], ['b', 'その他の介護職員'], ['c', 'その他の職種']];
  /* w は「その他の介護職員＝100」としたときの1人あたりの配分の重み */
  KD.seed('hq_shogu_v2', () => ({ level: { f1: 'Ⅰ', f2: 'Ⅱ', f3: 'Ⅰ' }, heads: { f1: 64, f2: 40, f3: 17 }, w: { a: 180, b: 100, c: 50 }, monthly: 70 }));
  const sgCalc = (cfg) => facs().map((f) => {
    const k = kindOf(f), lvl = cfg.level[f.id] || 'Ⅰ', rate = SG_RATES[k][lvl];
    const base = KD.avg(KD.monthly(f.id).slice(-3).map((m) => m.revenue));
    const add = (base * rate) / 100, wage = add / 1.16; // 法定福利費の事業主負担分（約16%）を控除
    const sf = KD.staff(f.id);
    const cnt = { a: sf.filter((s) => s.role === '介護職員' && s.quals.includes('介護福祉士') && tenureY(s) >= 10).length };
    cnt.b = sf.filter((s) => s.role === '介護職員').length - cnt.a;
    cnt.c = sf.length - cnt.a - cnt.b;
    const heads = cfg.heads[f.id] || sf.length, tot = sf.length || 1;
    const h = { a: Math.round((heads * cnt.a) / tot), b: Math.round((heads * cnt.b) / tot) };
    h.c = Math.max(0, heads - h.a - h.b);
    const ws = SG_CATS.reduce((t, [c]) => t + cfg.w[c] * h[c], 0) || 1;
    const per = {}, share = {};
    SG_CATS.forEach(([c]) => { per[c] = h[c] ? (wage * cfg.w[c]) / ws : 0; share[c] = (cfg.w[c] * h[c]) / ws; });
    const minShare = (SG_RATES[k]['Ⅳ'] / rate / 2) * 100;
    return { f, k, lvl, rate, base, add, wage, h, per, share, minShare };
  });
  KD.page({
    id: 'hq/shogu', area: 'mgmt', group: '人事・労務', nav: '処遇改善加算の配分', title: '処遇改善加算の配分計算と計画書・実績報告の下書き', ai: true,
    desc: '介護職員等処遇改善加算（2024年6月〜一本化、加算Ⅰ〜Ⅳ）の見込み額を施設ごとに計算し、職員区分ごとの配分を試算。計画書・実績報告の記載内容をAIが下書きします。',
    render(root) {
      const p = this;
      const cfg = KD.db.get('hq_shogu_v2');
      const st = { mode: 'plan', text: '' };
      const w = mount(root, p, '', `
        <div class="grid g4" data-box="kpi"></div>
        <div class="grid g-side mt">
          <div class="card"><h2>施設ごとの加算見込み</h2><div data-box="facs"></div>
            <p class="small muted" style="margin:8px 0 0">加算率は2024年6月以降の一般的な率（サービス種類別）。介護報酬は直近3か月の平均。賃金改善に回せる額は、法定福利費の事業主負担分（約16%）を除いて試算しています。</p></div>
          <div class="card"><h2>配分の重み（1人あたり）</h2><p class="small muted" style="margin:-4px 0 8px">「その他の介護職員」を100としたときの1人あたりの配分。2024年度の一本化で職種間の配分は柔軟になりましたが、介護職員への重点配分が基本です。</p>
            ${SG_CATS.map(([c, l]) => `<div class="field"><label>${l}：<b data-wv="${c}">${cfg.w[c]}</b></label><input type="range" min="0" max="300" step="10" value="${cfg.w[c]}" data-w="${c}"></div>`).join('')}
            <div class="field"><label>月額の賃金改善（基本給・手当）の割合：<b data-mv>${cfg.monthly}%</b>（残りは賞与・一時金）</label><input type="range" min="20" max="100" step="5" value="${cfg.monthly}" data-monthly></div>
            <div data-box="check"></div></div>
        </div>
        <div class="card mt"><h2>職員1人あたりの改善額（月額換算）</h2><div data-box="per"></div></div>
        <div class="card mt"><h2>★ 計画書・実績報告の下書き</h2>
          <div class="row" style="margin-bottom:10px"><div class="chips"><button class="chip on" data-hq="mode" data-v="plan">処遇改善計画書</button><button class="chip" data-hq="mode" data-v="report">実績報告書</button></div>
            <button class="btn ai" data-hq="gen">★ AIで記載内容を下書き</button></div>
          ${KD.ai.box('AIの下書き（記載項目ごと）')}${aiActions('<button class="btn sm primary" data-hq="save">下書きを保存</button>')}</div>`);
      const box = (n) => KD.$(`[data-box="${n}"]`, w);
      const save = () => KD.db.set('hq_shogu_v2', cfg);
      const draw = () => {
        const rs = sgCalc(cfg);
        const addM = KD.sum(rs.map((r) => r.add)), heads = KD.sum(rs.map((r) => r.h.a + r.h.b + r.h.c));
        box('kpi').innerHTML = KD.kpi('加算見込み（月）', Math.round(addM / 10000).toLocaleString(), '万円', '3施設合計') + KD.kpi('加算見込み（年）', (Math.round((addM * 12) / 1000000) / 100).toFixed(2), '億円', '') + KD.kpi('賃金改善に回す額（年）', Math.round((KD.sum(rs.map((r) => r.wage)) * 12) / 10000).toLocaleString(), '万円', '法定福利費分を除く') + KD.kpi('対象職員', heads, '人', '3施設・実人数');
        box('facs').innerHTML = KD.table(['施設', '区分', '介護報酬（月）', '加算率', '加算見込（月）', '職員数'], rs.map((r) => [
          ftag(r.f.id), `<select class="input" data-lvl="${r.f.id}" style="width:auto;padding:4px 8px">${['Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ'].map((l) => `<option ${l === r.lvl ? 'selected' : ''}>${l}</option>`).join('')}</select>`,
          manYen(r.base), `${r.rate.toFixed(1)}%`, `<b>${manYen(r.add)}</b>`, `<input class="input" type="number" data-heads="${r.f.id}" value="${cfg.heads[r.f.id]}" style="width:72px;padding:4px 8px">`,
        ]), { numCols: [2, 3, 4] });
        box('check').innerHTML = rs.map((r) => { const ok = cfg.monthly >= r.minShare; return `<div class="row small" style="padding:3px 0">${ok ? '<span class="tag">✓</span>' : '<span class="tag rose">要調整</span>'}<span>${esc(fshort(r.f.id))}：月額改善 ${cfg.monthly}% ／ 必要 ${r.minShare.toFixed(0)}%以上</span></div>`; }).join('') + '<p class="small muted" style="margin:6px 0 0">月額賃金改善要件Ⅰ：加算Ⅳ相当額の2分の1以上を基本給または毎月の手当で改善。</p>';
        box('per').innerHTML = KD.table(['施設', ...SG_CATS.map(([, l]) => l), 'うち月額（基本給・手当）'], rs.map((r) => [
          ftag(r.f.id), ...SG_CATS.map(([c]) => (r.h[c] ? `<b>${yen(r.per[c])}</b><div class="small muted">${r.h[c]}人</div>` : '<span class="muted small">該当者なし</span>')),
          `<span class="small">経験技能 ${yen((r.per.a * cfg.monthly) / 100)}／介護 ${yen((r.per.b * cfg.monthly) / 100)}／他 ${yen((r.per.c * cfg.monthly) / 100)}</span>`,
        ])) + '<p class="small muted" style="margin:8px 0 0">経験・技能のある介護職員＝介護福祉士かつ勤続10年以上（台帳の比率から人数を推計）。加算Ⅰ・Ⅱでは、このうち1人以上の賃金を年額440万円以上にする要件があります。</p>';
      };
      const build = () => {
        const rs = sgCalc(cfg), fy = fyOf(), sumAdd = KD.sum(rs.map((r) => r.add)) * 12, sumWage = KD.sum(rs.map((r) => r.wage)) * 12;
        const shareOf = (c) => Math.round((KD.sum(rs.map((r) => r.share[c] * r.wage)) / (KD.sum(rs.map((r) => r.wage)) || 1)) * 100);
        const avgPer = (c) => yen(KD.avg(rs.filter((r) => r.h[c]).map((r) => r.per[c])));
        if (st.mode === 'report') {
          const actual = sumWage * 1.16 * 1.03;
          return `# 介護職員等処遇改善加算 実績報告書（${fy}年度）記載案
法人名：${KD.CORP.name}（法人で一括して報告）

## 1. 加算の総額
${rs.map((r) => `- ${r.f.name}（加算${r.lvl}・${r.rate.toFixed(1)}%）：${manYen(r.add * 12)}`).join('\n')}
- **合計：${manYen(sumAdd)}**

## 2. 賃金改善の実績額
- 賃金改善所要額（法定福利費等の事業主負担増加分を含む）：**${manYen(actual)}**
- 加算総額を**${manYen(actual - sumAdd)}上回っており**、要件を満たしています。
- 月額（基本給・手当）による改善：${cfg.monthly}%／賞与・一時金：${100 - cfg.monthly}%

## 3. 職種別の改善状況
${SG_CATS.map(([c, l]) => `- ${l}：配分 ${shareOf(c)}%（1人あたりの重み ${cfg.w[c]}）、1人あたり平均 月${avgPer(c)}`).join('\n')}

## 4. 要件の実施状況
- 月額賃金改善要件Ⅰ：${rs.every((r) => cfg.monthly >= r.minShare) ? '全事業所で達成' : '一部事業所で要確認'}（加算Ⅳ相当額の2分の1以上を月額で改善）
- キャリアパス要件Ⅰ〜Ⅲ：任用要件・賃金体系、研修計画、昇給の仕組みを就業規則・給与規程に整備済み
- 職場環境等要件：見守りセンサー導入、記録のタブレット化、腰痛予防研修 などを実施

## 5. 提出
- 提出期限：最終の加算の支払があった月の翌々月の末日（通常は7月末）
- 添付：事業所一覧、賃金改善の内訳（法人の賃金台帳から集計）`;
        }
        return `# 介護職員等処遇改善計画書（${fy + 1}年度）記載案
法人名：${KD.CORP.name}（法人単位で一括作成）／作成日：${KD.jdate(KD.today)}

## 1. 加算の見込額
${rs.map((r) => `- ${r.f.name}：${r.f.type}・**加算${r.lvl}**（${r.rate.toFixed(1)}%）→ 年 ${manYen(r.add * 12)}`).join('\n')}
- **法人合計：${manYen(sumAdd)}**（介護報酬は直近3か月の平均から推計）

## 2. 賃金改善の見込額と方法
- 賃金改善の見込額は加算見込額以上とする：**${manYen(sumAdd)}以上**（うち法定福利費等の事業主負担 約${manYen(sumAdd - sumWage)}）
- 改善の方法：基本給・毎月の手当 **${cfg.monthly}%**、賞与・一時金 ${100 - cfg.monthly}%
- 職種間の配分（2024年度からの一本化で柔軟化）：
${SG_CATS.map(([c, l]) => `  - ${l}：総額の${shareOf(c)}%（1人あたり平均 月${avgPer(c)}）`).join('\n')}

## 3. 月額賃金改善要件
${rs.map((r) => `- ${fshort(r.f.id)}：加算Ⅳ相当額の1/2以上（必要 ${r.minShare.toFixed(0)}%）→ 計画 ${cfg.monthly}% ${cfg.monthly >= r.minShare ? '✓' : '※要見直し'}`).join('\n')}

## 4. キャリアパス要件
- Ⅰ 任用要件と賃金体系：職位・職責・職務内容に応じた任用要件と賃金体系を整備（給与規程 第${(KD.db.list('hq_rules').find((r) => r.name === '給与規程') || {}).ver || 11}版）
- Ⅱ 研修の実施：法人の年間研修計画（法定研修・資格取得支援）
- Ⅲ 昇給の仕組み：経験・資格・人事評価に基づく昇給（人事評価シートで年2回評価）
- Ⅳ 改善後の賃金：経験・技能のある介護職員のうち1人以上を年額440万円以上（加算Ⅰ・Ⅱ）
- Ⅴ 介護福祉士等の配置：サービス提供体制強化加算等の算定（加算Ⅰ）

## 5. 職場環境等要件（取組の例）
- 入職促進：職員紹介制度、職場体験の受入れ
- 資質の向上・キャリアアップ：喀痰吸引等研修・実務者研修の受講費用を法人負担
- 両立支援・多様な働き方：子の看護等休暇の拡充、短時間正職員制度
- 腰痛を含む心身の健康管理：ノーリフティングケア研修、ストレスチェック
- 生産性向上のための業務改善：見守りセンサー、記録のタブレット入力、生産性向上委員会の開催
- やりがい・働きがいの醸成：ケア事例発表会、利用者・家族からの感謝の共有

## 6. 職員への周知
- 計画書の内容を社内ポータルに掲載し、各施設で説明会を実施（${KD.md(KD.addDays(KD.today, 30))}まで）
- 提出期限：算定を開始する月の前々月の末日（4月から算定する場合は2月末）`;
      };
      KD.on(w, 'input', '[data-w]', (e, el) => { cfg.w[el.dataset.w] = +el.value; KD.$(`[data-wv="${el.dataset.w}"]`, w).textContent = el.value; save(); draw(); });
      KD.on(w, 'input', '[data-monthly]', (e, el) => { cfg.monthly = +el.value; KD.$('[data-mv]', w).textContent = el.value + '%'; save(); draw(); });
      KD.on(w, 'change', '[data-lvl]', (e, el) => { cfg.level[el.dataset.lvl] = el.value; save(); draw(); });
      KD.on(w, 'change', '[data-heads]', (e, el) => { cfg.heads[el.dataset.heads] = Math.max(1, +el.value || 1); save(); draw(); });
      KD.on(w, 'click', '[data-hq]', async (e, el) => {
        const a = el.dataset.hq;
        if (a === 'mode') { st.mode = el.dataset.v; KD.$$('[data-hq="mode"]', w).forEach((c) => c.classList.toggle('on', c === el)); }
        if (a === 'gen') { st.text = build(); box('ai-actions').style.display = 'none'; await KD.ai.write(KD.$('.ai-out', w), st.text, { thinkLabel: 'AIが報酬データと配分を集計しています' }); const aa = box('ai-actions'); if (aa) aa.style.display = ''; }
        if (a === 'ai-copy') copyText(st.text);
        if (a === 'ai-print') window.print();
        if (a === 'save') { cfg.draft = { mode: st.mode, text: st.text, date: KD.ymd(KD.today) }; save(); KD.toast('下書きを保存しました'); }
      });
      draw();
    },
  });

  /* =====================================================================
   * 人事・労務 11. ★人事評価シートと面談記録の要約
   * ===================================================================== */
  const EV_ITEMS = ['介護技術（食事・排泄・入浴・移乗）', '記録・報告・申し送り', '利用者・家族への接遇', 'チームワーク・協調性', '安全・感染症対策', '後輩指導・育成', '規律・勤怠'];
  const EV_SHORT = ['介護技術', '記録・報告', '接遇', 'チームワーク', '安全・感染対策', '後輩指導', '規律・勤怠'];
  KD.seed('hq_evals', () => ({}));
  const evDefault = (s, salt = '') => {
    const r = sr('ev' + s.id + salt), base = s.quals.includes('介護福祉士') ? 3.6 : s.quals.includes('無資格') ? 2.6 : 3.1;
    const boss = EV_ITEMS.map((_, i) => Math.max(1, Math.min(5, Math.round(base + (r() - 0.5) * 2 + (i === 5 && tenureY(s) < 3 ? -1 : 0)))));
    const self = boss.map((b) => Math.max(1, Math.min(5, b + KD.pick(r, [-1, 0, 0, 0, 1]))));
    const memos = [
      `・夜勤にも慣れ、急変時の報告が早くなった\n・記録の書き方に不安があると話す\n・後輩に頼られる場面が増えたが、教え方に迷うことがある\n・来年度は${s.quals.includes('介護福祉士') ? 'ユニットリーダー研修' : '介護福祉士の受験'}に挑戦したい\n・腰の痛みが少しある`,
      `・利用者さんとの会話が丁寧で、ご家族からも感謝の声があった\n・残業が続いて少し疲れていると話す\n・申し送りの抜けが1回あった\n・${s.quals.includes('無資格') ? '初任者研修を受けたい' : '喀痰吸引の研修を受けたい'}と希望\n・チームの雰囲気はよいと感じている`,
      '・感染対策のマニュアルを自分から見直してくれた\n・新人へのOJTを担当し、評価が高い\n・休みが取りにくく、家庭との両立に不安がある\n・記録はタブレットにしてから早くなった\n・看取りケアをもっと学びたい',
    ];
    return { self, boss, memo: KD.pick(r, memos), summary: '', savedAt: '' };
  };
  KD.page({
    id: 'hq/evaluation', area: 'mgmt', group: '人事・労務', nav: '人事評価・面談記録', title: '人事評価シートと面談記録の要約', ai: true,
    desc: '職員を選ぶと評価シート（7項目×5段階、自己評価／上司評価）と面談メモを入力でき、AIが面談記録の要約・強み・課題・次期目標案をまとめます。',
    render(root) {
      const p = this;
      const st = { fid: KD.facilityId(), sid: null, tone: 'std', text: '' };
      const firstOf = (fid) => (KD.db.list('staff', (s) => s.facilityId === fid && s.role === '介護職員')[0] || KD.staff(fid)[1] || {}).id;
      st.sid = firstOf(st.fid);
      const w = mount(root, p, '', `
        <div class="card"><div class="row">
          <div class="field" style="margin:0;min-width:200px"><label>施設</label><select class="input" data-f="fid">${facOptions(st.fid, '')}</select></div>
          <div class="field" style="margin:0;flex:1;min-width:220px"><label>職員</label><select class="input" data-f="sid"></select></div>
          <div data-box="who" style="flex:2;min-width:240px"></div></div></div>
        <div class="grid g2 mt">
          <div class="card"><h2>評価シート（${fyOf()}年度 下期）</h2><div data-box="sheet"></div></div>
          <div class="card"><h2>面談メモ <span class="muted small" style="font-weight:500">— 箇条書きでOK</span></h2>
            <textarea class="input" data-box="memo" style="min-height:170px"></textarea>
            <div class="row" style="margin-top:8px"><button class="btn sm" data-hq="memo-ex">例文を入れる</button><button class="btn sm" data-hq="memo-save">メモを保存</button><span class="small muted right" data-box="saved"></span></div>
            <div class="chips" style="margin-top:12px"><button class="chip on" data-hq="tone" data-v="std">面談記録（標準）</button><button class="chip" data-hq="tone" data-v="short">短く</button><button class="chip" data-hq="tone" data-v="fb">本人へのフィードバック文</button></div>
            <button class="btn ai" data-hq="gen" style="width:100%;justify-content:center;margin-top:10px">★ AIで面談記録を要約・目標案を作成</button></div>
        </div>
        <div class="card mt">${KD.ai.box('AIの面談記録・次期目標案')}${aiActions('<button class="btn sm primary" data-hq="save">評価記録として保存</button>')}</div>`);
      const box = (n) => KD.$(`[data-box="${n}"]`, w);
      const evOf = (sid) => { const all = KD.db.get('hq_evals'); if (!all[sid]) { all[sid] = evDefault(KD.staffById(sid)); KD.db.set('hq_evals', all); } return all[sid]; };
      const saveEv = () => KD.db.set('hq_evals', KD.db.get('hq_evals'));
      const drawSel = () => { KD.$('[data-f="sid"]', w).innerHTML = KD.db.list('staff', (s) => s.facilityId === st.fid && s.role !== '施設長').map((s) => `<option value="${s.id}" ${s.id === st.sid ? 'selected' : ''}>${esc(s.name)}（${esc(s.role)}）</option>`).join(''); };
      const drawSheet = () => {
        const s = KD.staffById(st.sid);
        if (!s) { box('sheet').innerHTML = '<div class="empty">職員がいません</div>'; return; }
        const ev = evOf(st.sid);
        box('who').innerHTML = `<div class="row">${KD.avatar(s.name, 40)}<div><b>${esc(s.name)}</b><div class="small muted">${esc(s.role)}・${s.quals.map(esc).join('／')}・勤続${tenureLabel(s)}</div></div>${ev.savedAt ? `<span class="tag right">保存済 ${KD.md(ev.savedAt)}</span>` : ''}</div>`;
        const opt = (v) => [1, 2, 3, 4, 5].map((n) => `<option ${n === v ? 'selected' : ''}>${n}</option>`).join('');
        const sa = KD.avg(ev.self), ba = KD.avg(ev.boss);
        box('sheet').innerHTML = `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>評価項目</th><th class="num">自己</th><th class="num">上司</th><th>差</th></tr></thead><tbody>
          ${EV_ITEMS.map((it, i) => { const d = ev.boss[i] - ev.self[i]; return `<tr><td class="small"><b>${it}</b></td>
            <td class="num"><select class="input" data-ev="self" data-i="${i}" style="width:62px;padding:4px 6px">${opt(ev.self[i])}</select></td>
            <td class="num"><select class="input" data-ev="boss" data-i="${i}" style="width:62px;padding:4px 6px">${opt(ev.boss[i])}</select></td>
            <td>${d === 0 ? '<span class="muted small">—</span>' : `<span class="tag ${d > 0 ? 'blue' : 'warm'}">${d > 0 ? '上司が+' + d : '自己が+' + -d}</span>`}</td></tr>`; }).join('')}
          <tr><td><b>平均</b></td><td class="num"><b>${sa.toFixed(1)}</b></td><td class="num"><b>${ba.toFixed(1)}</b></td><td class="small muted nowrap">総合 ${ba >= 4 ? 'A' : ba >= 3.4 ? 'B+' : ba >= 2.8 ? 'B' : 'C'}</td></tr></tbody></table></div>
          <p class="small muted" style="margin:8px 0 0">5＝期待を大きく上回る／3＝期待どおり／1＝改善が必要。評価結果は処遇改善加算のキャリアパス要件Ⅲ（昇給の仕組み）に連動します。</p>`;
        box('memo').value = ev.memo;
        box('saved').textContent = '';
      };
      const build = () => {
        const s = KD.staffById(st.sid), ev = evOf(st.sid), name = s.name.split(' ')[0];
        const lines = ev.memo.split('\n').map((l) => l.replace(/^[\s・\-－*]+/, '').trim()).filter(Boolean);
        const neg = lines.filter((l) => /不安|負担|疲|難し|困|迷|痛|抜け|取りにく|続いて/.test(l));
        const pos = lines.filter((l) => !neg.includes(l) && /できた|よかった|感謝|評価が高|丁寧|早く|慣れ|頼られ|見直して|よい/.test(l));
        const support = (l) => (/痛/.test(l) ? '福祉用具・リフトの活用と腰痛予防研修を案内' : /抜け/.test(l) ? '申し送りチェック表による確認の仕組みを検討' : /不安|迷|難し/.test(l) ? 'OJT担当・研修でフォロー' : '業務量・シフトの調整を検討');
        const wish = lines.filter((l) => /したい|受けたい|挑戦|学びたい|希望/.test(l));
        const idx = EV_ITEMS.map((_, i) => i);
        const strong = idx.slice().sort((a, b) => ev.boss[b] - ev.boss[a] || ev.self[b] - ev.self[a]).slice(0, 2);
        const weak = idx.slice().sort((a, b) => ev.boss[a] - ev.boss[b] || ev.self[a] - ev.self[b]).slice(0, 2);
        const gaps = idx.filter((i) => Math.abs(ev.boss[i] - ev.self[i]) >= 1);
        const under = gaps.filter((i) => ev.boss[i] > ev.self[i]), over = gaps.filter((i) => ev.boss[i] < ev.self[i]);
        const nextQual = s.quals.includes('無資格') ? '介護職員初任者研修の修了' : s.quals.includes('初任者研修') ? '実務者研修の修了' : s.quals.includes('実務者研修') ? '介護福祉士国家試験の受験' : s.quals.includes('介護福祉士') && !s.quals.includes('喀痰吸引等研修') ? '喀痰吸引等研修（第3号）の修了またはユニットリーダー研修の受講' : '認知症介護実践リーダー研修の受講';
        const G1 = ['移乗介助（ノーリフティング）の手技チェックで全項目合格', '申し送りの抜けゼロを3か月継続（チェック表を活用）', 'ご家族への近況報告を担当利用者すべてに月1回', 'ユニット会議で業務改善の提案を半期に2件', '感染対策の手順を自ユニットで月1回確認', '新人1名のOJTを担当し、月1回の振り返りを実施', 'シフト変更の申出を前月20日までに行い、有給を計画的に取得'];
        const goal1 = `${EV_SHORT[weak[0]]}：${G1[weak[0]]}`;
        const goal2 = `資格・研修：${wish.length ? wish[0].replace(/。$/, '') + ' → ' : ''}${nextQual}`;
        const goal3 = `${EV_SHORT[strong[0]]}の強みを活かす：${strong[0] === 2 ? '接遇の良い場面を事例発表会で共有' : strong[0] === 5 ? 'OJT担当として教え方の手順書づくりに参加' : `ユニット内で${EV_SHORT[strong[0]]}のミニ勉強会を1回開催`}`;
        if (st.tone === 'short') {
          return `# ${s.name}さん 面談記録（要約）
- **要約**：${lines.slice(0, 3).join('。')}。
- **強み**：${strong.map((i) => EV_SHORT[i]).join('・')}（上司評価 ${strong.map((i) => ev.boss[i]).join('・')}）
- **課題**：${weak.map((i) => EV_SHORT[i]).join('・')}${neg.length ? '／' + neg[0] : ''}
- **次期目標**：${goal1}／${goal2}`;
        }
        if (st.tone === 'fb') {
          return `# ${name}さんへ　今期のふりかえり
${name}さん、半年間おつかれさまでした。面談で話してくれたことをまとめます。

## 特によかったこと
${strong.map((i) => `- **${EV_SHORT[i]}**：上司評価は${ev.boss[i]}。チームにとって大きな力です。`).join('\n')}${pos.length ? '\n' + pos.map((l) => `- ${l}。成長を感じています。`).join('\n') : ''}

## 一緒に取り組みたいこと
${weak.map((i) => `- **${EV_SHORT[i]}**：次の半年で一緒に伸ばしていきましょう。`).join('\n')}${neg.length ? '\n' + neg.map((l) => `- 「${l}」という話がありました。${support(l)}します。一人で抱えず相談してください。`).join('\n') : ''}

## 来期の目標（案）
- ${goal1}
- ${goal2}
- ${goal3}

${wish.length ? `「${wish[0]}」という希望、ぜひ応援します。研修費用は法人で負担できます。` : '挑戦してみたいことがあれば、いつでも声をかけてください。'}`;
        }
        return `# 面談記録：${s.name}さん（${fshort(s.facilityId)}・${s.role}）
面談日：${KD.jdate(KD.today)}／面談者：${fac(s.facilityId).manager}（施設長）／評価期間：${fyOf()}年度 下期

## 面談の要約
${lines.map((l) => '- ' + l).join('\n')}

## 評価のまとめ
- 自己評価 平均 **${KD.avg(ev.self).toFixed(1)}**／上司評価 平均 **${KD.avg(ev.boss).toFixed(1)}**
${under.length ? `- 自己評価が控えめな項目：${under.map((i) => EV_SHORT[i]).join('・')} → できていることを言葉で伝える\n` : ''}${over.length ? `- 認識に差がある項目：${over.map((i) => EV_SHORT[i]).join('・')} → 具体的な場面をもとにすり合わせ\n` : ''}${!gaps.length ? '- 自己評価と上司評価はおおむね一致\n' : ''}
## 強み
${strong.map((i) => `- **${EV_SHORT[i]}**（上司評価 ${ev.boss[i]}・自己評価 ${ev.self[i]}）`).join('\n')}${pos.length ? '\n' + pos.map((l) => `- 面談で確認できた良い変化：${l}`).join('\n') : ''}

## 課題
${weak.map((i) => `- **${EV_SHORT[i]}**（上司評価 ${ev.boss[i]}）`).join('\n')}${neg.length ? '\n' + neg.map((l) => `- 本人の声：「${l}」→ ${support(l)}`).join('\n') : ''}

## 次期目標案
- ${goal1}
- ${goal2}
- ${goal3}

## 次回までのフォロー
- ${KD.md(KD.addDays(KD.today, 30))}ごろに10分程度の中間面談${neg.some((l) => /痛/.test(l)) ? '\n- 腰痛について、福祉用具・リフトの使用状況を確認し、産業医への相談を案内' : ''}${neg.some((l) => /取りにく|両立/.test(l)) ? '\n- 有給・シフト希望の出し方を一緒に確認' : ''}`;
      };
      const resetAi = () => { KD.$('.ai-out', w).innerHTML = AI_EMPTY; box('ai-actions').style.display = 'none'; st.text = ''; };
      KD.on(w, 'change', '[data-f]', (e, el) => {
        if (el.dataset.f === 'fid') { st.fid = el.value; st.sid = firstOf(st.fid); drawSel(); } else st.sid = el.value;
        drawSheet(); resetAi();
      });
      KD.on(w, 'change', '[data-ev]', (e, el) => { const ev = evOf(st.sid); ev[el.dataset.ev][+el.dataset.i] = +el.value; ev.memo = box('memo').value; saveEv(); drawSheet(); });
      KD.on(w, 'click', '[data-hq]', async (e, el) => {
        const a = el.dataset.hq;
        if (!st.sid) return;
        const ev = evOf(st.sid);
        if (a === 'memo-ex') { const d = evDefault(KD.staffById(st.sid), String(Date.now())); box('memo').value = d.memo; ev.memo = d.memo; saveEv(); }
        if (a === 'memo-save') { ev.memo = box('memo').value; saveEv(); box('saved').textContent = '保存しました'; KD.toast('保存しました'); }
        if (a === 'tone') { st.tone = el.dataset.v; KD.$$('[data-hq="tone"]', w).forEach((c) => c.classList.toggle('on', c === el)); }
        if (a === 'gen') {
          ev.memo = box('memo').value; saveEv();
          if (!ev.memo.trim()) { KD.toast('面談メモを入力してください'); return; }
          st.text = build(); box('ai-actions').style.display = 'none';
          await KD.ai.write(KD.$('.ai-out', w), st.text, { thinkLabel: 'AIが評価シートと面談メモを読み込んでいます' });
          const aa = box('ai-actions'); if (aa) aa.style.display = '';
        }
        if (a === 'ai-copy') copyText(st.text);
        if (a === 'ai-print') window.print();
        if (a === 'save') { ev.summary = st.text; ev.savedAt = KD.ymd(KD.today); saveEv(); KD.toast('評価記録として保存しました'); drawSheet(); }
      });
      drawSel(); drawSheet();
    },
  });
})();
