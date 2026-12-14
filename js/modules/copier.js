/* 書類の印刷（3Dの詰め所ではコピー機から開く） */
(function () {
  const { esc, $ } = KD;
  const CSS = `
  .cp-doc{background:#fff;border:1px solid var(--line);box-shadow:0 8px 26px rgba(34,49,43,.12);padding:26px 28px;font-size:12.5px;line-height:1.5;color:#222;overflow-x:auto}
  .cp-doc h2{font-size:19px;text-align:center;letter-spacing:.12em;margin:0 0 4px;display:block}
  .cp-doc .meta{display:flex;justify-content:space-between;gap:12px;font-size:12px;margin:8px 0}
  .cp-doc table{width:100%;border-collapse:collapse}
  .cp-doc th,.cp-doc td{border:1px solid #777;padding:4px 5px;vertical-align:top}
  .cp-doc th{background:#f1f3f1;font-weight:700;white-space:nowrap;text-align:center}
  .cp-doc .c{text-align:center}.cp-doc .blank td{height:30px}
  .cp-doc .shift th,.cp-doc .shift td{padding:2px 1px;text-align:center;font-size:11px}.cp-doc .shift td:first-child{text-align:left;white-space:nowrap;padding:2px 5px}
  .cp-doc .box{border:1px solid #777;min-height:74px;padding:5px 7px;margin-bottom:8px}.cp-doc .box b{font-size:12px}
  .cp-doc .sign{display:flex;justify-content:flex-end;margin-top:10px}.cp-doc .sign div{border:1px solid #777;width:66px;height:62px;text-align:center;font-size:11px;margin-left:-1px}
  .cp-item{display:block;width:100%;text-align:left;border:1px solid var(--line);background:#fff;border-radius:12px;padding:10px 13px;cursor:pointer;margin-bottom:8px}
  .cp-item.on{border-color:var(--green);background:var(--green-soft)}.cp-item b{display:block}
  @media print{.cp-doc{border:0;box-shadow:none;padding:0;overflow:visible}.cp-doc tr{break-inside:avoid}.cp-grid{display:block!important}.page-head{display:none}}`;
  const fac = () => KD.facility();
  const head = (t, right = '') => `<h2>${t}</h2><div class="meta"><span>${esc(fac().name)}</span><span>${right || KD.jdate(KD.today)}</span></div>`;
  const sign = (...a) => `<div class="sign">${a.map((x) => `<div>${x}</div>`).join('')}</div>`;
  const table = (hs, rows, cls = '') => `<table class="${cls}"><thead><tr>${hs.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const name = (id) => esc((KD.resident(id) || {}).name || '');

  const DOCS = [
    { id: 'handover', t: '申し送り書', d: '昨日と今日の申し送り（入力内容から）', html() {
      const list = KD.db.list('handovers', (h) => h.facilityId === KD.facilityId() && KD.diffDays(h.date) >= -1).slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
      return head('申し送り書') + table(['日付', '勤務', '区分', '対象', '内容', '記入者'], list.map((h) => [KD.md(h.date), h.shift, h.priority, h.rid ? name(h.rid) + ' 様' : '全体', esc(h.text), esc((KD.staffById(h.from) || {}).name || '')])) + sign('施設長', '看護', '介護');
    } },
    { id: 'record', t: '介護記録一覧（今日）', d: '食事・水分・排泄・バイタルを1枚に', html() {
      const rs = KD.db.list('records', (r) => r.facilityId === KD.facilityId() && r.date === KD.ymd(KD.today));
      return head('介護記録一覧') + table(['氏名', '朝食 主/副', '昼食 主/副', '夕食 主/副', '水分', '尿/便', '体温', '血圧', 'SpO2', '入浴'], rs.map((r) => [name(r.rid), ...['b', 'l', 'd'].map((k) => `<span class="c">${r.meals[k][0]}/${r.meals[k][1]}</span>`), r.water + 'ml', `${r.excretion.urine}/${r.excretion.bowel}`, r.vital.t + '℃', `${r.vital.bpH}/${r.vital.bpL}`, r.vital.spo2 + '%', esc(r.bath || '—')])) + sign('施設長', '看護', '介護');
    } },
    { id: 'shift', t: '勤務表（来月）', d: 'シフト作成画面の内容', wide: true, html() {
      const f = KD.facilityId();
      let sh = KD.db.list('office_shift').filter((x) => x.facilityId === f).sort((a, b) => (a.ym < b.ym ? 1 : -1))[0];
      if (!sh) { KD.pages.find((p) => p.id === 'office/shift').render(document.createElement('div'), {}); sh = KD.db.list('office_shift').find((x) => x.facilityId === f); }
      const [y, m] = sh.ym.split('-').map(Number), n = new Date(y, m, 0).getDate(), days = Array.from({ length: n }, (_, i) => i);
      const st = KD.staff(f).concat(KD.db.list('office_senju', (s) => s.facilityId === f)).filter((s) => sh.cells[s.id]);
      return head(`${y}年${m}月 勤務表`, esc(sh.status || '')) + table(['氏名', ...days.map((d) => `${d + 1}<br>${'日月火水木金土'[new Date(y, m - 1, d + 1).getDay()]}`)], st.map((s) => [esc(s.name), ...days.map((d) => sh.cells[s.id][d] || '')]), 'shift') + '<div class="meta"><span>早 7:00〜16:00 ／ 日 9:00〜18:00 ／ 遅 11:00〜20:00 ／ 夜 16:30〜翌9:30 ／ 明 夜勤明け ／ 休 公休</span></div>';
    } },
    { id: 'patrol', t: '夜間巡視チェック表（白紙）', d: '入居者名入り。手書き用', html() {
      const hs = ['22時', '0時', '2時', '4時', '6時'];
      return head('夜間巡視チェック表', '　　月　　日　夜勤者：　　　　　　') + table(['居室', '氏名', ...hs, '特記'], KD.residents().map((r) => [r.room, esc(r.name) + (r.careLevel >= 4 ? '（体位変換）' : ''), ...hs.map(() => ''), '']), 'blank');
    } },
    { id: 'incident', t: 'ヒヤリハット・事故報告書（白紙）', d: '紙で書きたいとき用', html: () => head('ヒヤリハット・事故報告書', '報告日：　　月　　日　報告者：　　　　　　') + table(['発生日時', '対象者', '場所', '種類'], [['　月　日　　時　　分', '', '居室・トイレ・浴室・食堂・廊下', '転倒・転落・誤薬・誤嚥・その他']], 'blank') + '<br>' + ['発生時の状況', '対応・処置（家族・医師への連絡）', '考えられる原因', '再発防止策'].map((x) => `<div class="box" style="min-height:110px"><b>${x}</b></div>`).join('') + sign('施設長', '看護', '主任') },
    { id: 'visit', t: '面会受付簿（白紙）', d: '玄関・カウンターに置く用紙', html: () => head('面会受付簿', '　　年　　月') + table(['日付', '入室', '退室', 'お名前', '続柄', '入居者名', '体温', '体調'], Array.from({ length: 18 }, () => ['', '', '', '', '', '', '', '良・不良']), 'blank') },
  ];

  KD.seed('copier_log', () => []);
  KD.page({
    id: 'office/print', area: 'office', group: '書類・ルール', nav: '書類の印刷（コピー機）', title: '書類の印刷',
    desc: '入力済みの記録をそのまま紙に。手書き用の様式も、入居者名を入れて印刷できます。',
    render(root, params) {
      const p = this; let cur = DOCS.find((d) => d.id === params.doc) || DOCS[0];
      const page = document.createElement('style'); document.head.appendChild(page);
      const draw = () => {
        page.textContent = `@page{size:A4 ${cur.wide ? 'landscape' : 'portrait'};margin:10mm}`;
        const log = KD.db.list('copier_log', (x) => x.facilityId === KD.facilityId());
        root.innerHTML = `<style>${CSS}</style>` + KD.pageHead(p, '<button class="btn primary" data-cp="print">🖨 印刷する</button>') + `
          <div class="grid cp-grid g-pick">
            <div class="no-print"><div class="card"><h2>印刷する書類</h2>${DOCS.map((d) => `<button class="cp-item ${d === cur ? 'on' : ''}" data-doc="${d.id}"><b>${d.t}</b><span class="small muted">${d.d}</span></button>`).join('')}</div>
              <div class="card mt"><h2>最近の印刷</h2>${log.slice(0, 5).map((x) => `<div class="row small" style="padding:3px 0"><span>${esc(x.t)}</span><span class="right muted">${x.time}</span></div>`).join('') || '<span class="small muted">まだ印刷していません</span>'}</div></div>
            <div><div class="small muted no-print" style="margin-bottom:8px">仕上がりの見本（A4・${cur.wide ? '横' : '縦'}）</div><div class="cp-doc">${cur.html()}</div></div>
          </div>`;
      };
      KD.on(root, 'click', '[data-doc]', (e, el) => { cur = DOCS.find((d) => d.id === el.dataset.doc); draw(); });
      KD.on(root, 'click', '[data-cp]', () => { KD.db.add('copier_log', { facilityId: KD.facilityId(), t: cur.t, time: new Date().toTimeString().slice(0, 5) }); draw(); window.print(); });
      draw();
      return () => page.remove();
    },
  });
})();
