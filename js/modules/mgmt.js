/* ④ 経営（法人本部）前半：複数施設の一括監理と経理
 * 法人全体の画面なので、上部の「表示中の施設」には基本的に左右されず 3施設を並べて比較する。
 */
(function () {
  const AREA = 'mgmt', G1 = '複数施設の一括監理', G2 = '経理';

  /* ---------- 小道具 ---------- */
  const facs = () => KD.db.list('facilities');
  const fac = (id) => KD.db.find('facilities', id);
  const short = (f) => (f ? f.name.replace(/^\S+\s/, '') : '法人本部');
  const M = (fid) => KD.monthly(fid);
  const sales = (m) => m.revenue + m.fee;
  const cost = (m) => m.labor + m.food + m.util + m.other;
  const net = (m) => sales(m) - cost(m);
  const lrate = (m) => (m.labor / sales(m)) * 100;
  const users = (f, m) => Math.round((f.capacity * m.occupancy) / 100);
  const emptyBeds = (f, m) => f.capacity - users(f, m);
  const ymOf = (x) => `${x.y}-${String(x.m).padStart(2, '0')}`;
  const ymLabel = (ym) => { const [y, m] = ym.split('-'); return `${+y}年${+m}月`; };
  const incMonths = () => KD.lastMonths(6).map(ymOf);
  const incOf = (fid, ym, accOnly) => KD.db.list('incidents', (i) => i.facilityId === fid && i.date.startsWith(ym) && (!accOnly || i.level.startsWith('事故'))).length;
  const sg = (v, d = 1) => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(d);
  const manS = (v) => (v < 0 ? '▲' : '') + KD.man(Math.abs(v));
  const man1 = (v) => Math.round(v / 10000).toLocaleString('ja-JP'); // 万円（整数）
  const LABOR_LINE = 65; // 人件費率の目安（%）
  const YEN_PER_UNIT = 10.2; // 1単位あたり（地域区分を考慮した概算）
  const isGH = (f) => f.type.includes('認知症');
  const occTarget = (f) => (isGH(f) ? 98 : 95);
  const SEV = { 3: ['重要', 'rose'], 2: ['注意', 'warm'], 1: ['参考', 'blue'], 0: ['好機', ''] };
  const setFac = (fid) => { localStorage.setItem('kd-fac', fid); const s = document.getElementById('facSel'); if (s) s.value = fid; };
  const copyText = (t) => { try { navigator.clipboard.writeText(t); KD.toast('コピーしました'); } catch { KD.toast('コピーできませんでした'); } };
  const plain = (el) => (el ? el.innerText || el.textContent || '' : '');
  const kpiCls = (html, cls) => html.replace('class="kpi"', `class="kpi ${cls}"`);

  /* モジュール専用の小さなスタイル */
  if (typeof document !== 'undefined' && document.head && !document.getElementById('mgmt-css')) {
    const st = document.createElement('style'); st.id = 'mgmt-css';
    st.textContent = `
.mg-fac-h{display:flex;align-items:center;gap:8px;border-left:5px solid var(--c);padding-left:10px;margin-bottom:6px}
.mg-fac-h h3{margin:0;font-size:15px}
.mg-row{display:grid;grid-template-columns:1fr auto 74px;gap:8px;align-items:baseline;padding:6px 6px;border-bottom:1px dashed var(--line);text-decoration:none;color:var(--ink);font-size:13.5px;border-radius:6px}
.mg-row:hover{background:var(--green-mist)}
.mg-row b{font-feature-settings:"tnum"}
.mg-row .d{font-size:11.5px;color:var(--muted);text-align:right;white-space:nowrap}
.mg-row.bad{background:var(--rose-soft)}
.mg-row.bad b,.mg-row.bad .d{color:var(--rose)}
.kpi.bad .value{color:var(--rose)} .kpi.good .value{color:var(--green)}
.tbl td .neg,.neg{color:var(--rose);font-weight:700}
.pos{color:var(--green-deep)}
.mg-mx td.c{text-align:center;cursor:pointer;white-space:nowrap}
.mg-mx td.c:hover{outline:2px solid #bfe2d1}
.mg-al{border:1px solid var(--line);border-left:5px solid var(--c);border-radius:12px;padding:14px 16px;background:#fff}
.mg-al.done{opacity:.55}
.mg-rule{font-size:12px;color:var(--muted);background:var(--green-mist);border-radius:8px;padding:6px 10px;margin-top:6px}
.receipt{background:#fff;border:1px solid #d9dfdb;border-radius:4px;font-family:"Courier New",monospace;font-size:12.5px;padding:16px 18px;max-width:290px;margin:0 auto;box-shadow:0 6px 18px rgba(0,0,0,.08);position:relative;overflow:hidden;line-height:1.6}
.receipt .shop{text-align:center;font-weight:800;font-size:14px;border-bottom:1px dashed #aaa;padding-bottom:6px;margin-bottom:6px}
.receipt .ln{display:flex;justify-content:space-between;gap:8px}
.receipt .tot{border-top:1px dashed #aaa;margin-top:6px;padding-top:6px;font-weight:800;font-size:14px}
.receipt img{width:100%;display:block;border-radius:4px}
.receipt.scan::after{content:"";position:absolute;left:0;right:0;height:36px;background:linear-gradient(180deg,rgba(232,135,90,0),rgba(232,135,90,.35),rgba(232,135,90,0));animation:mgscan 1.1s linear infinite}
@keyframes mgscan{from{top:-40px}to{top:100%}}
.mg-pick{border:1px solid var(--line);background:#fff;border-radius:10px;padding:8px 10px;cursor:pointer;text-align:left;font-size:12.5px;width:100%;display:block}
.mg-pick+.mg-pick{margin-top:8px}
.grid .mg-pick+.mg-pick{margin-top:0}
.mg-pick.on{border-color:var(--green);background:var(--green-mist);box-shadow:inset 0 0 0 1px var(--green)}
.mg-csv{font-family:"Courier New",monospace;font-size:12px;background:#f7f8f7;border:1px solid var(--line);border-radius:8px;padding:10px;overflow-x:auto;white-space:pre;max-height:220px}
.mg-prog{height:8px;border-radius:99px;background:#eef1ef;overflow:hidden}.mg-prog i{display:block;height:100%;width:0;background:var(--warm);transition:width .2s}
@media print{.mg-report .ai-box{border:0;background:none;padding:0}.mg-report .ai-head{display:none}.card{box-shadow:none}}
`;
    document.head.appendChild(st);
  }

  /* =====================================================================
   * 異常値の自動検知（ダッシュボード・アラート・月次レポートで共通利用）
   * ===================================================================== */
  const RULES = {
    occ: '当月の稼働率が前3か月平均より2pt以上低い（4pt以上は「重要」）',
    ot: '1人あたり残業時間が前3か月平均の1.3倍以上かつ+3時間以上（1.6倍以上は「重要」）',
    inc: 'ヒヤリ・事故の件数が前3か月平均の1.3倍以上かつ+2件以上（1.5倍以上は「重要」）',
    wait: '待機者数が前3か月平均より20%以上減少',
    fill: '職員充足率（人員配置基準に対する配置）が100%を下回る',
    resign: '直近3か月の離職者が2名以上',
    labor: `人件費率が目安の${LABOR_LINE}%を超過`,
    dis: '直近3か月の退所者が入所者を3名以上上回る',
    full: '稼働率98%以上かつ待機者5名以上（増収・法人内連携の機会）',
  };
  const RULE_NAME = { occ: '稼働率低下', ot: '残業急増', inc: '事故件数増', wait: '待機者減少', fill: '職員充足率の低下', resign: '離職', labor: '人件費率', dis: '退所超過', full: '満床・待機者' };

  /** 施設の状況をまとめる（idx: 月次データの位置。省略時は最新） */
  function ctxOf(f, idx) {
    const all = M(f.id), n = idx == null ? all.length - 1 : idx;
    const a = all.slice(0, n + 1), L = a[n], Pv = a[n - 1] || L, P = a.slice(Math.max(0, n - 3), n);
    const base = (k) => KD.avg(P.map((x) => x[k]));
    const ims = incMonths();
    const ymList = a.slice(Math.max(0, n - 3), n + 1).map((x) => x.ym);
    const incOk = ymList.length === 4 && ymList.every((ym) => ims.includes(ym));
    const incCur = ims.includes(L.ym) ? incOf(f.id, L.ym) : null;
    const incBase = incOk ? KD.avg(ymList.slice(0, 3).map((ym) => incOf(f.id, ym))) : null;
    const last2 = ymList.slice(-2);
    const recentInc = KD.db.list('incidents', (i) => i.facilityId === f.id && last2.some((ym) => i.date.startsWith(ym)));
    const night = recentInc.filter((i) => { const h = +i.time.slice(0, 2); return h >= 22 || h < 6; }).length;
    const falls = recentInc.filter((i) => i.type === '転倒' || i.type === '転落').length;
    const s3 = (k) => KD.sum(a.slice(-3).map((x) => x[k]));
    return {
      f, a, n, L, Pv, incCur, incBase, incPrev: ims.includes(Pv.ym) ? incOf(f.id, Pv.ym) : null,
      accCur: ims.includes(L.ym) ? incOf(f.id, L.ym, true) : null,
      recentInc: recentInc.length, night, falls, adm3: s3('admissions'), dis3: s3('discharges'), resign3: s3('resign'),
      occB: base('occupancy'), otB: base('overtime'), waitB: base('waiting'), fillB: base('staffFill'),
      perUserSales: sales(L) / Math.max(1, users(f, L)),
    };
  }

  function detect(idx) {
    const out = [];
    facs().forEach((f) => {
      const c = ctxOf(f, idx); if (c.n < 3) return;
      const { L } = c;
      const add = (key, sev, metric) => out.push({ id: `${f.id}:${key}:${L.ym}`, key, sev, metric, f, c, title: RULE_NAME[key], rule: RULES[key] });
      const od = L.occupancy - c.occB;
      if (od <= -2) add('occ', od <= -4 ? 3 : 2, `稼働率 ${KD.pct(L.occupancy)}（前3か月平均 ${KD.pct(c.occB)}、${sg(od)}pt）`);
      const otR = L.overtime / Math.max(0.1, c.otB);
      if (otR >= 1.3 && L.overtime - c.otB >= 3) add('ot', otR >= 1.6 ? 3 : 2, `1人あたり残業 ${L.overtime}時間（前3か月平均 ${c.otB.toFixed(1)}時間、${Math.round((otR - 1) * 100)}%増）`);
      if (c.incCur != null && c.incBase != null) {
        const r = c.incCur / Math.max(0.5, c.incBase);
        if (r >= 1.3 && c.incCur - c.incBase >= 2) add('inc', r >= 1.5 ? 3 : 2, `ヒヤリ・事故 ${c.incCur}件（前3か月平均 ${c.incBase.toFixed(1)}件）うち事故 ${c.accCur}件`);
      }
      if (c.waitB > 0 && L.waiting <= c.waitB * 0.8 && c.waitB - L.waiting >= 1.5) add('wait', L.waiting <= c.waitB * 0.6 ? 2 : 1, `待機者 ${L.waiting}名（前3か月平均 ${c.waitB.toFixed(1)}名）`);
      if (L.staffFill < 100) add('fill', L.staffFill < 98 ? 3 : 2, `職員充足率 ${L.staffFill}%（前3か月平均 ${c.fillB.toFixed(0)}%）`);
      if (c.resign3 >= 2) add('resign', c.resign3 >= 3 ? 3 : 2, `直近3か月の離職 ${c.resign3}名`);
      if (lrate(L) > LABOR_LINE) add('labor', lrate(L) > LABOR_LINE + 3 ? 2 : 1, `人件費率 ${KD.pct(lrate(L))}（目安 ${LABOR_LINE}%）`);
      if (c.dis3 - c.adm3 >= 3) add('dis', 2, `直近3か月 入所 ${c.adm3}名／退所 ${c.dis3}名`);
      if (L.occupancy >= 98 && L.waiting >= 5) add('full', 0, `稼働率 ${KD.pct(L.occupancy)}・待機者 ${L.waiting}名`);
    });
    return out.sort((x, y) => y.sev - x.sev || (x.f.id < y.f.id ? -1 : 1));
  }

  /** 要因の推測と推奨アクション（関連データを突き合わせて文章化） */
  function causeText(al) {
    const { c, f, key } = al, L = c.L, nm = short(f);
    const lines = [];
    const fact = [];
    if (c.incCur != null && c.incBase != null) fact.push(`ヒヤリ・事故 ${c.incCur}件（前3か月平均 ${c.incBase.toFixed(1)}件）`);
    fact.push(`残業 ${L.overtime}h/人（平均 ${c.otB.toFixed(1)}h）`, `職員充足率 ${L.staffFill}%（平均 ${c.fillB.toFixed(0)}%）`, `稼働率 ${KD.pct(L.occupancy)}（平均 ${KD.pct(c.occB)}）`, `入所 ${c.adm3}名／退所 ${c.dis3}名（直近3か月）`, `待機者 ${L.waiting}名`);
    lines.push(`# 突き合わせたデータ（${nm}・${ymLabel(L.ym)}）`);
    lines.push(fact.map((x) => '- ' + x).join('\n'));
    lines.push('# 要因の推測');
    const loss = Math.max(0, ((c.occB - L.occupancy) / 100) * f.capacity) * c.perUserSales;
    if (key === 'ot' || key === 'inc' || key === 'fill' || key === 'resign') {
      const drop = L.staffFill < c.fillB - 1;
      lines.push(`**人手不足が、残業と事故の両方を押し上げている可能性が高い**と見ています。${drop ? `職員充足率が${(c.fillB - L.staffFill).toFixed(0)}pt下がった時期と、` : ''}残業の増加（前3か月平均比 ${Math.round((L.overtime / Math.max(0.1, c.otB) - 1) * 100)}%増）・ヒヤリ・事故の増加が同じ月に重なっています。`);
      if (c.recentInc) lines.push(`- 直近2か月のヒヤリ・事故 ${c.recentInc}件のうち、**夜間帯（22〜6時）が${c.night}件（${Math.round((c.night / c.recentInc) * 100)}%）**、転倒・転落が${c.falls}件。夜勤の人数が薄い時間に集中しています。`);
      if (c.resign3) lines.push(`- 直近3か月で${c.resign3}名の離職。欠員を残業と夜勤の連続でカバーしている形です。`);
      lines.push(`- 平均介護度 ${L.avgCare} と重度の方が多く、移乗・排せつ介助の負担も重なっています。`);
      lines.push('# 推奨アクション');
      lines.push('- 今月中：夜勤帯の見守りセンサーの通知設定を見直し、転倒リスクの高い方の居室配置を変更');
      lines.push('- 2週間以内：法人内の他施設からの応援勤務と、派遣・スポット人材の一時活用');
      lines.push('- 次回の施設長会議：採用計画（夜勤専従の募集）と、残業の多い職員の面談結果を報告');
    } else if (key === 'occ' || key === 'dis' || key === 'wait') {
      lines.push(`**退所の増加に、新規入居の受け入れが追いついていない**ことが主因と見ています。直近3か月の退所${c.dis3}名に対し入所${c.adm3}名で、待機者も${L.waiting}名と少なく、空いた部屋をすぐ埋められていません。`);
      lines.push(`- 空床 ${emptyBeds(f, L)}床。前3か月平均の稼働率に戻せれば、**月あたり約${man1(loss)}万円**の増収です。`);
      lines.push('- 退所理由（入院・看取り・他施設への移行）と、入居相談の件数・経路（居宅ケアマネ・病院の相談員・紹介会社）の推移を確認すると、原因が絞り込めます。');
      lines.push('# 推奨アクション');
      lines.push('- 今週：病院の地域連携室・居宅介護支援事業所へ空室情報を案内（空室数と入居可能日を明記）');
      lines.push('- 2週間以内：見学・体験入居の枠を増やし、相談から入居までの日数を短縮');
      lines.push('- 法人内連携：満床の施設の待機者で、身体介護の必要が高まった方へご案内');
    } else if (key === 'full') {
      lines.push(`満床が続き、待機者${L.waiting}名を抱えています。**機会損失を減らす余地**があります。`);
      lines.push('# 推奨アクション');
      lines.push('- 待機者の状態を確認し、医療的ケア・身体介護が必要になった方は法人内の他施設へご案内');
      lines.push('- 退所予定の早期把握（入院の長期化など）で、空床期間をゼロに近づける');
      lines.push('- 中期：ユニット増設・小規模多機能の併設を事業計画で検討');
    } else {
      lines.push(`人件費率が目安を超えています。${L.overtime > c.otB * 1.2 ? '残業代の増加' : '稼働率の低下で売上が減ったこと'}が主な押し上げ要因です。`);
      lines.push('# 推奨アクション');
      lines.push('- 残業の内訳（記録・申し送り・会議）を確認し、記録のタップ入力・音声入力で事務時間を削減');
      lines.push('- 稼働率の回復策とあわせて、シフト（早番・遅番の重なり）を見直し');
    }
    lines.push('※ AIの推測です。最終判断は施設長・本部で確認してください。');
    return lines.join('\n');
  }

  /* =====================================================================
   * 1. 法人ダッシュボード ★
   * ===================================================================== */
  KD.page({
    id: 'mgmt/dashboard', area: AREA, group: G1, nav: '法人ダッシュボード', title: '法人ダッシュボード', ai: true,
    desc: '3施設の稼働・人・安全・お金を1画面で比較します。悪い値は色で示し、気になる動きはAIがひとことで説明します。カードの行を押すと詳しい画面へ移ります。',
    render(root) {
      const p = this, F = facs();
      const C = F.map((f) => ctxOf(f));
      const capAll = KD.sum(F.map((f) => f.capacity));
      const uCur = KD.sum(C.map((c) => users(c.f, c.L))), uPrev = KD.sum(C.map((c) => users(c.f, c.Pv)));
      const occ = (uCur / capAll) * 100, occP = (uPrev / capAll) * 100;
      const empty = capAll - uCur;
      const wait = KD.sum(C.map((c) => c.L.waiting)), waitP = KD.sum(C.map((c) => c.Pv.waiting));
      const care = KD.sum(C.map((c) => c.L.avgCare * users(c.f, c.L))) / uCur;
      const fill = KD.avg(C.map((c) => c.L.staffFill));
      const inc = KD.sum(C.map((c) => c.incCur || 0)), incP = KD.sum(C.map((c) => c.incPrev || 0)), acc = KD.sum(C.map((c) => c.accCur || 0));
      const nt = KD.sum(C.map((c) => net(c.L))), ntP = KD.sum(C.map((c) => net(c.Pv)));
      const alerts = detect();
      const ym = C[0].L.ym;

      const row = (label, val, d, bad, href) => `<a class="mg-row ${bad ? 'bad' : ''}" href="${href}"><span>${label}</span><b>${val}</b><span class="d">${d}</span></a>`;
      const card = (c) => {
        const { f, L, Pv } = c;
        const myAl = alerts.filter((a) => a.f.id === f.id && a.sev > 0);
        const od = L.occupancy - Pv.occupancy, otR = L.overtime / Math.max(0.1, c.otB);
        const incUp = c.incCur != null && c.incBase != null && c.incCur - c.incBase >= 2;
        return `<div class="card">
          <div class="mg-fac-h" style="--c:${f.color}"><div><h3>${KD.esc(f.name)}</h3><div class="small muted">${KD.esc(f.type)}・定員${f.capacity}名${f.shortStay ? `（短期${f.shortStay}床）` : ''}</div></div>
            <span class="right">${myAl.length ? `<span class="tag rose">アラート ${myAl.length}</span>` : '<span class="tag">安定</span>'}</span></div>
          ${row('稼働率', KD.pct(L.occupancy), '前月' + sg(od) + 'pt', L.occupancy < occTarget(f) || od <= -2, `#/mgmt/alerts?f=${f.id}`)}
          ${row('空床', emptyBeds(f, L) + '床', `入${L.admissions}・退${L.discharges}`, emptyBeds(f, L) >= 4, `#/mgmt/alerts?f=${f.id}`)}
          ${row('待機者', L.waiting + '名', '前月' + sg(L.waiting - Pv.waiting, 0), L.waiting <= c.waitB * 0.8 && c.waitB - L.waiting >= 1.5, `#/mgmt/alerts?f=${f.id}`)}
          ${row('平均介護度', L.avgCare.toFixed(2), '前月' + sg(L.avgCare - Pv.avgCare, 2), false, '#/mgmt/kasan')}
          ${row('職員充足率', L.staffFill + '%', '前月' + sg(L.staffFill - Pv.staffFill, 0), L.staffFill < 100, `#/mgmt/alerts?f=${f.id}`)}
          ${row('残業（1人/月）', L.overtime + 'h', '前月' + sg(L.overtime - Pv.overtime), otR >= 1.3, `#/mgmt/alerts?f=${f.id}`)}
          ${row('今月のヒヤリ・事故', (c.incCur ?? '—') + '件', `事故${c.accCur ?? '—'}件`, incUp, `#/mgmt/alerts?f=${f.id}`)}
          ${row('収支差額', manS(net(L)), '前月' + sg((net(L) - net(Pv)) / 10000, 0) + '万', net(L) < 0 || net(L) < net(Pv) * 0.85, `#/mgmt/pl?f=${f.id}`)}
          ${row('人件費率', KD.pct(lrate(L)), `目安${LABOR_LINE}%`, lrate(L) > LABOR_LINE, `#/mgmt/pl?f=${f.id}`)}
          <div class="row" style="margin-top:10px">
            <a class="btn sm" href="#/mgmt/pl?f=${f.id}">収支</a><a class="btn sm" href="#/mgmt/alerts?f=${f.id}">アラート</a><a class="btn sm" href="#/mgmt/kasan">加算</a>
            <button class="btn sm right" data-go-fac="${f.id}" title="上部の「表示中の施設」をこの施設に切り替えます">表示中にする</button>
          </div>
        </div>`;
      };

      root.innerHTML = KD.pageHead(p, `<span class="tag gray">${ymLabel(ym)}（月次締め前の速報値を含む）</span><a class="btn" href="#/mgmt/report">月次レポートを作る</a>`) + `
        <div class="grid g4">
          ${kpiCls(KD.kpi('法人の稼働率', occ.toFixed(1), '%', `前月 ${sg(occ - occP)}pt／定員${capAll}名`), occ - occP <= -1 ? 'bad' : '')}
          ${kpiCls(KD.kpi('空床', empty, '床', '3施設合計'), empty >= 6 ? 'bad' : '')}
          ${KD.kpi('待機者', wait, '名', `前月 ${sg(wait - waitP, 0)}名`)}
          ${KD.kpi('平均介護度', care.toFixed(2), '', '入居者数で加重平均')}
          ${kpiCls(KD.kpi('職員充足率（平均）', fill.toFixed(0), '%', `100%未満：${C.filter((c) => c.L.staffFill < 100).map((c) => short(c.f)).join('・') || 'なし'}`), C.some((c) => c.L.staffFill < 100) ? 'bad' : '')}
          ${kpiCls(KD.kpi('今月のヒヤリ・事故', inc, '件', `うち事故 ${acc}件／前月 ${incP}件`), inc > incP ? 'bad' : '')}
          ${kpiCls(KD.kpi('収支差額（今月）', man1(nt), '万円', `前月 ${sg((nt - ntP) / 10000, 0)}万円`), nt < ntP ? 'bad' : 'good')}
          ${KD.kpi('要対応アラート', alerts.filter((a) => a.sev >= 2).length, '件', '<a href="#/mgmt/alerts">一覧を見る →</a>')}
        </div>
        <div class="grid g-side mt">
          <div class="stack">
            <div class="grid g3">${C.map(card).join('')}</div>
            <div class="card">
              <h2>稼働率の推移（12か月・施設別）</h2>
              <div id="mgOcc"></div>
              <p class="small muted" style="margin:6px 0 0">薄い帯は目標ライン（95〜100%）。点にマウスを重ねると数値が出ます。</p>
            </div>
          </div>
          <div class="stack">
            <div>${KD.ai.box('AIのひとこと（今月の要点）')}
              <div class="row no-print" style="margin-top:8px"><button class="btn sm" data-act="again">言い直す</button><button class="btn sm" data-act="short">もっと短く</button><button class="btn sm" data-act="copy">コピー</button></div></div>
            <div class="card">
              <h2>要対応アラート</h2>
              ${alerts.filter((a) => a.sev >= 2).slice(0, 5).map((a) => `<a class="mg-row" href="#/mgmt/alerts?f=${a.f.id}" style="grid-template-columns:auto 1fr"><span class="tag ${SEV[a.sev][1]}">${SEV[a.sev][0]}</span><span>${KD.esc(short(a.f))}：${a.title}<br><span class="small muted">${a.metric}</span></span></a>`).join('') || '<div class="empty">アラートはありません</div>'}
            </div>
          </div>
        </div>`;

      KD.chart.line(KD.$('#mgOcc', root), {
        labels: C[0].a.map((m) => m.label),
        series: C.map((c) => ({ name: short(c.f), data: c.a.map((m) => m.occupancy), color: c.f.color })),
        yMin: 80, yMax: 100, unit: '%', bands: [{ from: 95, to: 100 }],
      });

      const out = KD.$('.ai-out', root);
      const summary = (mode) => {
        const byDrop = [...C].sort((x, y) => (x.L.occupancy - x.occB) - (y.L.occupancy - y.occB))[0];
        const byOt = [...C].sort((x, y) => y.L.overtime / y.otB - x.L.overtime / x.otB)[0];
        const byFull = [...C].sort((x, y) => y.L.occupancy - x.L.occupancy)[0];
        const pts = [];
        if (byDrop.L.occupancy - byDrop.occB <= -1.5) {
          const f = byDrop.f, start = byDrop.a[byDrop.n - 3];
          const loss = ((byDrop.occB - byDrop.L.occupancy) / 100) * f.capacity * byDrop.perUserSales;
          pts.push(mode === 'short'
            ? `**${short(f)}の稼働率が${KD.pct(byDrop.L.occupancy)}に低下**（3か月前${KD.pct(start.occupancy)}）。空床${emptyBeds(f, byDrop.L)}床、月約${man1(loss)}万円の減収。`
            : `**${short(f)}の稼働率が3か月続けて下がり、${KD.pct(byDrop.L.occupancy)}**（3か月前は${KD.pct(start.occupancy)}）。空床は${emptyBeds(f, byDrop.L)}床で、前3か月平均に比べ**月あたり約${man1(loss)}万円の減収**です。直近3か月は退所${byDrop.dis3}名に対し入所${byDrop.adm3}名と、受け入れが追いついていません。`);
        }
        if (byOt.L.overtime / byOt.otB >= 1.3) {
          const f = byOt.f;
          pts.push(mode === 'short'
            ? `**${short(f)}は残業${byOt.L.overtime}h・ヒヤリ事故${byOt.incCur}件と同時に増加**。人手不足のサイン。`
            : `**${short(f)}は残業が1人あたり月${byOt.L.overtime}時間**（前3か月平均${byOt.otB.toFixed(1)}時間）に急増し、同じ月に**ヒヤリ・事故も${byOt.incCur}件**（平均${(byOt.incBase || 0).toFixed(1)}件）。職員充足率は${byOt.L.staffFill}%で、夜間帯の事故が直近2か月で${byOt.night}件。**人手不足が事故増につながっている可能性**があります。`);
        }
        if (byFull.L.occupancy >= 98) {
          const f = byFull.f;
          pts.push(mode === 'short'
            ? `**${short(f)}は満床（${KD.pct(byFull.L.occupancy)}）・待機${byFull.L.waiting}名**。法人内の空床へのご案内を。`
            : `**${short(f)}は稼働率${KD.pct(byFull.L.occupancy)}で満床が続き、待機者${byFull.L.waiting}名**。身体介護が必要になった待機者を${short(byDrop.f)}へご案内すれば、法人全体の空床を埋められます。`);
        }
        const head = mode === 'short' ? `# ${ymLabel(ym)}の要点` : `# ${ymLabel(ym)}の要点（3施設・アラート${alerts.filter((a) => a.sev >= 2).length}件から）`;
        const tail = mode === 'short' ? '' : `\n法人全体の収支差額は**${man1(nt)}万円**（前月${sg((nt - ntP) / 10000, 0)}万円）。上の2施設への手当てを、次回の施設長会議で決めることをおすすめします。`;
        return `${head}\n${pts.map((x, i) => `- ${i + 1}. ${x}`).join('\n')}${tail}`;
      };
      KD.ai.write(out, summary('std'), { thinkLabel: 'AIが3施設の月次データを読み込んでいます' });
      KD.on(root, 'click', '[data-act]', (e, el) => {
        const a = el.dataset.act;
        if (a === 'again') KD.ai.write(out, summary('std'));
        if (a === 'short') KD.ai.write(out, summary('short'), { think: 500 });
        if (a === 'copy') copyText(plain(out));
      });
      KD.on(root, 'click', '[data-go-fac]', (e, el) => { setFac(el.dataset.goFac); KD.toast(`表示中の施設を「${short(fac(el.dataset.goFac))}」にしました`); });
    },
  });

  /* =====================================================================
   * 2. 収支の施設別比較
   * ===================================================================== */
  KD.page({
    id: 'mgmt/pl', area: AREA, group: G1, nav: '収支の施設別比較', title: '収支の施設別比較',
    desc: '介護報酬・利用料の売上と、人件費率・食材費・水道光熱費・収支差額を12か月で並べます。人件費率は目安ライン（65%）と比べて確認できます。',
    render(root, params) {
      const p = this, F = facs();
      let cur = params.f && fac(params.f) ? params.f : KD.facilityId();
      const draw = () => {
        const f = fac(cur), a = M(cur), L = a[a.length - 1], Pv = a[a.length - 2];
        const y12 = KD.sum(a.map(net)), u = users(f, L);
        const view = KD.$('#plView', root);
        view.innerHTML = `
          <div class="grid g4">
            ${KD.kpi('今月の売上', man1(sales(L)), '万円', `介護報酬 ${man1(L.revenue)}万／利用料 ${man1(L.fee)}万`)}
            ${KD.kpi('今月の収支差額', man1(net(L)), '万円', `前月 ${sg((net(L) - net(Pv)) / 10000, 0)}万円・差額率 ${KD.pct((net(L) / sales(L)) * 100)}`)}
            ${kpiCls(KD.kpi('人件費率', lrate(L).toFixed(1), '%', `目安 ${LABOR_LINE}%／前月 ${KD.pct(lrate(Pv))}`), lrate(L) > LABOR_LINE ? 'bad' : '')}
            ${KD.kpi('12か月の収支差額', man1(y12), '万円', `食材費 1人1日 ${KD.yen(L.food / Math.max(1, u) / 30.4)}`)}
          </div>
          <div class="grid g2 mt">
            <div class="card"><h2>売上の内訳（介護報酬・利用料）</h2><div id="plSales"></div></div>
            <div class="card"><h2>人件費率の推移 <span class="tag rose">目安 ${LABOR_LINE}%</span></h2><div id="plLabor"></div></div>
            <div class="card"><h2>収支差額の推移（万円）</h2><div id="plNet"></div><p class="small muted" style="margin:6px 0 0">赤い棒は前月より1割以上減った月。</p></div>
            <div class="card"><h2>食材費・水道光熱費（万円）</h2><div id="plCost"></div><p class="small muted" style="margin:6px 0 0">水道光熱費は冬（12〜2月）と夏（7・8月）に上がります。</p></div>
          </div>
          <div class="card mt"><h2>月別の明細（${KD.esc(f.name)}）</h2>
            ${KD.table(['月', '介護報酬', '利用料', '人件費', '人件費率', '食材費', '水道光熱費', 'その他経費', '収支差額', '稼働率'], a.map((m) => [m.label, man1(m.revenue), man1(m.fee), man1(m.labor), `<span class="${lrate(m) > LABOR_LINE ? 'neg' : ''}">${KD.pct(lrate(m))}</span>`, man1(m.food), man1(m.util), man1(m.other), `<span class="${net(m) < 0 ? 'neg' : ''}">${man1(net(m))}</span>`, KD.pct(m.occupancy)]).reverse(), { numCols: [1, 2, 3, 4, 5, 6, 7, 8, 9] })}
            <p class="small muted" style="margin:6px 0 0">単位：万円。人件費率＝人件費÷（介護報酬＋利用料）。</p>
          </div>`;
        const labels = a.map((m) => m.label);
        KD.chart.bar(KD.$('#plSales', view), { labels, stacked: true, unit: '円', series: [{ name: '介護報酬', data: a.map((m) => m.revenue), color: f.color }, { name: '利用料', data: a.map((m) => m.fee), color: '#b8892b' }] });
        KD.chart.line(KD.$('#plLabor', view), { labels, unit: '%', yMin: 50, yMax: 75, bands: [{ from: LABOR_LINE, to: 75, color: '#f9eeee' }], series: [{ name: '人件費率', data: a.map((m) => Math.round(lrate(m) * 10) / 10), color: f.color }, { name: `目安 ${LABOR_LINE}%`, data: a.map(() => LABOR_LINE), color: '#b5575a', dash: true }] });
        KD.chart.bar(KD.$('#plNet', view), { labels, unit: '万円', series: [{ name: '収支差額', data: a.map((m) => Math.max(0, Math.round(net(m) / 10000))), colors: a.map((m, i) => (i > 0 && net(m) < net(a[i - 1]) * 0.9 ? '#b5575a' : f.color)) }] });
        KD.chart.line(KD.$('#plCost', view), { labels, unit: '万円', series: [{ name: '食材費', data: a.map((m) => Math.round(m.food / 10000)), color: '#e8875a' }, { name: '水道光熱費', data: a.map((m) => Math.round(m.util / 10000)), color: '#2a6db2' }] });
        KD.$$('.tabs button', root).forEach((b) => b.classList.toggle('on', b.dataset.f === cur));
      };
      const C = F.map((f) => { const a = M(f.id); return { f, a, L: a[a.length - 1] }; });
      const tot = (fn) => KD.sum(C.map(fn));
      const cmpRows = [
        ['売上（今月）', (c) => man1(sales(c.L)) + '万', () => man1(tot((c) => sales(c.L))) + '万'],
        ['うち介護報酬', (c) => man1(c.L.revenue) + '万', () => man1(tot((c) => c.L.revenue)) + '万'],
        ['うち利用料', (c) => man1(c.L.fee) + '万', () => man1(tot((c) => c.L.fee)) + '万'],
        ['入居者1人あたり売上（月）', (c) => KD.yen(sales(c.L) / users(c.f, c.L)), () => KD.yen(tot((c) => sales(c.L)) / tot((c) => users(c.f, c.L)))],
        ['人件費率', (c) => `<span class="${lrate(c.L) > LABOR_LINE ? 'neg' : ''}">${KD.pct(lrate(c.L))}</span>`, () => KD.pct((tot((c) => c.L.labor) / tot((c) => sales(c.L))) * 100)],
        ['食材費（1人1日）', (c) => KD.yen(c.L.food / users(c.f, c.L) / 30.4), () => KD.yen(tot((c) => c.L.food) / tot((c) => users(c.f, c.L)) / 30.4)],
        ['水道光熱費（定員1人あたり）', (c) => KD.yen(c.L.util / c.f.capacity), () => KD.yen(tot((c) => c.L.util) / tot((c) => c.f.capacity))],
        ['収支差額（今月）', (c) => `<span class="${net(c.L) < 0 ? 'neg' : ''}">${man1(net(c.L))}万</span>`, () => man1(tot((c) => net(c.L))) + '万'],
        ['収支差額率', (c) => KD.pct((net(c.L) / sales(c.L)) * 100), () => KD.pct((tot((c) => net(c.L)) / tot((c) => sales(c.L))) * 100)],
        ['12か月の収支差額', (c) => man1(KD.sum(c.a.map(net))) + '万', () => man1(tot((c) => KD.sum(c.a.map(net)))) + '万'],
        ['直近3か月の差額（その前の3か月比）', (c) => { const d = KD.sum(c.a.slice(-3).map(net)) - KD.sum(c.a.slice(-6, -3).map(net)); return `<span class="${d < 0 ? 'neg' : 'pos'}">${d < 0 ? '↓' : '↑'} ${sg(d / 10000, 0)}万</span>`; }, () => '—'],
      ];
      root.innerHTML = KD.pageHead(p, '<button class="btn" data-act="print">印刷</button>') + `
        <div class="tabs">${F.map((f) => `<button data-f="${f.id}">${KD.esc(f.name)}</button>`).join('')}</div>
        <div id="plView"></div>
        <div class="card mt"><h2>全施設比較表（${ymLabel(C[0].L.ym)}）</h2>
          ${KD.table(['項目', ...F.map((f) => `<span style="color:${f.color}">●</span> ${KD.esc(short(f))}`), '法人合計'], cmpRows.map(([lb, fn, tf]) => [lb, ...C.map(fn), `<b>${tf()}</b>`]), { numCols: [1, 2, 3, 4] })}
          <p class="small muted" style="margin:6px 0 0">施設種別により報酬体系・利用料が異なるため、率（人件費率・差額率）と1人あたりの数字で比べるのがおすすめです。</p>
        </div>`;
      draw();
      KD.on(root, 'click', '.tabs button', (e, el) => { cur = el.dataset.f; draw(); });
      KD.on(root, 'click', '[data-act="print"]', () => window.print());
    },
  });

  /* =====================================================================
   * 3. 異常値アラート ★
   * ===================================================================== */
  KD.seed('mgmtAlertState', () => []);
  KD.page({
    id: 'mgmt/alerts', area: AREA, group: G1, nav: '異常値アラート', title: '異常値アラート', ai: true,
    desc: '月次データと事故報告から、稼働率低下・残業急増・事故増・待機者減少・離職などを自動で検知します。AIが関連データを突き合わせて要因を推測し、打ち手を提案します。',
    render(root, params) {
      const p = this, F = facs();
      let fsel = params.f && fac(params.f) ? params.f : 'all';
      let showDone = false;
      const stOf = (id) => KD.db.find('mgmtAlertState', id);
      const runCause = (card) => {
        const a = detect().find((x) => x.id === card.dataset.id); if (!a) return;
        const box = KD.$('.cause', card); box.style.display = '';
        KD.ai.write(KD.$('.ai-out', box), causeText(a), { thinkLabel: 'AIが残業・事故・人員・稼働のデータを突き合わせています' });
      };
      const draw = () => {
        const all = detect();
        const list = all.filter((a) => (fsel === 'all' || a.f.id === fsel) && (showDone || !stOf(a.id)));
        const cnt = (s) => all.filter((a) => a.sev === s && !stOf(a.id)).length;
        KD.$('#alKpi', root).innerHTML = `${kpiCls(KD.kpi('重要', cnt(3), '件', '今週中に対応'), cnt(3) ? 'bad' : '')}${KD.kpi('注意', cnt(2), '件', '今月中に確認')}${KD.kpi('参考・好機', cnt(1) + cnt(0), '件', '会議で共有')}${KD.kpi('対応済み', all.filter((a) => stOf(a.id)).length, '件', `<label><input type="checkbox" data-act="showdone" ${showDone ? 'checked' : ''}> 表示する</label>`)}`;
        KD.$$('.chip[data-f]', root).forEach((c) => c.classList.toggle('on', c.dataset.f === fsel));
        KD.$('#alList', root).innerHTML = list.length ? list.map((a) => {
          const st = stOf(a.id);
          return `<div class="mg-al ${st ? 'done' : ''}" style="--c:${a.sev === 3 ? 'var(--rose)' : a.sev === 2 ? 'var(--warm)' : a.sev === 1 ? 'var(--blue)' : 'var(--green)'}" data-id="${a.id}">
            <div class="row"><span class="tag ${SEV[a.sev][1]}">${SEV[a.sev][0]}</span><b>${KD.esc(a.f.name)}：${a.title}</b>${st ? `<span class="tag gray">${KD.esc(st.status)}</span>` : ''}
              <span class="right row"><button class="btn sm ai" data-act="cause">★ AIで要因を分析</button>${st ? '<button class="btn sm" data-act="undo">戻す</button>' : '<button class="btn sm" data-act="done">対応済みにする</button>'}</span></div>
            <div style="margin-top:6px;font-size:14px">${a.metric}</div>
            <div class="mg-rule">検知ルール：${a.rule}</div>
            <div class="cause" style="margin-top:10px;display:none">${KD.ai.box('AIの要因コメントと推奨アクション')}</div>
          </div>`;
        }).join('<div style="height:12px"></div>') : '<div class="card empty">条件に合うアラートはありません。</div>';
        const first = KD.$('.mg-al:not(.done)', root);
        if (first) runCause(first);
      };
      root.innerHTML = KD.pageHead(p, '<button class="btn" data-act="rules">検知ルールを見る</button>') + `
        <div class="grid g4" id="alKpi"></div>
        <div class="row mt"><div class="chips"><button class="chip" data-f="all">全施設</button>${F.map((f) => `<button class="chip" data-f="${f.id}">${KD.esc(short(f))}</button>`).join('')}</div>
          <span class="small muted right">比較の基準：当月 vs 前3か月の平均（月次データ・事故報告から毎月自動計算）</span></div>
        <div class="mt" id="alList"></div>`;
      draw();
      KD.on(root, 'click', '.chip[data-f]', (e, el) => { fsel = el.dataset.f; draw(); });
      KD.on(root, 'change', '[data-act="showdone"]', (e, el) => { showDone = el.checked; draw(); });
      KD.on(root, 'click', '[data-act]', (e, el) => {
        const act = el.dataset.act, card = el.closest('.mg-al');
        if (act === 'cause' && card) runCause(card);
        if (act === 'done' && card) { KD.db.add('mgmtAlertState', { id: card.dataset.id, status: '対応済み ' + KD.md(KD.today) }); KD.toast('対応済みにしました'); draw(); }
        if (act === 'undo' && card) { KD.db.remove('mgmtAlertState', card.dataset.id); draw(); }
        if (act === 'rules') KD.modal({ title: '異常値の検知ルール', body: KD.table(['項目', 'ルール'], Object.keys(RULES).map((k) => [RULE_NAME[k], RULES[k]])) + '<p class="small muted">しきい値は法人ごとに変更できます（デモでは固定）。</p>' });
      });
    },
  });

  /* =====================================================================
   * 4. 加算取得状況の一覧
   * ===================================================================== */
  // per: day=単位/日, month=単位/月（1人あたり）, rate=介護報酬に対する率の上乗せ（%）, once=入居時。fill=要件の充足度（%）
  const KASAN = {
    '特別養護老人ホーム': [
      { k: 'nichijo', name: '日常生活継続支援加算(I)', unit: 36, per: 'day', st: '取得', fill: 100, req: '新規入所者の要介護4・5が70%以上 等／介護福祉士が入所者6名に1名以上' },
      { k: 'kango', name: '看護体制加算(II)', unit: 8, per: 'day', st: '要件確認中', fill: 80, req: '常勤換算で看護職員を基準＋1名以上、24時間の連絡体制（(I)は算定中）', gap: '看護職員 常勤換算あと0.4名' },
      { k: 'yakin', name: '夜勤職員配置加算', unit: 22, per: 'day', st: '取得', fill: 100, req: '夜勤職員を基準より1名以上多く配置（見守り機器導入で0.9名等の緩和あり）' },
      { k: 'kinou', name: '個別機能訓練加算(II)', unit: 20, per: 'month', st: '未取得', fill: 85, req: '個別機能訓練加算(I)を算定し、LIFEへ計画書等を提出・フィードバックを活用', gap: 'LIFE提出項目の追加のみ' },
      { k: 'life', name: '科学的介護推進体制加算(II)', unit: 50, per: 'month', st: '取得', fill: 100, req: 'ADL・栄養・口腔・認知症・疾病等をLIFEに提出し活用' },
      { k: 'jokuso', name: '褥瘡マネジメント加算(I)', unit: 3, per: 'month', st: '要件確認中', fill: 70, req: '入所時と3か月ごとに褥瘡リスクを評価、ケア計画の作成とLIFE提出', gap: '3か月ごとの評価記録の様式整備' },
      { k: 'haisetsu', name: '排せつ支援加算(I)', unit: 10, per: 'month', st: '未取得', fill: 60, req: '排せつに介護を要する入所者を評価し、支援計画を作成・3か月ごとに見直し', gap: '医師・看護職員による評価の流れづくり' },
      { k: 'seisan', name: '生産性向上推進体制加算(I)', unit: 90, per: 'month', st: '要件確認中', fill: 75, req: '見守り機器・インカム・記録ソフトを全て導入し、委員会で成果を確認（(II)は算定中）', gap: 'インカムの全フロア導入と成果データの提出' },
      { k: 'shogu', name: '介護職員等処遇改善加算(I)', unit: 0.4, per: 'rate', st: '要件確認中', fill: 90, req: '経験・技能のある介護福祉士を一定割合配置（現在は(II) 13.6%を算定、(I)は14.0%）', gap: '介護福祉士の配置割合あと2名分' },
      { k: 'eiyou', name: '栄養マネジメント強化加算', unit: 11, per: 'day', st: '取得', fill: 100, req: '管理栄養士を入所者50名に1名以上、ミールラウンドの実施' },
      { k: 'koku', name: '口腔衛生管理加算(I)', unit: 90, per: 'month', st: '未取得', fill: 50, req: '歯科衛生士が月2回以上の口腔ケアを実施し、職員へ助言', gap: '協力歯科医院との契約' },
      { k: 'kyoryoku', name: '協力医療機関連携加算', unit: 50, per: 'month', st: '取得', fill: 100, req: '協力医療機関と入所者の病歴等を定期的に共有する会議を開催' },
    ],
    '介護付き有料老人ホーム': [
      { k: 'keizoku', name: '入居継続支援加算(I)', unit: 36, per: 'day', st: '要件確認中', fill: 70, req: '喀痰吸引等を要する入居者が15%以上、介護福祉士を入居者6名に1名以上', gap: '喀痰吸引等研修の修了者を2名追加' },
      { k: 'yakan', name: '夜間看護体制加算(II)', unit: 9, per: 'day', st: '取得', fill: 100, req: '看護職員による24時間の連絡体制、重度化した場合の対応指針' },
      { k: 'kinou', name: '個別機能訓練加算(II)', unit: 20, per: 'month', st: '未取得', fill: 85, req: '(I)を算定し、計画書等をLIFEへ提出', gap: 'LIFE提出項目の追加のみ' },
      { k: 'life', name: '科学的介護推進体制加算', unit: 40, per: 'month', st: '取得', fill: 100, req: 'ADL・栄養・口腔・認知症等をLIFEに提出' },
      { k: 'adl', name: 'ADL維持等加算(I)', unit: 30, per: 'month', st: '未取得', fill: 55, req: 'Barthel Indexを評価・LIFE提出し、ADL利得が基準以上', gap: 'BI評価を6か月以上継続' },
      { k: 'seisan', name: '生産性向上推進体制加算(II)', unit: 10, per: 'month', st: '未取得', fill: 80, req: '見守り機器等を1つ以上導入し、委員会で業務改善を継続', gap: '生産性向上委員会の開催と実績データの提出' },
      { k: 'shogu', name: '介護職員等処遇改善加算(I)', unit: 0, per: 'rate', st: '取得', fill: 100, req: '12.8%。キャリアパス要件・職場環境等要件を満たす' },
      { k: 'taiin', name: '退院・退所時連携加算', unit: 30, per: 'once', st: '取得', fill: 100, req: '病院等から入居した場合、入居から30日以内' },
      { k: 'kyoryoku', name: '協力医療機関連携加算', unit: 50, per: 'month', st: '要件確認中', fill: 60, req: '協力医療機関との定期会議（病歴等の共有）', gap: '協力医療機関との協定書の締結' },
    ],
    '認知症対応型共同生活介護': [
      { k: 'iryo', name: '医療連携体制加算(I)ハ', unit: 37, per: 'day', st: '取得', fill: 100, req: '看護師との24時間連絡体制、重度化対応指針' },
      { k: 'yakan', name: '夜間支援体制加算(II)', unit: 25, per: 'day', st: '要件確認中', fill: 75, req: '2ユニット以上で、夜勤職員に加え夜間の加配（宿直可）を1名以上', gap: '宿直者のシフト確保（週2日分）' },
      { k: 'ninchi', name: '認知症専門ケア加算(I)', unit: 3, per: 'day', st: '未取得', fill: 65, req: '認知症介護実践リーダー研修修了者の配置、ケア会議の定期開催', gap: '実践リーダー研修の修了者1名' },
      { k: 'life', name: '科学的介護推進体制加算', unit: 40, per: 'month', st: '取得', fill: 100, req: 'ADL・認知症等をLIFEに提出' },
      { k: 'seikatsu', name: '生活機能向上連携加算(II)', unit: 200, per: 'month', st: '未取得', fill: 50, req: '外部のリハビリ専門職と共同で計画を作成', gap: '連携先の訪問リハ事業所の確保' },
      { k: 'eiyou', name: '栄養管理体制加算', unit: 30, per: 'month', st: '未取得', fill: 80, req: '管理栄養士が職員へ栄養ケアの技術的助言を月1回以上', gap: '法人内（みらいの杜）の管理栄養士の協力で対応可' },
      { k: 'koku', name: '口腔衛生管理体制加算', unit: 30, per: 'month', st: '取得', fill: 100, req: '歯科医師等が職員へ口腔ケアの技術的助言を月1回以上' },
      { k: 'seisan', name: '生産性向上推進体制加算(II)', unit: 10, per: 'month', st: '未取得', fill: 70, req: '見守り機器等を1つ以上導入し、委員会で業務改善を継続', gap: '見守りセンサーの導入' },
      { k: 'shogu', name: '介護職員等処遇改善加算(I)', unit: 0, per: 'rate', st: '取得', fill: 100, req: '18.6%。キャリアパス要件・職場環境等要件を満たす' },
      { k: 'kyoryoku', name: '協力医療機関連携加算', unit: 40, per: 'month', st: '要件確認中', fill: 60, req: '協力医療機関との定期会議（病歴等の共有）', gap: '会議の開催記録の整備' },
    ],
  };
  KD.seed('mgmtKasan', () => {
    const out = [];
    KD.db.list('facilities').forEach((f) => (KASAN[f.type] || []).forEach((k) => out.push({ id: `${f.id}:${k.k}`, fid: f.id, k: k.k, status: k.st })));
    return out;
  });
  const monthlyGain = (f, k) => {
    const L = KD.latest(f.id), u = users(f, L);
    if (k.per === 'day') return k.unit * u * 30.4 * YEN_PER_UNIT;
    if (k.per === 'month') return k.unit * u * YEN_PER_UNIT;
    if (k.per === 'rate') return (L.revenue * k.unit) / 100;
    if (k.per === 'once') return k.unit * 30 * YEN_PER_UNIT * Math.max(1, L.admissions) * 0.5;
    return 0;
  };
  const baseName = (nm) => nm.replace(/[(（].*$/, '');
  KD.page({
    id: 'mgmt/kasan', area: AREA, group: G1, nav: '加算取得状況', title: '加算取得状況の一覧',
    desc: '施設種別ごとの主な加算を、施設×加算のマトリクスで確認します（セルを押すと 取得 → 要件確認中 → 未取得 を切り替え）。未取得の加算は、要件の充足度と月額の増収見込みを試算します。',
    render(root) {
      const p = this, F = facs();
      const ST = { '取得': '', '要件確認中': 'gold', '未取得': 'rose' };
      const NEXT = { '取得': '要件確認中', '要件確認中': '未取得', '未取得': '取得' };
      const stOf = (fid, k) => { const s = KD.db.find('mgmtKasan', `${fid}:${k.k}`); return s ? s.status : k.st; };
      const draw = () => {
        const names = [];
        F.forEach((f) => (KASAN[f.type] || []).forEach((k) => { const b = baseName(k.name); if (!names.includes(b)) names.push(b); }));
        const cell = (f, b) => {
          const k = (KASAN[f.type] || []).find((x) => baseName(x.name) === b);
          if (!k) return '<td class="c"><span class="muted small">対象外</span></td>';
          const st = stOf(f.id, k);
          return `<td class="c" data-cell="${f.id}:${k.k}" title="${KD.esc(k.name)}：${KD.esc(k.req)}"><span class="tag ${ST[st]}">${st}</span><div class="small muted">${KD.esc(k.name.slice(b.length))}</div></td>`;
        };
        const cand = [];
        F.forEach((f) => (KASAN[f.type] || []).forEach((k) => { const st = stOf(f.id, k); if (st !== '取得') cand.push({ f, k, st, gain: monthlyGain(f, k) }); }));
        cand.sort((a, b) => b.k.fill * b.gain - a.k.fill * a.gain);
        const near = cand.filter((c) => c.k.fill >= 80);
        KD.$('#kzKpi', root).innerHTML = F.map((f) => { const ks = KASAN[f.type] || []; const got = ks.filter((k) => stOf(f.id, k) === '取得').length; return KD.kpi(short(f) + 'の取得状況', got + '/' + ks.length, '加算', KD.esc(f.type)); }).join('') +
          kpiCls(KD.kpi('取れそうな加算の増収見込み', man1(KD.sum(near.map((c) => c.gain))), '万円/月', `要件80%以上の${near.length}件。未取得すべてなら ${man1(KD.sum(cand.map((c) => c.gain)))}万円/月`), 'good');
        KD.$('#kzMx', root).innerHTML = `<div class="tbl-wrap"><table class="tbl mg-mx"><thead><tr><th>加算</th>${F.map((f) => `<th style="text-align:center"><span style="color:${f.color}">●</span> ${KD.esc(short(f))}<div class="small muted" style="font-weight:500">${KD.esc(f.type)}</div></th>`).join('')}</tr></thead><tbody>${names.map((nm) => `<tr><td>${KD.esc(nm)}</td>${F.map((f) => cell(f, nm)).join('')}</tr>`).join('')}</tbody></table></div>`;
        KD.$('#kzCand', root).innerHTML = KD.table(['施設', '加算', '状況', '要件の充足度', '不足している要件', '月額の増収見込み', ''], cand.map((c) => {
          const u = users(c.f, KD.latest(c.f.id));
          return [
            KD.esc(short(c.f)), `<b>${KD.esc(c.k.name)}</b><div class="small muted">${KD.esc(c.k.req)}</div>`, `<span class="tag ${ST[c.st]}">${c.st}</span>`,
            `<div style="min-width:110px">${KD.meter(c.k.fill / 100, c.k.fill >= 80 ? 'var(--green)' : c.k.fill >= 65 ? 'var(--gold)' : 'var(--rose)')}<span class="small">${c.k.fill}%</span></div>`,
            KD.esc(c.k.gap || '—'), `<b>約${man1(c.gain)}万円</b><div class="small muted">${c.k.per === 'rate' ? `介護報酬×${c.k.unit}%` : c.k.per === 'day' ? `${c.k.unit}単位/日×${u}名` : c.k.per === 'month' ? `${c.k.unit}単位/月×${u}名` : `${c.k.unit}単位/日×30日`}</div>`,
            `<button class="btn sm" data-todo="${c.f.id}:${c.k.k}">やること</button>`,
          ];
        }), { numCols: [5] });
      };
      root.innerHTML = KD.pageHead(p, '<button class="btn" data-act="print">印刷</button>') + `
        <div class="grid g4" id="kzKpi"></div>
        <div class="card mt"><h2>施設 × 加算 マトリクス <span class="small muted" style="font-weight:500">セルを押すと状況を切り替え</span></h2><div id="kzMx"></div>
          <p class="small muted" style="margin:6px 0 0">2024年度（令和6年度）報酬改定後の主な加算。区分・単位数は代表的なもので、実際の算定は最新の告示・通知と指定権者の取扱いで確認してください。</p></div>
        <div class="card mt"><h2>取れそうな加算の洗い出し</h2><p class="small muted" style="margin:-4px 0 10px">試算：単位数 × 現在の入居者数（× 30.4日）× ${YEN_PER_UNIT}円（地域区分を考慮した概算）。対象者全員が算定できた場合の上限で、充足度×増収額の大きい順。</p><div id="kzCand"></div></div>`;
      draw();
      KD.on(root, 'click', '[data-cell]', (e, el) => {
        const s = KD.db.find('mgmtKasan', el.dataset.cell); if (!s) return;
        KD.db.update('mgmtKasan', s.id, { status: NEXT[s.status] }); KD.toast(`「${s.status}」に変更しました`); draw();
      });
      KD.on(root, 'click', '[data-todo]', (e, el) => {
        const [fid, kk] = el.dataset.todo.split(':'); const f = fac(fid); const k = KASAN[f.type].find((x) => x.k === kk);
        KD.modal({ title: `${short(f)}：${k.name}`, body: `<p><b>主な要件：</b>${KD.esc(k.req)}</p><p><b>不足：</b>${KD.esc(k.gap || '—')}</p>
          <ul><li>要件の根拠書類（体制届・計画書・会議録）を運営指導の様式で準備</li><li>算定開始の前月15日までに体制届を提出（加算・指定権者により異なる）</li><li>算定開始後は、LIFE提出や評価の記録を毎月チェック</li></ul>
          <p class="small muted">月額の増収見込み：約${man1(monthlyGain(f, k))}万円（年 約${man1(monthlyGain(f, k) * 12)}万円）</p>`,
          actions: [{ label: '閉じる' }, { label: '要件確認中にする', cls: 'primary', onClick: () => { KD.db.update('mgmtKasan', `${fid}:${kk}`, { status: '要件確認中' }); KD.toast('保存しました'); draw(); } }] });
      });
      KD.on(root, 'click', '[data-act="print"]', () => window.print());
    },
  });

  /* =====================================================================
   * 5. 施設長会議用の月次レポート ★
   * ===================================================================== */
  KD.seed('mgmtReports', () => []);
  const FIX = { occ: '病院の地域連携室・居宅ケアマネへ空室案内、見学・体験入居枠の拡大', ot: '法人内の応援勤務と夜勤専従の採用、記録業務の音声入力で残業を削減', inc: '夜間帯の見守りセンサー設定の見直し、転倒リスク者の居室配置変更、事故検討会の開催', fill: '欠員補充の採用を最優先、派遣・スポット人材の一時活用', resign: '入職3年以内職員の面談、処遇改善加算の配分見直し', dis: '退所理由の分析と入居相談の経路確認', wait: '紹介ルート（病院・居宅）の再訪問', labor: '残業内訳の確認とシフトの最適化' };
  KD.page({
    id: 'mgmt/report', area: AREA, group: G1, nav: '月次レポート自動作成', title: '施設長会議用の月次レポート', ai: true,
    desc: '対象月を選ぶと、全施設の数値・事故・トピックから会議資料（要約／施設別の状況／課題と打ち手／次月の重点）をAIが下書きします。そのまま印刷して配布できます。',
    render(root) {
      const p = this, F = facs();
      const months = M(F[0].id).map((m, i) => ({ i, ym: m.ym, label: ymLabel(m.ym) })).filter((m) => m.i >= 3);
      let idx = months[months.length - 1].i, tone = 'std';
      const build = () => {
        const C = F.map((f) => ctxOf(f, idx));
        const al = detect(idx);
        const ym = C[0].L.ym;
        const cap = KD.sum(F.map((f) => f.capacity));
        const occ = (KD.sum(C.map((c) => users(c.f, c.L))) / cap) * 100, occP = (KD.sum(C.map((c) => users(c.f, c.Pv))) / cap) * 100;
        const nt = KD.sum(C.map((c) => net(c.L))), ntP = KD.sum(C.map((c) => net(c.Pv)));
        const sl = KD.sum(C.map((c) => sales(c.L)));
        const incKnown = C.every((c) => c.incCur != null);
        const inc = KD.sum(C.map((c) => c.incCur || 0)), incP = KD.sum(C.map((c) => c.incPrev || 0));
        const imp = al.filter((a) => a.sev >= 2);
        const L = [];
        L.push(`# ${ymLabel(ym)} 施設長会議 月次レポート`);
        L.push(`${KD.CORP.name} 法人本部 ／ 作成日 ${KD.jdate(KD.today)}（AI下書き）`);
        L.push('# 1. 法人全体の要約');
        L.push(`- 稼働率 **${KD.pct(occ)}**（前月 ${sg(occ - occP)}pt）、売上 ${man1(sl)}万円、収支差額 **${man1(nt)}万円**（前月 ${sg((nt - ntP) / 10000, 0)}万円）`);
        if (incKnown) L.push(`- ヒヤリ・事故 **${inc}件**（前月 ${incP}件）、うち事故 ${KD.sum(C.map((c) => c.accCur || 0))}件`);
        L.push(`- 待機者 ${KD.sum(C.map((c) => c.L.waiting))}名、空床 ${KD.sum(C.map((c) => emptyBeds(c.f, c.L)))}床、要対応アラート ${imp.length}件`);
        const topics = []; imp.forEach((a) => { if (!topics.some((t) => t.f.id === a.f.id)) topics.push(a); });
        imp.forEach((a) => { if (topics.length < 3 && !topics.includes(a)) topics.push(a); });
        if (tone !== 'short') L.push(imp.length ? `今月は「${topics.slice(0, 3).map((a) => short(a.f) + 'の' + a.title).join('」「')}」が主な論点です。` : '大きな異常値はなく、全施設とも計画どおりに推移しています。');
        L.push('# 2. 施設別の状況');
        C.forEach((c) => {
          const f = c.f, mine = al.filter((a) => a.f.id === f.id && a.sev >= 2);
          L.push(`**${f.name}**（${f.type}・定員${f.capacity}名）${mine.length ? '：要対応 ' + mine.length + '件（' + mine.map((a) => a.title).join('・') + '）' : '：安定'}`);
          L.push(`- 稼働率 ${KD.pct(c.L.occupancy)}（前月 ${sg(c.L.occupancy - c.Pv.occupancy)}pt）／入所${c.L.admissions}名・退所${c.L.discharges}名／待機者 ${c.L.waiting}名`);
          L.push(`- 収支差額 ${man1(net(c.L))}万円、人件費率 ${KD.pct(lrate(c.L))}、職員充足率 ${c.L.staffFill}%、残業 ${c.L.overtime}h/人`);
          if (c.incCur != null && tone !== 'short') {
            const list = KD.db.list('incidents', (i) => i.facilityId === f.id && i.date.startsWith(ym));
            const types = {}; list.forEach((i) => (types[i.type] = (types[i.type] || 0) + 1));
            const top = Object.entries(types).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([t, n]) => `${t}${n}件`).join('、');
            L.push(`- ヒヤリ・事故 ${c.incCur}件（${top || 'なし'}）、対策検討中 ${list.filter((i) => i.status !== '完了').length}件`);
          }
        });
        L.push('# 3. 課題と打ち手');
        if (!imp.length) L.push('- 特記すべき課題なし。加算の取得拡大（生産性向上推進体制加算 等）を継続検討');
        [...topics, ...imp.filter((a) => !topics.includes(a))].slice(0, tone === 'short' ? 3 : 5).forEach((a) => L.push(`- **${short(a.f)}／${a.title}**：${a.metric} → ${FIX[a.key] || '状況確認'}`));
        const full = al.find((a) => a.key === 'full');
        if (full && tone !== 'short') L.push(`- **法人内連携**：${short(full.f)}は満床・待機${full.c.L.waiting}名。身体介護の必要な待機者を空床のある施設へご案内`);
        L.push('# 4. 次月の重点');
        const occA = imp.find((a) => a.key === 'occ' || a.key === 'dis');
        const hrA = imp.find((a) => ['ot', 'inc', 'fill'].includes(a.key));
        if (occA) L.push(`- ${short(occA.f)}：稼働率を前3か月平均（${KD.pct(occA.c.occB)}）まで戻す（新規入居 ${Math.max(1, Math.round(((occA.c.occB - occA.c.L.occupancy) / 100) * occA.f.capacity))}名以上）`);
        if (hrA) L.push(`- ${short(hrA.f)}：残業を1人あたり月${Math.round(hrA.c.otB)}時間台へ戻し、夜間の転倒ゼロを目標に`);
        L.push('- 全施設：加算の要件確認（処遇改善加算(I)・生産性向上推進体制加算）の担当者を決めて着手');
        L.push('- 次回の会議で、上記の進捗を数値で報告');
        return { text: L.join('\n'), C, ym };
      };
      const numTable = (C) => KD.table(['施設', '稼働率', '空床', '待機者', '収支差額', '人件費率', '残業', 'ヒヤリ・事故', '充足率'], C.map((c) => [
        `<span style="color:${c.f.color}">●</span> ${KD.esc(short(c.f))}`, KD.pct(c.L.occupancy), emptyBeds(c.f, c.L) + '床', c.L.waiting + '名', man1(net(c.L)) + '万', KD.pct(lrate(c.L)), c.L.overtime + 'h', c.incCur == null ? '—' : c.incCur + '件', c.L.staffFill + '%',
      ]), { numCols: [1, 2, 3, 4, 5, 6, 7, 8] });

      root.innerHTML = KD.pageHead(p, '<button class="btn" data-act="print">印刷</button>') + `
        <div class="card no-print"><div class="row">
          <div class="field" style="margin:0;min-width:160px"><label>対象月</label><select class="input" id="rpMonth">${months.map((m) => `<option value="${m.i}" ${m.i === idx ? 'selected' : ''}>${m.label}</option>`).join('')}</select></div>
          <div class="field" style="margin:0"><label>まとめ方</label><div class="chips"><button class="chip on" data-tone="std">標準（会議資料）</button><button class="chip" data-tone="short">簡潔（1枚）</button></div></div>
          <button class="btn ai right" data-act="gen">★ AIでレポートを作成</button>
        </div></div>
        <div class="mg-report mt">
          <div class="card"><h2 id="rpTitle"></h2><div id="rpNums"></div><p class="small muted" style="margin:6px 0 0">ヒヤリ・事故は直近6か月分のみ集計しています。</p></div>
          <div class="mt">${KD.ai.box('AIの会議資料（下書き）')}</div>
          <div class="row mt no-print"><button class="btn sm" data-act="copy">コピー</button><button class="btn sm" data-act="save">本部の共有フォルダへ保存</button><button class="btn sm" data-act="print">印刷</button><span class="small muted right" id="rpSaved"></span></div>
        </div>`;
      const out = KD.$('.ai-out', root);
      const showNums = () => { const { C, ym } = build(); KD.$('#rpTitle', root).textContent = `${ymLabel(ym)}の主要数値（3施設）`; KD.$('#rpNums', root).innerHTML = numTable(C); };
      const savedInfo = () => { const s = KD.db.list('mgmtReports'); KD.$('#rpSaved', root).textContent = s.length ? `保存済み ${s.length}件（最新：${s[0].label}、${s[0].at}保存）` : ''; };
      const gen = (o) => KD.ai.write(out, build().text, o || { thinkLabel: 'AIが3施設の月次データ・事故報告を集計しています' });
      showNums(); savedInfo(); gen();
      KD.on(root, 'change', '#rpMonth', (e, el) => { idx = +el.value; showNums(); out.innerHTML = '<div class="ai-placeholder">対象月を変更しました。「AIでレポートを作成」を押してください。</div>'; });
      KD.on(root, 'click', '[data-tone]', (e, el) => { tone = el.dataset.tone; KD.$$('[data-tone]', root).forEach((b) => b.classList.toggle('on', b === el)); gen({ think: 500 }); });
      KD.on(root, 'click', '[data-act]', (e, el) => {
        const a = el.dataset.act;
        if (a === 'gen') gen();
        if (a === 'print') window.print();
        if (a === 'copy') copyText(plain(out));
        if (a === 'save') { KD.db.add('mgmtReports', { label: ymLabel(M(F[0].id)[idx].ym), at: KD.md(KD.today), text: plain(out) }); KD.toast('保存しました'); savedInfo(); }
      });
    },
  });

  /* =====================================================================
   * 6. 小口現金・経費精算 ★
   * ===================================================================== */
  const RECEIPTS = [
    { shop: 'ホームセンター しずはた 葵店', d: -2, items: [['園芸用土 14L ×2', 1276], ['プランター 65cm ×3', 2394], ['軍手 10双', 708]], tax: '課税仕入10%', kamoku: '教養娯楽費', alt: ['消耗器具備品費', '日用品費'], fid: 'f1', purpose: '園芸レクリエーション用品', conf: 92 },
    { shop: 'ドラッグストア ミナト 駿河店', d: -1, items: [['手指消毒液 1L ×3', 4290], ['ニトリル手袋 M 100枚', 1650], ['マスク 50枚', 594]], tax: '課税仕入10%', kamoku: '保健衛生費', alt: ['介護用品費', '日用品費'], fid: 'f2', purpose: '感染対策用品', conf: 96 },
    { shop: 'スーパー まるとも 焼津店', d: -3, items: [['誕生日ケーキ 5号', 3240], ['和菓子 詰め合わせ', 1728], ['お茶 2L ×4', 691]], tax: '課税仕入8%（軽減）', kamoku: '教養娯楽費', alt: ['給食費', '会議費'], fid: 'f3', purpose: '入居者の誕生日会', conf: 88 },
    { shop: 'さつき郵便局', d: -4, items: [['郵便切手 110円 ×40', 4400], ['レターパックライト ×5', 2150]], tax: '非課税', kamoku: '通信運搬費', alt: ['事務消耗品費'], fid: 'hq', purpose: 'ご家族への請求書・お便りの郵送', conf: 97 },
    { shop: 'セルフSS 安倍川インター', d: -1, items: [['レギュラー 32.5L', 5655]], tax: '課税仕入10%', kamoku: '車輌費', alt: ['旅費交通費'], fid: 'f1', purpose: '送迎車の燃料', conf: 95 },
    { shop: '文具のあおば', d: -5, items: [['コピー用紙 A4 5冊', 2980], ['クリアファイル 20枚', 440], ['ボールペン 10本', 880]], tax: '課税仕入10%', kamoku: '事務消耗品費', alt: ['消耗器具備品費'], fid: 'f2', purpose: '事務用品の補充', conf: 94 },
  ];
  const JIGYO = { f1: '社会福祉事業', f2: '公益事業', f3: '社会福祉事業', hq: '社会福祉事業' };
  const rTotal = (r) => KD.sum(r.items.map((x) => x[1]));
  const kyoten = (fid) => (fid === 'hq' ? '本部拠点' : `${short(fac(fid))}拠点`);
  const PETTY = 150000;
  KD.seed('mgmtExpenses', () => [
    { id: 'ex1', date: KD.daysFromToday(-6), shop: 'ホームセンター しずはた 葵店', amount: 3828, kamoku: '修繕費', tax: '課税仕入10%', fid: 'f1', purpose: '居室ドアの蝶番交換部品', by: '施設管理', status: '精算済' },
    { id: 'ex2', date: KD.daysFromToday(-8), shop: '焼津ハイヤー', amount: 2160, kamoku: '旅費交通費', tax: '課税仕入10%', fid: 'f3', purpose: '受診付き添いの帰り', by: '鈴木 拓也', status: '精算済' },
    { id: 'ex3', date: KD.daysFromToday(-9), shop: '茶房 こがね', amount: 4950, kamoku: '会議費', tax: '課税仕入8%（軽減）', fid: 'f3', purpose: '運営推進会議の茶菓', by: '鈴木 拓也', status: '承認待ち' },
  ]);
  KD.page({
    id: 'mgmt/expense', area: AREA, group: G2, nav: '小口現金・経費精算', title: '小口現金・経費精算（領収書から仕訳候補）', ai: true,
    desc: '領収書を撮影（またはファイルを選択）すると、店名・日付・金額・内容を読み取り、AIが勘定科目・税区分・事業区分（拠点）の仕訳候補を作ります。承認すると精算一覧に入ります。',
    render(root) {
      const p = this;
      let sel = null, read = null, fileUrl = null;
      const receiptHtml = (r) => `<div class="receipt" id="rcpt">${fileUrl ? `<img src="${fileUrl}" alt="撮影した領収書">` : `
        <div class="shop">${KD.esc(r.shop)}</div><div class="small">領収書　${KD.esc(KD.jdate(KD.daysFromToday(r.d)))}</div>
        <div class="small">${KD.esc(KD.CORP.short)} 様</div><div style="height:6px"></div>
        ${r.items.map(([n, v]) => `<div class="ln"><span>${KD.esc(n)}</span><span>${KD.yen(v)}</span></div>`).join('')}
        <div class="ln tot"><span>合計</span><span>${KD.yen(rTotal(r))}</span></div>
        <div class="small muted">（${KD.esc(r.tax === '非課税' ? '非課税' : r.tax.replace('課税仕入', '税率'))}）</div>`}</div>`;
      const listHtml = () => {
        const list = KD.db.list('mgmtExpenses');
        const pend = list.filter((x) => x.status === '承認待ち');
        const paid = KD.sum(list.filter((x) => x.status === '精算済').map((x) => x.amount));
        const by = {}; list.forEach((x) => (by[x.fid] = (by[x.fid] || 0) + x.amount));
        return `<div class="grid g3">${KD.kpi('今月の精算', list.length, '件', KD.yen(KD.sum(list.map((x) => x.amount))))}${kpiCls(KD.kpi('承認待ち', pend.length, '件', KD.yen(KD.sum(pend.map((x) => x.amount)))), pend.length ? 'bad' : '')}${KD.kpi('小口現金の残高', KD.yen(PETTY - paid), '', `定額 ${KD.yen(PETTY)}（月末に補充）`)}</div>
          <div class="mt">${KD.table(['日付', '店名・内容', '勘定科目', '税区分', '事業区分', '金額', '状況', ''], list.map((x) => [
            KD.md(x.date), `${KD.esc(x.shop)}<div class="small muted">${KD.esc(x.purpose)}・${KD.esc(x.by)}</div>`, KD.esc(x.kamoku), `<span class="small">${KD.esc(x.tax)}</span>`, KD.esc(kyoten(x.fid)), KD.yen(x.amount),
            `<span class="tag ${x.status === '精算済' ? '' : 'gold'}">${x.status}</span>`, x.status === '承認待ち' ? `<button class="btn sm" data-pay="${x.id}">精算する</button>` : '',
          ]), { numCols: [5] })}</div>
          <p class="small muted" style="margin:6px 0 0">拠点別：${Object.entries(by).map(([k, v]) => `${kyoten(k)} ${KD.yen(v)}`).join('／')}</p>`;
      };
      root.innerHTML = KD.pageHead(p) + `
        <div class="grid g2">
          <div class="card">
            <h2>1. 領収書を撮影・選択</h2>
            <div class="row"><label class="btn primary">📷 撮影する／ファイルを選ぶ<input type="file" accept="image/*" capture="environment" id="exFile" hidden></label><span class="small muted">またはサンプルを選ぶ ↓</span></div>
            <div class="grid g2 mt" style="gap:8px">${RECEIPTS.map((r, i) => `<button class="mg-pick" data-r="${i}"><b>${KD.esc(r.shop)}</b><br><span class="muted">${KD.yen(rTotal(r))}・${KD.esc(r.purpose)}</span></button>`).join('')}</div>
            <div class="mt" id="exRcpt"><div class="empty">領収書を選ぶと、ここに表示されます。</div></div>
            <div class="row mt"><button class="btn ai" data-act="read" disabled>★ 読み取って仕訳候補を作る</button><span class="small muted" id="exProg"></span></div>
          </div>
          <div class="card">
            <h2>2. 読み取り結果と仕訳候補</h2>
            <div id="exForm"><div class="empty">読み取ると、店名・日付・金額・内容がここに入ります。</div></div>
            <div class="mt">${KD.ai.box('AIの仕訳候補')}</div>
            <div class="row mt"><button class="btn primary" data-act="approve" disabled>承認して精算一覧へ</button><button class="btn" data-act="reset">やり直す</button></div>
          </div>
        </div>
        <div class="card mt"><h2>精算一覧（小口現金）</h2><div id="exList">${listHtml()}</div></div>`;
      const out = KD.$('.ai-out', root);
      const pick = (i) => {
        sel = RECEIPTS[i]; read = null;
        KD.$$('.mg-pick', root).forEach((b) => b.classList.toggle('on', !fileUrl && +b.dataset.r === i));
        KD.$('#exRcpt', root).innerHTML = receiptHtml(sel);
        KD.$('[data-act="read"]', root).disabled = false; KD.$('[data-act="approve"]', root).disabled = true;
        KD.$('#exProg', root).textContent = '';
        KD.$('#exForm', root).innerHTML = '<div class="empty">「読み取って仕訳候補を作る」を押してください。</div>';
        out.innerHTML = '<div class="ai-placeholder">ボタンを押すと、AIが作成します。</div>';
      };
      const kubun = (k) => (['教養娯楽費', '保健衛生費', '介護用品費', '給食費', '日用品費', '車輌費'].includes(k) ? '事業費支出' : '事務費支出');
      const journalText = (r, v) => `# 仕訳候補（確からしさ ${r.conf}%）
- 借方：**${v.kamoku}**（${kubun(v.kamoku)}）${KD.yen(v.amount)}
- 貸方：**小口現金** ${KD.yen(v.amount)}
- 税区分：**${r.tax}**　事業区分：**${kyoten(v.fid)}**（${JIGYO[v.fid]}）
# 判断の理由
- 品目「${r.items.map((x) => x[0].replace(/ .*/, '')).join('・')}」と用途「${v.purpose}」から、${v.kamoku}が最も近いと判断しました。
- ${r.tax.includes('8%') ? '飲食料品のため軽減税率8%として扱います。' : r.tax === '非課税' ? '郵便局で購入した切手・レターパックは非課税です。' : '標準税率10%の課税仕入です。'}
- 提出者の所属から、事業区分を「${kyoten(v.fid)}」としました。
# 他の候補
${r.alt.map((a, i) => `- ${a}（${Math.max(5, 100 - r.conf - i * 3)}%）`).join('\n')}
※ 1件10万円以上の物品は固定資産（器具及び備品）に当たる可能性があるため、本部経理で判定します。`;
      const syncForm = () => KD.$$('#exForm [data-k]', root).forEach((i) => (read[i.dataset.k] = i.dataset.k === 'amount' ? +i.value : i.value));
      KD.on(root, 'click', '.mg-pick', (e, el) => { fileUrl = null; pick(+el.dataset.r); });
      KD.on(root, 'change', '#exFile', (e, el) => {
        const file = el.files && el.files[0]; if (!file) return;
        fileUrl = URL.createObjectURL(file);
        pick(file.size % RECEIPTS.length);
        KD.toast('撮影した領収書を読み込みました');
      });
      KD.on(root, 'click', '[data-act]', async (e, el) => {
        const a = el.dataset.act;
        if (a === 'read' && sel) {
          el.disabled = true; const rc = KD.$('#rcpt', root); if (rc) rc.classList.add('scan');
          for (const s of ['文字の位置を検出', '店名・日付を読み取り', '品目と金額を読み取り', '合計を照合']) { KD.$('#exProg', root).textContent = s + '…'; await KD.sleep(380); }
          if (rc) rc.classList.remove('scan');
          KD.$('#exProg', root).textContent = fileUrl ? '読み取り完了（デモのため内容はサンプル値です）' : '読み取り完了';
          read = { shop: sel.shop, date: KD.daysFromToday(sel.d), amount: rTotal(sel), purpose: sel.purpose, kamoku: sel.kamoku, fid: sel.fid };
          KD.$('#exForm', root).innerHTML = `<div class="grid g2" style="gap:0 12px">
            <div class="field"><label>店名</label><input class="input" data-k="shop" value="${KD.esc(read.shop)}"></div>
            <div class="field"><label>日付</label><input class="input" type="date" data-k="date" value="${read.date}"></div>
            <div class="field"><label>金額（税込）</label><input class="input" type="number" data-k="amount" value="${read.amount}"></div>
            <div class="field"><label>内容・用途</label><input class="input" data-k="purpose" value="${KD.esc(read.purpose)}"></div>
            <div class="field"><label>勘定科目（AI候補）</label><select class="input" data-k="kamoku">${[sel.kamoku, ...sel.alt].map((k) => `<option>${k}</option>`).join('')}</select></div>
            <div class="field"><label>事業区分（拠点）</label><select class="input" data-k="fid">${['f1', 'f2', 'f3', 'hq'].map((f) => `<option value="${f}" ${f === read.fid ? 'selected' : ''}>${kyoten(f)}</option>`).join('')}</select></div>
          </div>`;
          await KD.ai.write(out, journalText(sel, read), { thinkLabel: 'AIが勘定科目と税区分を判定しています' });
          KD.$('[data-act="approve"]', root).disabled = false; el.disabled = false;
        }
        if (a === 'approve' && read) {
          syncForm();
          KD.db.add('mgmtExpenses', { date: read.date, shop: read.shop, amount: read.amount, kamoku: read.kamoku, tax: sel.tax, fid: read.fid, purpose: read.purpose, by: KD.me().name, status: '承認待ち' });
          KD.toast('保存しました（精算一覧に追加）'); KD.$('#exList', root).innerHTML = listHtml(); el.disabled = true;
        }
        if (a === 'reset') { fileUrl = null; sel = null; read = null; KD.render(); }
      });
      KD.on(root, 'change', '#exForm [data-k]', (e, el) => {
        if (!read || !sel) return;
        syncForm();
        if (el.dataset.k === 'kamoku' || el.dataset.k === 'fid') KD.ai.write(out, journalText(sel, read), { think: 300 });
      });
      KD.on(root, 'click', '[data-pay]', (e, el) => { KD.db.update('mgmtExpenses', el.dataset.pay, { status: '精算済' }); KD.toast('精算しました（小口現金から支払）'); KD.$('#exList', root).innerHTML = listHtml(); });
    },
  });

  /* =====================================================================
   * 7. データ取込と拠点別（事業区分別）集計
   * ===================================================================== */
  KD.seed('mgmtImports', () => []);
  const SVC = {
    f1: [['介護老人福祉施設', 0.88], ['短期入所生活介護', 0.12]],
    f2: [['特定施設入居者生活介護（有料老人ホーム）', 1]],
    f3: [['認知症対応型共同生活介護', 1]],
  };
  const OFFICE_NO = { f1: '2270100123', f2: '2270200456', f3: '2271200789' };
  const csvSamples = (ymIdx) => {
    const F = facs(); const ym = M(F[0].id)[ymIdx].ym; const lb = ymLabel(ym).replace(/^\d+年/, '');
    const kokuho = ['事業所番号,事業所名,サービス種類,件数,単位数,保険請求額,利用者負担額'];
    F.forEach((f) => { const m = M(f.id)[ymIdx]; SVC[f.id].forEach(([s, r]) => { const amt = Math.round(m.revenue * r); kokuho.push(`${OFFICE_NO[f.id]},${f.name},${s},${r < 1 ? 26 : Math.round(users(f, m) * r)},${Math.round(amt / YEN_PER_UNIT)},${Math.round(amt * 0.9)},${Math.round(amt * 0.1)}`); }); });
    const rs = KD.db.list('residents');
    const fee = ['入居者No,施設,居住費,食費,日常生活費等,合計'];
    rs.slice(0, 9).concat(rs.filter((r) => r.facilityId !== 'f1').slice(0, 4)).forEach((r) => { const f = fac(r.facilityId); const t = f.id === 'f2' ? [98000, 52000, 24000] : f.id === 'f3' ? [45000, 42000, 9000] : [27450, 43350, 6500]; fee.push(`${r.id.toUpperCase()},${short(f)},${t.join(',')},${KD.sum(t)}`); });
    const jr = ['日付,伝票No,借方科目,借方金額,貸方科目,拠点区分,サービス区分,摘要'];
    let no = 1001;
    F.forEach((f) => {
      const m = M(f.id)[ymIdx];
      jr.push(`${ym}-25,${no++},職員給料支出,${Math.round(m.labor * 0.72)},普通預金,${short(f)}拠点,${SVC[f.id][0][0]},${lb}分給与`);
      jr.push(`${ym}-25,${no++},法定福利費支出,${Math.round(m.labor * 0.14)},普通預金,${short(f)}拠点,${SVC[f.id][0][0]},社会保険料`);
      jr.push(`${ym}-20,${no++},給食費支出,${m.food},未払金,${short(f)}拠点,${SVC[f.id][0][0]},食材納品分`);
      jr.push(`${ym}-27,${no++},水道光熱費支出,${m.util},普通預金,${short(f)}拠点,${SVC[f.id][0][0]},電気・ガス・水道`);
    });
    return [
      { key: 'kokuho', name: `請求ソフト_国保連請求_${lb}提供分.csv`, src: '請求ソフト', rows: kokuho, desc: '介護給付費（国保連）の請求データ' },
      { key: 'fee', name: `請求ソフト_利用料請求_${lb}分.csv`, src: '請求ソフト', rows: fee, desc: '居住費・食費・日常生活費などの利用者請求' },
      { key: 'journal', name: `会計ソフト_仕訳帳_${lb}.csv`, src: '会計ソフト', rows: jr, desc: '給与・食材・光熱費などの支出仕訳' },
    ];
  };
  KD.page({
    id: 'mgmt/import', area: AREA, group: G2, nav: 'データ取込・拠点別集計', title: '請求ソフト・会計ソフトからの取込と拠点別集計',
    desc: 'お使いの請求ソフト・会計ソフトが出力するCSVを取り込み、社会福祉法人会計の拠点区分・サービス区分ごとに自動で集計します（国保連への伝送は市販ソフトのまま）。',
    render(root) {
      const p = this, F = facs();
      const ms = M(F[0].id);
      let idx = ms.length - 2, csvSel = 0, busy = false;
      const done = (ym, key) => KD.db.list('mgmtImports').some((x) => x.ym === ym && x.key === key);
      const draw = () => {
        const ym = ms[idx].ym, samples = csvSamples(idx), s = samples[csvSel];
        KD.$('#imFiles', root).innerHTML = samples.map((x, i) => `<button class="mg-pick ${i === csvSel ? 'on' : ''}" data-csv="${i}"><b>${KD.esc(x.name)}</b> ${done(ym, x.key) ? '<span class="tag">取込済</span>' : '<span class="tag gray">未取込</span>'}<br><span class="muted">${x.src}｜${x.desc}</span></button>`).join('');
        KD.$('#imPrev', root).innerHTML = `<div class="small muted" style="margin-bottom:6px">プレビュー（先頭${Math.min(10, s.rows.length - 1)}行／全${s.rows.length - 1}行・文字コード自動判定）</div><div class="mg-csv">${KD.esc(s.rows.slice(0, 11).join('\n'))}</div>
          <div class="small" style="margin-top:6px">列の対応：${s.key === 'journal' ? '借方科目→勘定科目／拠点区分→事業区分' : s.key === 'kokuho' ? '事業所番号→拠点区分／サービス種類→サービス区分' : '施設→拠点区分／費目→利用者等利用料収益'} を自動で対応付け <span class="tag">対応OK</span></div>`;
        const allDone = ['kokuho', 'fee', 'journal'].every((k) => done(ym, k));
        const rows = []; const tot = [0, 0, 0, 0, 0, 0];
        F.forEach((f) => {
          const m = M(f.id)[idx];
          SVC[f.id].forEach(([svc, r], si) => {
            const v = [m.revenue * r, m.fee * r, m.labor * r, (m.food + m.util) * r, m.other * r];
            v.push(v[0] + v[1] - v[2] - v[3] - v[4]);
            v.forEach((x, i) => (tot[i] += x));
            rows.push(`<tr><td>${si === 0 ? `<b>${KD.esc(short(f))}拠点</b>` : ''}</td><td class="small">${JIGYO[f.id]}</td><td>${KD.esc(svc)}</td>${v.map((x, i) => `<td class="num ${i === 5 && x < 0 ? 'neg' : ''}">${man1(x)}</td>`).join('')}</tr>`);
          });
        });
        rows.push(`<tr style="background:var(--green-mist)"><td colspan="3"><b>法人合計</b></td>${tot.map((x) => `<td class="num"><b>${man1(x)}</b></td>`).join('')}</tr>`);
        rows.push(`<tr><td><b>本部拠点</b></td><td class="small">社会福祉事業</td><td colspan="7" class="small muted">法人本部の費用（人件費 680万・事務費 145万）は、各拠点の事務費支出（拠点間繰入金支出）に含めて配賦済み</td></tr>`);
        KD.$('#imAgg', root).innerHTML = `<div class="row" style="margin-bottom:8px"><b>${ymLabel(ym)}</b><span class="tag ${allDone ? '' : 'gold'}">${allDone ? '請求・会計とも取込済（確定値）' : '一部未取込（月次データからの概算）'}</span><span class="small muted right">単位：万円</span></div>` +
          KD.table(['拠点区分', '事業区分', 'サービス区分', '介護保険事業収益', '利用者等利用料収益', '人件費支出', '事業費支出', '事務費支出', '事業活動資金収支差額'], rows, { numCols: [3, 4, 5, 6, 7, 8] });
        KD.$('#imLog', root).innerHTML = KD.table(['取込日時', '対象月', 'ファイル', '件数', '結果'], KD.db.list('mgmtImports').slice(0, 8).map((x) => [x.at, ymLabel(x.ym), KD.esc(x.name), x.n + '行', '<span class="tag">正常</span>']));
      };
      root.innerHTML = KD.pageHead(p) + `
        <div class="card"><div class="row"><div class="field" style="margin:0;min-width:160px"><label>対象月（サービス提供月）</label><select class="input" id="imMonth">${ms.map((m, i) => `<option value="${i}" ${i === idx ? 'selected' : ''}>${ymLabel(m.ym)}</option>`).join('')}</select></div>
          <span class="small muted">請求ソフト・会計ソフトから出力したCSVを選びます（デモはサンプルCSV）。</span></div></div>
        <div class="grid g2 mt">
          <div class="card"><h2>1. 取り込むファイル</h2><div id="imFiles"></div>
            <div class="row mt"><button class="btn primary" data-act="import">このファイルを取り込む</button><button class="btn" data-act="all">3ファイルまとめて取込</button></div>
            <div class="mg-prog mt"><i id="imBar"></i></div><div class="small muted" id="imMsg" style="margin-top:4px"></div></div>
          <div class="card"><h2>2. プレビュー</h2><div id="imPrev"></div></div>
        </div>
        <div class="card mt"><h2>拠点区分・サービス区分別の集計</h2><div id="imAgg"></div>
          <p class="small muted" style="margin:6px 0 0">社会福祉法人会計基準の資金収支計算書の区分に合わせて集計。有料老人ホームは公益事業区分として表示しています。</p></div>
        <div class="card mt"><h2>取込履歴</h2><div id="imLog"></div></div>`;
      draw();
      const run = async (list) => {
        if (busy) return; busy = true;
        const bar = KD.$('#imBar', root), msg = KD.$('#imMsg', root);
        for (const s of list) {
          for (let k = 1; k <= 10; k++) { if (!root.isConnected) return; bar.style.width = k * 10 + '%'; msg.textContent = `${s.name} を取り込み中…（${Math.round(((s.rows.length - 1) * k) / 10)}／${s.rows.length - 1}行）`; await KD.sleep(70); }
          KD.db.add('mgmtImports', { ym: ms[idx].ym, key: s.key, name: s.name, n: s.rows.length - 1, at: `${KD.md(KD.today)} ${new Date().toTimeString().slice(0, 5)}` });
        }
        busy = false;
        msg.textContent = '取込完了。エラー 0件、拠点区分・科目の対応付けもすべて完了しました。'; KD.toast('取り込みました'); draw();
      };
      KD.on(root, 'change', '#imMonth', (e, el) => { idx = +el.value; draw(); });
      KD.on(root, 'click', '[data-csv]', (e, el) => { csvSel = +el.dataset.csv; draw(); });
      KD.on(root, 'click', '[data-act]', (e, el) => {
        const s = csvSamples(idx);
        if (el.dataset.act === 'import') run([s[csvSel]]);
        if (el.dataset.act === 'all') run(s);
      });
    },
  });

  /* =====================================================================
   * 8. 利用料の未収金管理・督促リスト
   * ===================================================================== */
  KD.seed('mgmtReceivables', () => {
    const rs = KD.db.list('residents'), out = [];
    const fee = { f1: 77300, f2: 174000, f3: 96000 };
    const plan = [[1, 3, '分納相談中', -6], [5, 1, '未対応', 0], [8, 2, '電話済', -9], [14, 1, '未対応', 0], [17, 4, '督促状送付', -12], [20, 1, '電話済', -3], [23, 2, '督促状送付', -15], [30, 1, '未対応', 0], [33, 3, '電話済', -20]];
    plan.forEach(([ri, months, status, last], k) => {
      const r = rs[ri % rs.length]; if (!r) return;
      out.push({ id: 'ar' + k, rid: r.id, fid: r.facilityId, months, amount: fee[r.facilityId] * months + (k % 3) * 1200, status, last: last ? KD.daysFromToday(last) : '', method: k % 3 === 0 ? '振込' : '口座振替（残高不足）' });
    });
    return out;
  });
  KD.page({
    id: 'mgmt/receivable', area: AREA, group: G2, nav: '未収金・督促リスト', title: '利用料の未収金管理・督促リスト',
    desc: '入居者ごとの利用料の未収を、経過月数（1か月・2か月・3か月超）で管理します。督促の状況を記録し、督促文の下書きもボタンひとつで作れます。',
    render(root) {
      const p = this, F = facs();
      let fsel = 'all';
      const mlabels = KD.lastMonths(6).map((x) => x.label);
      const unpaidMonths = (n) => mlabels.slice(-1 - n, -1).join('・');
      const draw = () => {
        const all = KD.db.list('mgmtReceivables', (x) => x.status !== '入金済');
        const list = all.filter((x) => fsel === 'all' || x.fid === fsel).sort((a, b) => b.months - a.months || b.amount - a.amount);
        const age = (n) => all.filter((x) => (n === 3 ? x.months >= 3 : x.months === n));
        KD.$('#arKpi', root).innerHTML = KD.kpi('未収金の合計', man1(KD.sum(all.map((x) => x.amount))), '万円', `${all.length}名`) + KD.kpi('1か月', man1(KD.sum(age(1).map((x) => x.amount))), '万円', age(1).length + '名') + KD.kpi('2か月', man1(KD.sum(age(2).map((x) => x.amount))), '万円', age(2).length + '名') +
          kpiCls(KD.kpi('3か月以上', man1(KD.sum(age(3).map((x) => x.amount))), '万円', `${age(3).length}名・要面談`), age(3).length ? 'bad' : '');
        KD.$$('.chip[data-f]', root).forEach((c) => c.classList.toggle('on', c.dataset.f === fsel));
        KD.$('#arList', root).innerHTML = KD.table(['入居者', '施設', '請求先', '未収月', '経過', '金額', '督促状況', '最終対応', ''], list.map((x) => {
          const r = KD.resident(x.rid);
          return [
            `<span class="row" style="gap:6px;flex-wrap:nowrap">${KD.avatar(r.name, 26)} ${KD.esc(r.name)}</span>`, KD.esc(short(fac(x.fid))), `${KD.esc(r.family.name)}（${KD.esc(r.family.relation)}）<div class="small muted">${KD.esc(x.method)}</div>`,
            `<span class="small">${unpaidMonths(x.months)}分</span>`, `<span class="tag ${x.months >= 3 ? 'rose' : x.months === 2 ? 'warm' : 'gray'}">${x.months >= 3 ? x.months + 'か月（要面談）' : x.months + 'か月'}</span>`, KD.yen(x.amount),
            `<select class="input" data-st="${x.id}" style="padding:4px 8px;min-width:120px">${['未対応', '電話済', '督促状送付', '分納相談中', '入金済'].map((s) => `<option ${s === x.status ? 'selected' : ''}>${s}</option>`).join('')}</select>`,
            x.last ? KD.md(x.last) : '—', `<button class="btn sm ai" data-draft="${x.id}">督促文の下書き</button>`,
          ];
        }), { numCols: [5] });
      };
      root.innerHTML = KD.pageHead(p, '<button class="btn" data-act="csv">督促リストをCSV出力</button>') + `
        <div class="grid g4" id="arKpi"></div>
        <div class="row mt"><div class="chips"><button class="chip" data-f="all">全施設</button>${F.map((f) => `<button class="chip" data-f="${f.id}">${KD.esc(short(f))}</button>`).join('')}</div>
          <span class="small muted right">利用料は毎月27日に口座振替。振替できなかった分は翌月に再振替し、それでも未収の場合に督促します。</span></div>
        <div class="card mt"><div id="arList"></div></div>
        <div class="alert info mt"><b>運用のめやす</b><span>1か月：お知らせ（電話）／2か月：督促状／3か月以上：面談・分納計画の合意。長期化する場合は、成年後見制度や生活保護の相談窓口へのご案内も検討します。</span></div>`;
      draw();
      KD.on(root, 'click', '.chip[data-f]', (e, el) => { fsel = el.dataset.f; draw(); });
      KD.on(root, 'change', '[data-st]', (e, el) => { KD.db.update('mgmtReceivables', el.dataset.st, { status: el.value, last: KD.ymd(KD.today) }); KD.toast(el.value === '入金済' ? '入金を消し込みました' : '保存しました'); draw(); });
      KD.on(root, 'click', '[data-act="csv"]', () => KD.toast('督促リストをCSVで出力しました（デモ）'));
      KD.on(root, 'click', '[data-draft]', (e, el) => {
        const x = KD.db.find('mgmtReceivables', el.dataset.draft), r = KD.resident(x.rid), f = fac(x.fid);
        const ml = unpaidMonths(x.months);
        const text = (soft) => {
          const head = `${r.family.name} 様\n\n${f.name}　施設長 ${f.manager}`;
          if (x.months <= 1) return `# ご利用料金のお振替について（お知らせ）\n${head}\n\n日頃より当施設の運営にご理解・ご協力をいただき、ありがとうございます。\n${r.name} 様の${ml}分のご利用料金 **${KD.yen(x.amount)}** につきまして、口座からのお振替が確認できませんでした。\n${soft ? 'お忙しいところ恐れ入りますが、' : ''}${KD.md(KD.daysFromToday(14))}までに指定口座へお振込みいただくか、事務所までご連絡ください。\n\n行き違いでお支払いいただいている場合は、ご容赦ください。`;
          if (x.months === 2) return `# ご利用料金のお支払いのお願い\n${head}\n\n${r.name} 様の${ml}分のご利用料金、合計 **${KD.yen(x.amount)}** が未納となっております。\n${soft ? '何かご事情がおありでしたら、どうぞ遠慮なくご相談ください。\n' : ''}${KD.md(KD.daysFromToday(10))}までにお支払いをお願いいたします。一度でのお支払いが難しい場合は、分割でのお支払いもご相談いただけます。`;
          return `# ご利用料金についてご面談のお願い\n${head}\n\n${r.name} 様の${ml}分、合計 **${KD.yen(x.amount)}** のご利用料金が未納となっております。\n${x.last ? `${KD.md(x.last)}のご連絡に続き、` : ''}今後のお支払い方法について、一度ご面談の機会をいただけますでしょうか。\n${soft ? 'ご家族のご事情に合わせ、分割のお支払いや公的な制度のご案内も含めて一緒に考えさせていただきます。\n' : ''}${KD.md(KD.daysFromToday(7))}までに、ご都合のよい日時を事務所（生活相談員）までお知らせください。`;
        };
        const m = KD.modal({ title: `督促文の下書き：${r.name} 様（${x.months}か月分）`, wide: true, body: `<div class="chips" style="margin-bottom:10px"><button class="chip on" data-soft="1">やわらかめ</button><button class="chip" data-soft="0">事務的</button></div>${KD.ai.box('AIの督促文（下書き）')}<p class="small muted">※ 送付前に金額・期日を必ず確認してください。郵送・手渡しのどちらにも使えます。</p>`,
          actions: [{ label: 'コピー', onClick: (mm) => { copyText(plain(KD.$('.ai-out', mm))); return false; } }, { label: '送付済みとして記録', cls: 'primary', onClick: () => { KD.db.update('mgmtReceivables', x.id, { status: x.months >= 2 ? '督促状送付' : '電話済', last: KD.ymd(KD.today) }); KD.toast('保存しました'); draw(); } }] });
        const o = KD.$('.ai-out', m);
        KD.ai.write(o, text(true), { think: 600, thinkLabel: 'AIが未収の経過と対応履歴を確認しています' });
        KD.on(m, 'click', '[data-soft]', (ev, b) => { KD.$$('[data-soft]', m).forEach((c) => c.classList.toggle('on', c === b)); KD.ai.write(o, text(b.dataset.soft === '1'), { think: 300 }); });
      });
    },
  });

  /* =====================================================================
   * 9. 予算実績管理・資金繰り表
   * ===================================================================== */
  KD.page({
    id: 'mgmt/budget', area: AREA, group: G2, nav: '予算実績・資金繰り', title: '予算実績管理と資金繰り表',
    desc: '施設別・科目別に、年度予算と実績（累計）の差異と達成率を確認します。資金繰り表は介護報酬の2か月遅れの入金と賞与月を反映し、残高の谷を先に見つけます。',
    render(root) {
      const p = this, F = facs();
      let tab = 'all';
      const now = KD.today, fyStart = now.getMonth() + 1 >= 4 ? now.getFullYear() : now.getFullYear() - 1;
      const fyYm = `${fyStart}-04`;
      const SUBJ = [
        ['介護保険事業収益', 'revenue', 1],
        ['利用者等利用料収益', 'fee', 1],
        ['人件費', 'labor', -1],
        ['給食費（食材費）', 'food', -1],
        ['水道光熱費', 'util', -1],
        ['その他の事業費・事務費', 'other', -1],
      ];
      // 予算＝前年度の水準（12か月前からの3か月平均）を基準に、収入は+1%、人件費は+2%（処遇改善の賃上げ分）で編成した想定
      const budgetOf = (fid, key, sign) => KD.avg(M(fid).slice(0, 3).map((m) => m[key])) * (sign > 0 ? 1.01 : key === 'labor' ? 1.02 : 1.0);
      const act = (fid) => M(fid).filter((m) => m.ym >= fyYm);
      const draw = () => {
        const ids = tab === 'all' ? F.map((f) => f.id) : [tab];
        const n = act(ids[0]).length;
        const rows = SUBJ.map(([name, key, sign]) => {
          const annual = KD.sum(ids.map((id) => budgetOf(id, key, sign))) * 12;
          const bud = (annual * n) / 12, real = KD.sum(ids.map((id) => KD.sum(act(id).map((m) => m[key]))));
          const diff = real - bud;
          return { name, annual, bud, real, diff, rate: (real / bud) * 100, bad: sign > 0 ? diff < 0 : diff > 0, sign };
        });
        const sumBy = (fn, k) => KD.sum(rows.filter(fn).map((r) => r[k]));
        const netB = KD.sum(rows.map((r) => r.bud * r.sign)), netR = KD.sum(rows.map((r) => r.real * r.sign)), netA = KD.sum(rows.map((r) => r.annual * r.sign));
        KD.$$('.tabs button', root).forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
        KD.$('#bgKpi', root).innerHTML =
          KD.kpi('収入の達成率', ((sumBy((r) => r.sign > 0, 'real') / sumBy((r) => r.sign > 0, 'bud')) * 100).toFixed(1), '%', `${fyStart}年4月〜（${n}か月）`) +
          KD.kpi('支出の執行率', ((sumBy((r) => r.sign < 0, 'real') / sumBy((r) => r.sign < 0, 'bud')) * 100).toFixed(1), '%', '経過月数で按分した予算に対して') +
          kpiCls(KD.kpi('収支差額（累計）', man1(netR), '万円', `予算 ${man1(netB)}万円／差 ${sg((netR - netB) / 10000, 0)}万円`), netR < netB ? 'bad' : 'good') +
          KD.kpi('年度末の着地見込み', man1(netR + (netR / Math.max(1, n)) * (12 - n)), '万円', `年度予算 ${man1(netA)}万円`);
        KD.$('#bgTbl', root).innerHTML = KD.table(['科目', '年度予算', '予算（累計）', '実績（累計）', '差異', '達成率・執行率', ''], rows.map((r) => [
          `<b>${r.name}</b><div class="small muted">${r.sign > 0 ? '収入' : '支出'}</div>`, man1(r.annual), man1(r.bud), man1(r.real), `<span class="${r.bad ? 'neg' : 'pos'}">${sg(r.diff / 10000, 0)}</span>`,
          `<div style="min-width:110px">${KD.meter(Math.min(1, r.rate / 110), r.bad ? 'var(--rose)' : 'var(--green)')}<span class="small">${KD.pct(r.rate)}</span></div>`,
          r.bad && Math.abs(r.diff) > 300000 ? '<span class="tag rose">要因確認</span>' : '',
        ]).concat([['<b>収支差額</b>', `<b>${man1(netA)}</b>`, `<b>${man1(netB)}</b>`, `<b>${man1(netR)}</b>`, `<b class="${netR < netB ? 'neg' : 'pos'}">${sg((netR - netB) / 10000, 0)}</b>`, '', '']]), { numCols: [1, 2, 3, 4] });
        const a0 = act(ids[0]);
        KD.chart.bar(KD.$('#bgChart', root), { labels: a0.map((m) => m.label), unit: '円', series: [
          { name: '収入 予算', data: a0.map(() => KD.sum(ids.map((id) => budgetOf(id, 'revenue', 1) + budgetOf(id, 'fee', 1)))), color: '#cfd8d3' },
          { name: '収入 実績', data: a0.map((_, i) => KD.sum(ids.map((id) => sales(act(id)[i])))), color: tab === 'all' ? '#6b4fa0' : fac(tab).color },
        ] });
      };
      /* 資金繰り表（法人全体） */
      const cash = () => {
        const n = M(F[0].id).length;
        const at = (fid, i) => { const a = M(fid); return a[Math.max(0, Math.min(a.length - 1, i))]; }; // 先の月は直近月の水準で予測
        const cols = []; for (let i = n - 3; i <= n + 3; i++) cols.push(i);
        const label = (i) => { const d = new Date(now.getFullYear(), now.getMonth() + (i - (n - 1)), 1); return { m: d.getMonth() + 1, txt: `${d.getMonth() + 1}月`, kind: i < n - 1 ? '実績' : i === n - 1 ? '見込' : '予定' }; };
        const LOAN = 1_450_000;
        let bal = 88_000_000; // 3か月前の月初残高（法人全体の現預金）
        const R = { kaigo: [], fee: [], sub: [], in: [], labor: [], bonus: [], ops: [], loan: [], capex: [], out: [], net: [], bal: [] };
        cols.forEach((i) => {
          const lb = label(i);
          const kaigo = KD.sum(F.map((f) => at(f.id, i - 2).revenue));
          const fee = KD.sum(F.map((f) => at(f.id, i - 1).fee));
          const sub = lb.m === 3 ? 3_375_000 : lb.m === 9 ? 1_200_000 : 0;
          const labor = KD.sum(F.map((f) => at(f.id, i).labor));
          const bonus = lb.m === 6 || lb.m === 12 ? Math.round(labor * 0.62) : 0;
          const ops = KD.sum(F.map((f) => { const m = at(f.id, i); return m.food + m.util + m.other; }));
          const capex = lb.m === 2 ? 4_500_000 : 0;
          const inn = kaigo + fee + sub, outv = labor + bonus + ops + LOAN + capex;
          bal += inn - outv;
          Object.entries({ kaigo, fee, sub, in: inn, labor, bonus, ops, loan: LOAN, capex, out: outv, net: inn - outv, bal }).forEach(([k, v]) => R[k].push(v));
        });
        const minKeep = KD.avg(R.out); // 最低保有の目安＝1か月分の支出
        const L = cols.map(label);
        const head = ['', ...L.map((l) => `${l.txt}<div class="small" style="font-weight:500">${l.kind}</div>`)];
        const r = (name, arr, o = {}) => `<tr ${o.bg ? 'style="background:var(--green-mist)"' : ''}><td class="nowrap">${o.b ? '<b>' + name + '</b>' : name}</td>${arr.map((v) => `<td class="num"><span class="${(o.neg && v < 0) || (o.low && v < minKeep * 1.5) ? 'neg' : ''}">${v ? (o.b ? '<b>' : '') + man1(v) + (o.b ? '</b>' : '') : '—'}</span></td>`).join('')}</tr>`;
        KD.$('#cfTbl', root).innerHTML = KD.table(head, [
          `<tr><td colspan="${cols.length + 1}" class="small muted"><b>収入</b></td></tr>`,
          r('介護報酬（国保連・2か月前の提供分）', R.kaigo), r('利用料（前月分・口座振替）', R.fee), r('補助金・助成金', R.sub), r('収入計', R.in, { b: 1, bg: 1 }),
          `<tr><td colspan="${cols.length + 1}" class="small muted"><b>支出</b></td></tr>`,
          r('人件費（給与・法定福利）', R.labor), r('賞与（6月・12月）', R.bonus), r('給食・光熱・その他経費', R.ops), r('借入金の返済', R.loan), r('設備投資（見守り機器ほか）', R.capex), r('支出計', R.out, { b: 1, bg: 1 }),
          r('差引（収入−支出）', R.net, { neg: 1 }), r('月末の資金残高', R.bal, { b: 1, low: 1 }),
        ], { numCols: cols.map((_, i) => i + 1) });
        KD.chart.line(KD.$('#cfChart', root), { labels: L.map((l) => l.txt + (l.kind === '実績' ? '' : '・' + l.kind)), unit: '万円', series: [{ name: '月末の資金残高', data: R.bal.map((v) => Math.round(v / 10000)), color: '#6b4fa0' }, { name: '最低保有の目安（支出1か月分）', data: R.bal.map(() => Math.round(minKeep / 10000)), color: '#b5575a', dash: true }] });
        const lowI = R.bal.indexOf(Math.min(...R.bal));
        const bonusNear = R.bonus.some((v, i) => v && i <= lowI && lowI - i <= 1);
        KD.$('#cfNote', root).innerHTML = `<div class="alert ${R.bal[lowI] < minKeep * 1.5 ? 'warn' : 'info'}"><b>資金の谷</b><span>${L[lowI].txt}末の残高 約${man1(R.bal[lowI])}万円が、この期間で最も低くなります（${bonusNear ? '賞与の支給に加え、' : ''}介護報酬は2か月遅れで入金されるため）。支出1か月分（約${man1(minKeep)}万円）の1.5倍を下回る月は赤字で表示しています。</span></div>`;
      };
      root.innerHTML = KD.pageHead(p, '<button class="btn" data-act="print">印刷</button>') + `
        <div class="tabs"><button data-t="all">法人合計</button>${F.map((f) => `<button data-t="${f.id}">${KD.esc(f.name)}</button>`).join('')}</div>
        <div class="grid g4" id="bgKpi"></div>
        <div class="grid g-side mt">
          <div class="card"><h2>科目別の予算・実績（${fyStart}年度 累計）</h2><div id="bgTbl"></div><p class="small muted" style="margin:6px 0 0">単位：万円。予算は年度予算を経過月数で按分。収入は達成率、支出は執行率。</p></div>
          <div class="card"><h2>月別の収入（予算と実績）</h2><div id="bgChart"></div></div>
        </div>
        <div class="card mt"><h2>資金繰り表（法人全体・月次）</h2><div id="cfNote"></div><div class="mt" id="cfTbl"></div><div class="mt" id="cfChart"></div>
          <p class="small muted" style="margin:6px 0 0">単位：万円。介護報酬はサービス提供月の翌々月に国保連から入金、利用料は翌月27日の口座振替として計上しています。</p></div>`;
      draw(); cash();
      KD.on(root, 'click', '.tabs button', (e, el) => { tab = el.dataset.t; draw(); });
      KD.on(root, 'click', '[data-act="print"]', () => window.print());
    },
  });

  /* =====================================================================
   * 10. 補助金・助成金の申請期限と実績報告
   * ===================================================================== */
  KD.seed('mgmtSubsidies', () => [
    { id: 'sb1', name: '介護テクノロジー導入支援事業（見守りセンサー・インカム）', cat: '介護ロボット・ICT', fid: 'f1', amount: 4_500_000, rate: '3/4', apply: KD.daysFromToday(9), report: KD.daysFromToday(120), status: '申請準備中', owner: '法人本部 経理', memo: '見積書2社分を取得済み。導入計画書を作成中。' },
    { id: 'sb2', name: 'ICT導入支援事業（介護記録ソフト・タブレット）', cat: '介護ロボット・ICT', fid: 'f2', amount: 1_800_000, rate: '3/4', apply: KD.daysFromToday(-95), report: KD.daysFromToday(4), status: '実績報告準備中', owner: '望月 理恵', memo: '領収書と、導入前後の業務時間の比較データが必要。' },
    { id: 'sb3', name: '介護職員の処遇改善（賃上げ支援）補助金', cat: '処遇改善', fid: 'all', amount: 6_240_000, rate: '定額（職員1人あたり）', apply: KD.daysFromToday(-60), report: KD.daysFromToday(25), status: '交付決定', owner: '法人本部 人事', memo: '賃金改善の実績を職員別に集計して報告。' },
    { id: 'sb4', name: '介護人材確保・職場環境改善等の支援事業', cat: '人材確保', fid: 'all', amount: 2_100_000, rate: '定額', apply: KD.daysFromToday(21), report: KD.daysFromToday(150), status: '申請準備中', owner: '法人本部 人事', memo: '職場環境改善（休憩室・業務の見直し）の計画が要件。' },
    { id: 'sb5', name: '外国人介護人材の受入れ環境整備（日本語学習支援）', cat: '人材確保', fid: 'f1', amount: 400_000, rate: '1/2', apply: KD.daysFromToday(-30), report: KD.daysFromToday(60), status: '交付決定', owner: '杉山 和彦', memo: '日本語教室の受講記録を毎月保存。' },
    { id: 'sb6', name: '社会福祉施設の省エネ設備導入支援（高効率空調・LED）', cat: '省エネ設備', fid: 'f2', amount: 3_200_000, rate: '1/2', apply: KD.daysFromToday(35), report: KD.daysFromToday(200), status: '検討中', owner: '施設管理', memo: '電気料金の前年比データを添付。' },
    { id: 'sb7', name: '感染症対策・簡易陰圧装置の整備（地域医療介護総合確保基金）', cat: '感染対策・防災', fid: 'f3', amount: 970_000, rate: '定額（上限あり）', apply: KD.daysFromToday(-150), report: KD.daysFromToday(-2), status: '実績報告準備中', owner: '鈴木 拓也', memo: '報告期限を過ぎています。県の担当へ連絡済み、明日提出予定。' },
    { id: 'sb8', name: '非常用自家発電設備の整備（BCP・防災）', cat: '感染対策・防災', fid: 'f1', amount: 7_800_000, rate: '3/4', apply: KD.daysFromToday(-200), report: KD.daysFromToday(-40), status: '完了', owner: '法人本部 経理', memo: '額の確定通知を受領・入金済み。' },
  ]);
  KD.page({
    id: 'mgmt/subsidy', area: AREA, group: G2, nav: '補助金・助成金の管理', title: '補助金・助成金の申請期限と実績報告の管理',
    desc: '介護ロボット・ICT導入、処遇改善、人材確保、省エネ設備などの補助金を、申請期限・実績報告期限・状況・金額で一覧管理します。期限切れ・期限間近は色で知らせます。',
    render(root) {
      const p = this;
      const FLOW = ['検討中', '申請準備中', '申請済', '交付決定', '実績報告準備中', '完了'];
      let cat = 'all';
      const appActive = (x) => FLOW.indexOf(x.status) <= 1, repActive = (x) => x.status !== '完了';
      const dueTag = (d, active) => {
        if (!active) return `<span class="small muted">${KD.md(d)}</span>`;
        const n = KD.diffDays(d);
        return `${KD.md(d)}<br><span class="tag ${n < 0 ? 'rose' : n <= 14 ? 'warm' : 'gray'}">${n < 0 ? `${-n}日超過` : n === 0 ? '今日まで' : `あと${n}日`}</span>`;
      };
      const draw = () => {
        const all = KD.db.list('mgmtSubsidies');
        const key = (x) => (x.status === '完了' ? 9e9 : Math.min(appActive(x) ? KD.diffDays(x.apply) : 9e8, KD.diffDays(x.report)));
        const list = all.filter((x) => cat === 'all' || x.cat === cat).sort((a, b) => key(a) - key(b));
        const urgent = all.filter((x) => key(x) <= 14 && key(x) >= 0);
        const over = all.filter((x) => key(x) < 0);
        KD.$('#sbKpi', root).innerHTML = kpiCls(KD.kpi('期限超過', over.length, '件', over.map((x) => KD.esc(x.name.slice(0, 12)) + '…').join('、') || 'なし'), over.length ? 'bad' : '') +
          KD.kpi('14日以内に期限', urgent.length, '件', '申請・実績報告') +
          KD.kpi('申請予定・申請中', man1(KD.sum(all.filter((x) => FLOW.indexOf(x.status) <= 2).map((x) => x.amount))), '万円', '補助額の合計') +
          KD.kpi('交付決定・受給済', man1(KD.sum(all.filter((x) => FLOW.indexOf(x.status) >= 3).map((x) => x.amount))), '万円', `${all.filter((x) => FLOW.indexOf(x.status) >= 3).length}件`);
        KD.$$('.chip[data-cat]', root).forEach((c) => c.classList.toggle('on', c.dataset.cat === cat));
        KD.$('#sbList', root).innerHTML = KD.table(['補助金・助成金', '対象', '補助額（補助率）', '申請期限', '実績報告期限', '状況', '担当・メモ', ''], list.map((x) => [
          `<b>${KD.esc(x.name)}</b><div><span class="tag blue">${KD.esc(x.cat)}</span></div>`, x.fid === 'all' ? '法人全体' : KD.esc(short(fac(x.fid))), `${KD.yen(x.amount)}<div class="small muted">${KD.esc(x.rate)}</div>`,
          dueTag(x.apply, appActive(x)), dueTag(x.report, repActive(x)),
          `<span class="tag ${x.status === '完了' ? 'gray' : x.status === '交付決定' ? '' : x.status.includes('報告') ? 'warm' : 'gold'}">${x.status}</span>`,
          `<span class="small">${KD.esc(x.owner)}<br><span class="muted">${KD.esc(x.memo)}</span></span>`,
          x.status === '完了' ? '' : `<button class="btn sm nowrap" data-next="${x.id}">→ ${FLOW[FLOW.indexOf(x.status) + 1]}</button>`,
        ]), { numCols: [2] });
      };
      const cats = ['介護ロボット・ICT', '処遇改善', '人材確保', '省エネ設備', '感染対策・防災'];
      root.innerHTML = KD.pageHead(p, '<button class="btn primary" data-act="add">＋ 補助金を登録</button>') + `
        <div class="grid g4" id="sbKpi"></div>
        <div class="chips mt"><button class="chip" data-cat="all">すべて</button>${cats.map((c) => `<button class="chip" data-cat="${c}">${c}</button>`).join('')}</div>
        <div class="card mt"><div id="sbList"></div></div>
        <div class="alert info mt"><b>メモ</b><span>補助金は年度ごとに名称・要件・公募時期が変わります。国・県・市の公募情報を確認のうえ登録してください。実績報告には領収書や導入前後の効果データが必要なものが多いので、導入時から記録しておくと安心です。</span></div>`;
      draw();
      KD.on(root, 'click', '.chip[data-cat]', (e, el) => { cat = el.dataset.cat; draw(); });
      KD.on(root, 'click', '[data-next]', (e, el) => { const x = KD.db.find('mgmtSubsidies', el.dataset.next); const nx = FLOW[FLOW.indexOf(x.status) + 1]; KD.db.update('mgmtSubsidies', x.id, { status: nx }); KD.toast(`「${nx}」にしました`); draw(); });
      KD.on(root, 'click', '[data-act="add"]', () => {
        KD.modal({ title: '補助金・助成金を登録', body: `
          <div class="field"><label>名称</label><input class="input" id="sbN" placeholder="例：介護テクノロジー導入支援事業（移乗支援機器）"></div>
          <div class="grid g2" style="gap:0 12px">
            <div class="field"><label>区分</label><select class="input" id="sbC">${cats.map((c) => `<option>${c}</option>`).join('')}</select></div>
            <div class="field"><label>対象</label><select class="input" id="sbF"><option value="all">法人全体</option>${facs().map((f) => `<option value="${f.id}">${KD.esc(f.name)}</option>`).join('')}</select></div>
            <div class="field"><label>補助額（円）</label><input class="input" type="number" id="sbA" value="1000000"></div>
            <div class="field"><label>補助率</label><input class="input" id="sbR" value="3/4"></div>
            <div class="field"><label>申請期限</label><input class="input" type="date" id="sbD1" value="${KD.daysFromToday(30)}"></div>
            <div class="field"><label>実績報告期限</label><input class="input" type="date" id="sbD2" value="${KD.daysFromToday(150)}"></div>
          </div>`,
          actions: [{ label: 'やめる' }, { label: '登録する', cls: 'primary', onClick: (m) => {
            const v = (id) => KD.$('#' + id, m).value;
            if (!v('sbN').trim()) { KD.toast('名称を入力してください'); return false; }
            KD.db.add('mgmtSubsidies', { name: v('sbN'), cat: v('sbC'), fid: v('sbF'), amount: +v('sbA') || 0, rate: v('sbR'), apply: v('sbD1'), report: v('sbD2'), status: '検討中', owner: '法人本部', memo: '' });
            KD.toast('保存しました'); draw();
          } }] });
      });
    },
  });
})();
