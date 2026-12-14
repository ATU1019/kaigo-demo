/* ② 広報（家族・地域・採用）
 * 家族向け近況レポート／面会予約／施設だより・SNS下書き／入所申込・待機者／入所相談チャット／採用／地域交流
 */
(function () {
  const esc = KD.esc;
  const SLOTS = ['10:00', '11:00', '14:00', '15:00', '16:00'];
  const SLOT_CAP = 2;
  const SN = ['相川', '石原', '上田', '江藤', '大野', '岡本', '片山', '川口', '北村', '久保', '小松', '坂口', '柴田', '杉本', '高木', '竹内', '千葉', '土屋', '中島', '西川', '野口', '橋本', '平野', '藤井', '堀', '前田', '松井', '三浦', '村上', '安田', '横山', '和田'];
  const GY = ['葵', '蓮', '結衣', '悠真', '美月', '大和', '莉子', '颯太', '花', '陽斗', '紗希', '湊', '真央', '遼', '愛', '航'];
  const GO = ['キミ', 'シズ', 'タケ', 'ヨシ', '光子', '和夫', '正雄', '幸雄', '敏子', '節男', '清子', '昭', '政子', '茂雄', 'ハツ', '民子'];
  const GA = ['典子', '洋子', '誠一', '浩', '由美子', '康夫', '美穂', '聡', '恵美', '修'];

  /* ---------- 小道具 ---------- */
  const copyText = (t) => {
    const done = () => KD.toast('コピーしました');
    try { navigator.clipboard.writeText(t).then(done, done); } catch { done(); }
  };
  const plain = (md) => String(md || '').replace(/\*\*/g, '').replace(/^#+\s/gm, '■ ');
  const ymKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const opts = (arr, sel) => arr.map((v) => { const [val, label] = Array.isArray(v) ? v : [v, v]; return `<option value="${esc(val)}" ${String(val) === String(sel) ? 'selected' : ''}>${esc(label)}</option>`; }).join('');
  const chips = (arr, sel, attr) => `<div class="chips">${arr.map((v) => `<button type="button" class="chip ${(Array.isArray(sel) ? sel.includes(v) : sel === v) ? 'on' : ''}" data-${attr}="${esc(v)}">${esc(v)}</button>`).join('')}</div>`;
  const val = (root, sel) => (KD.$(sel, root)?.value ?? '').trim();
  const yearsSince = (ymd) => Math.max(0, Math.floor(KD.diffDays(KD.today, ymd) / 365));
  const cityOf = (fac) => (fac.area.match(/^(.+?[市町村])/) || [, fac.area])[1];
  const plainName = (fac) => fac.name.replace(/\s/g, '');
  const firstLineTitle = (t) => (String(t).split('\n')[0] || '').replace(/^#+\s*/, '').replace(/^[^\p{L}\p{N}「｜]+/u, '').slice(0, 40);

  /** 月カレンダー（.cal）: cellFn(ymd) でセルの中身 */
  function calHtml(y, m0, cellFn, sel) {
    const first = new Date(y, m0, 1), days = new Date(y, m0 + 1, 0).getDate();
    const weeks = Math.ceil((first.getDay() + days) / 7);
    let h = '<div class="cal pr-cal">' + [...'日月火水木金土'].map((d) => `<div class="dow">${d}</div>`).join('');
    for (let i = 0; i < weeks * 7; i++) {
      const d = KD.addDays(first, i - first.getDay()), k = KD.ymd(d);
      h += `<div class="day ${d.getMonth() !== m0 ? 'other' : ''} ${k === KD.ymd(KD.today) ? 'today' : ''} ${k === sel ? 'pr-sel' : ''}" data-day="${k}"><div class="d">${d.getDate()}</div>${cellFn(k)}</div>`;
    }
    return h + '</div>';
  }

  const STYLE = `<style>
  .pr-fr{display:grid;grid-template-columns:340px minmax(0,1fr);gap:16px;align-items:start}
  .pr-letter{background:#fffdf8;border:1px solid #eadfcf;border-radius:8px;box-shadow:0 2px 0 #f1e8da,0 10px 28px rgba(80,60,30,.10);padding:32px 36px 24px;position:relative;font-family:"Shippori Mincho B1","Yu Mincho","Hiragino Mincho ProN",serif}
  .pr-letter:before{content:"";position:absolute;inset:0 0 auto 0;height:6px;background:var(--fc,#e8875a);border-radius:8px 8px 0 0}
  .pr-lt-top{display:flex;justify-content:space-between;align-items:flex-end;gap:10px;flex-wrap:wrap;border-bottom:1px dashed #e0d3bf;padding-bottom:10px;margin-bottom:16px}
  .pr-lt-title{font-size:24px;font-weight:700;letter-spacing:.06em}
  .pr-lt-title small{display:block;font-size:12.5px;letter-spacing:0;color:var(--muted);font-weight:500}
  .pr-snaps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin:4px 6px 20px}
  .pr-snap{background:#fff;padding:7px 7px 5px;box-shadow:0 2px 9px rgba(0,0,0,.13);transform:rotate(-1.8deg)}
  .pr-snap:nth-child(2){transform:rotate(1.3deg)} .pr-snap:nth-child(3){transform:rotate(-.7deg)}
  .pr-snap .ph{aspect-ratio:4/3;display:grid;place-items:center;font-size:44px;position:relative}
  .pr-snap .ph:after{content:"写真（イメージ）";position:absolute;right:5px;bottom:3px;font-size:9.5px;color:rgba(0,0,0,.35);font-family:sans-serif}
  .pr-snap .cap{font-size:12px;text-align:center;margin-top:4px;color:#5b5145}
  .pr-letter .ai-out{font-size:14.5px;line-height:2.05}
  .pr-letter .ai-out h4{color:var(--warm-deep);font-size:15px;border-left:3px solid var(--warm);padding-left:9px;margin:1.1em 0 .3em}
  .pr-lt-foot{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:16px;padding-top:10px;border-top:1px dashed #e0d3bf;font-size:12.5px;color:var(--muted)}
  .pr-snappick{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
  .pr-snappick button{border:1.5px solid var(--line);background:#fff;border-radius:10px;padding:6px 8px;cursor:pointer;font-size:12.5px;text-align:left;display:flex;gap:6px;align-items:center}
  .pr-snappick button.on{border-color:var(--warm);background:var(--warm-soft);font-weight:700}
  .pr-sum{width:100%;font-size:12.5px;border-collapse:collapse}
  .pr-sum td{padding:4px 2px;border-bottom:1px dashed var(--line)} .pr-sum td:last-child{text-align:right;font-weight:700}
  .pr-cal .day{cursor:pointer;min-height:70px} .pr-cal .day.pr-sel{background:var(--warm-soft);border-color:var(--warm);box-shadow:inset 0 0 0 1px var(--warm)}
  .cal .ev.w{background:var(--warm-soft);color:var(--warm-deep)} .cal .ev.b{background:var(--blue-soft);color:var(--blue)} .cal .ev.r{background:var(--rose-soft);color:var(--rose)} .cal .ev.g{background:var(--gold-soft);color:var(--gold)}
  .pr-slot{display:grid;grid-template-columns:62px minmax(0,1fr);gap:10px;padding:9px 0;border-bottom:1px solid var(--line);align-items:start}
  .pr-slot .t{font-weight:800;font-feature-settings:"tnum"}
  .pr-vis{display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:var(--green-mist);border:1px solid var(--line);border-radius:10px;padding:6px 9px;margin-bottom:5px;font-size:13px}
  .pr-vis.done{opacity:.6}
  .pr-kan{display:grid;grid-template-columns:repeat(5,minmax(165px,1fr));gap:10px;overflow-x:auto;padding-bottom:4px}
  .pr-col{background:var(--green-mist);border:1px solid var(--line);border-radius:12px;padding:8px;min-height:220px}
  .pr-col h3{font-size:13px;display:flex;justify-content:space-between;margin:2px 4px 8px}
  .pr-card{background:#fff;border:1px solid var(--line);border-radius:10px;padding:8px 10px;margin-bottom:8px;font-size:12.5px;line-height:1.55}
  .pr-card b{font-size:13.5px}
  .pr-card .mv{display:flex;gap:4px;margin-top:6px}
  .pr-lp{border:1px solid var(--line);border-radius:16px;overflow:hidden;background:#fff;max-width:860px}
  .pr-lp-nav{display:flex;gap:16px;align-items:center;flex-wrap:wrap;padding:10px 20px;font-size:12.5px;border-bottom:1px solid var(--line)}
  .pr-lp-hero{background:linear-gradient(135deg,var(--fc,#1f7a57),#3aa77c);color:#fff;padding:34px 28px;position:relative;overflow:hidden}
  .pr-lp-hero h3{font-size:26px;line-height:1.45;font-family:"Shippori Mincho B1","Yu Mincho",serif}
  .pr-lp-hero:after{content:"";position:absolute;right:-50px;bottom:-70px;width:220px;height:220px;border-radius:50%;background:rgba(255,255,255,.1)}
  .pr-lp-sec{padding:20px 26px;border-top:1px solid var(--line)}
  .pr-lp-sec h4{font-size:16px;margin-bottom:10px}
  .pr-lp-nums{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;text-align:center}
  .pr-lp-nums div{background:var(--cream);border-radius:12px;padding:12px 6px;font-size:12px;color:var(--muted)}
  .pr-lp-nums b{display:block;font-size:24px;color:var(--warm-deep)}
  .pr-lp-jobs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
  .pr-lp-jobs div{border:1px solid var(--line);border-radius:12px;padding:12px;font-size:13px}
  .pr-qa{border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin-bottom:8px}
  .pr-qa label{font-size:12px;font-weight:700;color:var(--muted)}
  .pr-qa textarea{min-height:56px}
  .pr-count{display:flex;gap:10px;align-items:center;flex-wrap:wrap;font-size:12.5px;margin-top:8px}
  .pr-2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:start}
  @media (max-width:1100px){.pr-fr{grid-template-columns:1fr}}
  @media (max-width:860px){.pr-2{grid-template-columns:1fr}.pr-snaps{gap:8px;margin:4px 0 16px}.pr-snap .ph{font-size:32px}.pr-lp-nums{grid-template-columns:repeat(2,minmax(0,1fr))}.pr-lp-jobs{grid-template-columns:1fr}.pr-letter{padding:24px 18px 18px}}
  @media print{.page-head{display:none!important}.pr-letter{box-shadow:none;border:0}.pr-fr{display:block}}
  </style>`;

  /* ---------- 季節 ---------- */
  const SEAS = {
    1: { word: '新春', event: '新年会・書き初め', food: 'お雑煮・七草がゆ', flower: '水仙', tag: 'お正月', snap: ['🎍', '書き初め'] },
    2: { word: '節分', event: '節分の豆まき', food: '一口サイズの恵方巻き', flower: '梅', tag: '節分', snap: ['👹', '節分の豆まき'] },
    3: { word: '春分', event: 'ひな祭り', food: 'ちらし寿司・桜もち', flower: '菜の花', tag: 'ひな祭り', snap: ['🎎', 'ひな祭り'] },
    4: { word: '春', event: 'お花見ドライブ', food: '花見弁当', flower: '桜', tag: 'お花見', snap: ['🌸', 'お花見ドライブ'] },
    5: { word: '新緑', event: '新茶を味わう会', food: '柏もち・新茶', flower: 'つつじ', tag: '新茶', snap: ['🎏', 'こいのぼり'] },
    6: { word: '梅雨', event: 'あじさい鑑賞', food: '水ようかん', flower: 'あじさい', tag: 'あじさい', snap: ['☔', 'あじさい鑑賞'] },
    7: { word: '夏', event: '七夕飾りづくり', food: 'そうめん・すいか', flower: '朝顔', tag: '七夕', snap: ['🎋', '七夕飾り'] },
    8: { word: '盛夏', event: '夏祭り', food: 'とろみ対応のかき氷', flower: 'ひまわり', tag: '夏祭り', snap: ['🏮', '夏祭り'] },
    9: { word: '初秋', event: '敬老会', food: 'お月見団子', flower: '彼岸花', tag: '敬老の日', snap: ['🎑', 'お月見'] },
    10: { word: '秋', event: '秋の運動会', food: '栗ごはん・さつまいも', flower: 'コスモス', tag: '運動会', snap: ['🍠', '焼き芋'] },
    11: { word: '晩秋', event: '紅葉ドライブ', food: '芋煮・柿', flower: '紅葉', tag: '紅葉', snap: ['🍁', '紅葉ドライブ'] },
    12: { word: '師走', event: 'クリスマス会', food: 'クリスマスケーキ・ゆず湯', flower: 'シクラメン', tag: 'クリスマス', snap: ['🎄', 'クリスマス会'] },
  };
  const GREET = {
    1: ['新春の候、皆さまにはお健やかに新年をお迎えのことと存じます', 'あけましておめでとうございます。今年もどうぞよろしくお願いします'],
    2: ['立春とは名ばかりの寒い日が続いております', 'まだまだ寒い日が続きますね'],
    3: ['日ごとに春めいてまいりました', '少しずつ春の気配が感じられるようになりました'],
    4: ['桜の便りが届く季節となりました', '桜がきれいな季節になりましたね'],
    5: ['新緑が目にまぶしい季節となりました', '若葉が気持ちのよい季節ですね'],
    6: ['梅雨の季節を迎え、うっとうしい日が続いております', '雨の日が多くなってきましたね'],
    7: ['暑さが日ごとに増してまいりました', '暑い日が続いていますね'],
    8: ['残暑厳しき折、いかがお過ごしでしょうか', 'まだまだ暑い日が続きますね'],
    9: ['朝夕はいくぶんしのぎやすくなってまいりました', '朝夕が少し涼しくなってきました'],
    10: ['秋も深まり、過ごしやすい季節となりました', '秋らしい、過ごしやすい季節になりました'],
    11: ['晩秋の候、朝晩の冷え込みが感じられるようになりました', '朝晩がぐっと冷えるようになりましたね'],
    12: ['師走を迎え、寒さが一段と厳しくなってまいりました', '今年も残りわずかになりましたね'],
  };
  const SEA = SEAS[KD.today.getMonth() + 1];

  /* ======================================================================
   * 初期データ
   * ==================================================================== */
  KD.seed('prVisits', () => {
    const r = KD.rng(512), out = [];
    const ways = ['対面（面会室）', '対面（面会室）', '対面（居室）', 'オンライン'];
    KD.db.list('facilities').forEach((f) => {
      const rs = KD.db.list('residents', (x) => x.facilityId === f.id);
      for (let d = -14; d <= 24; d++) {
        const dt = KD.addDays(KD.today, d), dow = dt.getDay();
        const n = Math.floor(r() * (dow === 0 || dow === 6 ? 6 : 3)) + (d === 0 ? 3 : 0) + (d > 14 ? -1 : 0);
        const used = {};
        for (let k = 0; k < n; k++) {
          const slot = KD.pick(r, SLOTS);
          if ((used[slot] || 0) >= SLOT_CAP) continue;
          const res = KD.pick(r, rs);
          if (res.family.visitsPerMonth === 0 && r() < 0.85) continue;
          used[slot] = (used[slot] || 0) + 1;
          out.push({ id: KD.uid(), facilityId: f.id, date: KD.ymd(dt), slot, rid: res.id, visitor: res.family.name, relation: res.family.relation, people: 1 + Math.floor(r() * 3), way: KD.pick(r, ways), note: r() < 0.15 ? 'お孫さんも一緒に来訪予定' : '', status: d < 0 ? (r() < 0.1 ? 'キャンセル' : '来訪済') : '予約' });
        }
      }
    });
    return out;
  });

  KD.seed('prLetters', () => {
    const rs = KD.db.list('residents'), out = [];
    // 何人分かは「今月作成済」にしておく（進み具合が見えるように）
    ['f1', 'f2', 'f3'].forEach((fid) => rs.filter((x) => x.facilityId === fid && !x.watch).slice(0, fid === 'f1' ? 5 : 3).forEach((x, i) => {
      out.push({ id: KD.uid(), facilityId: fid, rid: x.id, ym: ymKey(KD.today), tone: i % 2 ? 'soft' : 'polite', text: '', savedAt: KD.daysFromToday(-1 - i), status: i < 2 ? '送付済' : '確認待ち' });
    }));
    return out;
  });

  KD.seed('prPosts', () => {
    const out = [];
    KD.db.list('facilities').forEach((f) => {
      out.push({ id: KD.uid(), facilityId: f.id, date: KD.daysFromToday(-26), media: '施設だより', theme: '行事・イベント', title: `${f.name}だより ${KD.lastMonths(2)[0].label}号`, text: '', status: '公開済' });
      out.push({ id: KD.uid(), facilityId: f.id, date: KD.daysFromToday(-9), media: 'Instagram', theme: '食事・おやつ', title: '手づくりおやつの日', text: '', status: '公開済' });
      out.push({ id: KD.uid(), facilityId: f.id, date: KD.daysFromToday(-2), media: 'ブログ', theme: '地域交流', title: '地域の皆さんとの交流', text: '', status: '確認待ち' });
    });
    return out;
  });

  const SCORE = {
    care: { 1: 5, 2: 10, 3: 30, 4: 40, 5: 50 },
    giver: { '独居': 25, '老老介護': 20, '家族が就労': 12, '家族と同居': 5 },
    place: { '自宅': 10, '病院（退院予定）': 8, '老健': 6, 'サ高住': 6, '他施設': 3 },
    dem: { 'IIIa以上': 15, 'IIb': 10, 'IIa': 6, 'I': 3, 'なし': 0 },
  };
  const scoreOf = (w) => (SCORE.care[w.careLevel] || 0) + (SCORE.giver[w.caregiver] || 0) + (SCORE.place[w.place] || 0) + (SCORE.dem[w.dementia] || 0);

  KD.seed('prWaiting', () => {
    const r = KD.rng(808), out = [];
    let n = 0;
    Object.entries({ f1: 16, f2: 11, f3: 12 }).forEach(([fid, count]) => {
      const list = [];
      for (let i = 0; i < count; i++, n++) {
        const careLevel = fid === 'f1' ? (r() < 0.1 ? 2 : 3 + Math.floor(r() * 3)) : fid === 'f2' ? 1 + Math.floor(r() * 5) : 1 + Math.floor(r() * 3);
        const w = {
          id: KD.uid(), facilityId: fid, name: `${SN[(n * 5 + 2) % SN.length]} ${GO[(n * 3) % GO.length]}`, age: 72 + Math.floor(r() * 22), careLevel,
          appliedAt: KD.daysFromToday(-3 - Math.floor(r() * 420)), place: KD.pick(r, ['自宅', '自宅', '病院（退院予定）', '老健', 'サ高住', '他施設']),
          caregiver: KD.pick(r, ['独居', '老老介護', '家族が就労', '家族と同居']), dementia: fid === 'f3' ? KD.pick(r, ['IIa', 'IIb', 'IIIa以上']) : KD.pick(r, ['なし', 'I', 'IIa', 'IIb', 'IIIa以上']),
          applicant: KD.pick(r, ['長男', '長女', '妻', '夫', '次女', 'ケアマネジャー']), status: '待機', memo: '',
        };
        w.score = scoreOf(w);
        list.push(w);
      }
      list.sort((a, b) => b.score - a.score);
      list[0].status = '入所調整中'; list[0].memo = '入所検討委員会で決定。日程調整中';
      if (fid === 'f1') { list[1].status = '入所調整中'; list[1].memo = '面談日を調整中'; }
      const h = list[Math.min(list.length - 1, 5)]; h.status = '保留'; h.memo = '入院中のため保留';
      out.push(...list);
    });
    return out;
  });

  KD.seed('prTours', () => {
    const r = KD.rng(909), out = [];
    let n = 0;
    ['f1', 'f2', 'f3'].forEach((fid) => {
      [-6, -2, 1, 3, 7, 12].forEach((d, i) => {
        if (fid !== 'f1' && i === 5) return;
        const fam = SN[(n * 7 + 4) % SN.length];
        out.push({ id: KD.uid(), facilityId: fid, date: KD.daysFromToday(d), time: KD.pick(r, ['10:00', '13:30', '15:00']), name: `${fam} ${GA[n % GA.length]}`, relation: KD.pick(r, ['長女', '長男', '妻', '次女']), target: `${fam} ${GO[(n * 5 + 1) % GO.length]}`, careLevel: fid === 'f1' ? 3 + Math.floor(r() * 3) : 1 + Math.floor(r() * 4), people: 1 + Math.floor(r() * 2), status: d < 0 ? '実施済' : '予定', note: KD.pick(r, ['ユニット型の居室を見たい', '費用について詳しく聞きたい', 'ケアマネジャーの紹介', '医療面（たん吸引）の相談', '']) });
        n++;
      });
    });
    return out;
  });

  KD.seed('prConsultLog', () => [
    { id: KD.uid(), facilityId: 'f1', at: KD.daysFromToday(-1) + ' 16:20', name: '（Web相談）', relation: '長女', contact: '電話希望', topics: ['費用', '負担限度額'], summary: '要介護4の母。多床室の月額と、負担限度額認定の対象になるかを知りたい。', status: '対応済' },
    { id: KD.uid(), facilityId: 'f2', at: KD.daysFromToday(0) + ' 09:05', name: '（Web相談）', relation: '長男', contact: 'メール希望', topics: ['空き状況', '見学'], summary: '父が来月退院予定。すぐ入れる空きがあるか、今週末の見学は可能か。', status: '未対応' },
  ]);

  const STAGES = ['応募', '書類選考', '面接', '内定', '入職'];
  KD.seed('prApplicants', () => {
    const r = KD.rng(4321), out = [];
    let n = 0;
    ['f1', 'f2', 'f3'].forEach((fid) => {
      ['応募', '応募', '応募', '書類選考', '書類選考', '面接', '面接', '内定', '入職'].forEach((stage) => {
        const job = KD.pick(r, [['介護職員', '正職員'], ['介護職員', '正職員'], ['介護職員', 'パート'], ['看護職員', 'パート'], ['夜勤専従介護職員', '夜勤専従'], ['生活相談員', '正職員']]);
        const d = -Math.floor(r() * 30) - (STAGES.indexOf(stage) * 5);
        out.push({
          id: KD.uid(), facilityId: fid, name: `${SN[(n * 3 + 7) % SN.length]} ${GY[n % GY.length]}`, age: 20 + Math.floor(r() * 35), job: job[0], employ: job[1],
          route: KD.pick(r, ['自社採用サイト', 'ハローワーク', '求人サイト', '職員紹介', '養成校']), qual: job[0] === '看護職員' ? '看護師' : KD.pick(r, ['介護福祉士', '初任者研修', '実務者研修', '無資格・未経験']),
          appliedAt: KD.daysFromToday(d), stage,
          next: stage === '面接' ? KD.daysFromToday(1 + Math.floor(r() * 6)) + ' ' + KD.pick(r, ['10:00', '14:00', '16:00']) : stage === '内定' ? KD.daysFromToday(4) : stage === '入職' ? KD.daysFromToday(20) : '',
        });
        n++;
      });
    });
    return out;
  });
  KD.seed('prJobs', () => []);

  KD.seed('prVolunteers', () => {
    const r = KD.rng(2468), out = [];
    let n = 0;
    ['f1', 'f2', 'f3'].forEach((fid) => {
      for (let i = 0; i < (fid === 'f3' ? 6 : 8); i++, n++) {
        const grp = KD.pick(r, ['個人', '個人', '傾聴ボランティアの会', '町内会', '大学ボランティアサークル', '音楽サークル']);
        out.push({
          id: KD.uid(), facilityId: fid, name: grp === '大学ボランティアサークル' ? `${SN[(n * 9 + 3) % SN.length]} ${GY[(n + 4) % GY.length]}` : `${SN[(n * 9 + 3) % SN.length]} ${GA[n % GA.length]}`,
          group: grp, acts: [KD.pick(r, ['傾聴・話し相手', '演奏・歌', '書道・手芸の指導', '園芸・草取り', '行事の手伝い', '車いすでの散歩付き添い'])],
          days: KD.pick(r, ['月', '水', '金', '土', '火・木']), since: KD.daysFromToday(-30 - Math.floor(r() * 900)),
          status: i === 0 ? '受付' : i === 1 ? '面談待ち' : i === 5 ? '休止中' : '活動中', last: KD.daysFromToday(-Math.floor(r() * 25)),
        });
      }
    });
    return out;
  });

  KD.seed('prCommunity', () => {
    const out = [];
    const base = [
      [-18, '10:00', '傾聴ボランティア来訪', 'ボランティア', '受入', '傾聴ボランティアの会'],
      [-9, '14:00', '書道教室（ボランティア講師）', 'ボランティア', '受入', '個人ボランティア'],
      [-4, '09:00', '自治会 防災訓練（福祉避難所の確認）', '地域行事', '参加', '自治会'],
      [2, '10:00', '保育園児との交流会', '交流', '受入', '近隣の保育園'],
      [5, '14:00', '傾聴ボランティア来訪', 'ボランティア', '受入', '傾聴ボランティアの会'],
      [8, '13:30', '認知症カフェ「みらいカフェ」', '地域行事', '主催', '施設・地域包括支援センター'],
      [12, '14:00', 'ハーモニカ演奏会', 'ボランティア', '受入', '音楽サークル'],
      [16, '09:30', '中学生 職場体験（2日間）', '交流', '受入', '市立中学校'],
      [19, '14:00', '傾聴ボランティア来訪', 'ボランティア', '受入', '傾聴ボランティアの会'],
      [23, '13:30', '介護者教室「自宅でできる移乗のコツ」', '地域行事', '主催', '施設・地域包括支援センター'],
      [30, '14:00', '書道教室（ボランティア講師）', 'ボランティア', '受入', '個人ボランティア'],
      [36, '10:00', '町内会と合同の餅つき', '地域行事', '会場提供', '町内会'],
    ];
    ['f1', 'f2', 'f3'].forEach((fid) => base.forEach(([d, time, title, kind, role, host]) => {
      if (fid === 'f3' && title.startsWith('中学生')) return;
      const dd = fid === 'f3' && title.startsWith('保育園') ? 1 : d + (fid === 'f2' ? 1 : 0);
      out.push({ id: KD.uid(), facilityId: fid, date: KD.daysFromToday(dd), time, title, kind, role, host, status: dd < 0 ? '実施済' : '予定' });
    }));
    return out;
  });

  /* ======================================================================
   * 1. 家族向け近況レポート ★
   * ==================================================================== */
  const SNAPS = [
    { id: 'season', e: SEA.snap[0], c: SEA.snap[1], bg: '#fde2d3,#f6c4a6' },
    { id: 'song', e: '🎤', c: '歌のレクリエーション', bg: '#e3f1e9,#c2e2cf' },
    { id: 'exercise', e: '🤸', c: '午前の体操', bg: '#e4eef9,#c5daf1', like: '体操' },
    { id: 'tea', e: '🍵', c: 'お茶の時間', bg: '#eef3dc,#d7e4b2', like: 'お茶の時間' },
    { id: 'garden', e: '🌼', c: '中庭のお散歩', bg: '#fdf3d2,#f6e09c', like: '庭の花を見ること' },
    { id: 'coloring', e: '🎨', c: '塗り絵の時間', bg: '#f3e6f4,#e2c8e6', like: '塗り絵' },
    { id: 'sumo', e: '📺', c: '相撲中継を観戦', bg: '#ece6dc,#d8ccb7', like: '相撲中継' },
    { id: 'knit', e: '🧶', c: '編み物', bg: '#fbe4e6,#f2c3c8', like: '編み物' },
    { id: 'photo', e: '📷', c: '昔の写真のお話', bg: '#e9e9ef,#cfd0dc', like: '昔の写真の話' },
    { id: 'enka', e: '🎶', c: '演歌を聴く時間', bg: '#e6f0f3,#c6dde5', like: '演歌を聴くこと' },
    { id: 'snack', e: '🍰', c: 'おやつの時間', bg: '#fdeee2,#f7d6bb' },
    { id: 'family', e: '👪', c: 'ご家族と面会', bg: '#e9f4ee,#cbe6d6' },
  ];
  const FRIENDLY = {
    '表情穏やか。居室でテレビを見て過ごされる。': ['穏やかな表情で、お部屋でテレビをご覧になって過ごされる時間が多くありました', 'お部屋でテレビを見ながら、のんびり過ごされることが多かったです'],
    'レクリエーション（歌）に参加。笑顔が多く見られた。': ['歌のレクリエーションでは、笑顔がたくさん見られました', '歌のレクリエーションでは、にこにこ笑顔で歌われていました'],
    '午後、ホールで他利用者と談笑。': ['午後はホールで、ほかの入居者の方とのおしゃべりを楽しまれています', '午後はホールで、お仲間とのおしゃべりを楽しんでいます'],
    '体操に参加。最後まで立位で行えた。': ['体操では、最後まで立ったままの姿勢で取り組まれました', '体操では、最後まで立ったままがんばっていました'],
    '夕食後、自室で早めに休まれる。': ['夕食後はお部屋で、早めにゆっくりとお休みになる日もありました', '夕ごはんのあとは、お部屋で早めに休む日もありました'],
    '口腔ケア実施。義歯洗浄。': ['毎食後の歯みがき・入れ歯のお手入れも、欠かさず続けています', '食後の歯みがきと入れ歯のお手入れも続けています'],
  };
  const LIKE_TOPIC = { '演歌を聴くこと': '演歌', '庭の花を見ること': '庭の花', '相撲中継': '相撲', '昔の写真の話': '昔の写真', 'お茶の時間': 'お茶', '塗り絵': '塗り絵', '編み物': '編み物', '体操': '体操' };
  const WATCH_LABEL = { 'meal-down': '食事量の低下', fever: '一時的な発熱', bedsore: '皮膚の赤み（褥瘡）', fall: '転倒・ふらつき', night: '夜間の不穏' };

  function famStats(res, monthKey) {
    let recs = KD.recordsOf(res.id, 30);
    const prev = new Date(KD.today.getFullYear(), KD.today.getMonth() - 1, 1);
    let month = KD.today.getMonth() + 1;
    if (monthKey === 'prev') { month = prev.getMonth() + 1; const k = ymKey(prev); const f = recs.filter((x) => x.date.startsWith(k)); if (f.length) recs = f; }
    const meals = recs.map(KD.mealAvg);
    const notes = recs.flatMap((x) => x.notes.map((n) => ({ ...n, date: x.date })));
    const baths = recs.filter((x) => x.bath);
    const bathKinds = {}; baths.forEach((b) => (bathKinds[b.bath] = (bathKinds[b.bath] || 0) + 1));
    const bathType = Object.entries(bathKinds).sort((a, b) => b[1] - a[1])[0]?.[0] || '一般浴';
    const feverRec = recs.find((x) => x.vital.t >= 37.5);
    const ws = KD.db.list('weights', (w) => w.rid === res.id).slice().sort((a, b) => (a.month < b.month ? -1 : 1));
    const wNow = ws.length ? ws[ws.length - 1].kg : res.baseWeight;
    const wPrev = ws.length ? (ws[ws.length - 4] || ws[0]).kg : res.baseWeight;
    const visits = KD.db.list('prVisits', (v) => v.rid === res.id && v.status === '来訪済' && KD.diffDays(v.date) > -31).length;
    return {
      recs, days: recs.length, month,
      meal: KD.avg(meals), mealLast: KD.avg(meals.slice(-10)), mealFirst: KD.avg(meals.slice(0, Math.max(1, meals.length - 10))),
      water: KD.avg(recs.map((x) => x.water)), baths: baths.length, bathType,
      notes, lek: notes.filter((n) => n.tag === 'レク').length, reha: notes.filter((n) => n.tag === 'リハ').length, famCalls: notes.filter((n) => n.tag === '家族').length,
      maxT: recs.length ? Math.max(...recs.map((x) => x.vital.t)) : 36.5, feverDate: feverRec?.date, wNow, wDiff: Math.round((wNow - wPrev) * 10) / 10, visits,
    };
  }

  function famText(res, s, o) {
    const fac = KD.facility(), P = o.tone === 'polite', v = o.variant || 0;
    const t = (a, b) => (P ? a : b);
    const alt = (arr) => arr[v % arr.length];
    const given = res.name.split(' ')[1] || res.name;
    const who = t(`${res.name}様`, `${given}さん`), whoS = t(`${given}様`, `${given}さん`);
    const fam = t(`${res.family.name}様`, `${res.family.name}さま`);
    const wari = (x) => Math.max(1, Math.round(x / 10));
    const m = s.month, winter = [12, 1, 2].includes(m), summer = [7, 8].includes(m);
    const dayOf = (d) => KD.md(d).replace(/\(.\)/, '');
    const topicW = LIKE_TOPIC[res.likes] || res.likes;

    // 毎日のごようす
    const daily = [];
    const seen = new Set(), friendly = [];
    s.notes.forEach((n) => { const f = FRIENDLY[n.text]; if (f && !seen.has(n.text)) { seen.add(n.text); friendly.push(f[P ? 0 : 1]); } });
    if (v % 2) friendly.reverse();
    if (s.lek) daily.push(t(`この1か月、レクリエーションには${s.lek}回ご参加くださいました。`, `この1か月で、レクリエーションに${s.lek}回参加しました。`));
    friendly.slice(0, o.short ? 1 : 3).forEach((f) => daily.push(f + '。'));
    if (s.reha && !friendly.some((f) => f.includes('体操'))) daily.push(t(`体操にも${s.reha}回参加され、体を動かす時間を大切にされています。`, `体操にも${s.reha}回参加して、体を動かしています。`));
    daily.push(alt([
      t(`${res.likes}がお好きな${whoS}。職員との会話の中でも、${topicW}の話題になると表情がぱっと明るくなります。`, `${res.likes}が大好きな${whoS}。${topicW}の話になると、とてもいいお顔をされます。`),
      t(`職員と${topicW}のお話をされる時間を、とても楽しみにされているご様子です。`, `職員と${topicW}の話をする時間を、楽しみにしてくれています。`),
    ]));
    if (m === KD.today.getMonth() + 1) daily.push(t(`今月はホールで${SEA.event}の準備も進めており、${whoS}にも飾りつけを手伝っていただいています。`, `今月は${SEA.event}の準備中で、${whoS}も飾りつけを手伝ってくれています。`));

    // お食事
    const meal = [];
    if (res.watch === 'meal-down' || s.mealLast < s.mealFirst - 12) {
      meal.push(t(
        `ここ10日ほど、お食事のペースが少しゆっくりになり、主食を残される日が見られます（直近の平均でおよそ${wari(s.mealLast)}割）。お疲れが出やすい時間帯を避けたり、食べやすい形や量を工夫したりと、看護師・管理栄養士と相談しながら対応しております。`,
        `ここ10日ほど、ごはんのペースが少しゆっくりになっています（最近は平均でおよそ${wari(s.mealLast)}割）。食べやすい形や量を、看護師・栄養士と相談しながら工夫しています。`));
      meal.push(t('ご自宅でお好きだった食べ物や味つけがございましたら、ぜひ教えていただけますと幸いです。', 'おうちで好きだった食べ物や味つけがあれば、ぜひ教えてください。'));
    } else if (s.meal >= 75) {
      meal.push(alt([t(`お食事は毎食しっかり召し上がっており、平均するとおよそ${wari(s.meal)}割です。`, `ごはんは毎回しっかり食べていて、平均でおよそ${wari(s.meal)}割です。`), t(`食欲は安定しており、毎食およそ${wari(s.meal)}割を召し上がっています。`, `食欲も安定していて、毎食およそ${wari(s.meal)}割食べています。`)]));
    } else {
      meal.push(t(`日によって量に波はありますが、平均しておよそ${wari(s.meal)}割を召し上がっています。`, `日によって量に波はありますが、平均でおよそ${wari(s.meal)}割食べています。`));
    }
    if (res.diet !== '常食') meal.push(t(`お食事は${res.diet}で${res.water !== 'なし' ? '、お飲み物にはとろみをつけて' : ''}、むせ込みのないよう見守っています。`, `お食事は${res.diet}で${res.water !== 'なし' ? '、飲み物にはとろみをつけて' : ''}、むせないように見守っています。`));
    meal.push(t(`水分は1日平均およそ${Math.round(s.water / 50) * 50}mlお取りいただいています。`, `お水やお茶は、1日におよそ${Math.round(s.water / 50) * 50}ml飲めています。`));

    // おからだ
    const body = [];
    if (s.baths) body.push(t(`入浴は${s.bathType}で${s.baths}回、さっぱりと気持ちよく入られています。`, `お風呂は${s.bathType}で${s.baths}回。さっぱりと気持ちよさそうでした。`));
    if (Math.abs(s.wDiff) < 0.6) body.push(t(`体重は${s.wNow}kgで、大きな変化はございません。`, `体重は${s.wNow}kgで、大きな変わりはありません。`));
    else if (s.wDiff < 0) body.push(t(`体重は${s.wNow}kgで、3か月前と比べて${Math.abs(s.wDiff)}kgほど減っています。お食事の工夫とあわせて、毎月の測定で注意深く見守ってまいります。`, `体重は${s.wNow}kgで、3か月前より${Math.abs(s.wDiff)}kgほど減っています。毎月はかりながら見守っていきます。`));
    else body.push(t(`体重は${s.wNow}kgで、3か月前より${s.wDiff}kgほど増えています。`, `体重は${s.wNow}kgで、3か月前より${s.wDiff}kgほど増えました。`));
    const care = [];
    if (res.watch === 'fever' || s.maxT >= 37.5) care.push(t(`${s.feverDate ? dayOf(s.feverDate) + 'ごろに' : ''}一時的にお熱（37度台）が出ましたが、看護師が様子を見ながら水分補給などを行い、現在は落ち着いて過ごされています。`, `${s.feverDate ? dayOf(s.feverDate) + 'ごろに' : ''}少しお熱（37度台）が出ましたが、看護師がこまめに様子を見て、今は落ち着いています。`));
    if (res.watch === 'bedsore') care.push(t('おしりの皮膚に赤みがあり、看護師が毎日お手当てをしております。少しずつ小さくなってきておりますので、どうぞご安心ください。姿勢を変えるお手伝いも続けています。', 'おしりの皮膚に少し赤みがあり、看護師が毎日お手当てしています。だんだん小さくなってきているので、安心してくださいね。'));
    if (res.watch === 'fall') care.push(t('立ち上がりの際にふらつかれることがあるため、職員がそばで見守り、ベッドまわりの環境も整えております。', '立ち上がるときに少しふらつくことがあるので、職員がそばで見守っています。'));
    if (res.watch === 'night') care.push(t('夜中に目を覚まされ、「家に帰りたい」とお話しされることがございます。その際は職員がお話をうかがい、温かいお茶を召し上がって落ち着いてお休みになっています。日中に体を動かす時間を増やす工夫もしております。', '夜中に目が覚めて「家に帰りたい」と話されることがあります。職員がお話を聞いて、温かいお茶で落ち着いて休めています。'));
    if (!res.watch && s.maxT < 37.5) body.push(alt([t('体温・血圧も安定しており、お元気に過ごされています。', '体温も血圧も安定していて、元気に過ごしています。'), t('健康面では大きな変わりなく、安定して過ごされています。', '体調は安定していて、大きな変わりはありません。')]));

    // ご家族へ
    const famL = [];
    if (s.visits) famL.push(t(`先日はご面会にお越しいただき、誠にありがとうございました。${whoS}もとてもうれしそうなご様子でした。`, `先日は面会に来てくださり、ありがとうございました。${whoS}もとてもうれしそうでした。`));
    else if (s.famCalls) famL.push(t('お電話をいただき、ありがとうございました。', 'お電話ありがとうございました。'));
    if (!s.visits) famL.push(t('お時間のございます折に、ぜひ面会にお越しください。面会は予約制で、お電話またはWebからご予約いただけます。', 'お時間があるときに、ぜひ会いに来てください。面会はWebからも予約できます。'));
    famL.push(t(`次にお会いになる際は、${topicW}のお話をしていただくと、きっとお喜びになると思います。`, `会いに来られたときは、${topicW}の話をしてみてください。きっと喜ばれますよ。`));
    const closing = P
      ? `${winter ? '寒さ厳しき折' : summer ? '暑さ厳しき折' : '季節の変わり目'}、ご家族の皆さまもどうぞご自愛くださいませ。今後とも${fac.name}をよろしくお願い申し上げます。`
      : `${winter ? '寒い日が続きますので' : summer ? '暑い日が続きますので' : '季節の変わり目なので'}、ご家族の皆さまもどうぞお体に気をつけてお過ごしください。`;

    const greet = GREET[m] || GREET[12];
    const intro = t(
      `${fam}\n${greet[0]}。日頃より${fac.name}の運営にご理解とご協力を賜り、心より御礼申し上げます。${who}の${m}月のご様子をお知らせいたします。`,
      `${fam}\nこんにちは、${fac.name}です。${greet[1]}。${who}のこの1か月のご様子をお届けします。`);

    if (o.short) {
      return [intro, daily.slice(0, 2).join(''), meal[0], [...care, ...body].slice(0, 2).join(''), famL[famL.length - 1], closing].join('\n');
    }
    const sec = P
      ? ['# 毎日のごようす', '# お食事のこと', '# おからだのこと', '# ご家族の皆さまへ']
      : ['# 毎日のこと', '# ごはんのこと', '# 体のこと', '# ご家族のみなさまへ'];
    return [intro, sec[0], daily.join(''), sec[1], meal.join(''), sec[2], [...body, ...care].join(''), sec[3], famL.join(''), closing].join('\n');
  }

  KD.page({
    id: 'pr/family-report', area: 'pr', group: 'ご家族', nav: '家族向け近況レポート', title: '家族向け近況レポート（毎月の便り）', ai: true,
    desc: '日々の介護記録（食事・入浴・体重・レクの様子）から、ご家族あての毎月の便りをAIが下書きします。体調面の注意点は、ご家族向けのやさしい言葉に置き換えます。',
    render(root, params) {
      const p = this, fac = KD.facility(), rs = KD.residents();
      if (!rs.length) { root.innerHTML = KD.pageHead(p) + '<div class="card empty">入居者が登録されていません</div>'; return; }
      const staffName = (KD.staff().find((x) => x.role === '生活相談員') || KD.me()).name;
      const st = { rid: params.rid && rs.some((x) => x.id === params.rid) ? params.rid : (rs.find((x) => x.watch) || rs[0]).id, month: 'cur', tone: 'polite', variant: 0, short: false, snaps: null, text: '' };
      const res = () => KD.resident(st.rid);
      const defSnaps = (r, s) => { const like = SNAPS.find((x) => x.like === r.likes); return [...new Set(['season', like ? like.id : 'tea', s.visits ? 'family' : s.lek ? 'song' : 'snack'])].slice(0, 3); };
      const thisYm = () => ymKey(st.month === 'prev' ? new Date(KD.today.getFullYear(), KD.today.getMonth() - 1, 1) : KD.today);
      const prevM = new Date(KD.today.getFullYear(), KD.today.getMonth() - 1, 1).getMonth() + 1;

      root.innerHTML = STYLE + KD.pageHead(p, '<a class="btn no-print" href="#/pr/visit">面会予約へ</a>') + `
        <div class="grid g4 no-print" id="prFamKpi"></div>
        <div class="pr-fr mt">
          <div class="card no-print">
            <h2>便りの設定</h2>
            <div class="field"><label>入居者</label><select class="input" id="prRid">${opts(rs.map((x) => [x.id, `${x.name}（${x.unit}・${KD.careLabel(x.careLevel)}）${x.watch ? ' ⚠' : ''}`]), st.rid)}</select></div>
            <div class="field"><label>対象月</label><select class="input" id="prMonth">${opts([['cur', `${KD.today.getMonth() + 1}月号（直近30日の記録から）`], ['prev', `${prevM}月号（前月分の記録から）`]], st.month)}</select></div>
            <div class="field"><label>文章のトーン</label><div class="chips"><button class="chip on" data-tone="polite">ていねい</button><button class="chip" data-tone="soft">やわらか</button></div></div>
            <div class="field"><label>添える写真（3枚まで）</label><div class="pr-snappick" id="prSnapPick"></div></div>
            <div id="prWatch"></div>
            <div class="field mt"><label>AIが読み込んだ記録</label><div id="prSum"></div></div>
            <button class="btn ai" data-act="gen" style="width:100%;justify-content:center">★ 便りを作成する</button>
          </div>
          <div>
            <div id="prLetter"></div>
            <div class="row mt no-print">
              <span class="ai-chip">AI</span><span class="small muted">下書きです。送付前に内容をご確認ください。</span>
              <span class="right"></span>
              <button class="btn sm" data-act="alt">別の言い回し</button>
              <button class="btn sm" data-act="short" id="prShortBtn">もっと短く</button>
              <button class="btn sm" data-act="copy">コピー</button>
              <button class="btn sm" data-act="save">保存</button>
              <button class="btn sm primary" data-act="print">印刷</button>
            </div>
          </div>
        </div>
        <div class="card mt no-print"><h2>今月の便りの作成状況 <span class="muted small" style="font-weight:500">— ${esc(fac.name)}</span></h2><div id="prStatus"></div></div>`;

      const drawKpi = () => {
        const ym = ymKey(KD.today), done = new Set(KD.db.list('prLetters', (l) => l.facilityId === fac.id && l.ym === ym).map((l) => l.rid));
        const nDone = rs.filter((x) => done.has(x.id)).length;
        const sent = KD.db.list('prLetters', (l) => l.facilityId === fac.id && l.ym === ym && l.status === '送付済').length;
        const vis = KD.db.list('prVisits', (v) => v.facilityId === fac.id && v.status !== 'キャンセル' && v.date.startsWith(ym)).length;
        KD.$('#prFamKpi', root).innerHTML =
          KD.kpi('今月の便り 作成済', nDone, `/${rs.length}名`, KD.meter(nDone / rs.length, 'var(--warm)')) +
          KD.kpi('送付済', sent, '通', '郵送・メールで送付') +
          KD.kpi('体調面で配慮が必要な方', rs.filter((x) => x.watch).length, '名', 'やさしい言い回しで記載') +
          KD.kpi('今月の面会（予約含む）', vis, '組', 'ご家族とのつながり');
      };
      const drawStatus = () => {
        const ym = ymKey(KD.today);
        const letters = KD.db.list('prLetters', (l) => l.facilityId === fac.id && l.ym === ym);
        KD.$('#prStatus', root).innerHTML = KD.table(['入居者', 'ユニット', 'ご家族', '配慮事項', '状態', ''], rs.map((x) => {
          const l = letters.find((y) => y.rid === x.id);
          return [`${KD.avatar(x.name, 26)} ${esc(x.name)}`, esc(x.unit), `${esc(x.family.name)}（${esc(x.family.relation)}）`, x.watch ? `<span class="tag rose">${WATCH_LABEL[x.watch]}</span>` : '<span class="muted small">—</span>',
            l ? `<span class="tag ${l.status === '送付済' ? '' : 'gold'}">${l.status}</span>${l.status !== '送付済' ? ` <button class="btn sm" data-sent="${l.id}">送付済にする</button>` : ''}` : '<span class="tag gray">未作成</span>',
            `<button class="btn sm" data-pick="${x.id}">${x.id === st.rid ? '表示中' : '選ぶ'}</button>`];
        }));
      };
      const drawSide = () => {
        const r = res(), s = famStats(r, st.month);
        if (!st.snaps) st.snaps = defSnaps(r, s);
        KD.$('#prSnapPick', root).innerHTML = SNAPS.map((x) => `<button type="button" class="${st.snaps.includes(x.id) ? 'on' : ''}" data-snap="${x.id}"><span style="font-size:18px">${x.e}</span>${esc(x.c)}</button>`).join('');
        KD.$('#prWatch', root).innerHTML = r.watch ? `<div class="alert warn"><b>配慮</b><div>体調面のお知らせ（${WATCH_LABEL[r.watch]}）を含みます。AIがご家族向けのやさしい言い回しに置き換えます。送付前に看護師・相談員の確認をおすすめします。</div></div>` : '';
        const trend = s.mealLast < s.mealFirst - 8 ? ' <span class="down">↓</span>' : '';
        KD.$('#prSum', root).innerHTML = `<table class="pr-sum">
          <tr><td>記録日数</td><td>${s.days}日分</td></tr>
          <tr><td>食事量（主食・平均）</td><td>${Math.round(s.meal / 10)}割 ／ 直近10日 ${Math.round(s.mealLast / 10)}割${trend}</td></tr>
          <tr><td>水分（1日平均）</td><td>${Math.round(s.water)}ml</td></tr>
          <tr><td>入浴</td><td>${s.baths}回（${esc(s.bathType)}）</td></tr>
          <tr><td>レク・体操への参加</td><td>${s.lek + s.reha}回</td></tr>
          <tr><td>最高体温</td><td class="${s.maxT >= 37.5 ? 'down' : ''}">${s.maxT.toFixed(1)}℃</td></tr>
          <tr><td>体重（3か月比）</td><td>${s.wNow}kg（${s.wDiff > 0 ? '+' : ''}${s.wDiff}）</td></tr>
          <tr><td>面会・ご家族の連絡</td><td>${s.visits}回 ／ ${s.famCalls}回</td></tr></table>`;
      };
      const drawLetter = () => {
        const r = res(), s = famStats(r, st.month);
        const snaps = st.snaps.map((id) => SNAPS.find((x) => x.id === id)).filter(Boolean);
        KD.$('#prLetter', root).innerHTML = `<div class="pr-letter" style="--fc:${fac.color}">
          <div class="pr-lt-top"><div class="pr-lt-title">${s.month}月のおたより<small>${esc(r.family.name)}様（${esc(r.family.relation)}）へ ／ ${esc(r.name)}様のご様子</small></div><div class="small muted" style="text-align:right">${esc(fac.name)}<br>${KD.jdate(KD.today)}</div></div>
          ${snaps.length ? `<div class="pr-snaps">${snaps.map((x) => `<div class="pr-snap"><div class="ph" style="background:linear-gradient(135deg,${x.bg})">${x.e}</div><div class="cap">${esc(x.c)}</div></div>`).join('')}</div>` : ''}
          <div class="ai-out" id="prLtBody">${st.text ? KD.ai.md(st.text) : '<div class="ai-placeholder">「★ 便りを作成する」を押すと、30日分の介護記録から、ご家族あての便りをAIが書きます。</div>'}</div>
          <div class="pr-lt-foot"><span>${esc(fac.name)}　${esc(r.unit)}ユニット</span><span>担当：${esc(staffName)}（生活相談員）</span></div></div>`;
        KD.$('#prShortBtn', root).textContent = st.short ? '元の長さに戻す' : 'もっと短く';
      };
      const gen = () => {
        const r = res(), s = famStats(r, st.month);
        st.text = famText(r, s, st);
        drawLetter();
        KD.ai.write(KD.$('#prLtBody', root), st.text, { thinkLabel: `AIが${r.name}様の${s.days}日分の記録を読み込んでいます` });
      };
      const reset = () => { st.text = ''; st.snaps = null; st.variant = 0; drawSide(); drawLetter(); };

      drawKpi(); drawSide(); drawLetter(); drawStatus();
      if (params.auto) gen();

      KD.$('#prRid', root).onchange = (e) => { st.rid = e.target.value; reset(); drawStatus(); };
      KD.$('#prMonth', root).onchange = (e) => { st.month = e.target.value; reset(); };
      KD.on(root, 'click', '[data-tone]', (e, el) => { st.tone = el.dataset.tone; KD.$$('[data-tone]', root).forEach((b) => b.classList.toggle('on', b === el)); if (st.text) gen(); });
      KD.on(root, 'click', '[data-snap]', (e, el) => {
        const id = el.dataset.snap, i = st.snaps.indexOf(id);
        if (i >= 0) st.snaps.splice(i, 1); else { if (st.snaps.length >= 3) st.snaps.shift(); st.snaps.push(id); }
        drawSide(); drawLetter();
      });
      KD.on(root, 'click', '[data-pick]', (e, el) => { st.rid = el.dataset.pick; KD.$('#prRid', root).value = st.rid; reset(); drawStatus(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
      KD.on(root, 'click', '[data-sent]', (e, el) => { KD.db.update('prLetters', el.dataset.sent, { status: '送付済' }); KD.toast('送付済にしました'); drawKpi(); drawStatus(); });
      KD.on(root, 'click', '[data-act]', (e, el) => {
        const a = el.dataset.act;
        if (a === 'gen') gen();
        if (a === 'alt') { st.variant++; gen(); }
        if (a === 'short') { st.short = !st.short; gen(); }
        if (!['copy', 'save', 'print'].includes(a)) return;
        if (!st.text) { KD.toast('先に「便りを作成する」を押してください'); return; }
        if (a === 'copy') copyText(plain(st.text));
        if (a === 'print') window.print();
        if (a === 'save') {
          const ym = thisYm(), ex = KD.db.list('prLetters', (l) => l.rid === st.rid && l.ym === ym)[0];
          if (ex) KD.db.update('prLetters', ex.id, { text: st.text, tone: st.tone, savedAt: KD.ymd(KD.today), status: '確認待ち' });
          else KD.db.add('prLetters', { facilityId: fac.id, rid: st.rid, ym, tone: st.tone, text: st.text, savedAt: KD.ymd(KD.today), status: '確認待ち' });
          KD.toast('保存しました（確認待ち）'); drawKpi(); drawStatus();
        }
      });
    },
  });

  /* ======================================================================
   * 2. 面会予約
   * ==================================================================== */
  KD.page({
    id: 'pr/visit', area: 'pr', group: 'ご家族', nav: '面会予約', title: '面会予約フォームとカレンダー',
    desc: `面会は1枠30分・各枠${SLOT_CAP}組まで（${SLOTS.join('／')}）。ご家族のWeb予約と電話予約をひとつのカレンダーで管理します。`,
    render(root) {
      const p = this, fac = KD.facility(), rs = KD.residents();
      const st = { y: KD.today.getFullYear(), m: KD.today.getMonth(), sel: KD.ymd(KD.today) };
      const list = () => KD.db.list('prVisits', (v) => v.facilityId === fac.id);
      const live = (d) => list().filter((v) => v.date === d && v.status !== 'キャンセル');
      const FULL = SLOTS.length * SLOT_CAP;

      root.innerHTML = STYLE + KD.pageHead(p, '<button class="btn primary" data-act="focus">＋ 予約を追加</button>') + `
        <div class="grid g4" id="vKpi"></div>
        <div class="grid g-side mt">
          <div class="card"><div class="row" style="margin-bottom:10px"><h2 style="margin:0" id="vTitle"></h2><span class="right"></span><button class="btn sm" data-act="prev">‹ 前月</button><button class="btn sm" data-act="today">今月</button><button class="btn sm" data-act="next">次月 ›</button></div><div id="vCal"></div>
            <div class="small muted" style="margin-top:8px"><span class="tag warm">面会 n組</span> 予約数　<span class="tag rose">満</span> 全枠うまり　日付を押すと右に一覧</div></div>
          <div class="card"><h2 id="vDayTitle"></h2><div id="vDay"></div></div>
        </div>
        <div class="grid g2 mt">
          <div class="card" id="vFormCard"><h2>予約を追加</h2>
            <div class="grid g2" style="gap:0 12px">
              <div class="field"><label>面会日</label><input class="input" type="date" id="vDate" value="${st.sel}" min="${KD.ymd(KD.today)}"></div>
              <div class="field"><label>時間枠</label><select class="input" id="vSlot"></select></div>
              <div class="field"><label>入居者</label><select class="input" id="vRid">${opts(rs.map((x) => [x.id, `${x.name}（${x.unit}）`]))}</select></div>
              <div class="field"><label>面会方法</label><select class="input" id="vWay">${opts(['対面（面会室）', '対面（居室）', 'オンライン'])}</select></div>
              <div class="field"><label>面会者のお名前</label><input class="input" id="vName"></div>
              <div class="field"><label>続柄</label><input class="input" id="vRel"></div>
              <div class="field"><label>人数</label><select class="input" id="vNum">${opts([1, 2, 3, 4].map((n) => [n, n + '名']))}</select></div>
              <div class="field"><label>備考</label><input class="input" id="vNote" placeholder="例：お孫さんも一緒に"></div>
            </div>
            <div class="alert info small" style="margin-bottom:10px"><b>感染対策</b><div>来訪時に検温・手指消毒・マスク着用をお願いしています。発熱・風邪症状のある方はオンライン面会へご案内します。</div></div>
            <button class="btn primary" data-act="add">予約を登録する</button>
          </div>
          <div class="card"><h2>面会のお声がけ候補</h2><p class="small muted" style="margin-top:-4px">直近30日に面会がなく、今後の予約もない方です。家族向けの便りで面会のご案内を添えましょう。</p><div id="vInvite"></div></div>
        </div>`;

      const drawKpi = () => {
        const days = (a, b) => list().filter((v) => v.status !== 'キャンセル' && KD.diffDays(v.date) >= a && KD.diffDays(v.date) <= b).length;
        const ym = ymKey(KD.today), t = live(KD.ymd(KD.today));
        const mon = list().filter((v) => v.status !== 'キャンセル' && v.date.startsWith(ym));
        KD.$('#vKpi', root).innerHTML = KD.kpi('今日の面会', t.length, '組', `残り枠 ${FULL - t.length}`) + KD.kpi('今後7日間', days(0, 6), '組') +
          KD.kpi('今月の面会（予約含む）', mon.length, '組') + KD.kpi('うちオンライン', mon.filter((v) => v.way === 'オンライン').length, '組', '遠方のご家族');
      };
      const drawCal = () => {
        KD.$('#vTitle', root).textContent = `${st.y}年${st.m + 1}月`;
        KD.$('#vCal', root).innerHTML = calHtml(st.y, st.m, (d) => { const n = live(d).length; return n ? `<span class="ev ${n >= FULL ? 'r' : 'w'}">${n >= FULL ? '満' : '面会'} ${n}組</span>` : ''; }, st.sel);
      };
      const drawDay = () => {
        KD.$('#vDayTitle', root).innerHTML = `${KD.md(st.sel)}の面会 ${st.sel === KD.ymd(KD.today) ? '<span class="tag">今日</span>' : ''}`;
        const all = list().filter((v) => v.date === st.sel);
        KD.$('#vDay', root).innerHTML = SLOTS.map((sl) => {
          const vs = all.filter((v) => v.slot === sl), n = vs.filter((v) => v.status !== 'キャンセル').length;
          return `<div class="pr-slot"><div><div class="t">${sl}</div><span class="tag ${n >= SLOT_CAP ? 'rose' : n ? 'gold' : ''}">${n >= SLOT_CAP ? '満' : `空${SLOT_CAP - n}`}</span></div><div>${vs.map((v) => {
            const r = KD.resident(v.rid);
            return `<div class="pr-vis ${v.status !== '予約' ? 'done' : ''}"><b>${esc(r?.name || '')}様</b><span class="small">${esc(v.visitor)}（${esc(v.relation)}）${v.people}名・${esc(v.way)}${v.note ? '・' + esc(v.note) : ''}</span>
              <span class="right"></span>${v.status === '予約' ? `<button class="btn sm" data-done="${v.id}">来訪済</button><button class="btn sm danger" data-cancel="${v.id}">取消</button>` : `<span class="tag ${v.status === 'キャンセル' ? 'gray' : ''}">${v.status}</span>`}</div>`;
          }).join('') || '<span class="small muted">予約なし</span>'}</div></div>`;
        }).join('');
      };
      const drawSlots = () => {
        const sel = KD.$('#vSlot', root), d = KD.$('#vDate', root).value, cur = sel.value;
        sel.innerHTML = SLOTS.map((sl) => { const n = live(d).filter((v) => v.slot === sl).length; return `<option value="${sl}" ${n >= SLOT_CAP ? 'disabled' : ''} ${sl === cur && n < SLOT_CAP ? 'selected' : ''}>${sl}（${n >= SLOT_CAP ? '満' : '残り' + (SLOT_CAP - n)}）</option>`; }).join('');
        if (sel.selectedOptions[0]?.disabled) { const o = [...sel.options].find((x) => !x.disabled); if (o) o.selected = true; }
      };
      const fillFam = () => { const r = KD.resident(KD.$('#vRid', root).value); if (r) { KD.$('#vName', root).value = r.family.name; KD.$('#vRel', root).value = r.family.relation; } };
      const drawInvite = () => {
        const has = new Set(list().filter((v) => v.status !== 'キャンセル' && KD.diffDays(v.date) > -31).map((v) => v.rid));
        const c = rs.filter((x) => !has.has(x.id));
        KD.$('#vInvite', root).innerHTML = c.length ? KD.table(['入居者', 'ご家族', '面会頻度', ''], c.slice(0, 8).map((x) => [esc(x.name), `${esc(x.family.name)}（${esc(x.family.relation)}）`, `月${x.family.visitsPerMonth}回程度`, `<a class="btn sm" href="#/pr/family-report?rid=${x.id}">便りを作る</a>`])) : '<div class="empty">全員のご家族が直近で面会されています</div>';
      };
      const all = () => { drawKpi(); drawCal(); drawDay(); drawSlots(); drawInvite(); };
      all(); fillFam();

      KD.$('#vDate', root).onchange = () => drawSlots();
      KD.$('#vRid', root).onchange = fillFam;
      KD.on(root, 'click', '[data-day]', (e, el) => { st.sel = el.dataset.day; if (KD.diffDays(st.sel) >= 0) KD.$('#vDate', root).value = st.sel; drawCal(); drawDay(); drawSlots(); });
      KD.on(root, 'click', '[data-done]', (e, el) => { KD.db.update('prVisits', el.dataset.done, { status: '来訪済' }); KD.toast('来訪済にしました'); all(); });
      KD.on(root, 'click', '[data-cancel]', (e, el) => { KD.db.update('prVisits', el.dataset.cancel, { status: 'キャンセル' }); KD.toast('予約を取り消しました'); all(); });
      KD.on(root, 'click', '[data-act]', (e, el) => {
        const a = el.dataset.act;
        if (a === 'prev' || a === 'next') { const d = new Date(st.y, st.m + (a === 'next' ? 1 : -1), 1); st.y = d.getFullYear(); st.m = d.getMonth(); drawCal(); }
        if (a === 'today') { st.y = KD.today.getFullYear(); st.m = KD.today.getMonth(); st.sel = KD.ymd(KD.today); drawCal(); drawDay(); }
        if (a === 'focus') KD.$('#vFormCard', root).scrollIntoView({ behavior: 'smooth' });
        if (a === 'add') {
          const date = val(root, '#vDate'), slot = val(root, '#vSlot'), rid = val(root, '#vRid'), name = val(root, '#vName');
          if (!date || !slot || !rid || !name) { KD.toast('日付・時間枠・入居者・お名前を入れてください'); return; }
          if (KD.diffDays(date) < 0) { KD.toast('過去の日付は予約できません'); return; }
          if (live(date).filter((v) => v.slot === slot).length >= SLOT_CAP) { KD.toast('この枠は満員です。別の時間をお選びください'); return; }
          KD.db.add('prVisits', { facilityId: fac.id, date, slot, rid, visitor: name, relation: val(root, '#vRel') || 'ご家族', people: +val(root, '#vNum') || 1, way: val(root, '#vWay'), note: val(root, '#vNote'), status: '予約' });
          st.sel = date; const d = new Date(date + 'T00:00'); st.y = d.getFullYear(); st.m = d.getMonth();
          KD.$('#vNote', root).value = '';
          KD.toast(`${KD.md(date + 'T00:00')} ${slot} の面会を登録しました`); all();
        }
      });
    },
  });

  /* ======================================================================
   * 3. 施設だより・ブログ・SNS ★
   * ==================================================================== */
  const MEDIA = ['施設だより', 'ブログ', 'Instagram', 'Facebook'];
  const THEMES = ['行事・イベント', '季節の話題', '食事・おやつ', '職員紹介', 'リハビリ・体操', '地域交流'];
  const MEDIA_LIMIT = { 'Instagram': [2200, '2,200字以内（冒頭の約125字がフィードに表示）'], 'Facebook': [500, '読まれやすいのは500字程度まで'], 'ブログ': [1500, '800〜1,500字が目安'], '施設だより': [1200, 'A4 1枚でおよそ1,200字'] };
  const defaultKw = (theme) => ({
    '行事・イベント': `${SEA.event}, 手づくりの飾り, 笑顔`, '季節の話題': `${SEA.flower}, ${SEA.word}`, '食事・おやつ': `${SEA.food}, 行事食, おいしい`,
    '職員紹介': '介護福祉士, 入職3年目, チームワーク', 'リハビリ・体操': '体操, 歩行練習', '地域交流': '保育園, 子どもたち, 笑顔',
  }[theme] || '');

  function postText(fac, media, theme, kws, v) {
    const k1 = kws[0] || SEA.event, k2 = kws[1] || SEA.flower, k3 = kws[2] || '笑顔';
    const alt = (arr) => arr[v % arr.length];
    const m = KD.today.getMonth() + 1;
    const body = {
      '行事・イベント': [`先日、ホールで「${k1}」を行いました。${k2}の準備は、入居者の皆さんと職員が一緒に進めてきたものです。`, `当日は、普段はお部屋で過ごされることの多い方もホールに集まり、あちこちで${k3}が広がりました。`],
      '季節の話題': [`${m}月に入り、${SEA.word}らしさを感じる季節になりました。施設のまわりでは${k1}が見頃を迎えています。`, `入居者の皆さんと${k2}の話をしながら、季節の移ろいを感じるひとときを過ごしています。`],
      '食事・おやつ': [`今月の行事食は「${k1}」。管理栄養士と調理スタッフが、季節の味を楽しんでいただけるよう工夫しました。`, `ソフト食・刻み食の方にも同じ献立を楽しんでいただけるよう、形や柔らかさを一人ひとりに合わせています。「${k3}」の声もたくさんいただきました。`],
      '職員紹介': [`今回は、${fac.name}で働く職員をご紹介します。${k1}の資格を持つ、${k2}のスタッフです。`, `「入居者さんの${k3}を見られるのが、いちばんのやりがいです」と話してくれました。`],
      'リハビリ・体操': [`${fac.name}では、毎日午前に「${k1}」の時間を設けています。機能訓練指導員と一緒に、無理のない範囲で体を動かしています。`, `${k2}など、生活の中の動作を大切にした内容で、「続けているうちに立ち上がりが楽になった」という声も聞かれます。`],
      '地域交流': [`先日、近くの${k1}から${k2}が遊びに来てくれました。`, `一緒に歌ったり手遊びをしたりと、入居者の皆さんの表情がぱっと明るくなり、${k3}あふれる時間になりました。`],
    }[theme];
    const title = alt([`${theme === '職員紹介' ? 'スタッフ紹介' : k1}｜${fac.name}の${SEA.word}`, `${k1}のひととき`, `${fac.name}より ${m}月のお知らせ`]);
    const emo = { '行事・イベント': '🎉', '季節の話題': '🍃', '食事・おやつ': '🍽️', '職員紹介': '👋', 'リハビリ・体操': '💪', '地域交流': '🤝' }[theme];
    const kind = fac.type.includes('特別養護') ? '特養' : fac.type.includes('有料') ? '介護付き有料老人ホーム' : 'グループホーム';
    const tags = [...new Set(['介護', '老人ホーム', kind, cityOf(fac), plainName(fac), SEA.tag, ...kws.map((k) => k.replace(/[\s・、,#]/g, ''))])].filter(Boolean).map((x) => '#' + x);
    if (media === 'Instagram') {
      return `${emo} ${title}\n\n${body[0]}\n${body[1]}\n\n${alt(['ご家族の皆さま、地域の皆さま、いつもありがとうございます😊', '見学はいつでも受け付けています。プロフィールのリンクからどうぞ🌿'])}\n\n${tags.join(' ')} #介護職 #高齢者施設`;
    }
    if (media === 'Facebook') {
      return `${emo} ${title}\n\n${body.join('')}\n\n${fac.name}では、ご家族や地域の皆さまとのつながりを大切にしています。見学・ご相談は随時受け付けていますので、お気軽にお問い合わせください。\n\n${tags.slice(0, 5).join(' ')}`;
    }
    if (media === 'ブログ') {
      return `# ${title}\n\nこんにちは、${fac.name}です。${alt([`${SEA.word}の候、皆さまいかがお過ごしでしょうか。`, '今回は施設での様子をお届けします。'])}\n\n# 当日の様子\n${body[0]}\n${body[1]}\n\n# 職員より\n準備の段階から入居者の皆さんに声をかけ、できることは一緒に取り組んでいただきました。「次は何をする？」と楽しみにしてくださる声が、私たちの励みになっています。\n\n# 見学・お問い合わせ\n${fac.name}（${fac.area}）では、見学を随時受け付けています。ご入居のご相談、ボランティアのお申し出もお気軽にどうぞ。`;
    }
    return `# ${fac.name}だより ${m}月号\n\n${GREET[m][0]}。ご家族の皆さまには、日頃より当施設の運営にご理解・ご協力をいただき、ありがとうございます。\n\n# 今月のトピック：${k1}\n${body[0]}${body[1]}\n\n# 栄養士より\n今月の行事食は「${SEA.food}」を予定しています。食べやすい形態でもお楽しみいただけるよう工夫してまいります。\n\n# 来月の予定\n- ${SEAS[(m % 12) + 1].event}\n- 誕生日会（毎月第3金曜）\n- 傾聴ボランティアの来訪（隔週）\n\n# お知らせ\n- 面会はWeb予約もご利用いただけます\n- 感染症の流行期は、オンライン面会へご案内する場合があります`;
  }

  KD.page({
    id: 'pr/posts', area: 'pr', group: '発信', nav: '施設だより・SNS投稿', title: '施設だより・ブログ・SNS投稿の下書き', ai: true,
    desc: '媒体とテーマ、キーワードを選ぶだけで、施設だより・ブログ・Instagram・Facebook の下書きをAIが作ります。個人が特定される表現がないかも自動でチェックします。',
    render(root) {
      const p = this, fac = KD.facility();
      const st = { media: 'Instagram', theme: '行事・イベント', variant: 0, text: '' };
      const posts = () => KD.db.list('prPosts', (x) => x.facilityId === fac.id);
      root.innerHTML = STYLE + KD.pageHead(p) + `
        <div class="grid g4" id="psKpi"></div>
        <div class="pr-2 mt">
          <div class="card">
            <h2>何を書きますか？</h2>
            <div class="field"><label>媒体</label>${chips(MEDIA, st.media, 'media')}</div>
            <div class="field"><label>テーマ</label>${chips(THEMES, st.theme, 'theme')}</div>
            <div class="field"><label>キーワード（読点・カンマ区切り）</label><input class="input" id="psKw" value="${esc(defaultKw(st.theme))}"></div>
            <div class="alert info small"><b>掲載の配慮</b><div>写真は掲載同意書のある方のみ、顔がわからない構図で。氏名（イニシャル含む）・居室番号・病名・要介護度は載せません。背景の掲示物や名札にも注意してください。</div></div>
            <div class="row mt"><button class="btn ai" data-act="gen">★ 下書きを作成</button><button class="btn" data-act="alt">別の言い回し</button></div>
            <div id="psCheck" class="mt"></div>
          </div>
          <div>
            ${KD.ai.box('AIの下書き')}
            <div class="pr-count" id="psCount"></div>
            <div class="row mt"><button class="btn sm" data-act="copy">コピー</button><button class="btn sm" data-act="save">下書き保存</button><button class="btn sm primary" data-act="review">施設長に確認依頼</button></div>
          </div>
        </div>
        <div class="card mt"><h2>投稿・発行の管理</h2><div id="psList"></div></div>`;
      const out = KD.$('.ai-out', root);
      const kws = () => val(root, '#psKw').split(/[,、，\s]+/).filter(Boolean).slice(0, 6);
      const drawKpi = () => {
        const ym = ymKey(KD.today), ps = posts();
        KD.$('#psKpi', root).innerHTML = KD.kpi('今月の発信', ps.filter((x) => x.date.startsWith(ym)).length, '件') + KD.kpi('確認待ち', ps.filter((x) => x.status === '確認待ち').length, '件', '施設長の承認待ち') +
          KD.kpi('公開済（累計）', ps.filter((x) => x.status === '公開済').length, '件') + KD.kpi('今月のおすすめ話題', `<span style="font-size:18px">${esc(SEA.event)}</span>`, '', `${esc(SEA.flower)}・${esc(SEA.food)}`);
      };
      const drawList = () => {
        KD.$('#psList', root).innerHTML = KD.table(['日付', '媒体', 'テーマ', 'タイトル', '状態', ''], posts().slice().sort((a, b) => (a.date < b.date ? 1 : -1)).map((x) => [KD.md(x.date), `<span class="tag ${x.media === 'Instagram' ? 'rose' : x.media === 'Facebook' ? 'blue' : x.media === 'ブログ' ? 'gold' : ''}">${esc(x.media)}</span>`, esc(x.theme), esc(x.title),
          `<span class="tag ${x.status === '公開済' ? '' : x.status === '確認待ち' ? 'gold' : 'gray'}">${x.status}</span>`,
          x.status === '公開済' ? '' : `<button class="btn sm" data-next="${x.id}">${x.status === '下書き' ? '確認依頼' : '承認して公開済に'}</button>`]));
      };
      const check = () => {
        const txt = val(root, '#psKw') + '\n' + st.text;
        const hits = [];
        KD.db.list('residents').forEach((r) => { const g = r.name.split(' ')[1]; if (txt.includes(r.name) || txt.includes(r.name.replace(' ', '')) || (g && g.length >= 2 && txt.includes(g + 'さん')) || (g && txt.includes(g + '様'))) hits.push(`入居者の氏名「${r.name}」`); });
        [['号室', '居室番号'], ['要介護', '要介護度'], ['認知症の', '病名・症状'], ['麻痺', '病名・症状'], ['糖尿病', '病名・症状']].forEach(([w, l]) => { if (txt.includes(w)) hits.push(`${l}（「${w}」）`); });
        KD.$('#psCheck', root).innerHTML = hits.length ? `<div class="alert bad"><b>要確認</b><div>個人が特定されるおそれ：${[...new Set(hits)].map(esc).join('、')}。表現を変えるか、ご本人・ご家族の同意を確認してください。</div></div>` : '<div class="alert ok"><b>OK</b><div>個人が特定される語は見つかりませんでした。</div></div>';
      };
      const count = () => {
        const [lim, note] = MEDIA_LIMIT[st.media];
        const n = [...plain(st.text)].length, tags = (st.text.match(/#[^\s#]+/g) || []).length;
        KD.$('#psCount', root).innerHTML = st.text ? `<span class="tag ${n > lim ? 'rose' : ''}">${n.toLocaleString()}文字</span>${tags ? `<span class="tag blue">ハッシュタグ ${tags}個</span>` : ''}<span class="muted">${st.media}：${note}</span>` : '';
      };
      const gen = async () => {
        st.text = postText(fac, st.media, st.theme, kws(), st.variant);
        KD.$('#psCount', root).innerHTML = '';
        check();
        await KD.ai.write(out, st.text, { thinkLabel: `${st.media}向けに文章を組み立てています` });
        if (out.isConnected) count();
      };
      drawKpi(); drawList(); check();
      KD.on(root, 'click', '[data-media]', (e, el) => { st.media = el.dataset.media; KD.$$('[data-media]', root).forEach((b) => b.classList.toggle('on', b === el)); if (st.text) gen(); });
      KD.on(root, 'click', '[data-theme]', (e, el) => { st.theme = el.dataset.theme; KD.$$('[data-theme]', root).forEach((b) => b.classList.toggle('on', b === el)); KD.$('#psKw', root).value = defaultKw(st.theme); check(); });
      KD.$('#psKw', root).oninput = check;
      KD.on(root, 'click', '[data-next]', (e, el) => { const x = KD.db.find('prPosts', el.dataset.next); KD.db.update('prPosts', x.id, { status: x.status === '下書き' ? '確認待ち' : '公開済' }); KD.toast('更新しました'); drawKpi(); drawList(); });
      KD.on(root, 'click', '[data-act]', (e, el) => {
        const a = el.dataset.act;
        if (a === 'gen') { st.variant = 0; gen(); return; }
        if (a === 'alt') { st.variant++; gen(); return; }
        if (!st.text) { KD.toast('先に「下書きを作成」を押してください'); return; }
        if (a === 'copy') copyText(st.media === 'Instagram' || st.media === 'Facebook' ? st.text : plain(st.text));
        if (a === 'save' || a === 'review') {
          KD.db.add('prPosts', { facilityId: fac.id, date: KD.ymd(KD.today), media: st.media, theme: st.theme, title: firstLineTitle(st.text), text: st.text, status: a === 'save' ? '下書き' : '確認待ち' });
          KD.toast(a === 'save' ? '下書きを保存しました' : '施設長に確認を依頼しました'); drawKpi(); drawList();
        }
      });
    },
  });

  /* ======================================================================
   * 4. 入所申込・見学予約・待機者リスト
   * ==================================================================== */
  KD.page({
    id: 'pr/admission', area: 'pr', group: '入所', nav: '入所申込・待機者', title: '入所申込・見学予約と待機者リスト',
    desc: '入所申込を受け付けると、要介護度・介護者の状況・現在の居所などから優先度点数をつけて待機者リストに並べます。入所検討委員会の資料づくりにも使えます。',
    render(root) {
      const p = this, fac = KD.facility();
      const st = { kind: '入所申込', filter: 'すべて' };
      const wl = () => KD.db.list('prWaiting', (w) => w.facilityId === fac.id).slice().sort((a, b) => b.score - a.score);
      const tours = () => KD.db.list('prTours', (t) => t.facilityId === fac.id).slice().sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1));
      const L = KD.latest(fac.id), occupied = Math.round((fac.capacity * L.occupancy) / 100), vacant = Math.max(0, fac.capacity - occupied);
      const isTok = fac.type.includes('特別養護');

      root.innerHTML = STYLE + KD.pageHead(p, '<a class="btn" href="#/pr/consult-chat">入所相談チャットへ</a>') + `
        <div class="grid g4" id="adKpi"></div>
        <div class="grid g-side mt">
          <div class="card"><div class="row" style="margin-bottom:8px"><h2 style="margin:0">待機者リスト</h2><span class="right"></span>${chips(['すべて', '待機', '入所調整中', '保留'], st.filter, 'wf')}</div><div id="adList"></div>
            <p class="small muted" style="margin:8px 0 0">優先度点数＝要介護度（最大50）＋介護者の状況（最大25）＋現在の居所（最大10）＋認知症の程度（最大15）。${isTok ? '特養は原則要介護3以上（要介護1・2は特例入所の要件を確認）。' : ''}</p></div>
          <div class="card"><h2>受付フォーム</h2>
            <div class="field">${chips(['入所申込', '見学予約'], st.kind, 'kind')}</div>
            <div id="adForm"></div>
          </div>
        </div>
        <div class="card mt"><h2>見学予約</h2><div id="adTours"></div></div>`;

      const drawKpi = () => {
        const w = wl().filter((x) => x.status !== '入所済' && x.status !== '辞退');
        KD.$('#adKpi', root).innerHTML = KD.kpi('空床', vacant, '床', `定員${fac.capacity}・稼働率${L.occupancy}%`) + KD.kpi('待機者', w.length, '名', `うち優先度70点以上 ${w.filter((x) => x.score >= 70).length}名`) +
          KD.kpi('入所調整中', w.filter((x) => x.status === '入所調整中').length, '名') + KD.kpi('今後の見学予約', tours().filter((t) => t.status === '予定').length, '件');
      };
      const drawList = () => {
        const rows = wl().filter((w) => st.filter === 'すべて' || w.status === st.filter);
        KD.$('#adList', root).innerHTML = KD.table(['順位', '氏名', '要介護度', '申込日', '居所・介護者', '点数', '状況'], rows.map((w, i) => [
          i + 1, `<b>${esc(w.name)}</b><div class="small muted">${w.age}歳・申込者：${esc(w.applicant)}</div>`, `${KD.careLabel(w.careLevel)}${isTok && w.careLevel < 3 ? ' <span class="tag gold">特例</span>' : ''}`,
          `${KD.md(w.appliedAt)}<div class="small muted">${-KD.diffDays(w.appliedAt)}日待ち</div>`, `<span class="small">${esc(w.place)}<br>${esc(w.caregiver)}・認知症${esc(w.dementia)}</span>`,
          `<b>${w.score}</b>${KD.meter(w.score / 100, w.score >= 70 ? 'var(--warm)' : '')}`,
          `<select class="input" style="padding:4px 6px;font-size:12.5px;min-width:110px" data-ws="${w.id}">${opts(['待機', '入所調整中', '保留', '入所済', '辞退'], w.status)}</select>${w.memo ? `<div class="small muted">${esc(w.memo)}</div>` : ''}`]), { numCols: [5] });
      };
      const drawForm = () => {
        const f = (id, label, input) => `<div class="field"><label>${label}</label>${input || `<input class="input" id="${id}">`}</div>`;
        KD.$('#adForm', root).innerHTML = st.kind === '入所申込'
          ? `<div class="grid g2" style="gap:0 10px">${f('adName', '入所希望者 氏名')}${f('adAge', '年齢', '<input class="input" id="adAge" type="number" value="85">')}
             ${f('adCare', '要介護度', `<select class="input" id="adCare">${opts([1, 2, 3, 4, 5].map((n) => [n, KD.careLabel(n)]), isTok ? 3 : 2)}</select>`)}
             ${f('adDem', '認知症の程度', `<select class="input" id="adDem">${opts(Object.keys(SCORE.dem), 'IIa')}</select>`)}
             ${f('adPlace', '現在の居所', `<select class="input" id="adPlace">${opts(Object.keys(SCORE.place))}</select>`)}
             ${f('adGiver', '介護者の状況', `<select class="input" id="adGiver">${opts(Object.keys(SCORE.giver))}</select>`)}
             ${f('adApp', '申込者（続柄）', '<input class="input" id="adApp" value="長女">')}${f('adMemo', 'メモ', '<input class="input" id="adMemo" placeholder="例：来月退院予定">')}</div>
             <div id="adScore" class="small" style="margin-bottom:10px"></div><button class="btn primary" data-act="addw">申込を受け付けて待機者リストへ</button>`
          : `<div class="grid g2" style="gap:0 10px">${f('tName', '来訪者 氏名')}${f('tRel', '入所希望者との続柄', '<input class="input" id="tRel" value="長男">')}
             ${f('tTarget', '入所希望者 氏名')}${f('tCare', '要介護度', `<select class="input" id="tCare">${opts([1, 2, 3, 4, 5].map((n) => [n, KD.careLabel(n)]), 3)}</select>`)}
             ${f('tDate', '見学日', `<input class="input" type="date" id="tDate" value="${KD.daysFromToday(3)}" min="${KD.ymd(KD.today)}">`)}${f('tTime', '時間', `<select class="input" id="tTime">${opts(['10:00', '11:00', '13:30', '15:00'])}</select>`)}
             ${f('tNum', '人数', `<select class="input" id="tNum">${opts([1, 2, 3].map((n) => [n, n + '名']))}</select>`)}${f('tNote', 'ご希望・ご質問', '<input class="input" id="tNote" placeholder="例：費用について聞きたい">')}</div>
             <p class="small muted" style="margin-top:0">見学は所要30〜40分。生活相談員がご案内します。</p><button class="btn primary" data-act="addt">見学予約を登録</button>`;
        updScore();
      };
      const updScore = () => {
        const el = KD.$('#adScore', root); if (!el) return;
        const w = { careLevel: +val(root, '#adCare'), dementia: val(root, '#adDem'), place: val(root, '#adPlace'), caregiver: val(root, '#adGiver') };
        const sc = scoreOf(w), rank = wl().filter((x) => x.score > sc && ['待機', '入所調整中'].includes(x.status)).length + 1;
        el.innerHTML = `<div class="alert ${sc >= 70 ? 'warn' : 'info'}"><b>${sc}点</b><div>要介護度 ${SCORE.care[w.careLevel]}・介護者 ${SCORE.giver[w.caregiver]}・居所 ${SCORE.place[w.place]}・認知症 ${SCORE.dem[w.dementia]}　→ 現在の待機者の中で <b>${rank}番目</b> の見込み${isTok && w.careLevel < 3 ? '（要介護1・2は特例入所の要件確認が必要）' : ''}</div></div>`;
      };
      const drawTours = () => {
        KD.$('#adTours', root).innerHTML = KD.table(['日時', '来訪者', '入所希望者', 'ご希望', '状況', ''], tours().map((t) => [
          `${KD.md(t.date)} ${t.time}${KD.diffDays(t.date) === 0 ? ' <span class="tag">今日</span>' : ''}`, `${esc(t.name)}（${esc(t.relation)}）${t.people}名`, `${esc(t.target)}・${KD.careLabel(t.careLevel)}`, esc(t.note || '—'),
          `<span class="tag ${t.status === '予定' ? 'warm' : t.status === '実施済' ? '' : 'gray'}">${t.status}</span>`,
          t.status === '予定' ? `<button class="btn sm" data-tour="${t.id}">実施済</button>` : t.status === '実施済' ? `<button class="btn sm" data-t2w="${t.id}">申込へ進む</button>` : '']));
      };
      drawKpi(); drawList(); drawForm(); drawTours();

      root.addEventListener('change', (e) => {
        if (e.target.matches('[data-ws]')) { KD.db.update('prWaiting', e.target.dataset.ws, { status: e.target.value }); KD.toast('状況を更新しました'); drawKpi(); }
        if (e.target.closest('#adForm')) updScore();
      });
      KD.on(root, 'click', '[data-wf]', (e, el) => { st.filter = el.dataset.wf; KD.$$('[data-wf]', root).forEach((b) => b.classList.toggle('on', b === el)); drawList(); });
      KD.on(root, 'click', '[data-kind]', (e, el) => { st.kind = el.dataset.kind; KD.$$('[data-kind]', root).forEach((b) => b.classList.toggle('on', b === el)); drawForm(); });
      KD.on(root, 'click', '[data-tour]', (e, el) => { KD.db.update('prTours', el.dataset.tour, { status: '実施済' }); KD.toast('見学を実施済にしました'); drawKpi(); drawTours(); });
      KD.on(root, 'click', '[data-t2w]', (e, el) => {
        const t = KD.db.find('prTours', el.dataset.t2w);
        st.kind = '入所申込'; KD.$$('[data-kind]', root).forEach((b) => b.classList.toggle('on', b.dataset.kind === st.kind)); drawForm();
        KD.$('#adName', root).value = t.target; KD.$('#adCare', root).value = t.careLevel; KD.$('#adApp', root).value = t.relation; KD.$('#adMemo', root).value = `${KD.md(t.date)} 見学済`; updScore();
        KD.$('#adForm', root).scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      KD.on(root, 'click', '[data-act]', (e, el) => {
        if (el.dataset.act === 'addw') {
          const name = val(root, '#adName'); if (!name) { KD.toast('入所希望者の氏名を入れてください'); return; }
          const w = { facilityId: fac.id, name, age: +val(root, '#adAge') || 85, careLevel: +val(root, '#adCare'), appliedAt: KD.ymd(KD.today), place: val(root, '#adPlace'), caregiver: val(root, '#adGiver'), dementia: val(root, '#adDem'), applicant: val(root, '#adApp') || '家族', status: '待機', memo: val(root, '#adMemo') };
          w.score = scoreOf(w); KD.db.add('prWaiting', w);
          KD.toast(`${name}様を待機者リストに追加しました（${w.score}点）`); drawKpi(); drawList(); drawForm();
        }
        if (el.dataset.act === 'addt') {
          const name = val(root, '#tName'), date = val(root, '#tDate'); if (!name || !date) { KD.toast('来訪者の氏名と見学日を入れてください'); return; }
          KD.db.add('prTours', { facilityId: fac.id, date, time: val(root, '#tTime'), name, relation: val(root, '#tRel'), target: val(root, '#tTarget') || '（未記入）', careLevel: +val(root, '#tCare'), people: +val(root, '#tNum') || 1, status: '予定', note: val(root, '#tNote') });
          KD.toast(`${KD.md(date + 'T00:00')} の見学予約を登録しました`); drawKpi(); drawTours(); drawForm();
        }
      });
    },
  });

  /* ======================================================================
   * 5. 入所相談チャット ★
   * ==================================================================== */
  const UNITS = {
    tokuMulti: { 1: 589, 2: 659, 3: 732, 4: 802, 5: 871 },
    tokuUnit: { 1: 670, 2: 740, 3: 815, 4: 886, 5: 955 },
    tokutei: { 1: 542, 2: 609, 3: 679, 4: 744, 5: 813 },
    gh: { 1: 753, 2: 788, 3: 812, 4: 828, 5: 845 },
  };
  const careYen = (u, add) => Math.round((u * 30 * 10.27 * add * 0.1) / 100) * 100; // 1割負担・30日・加算込みの概算
  const r1000 = (n) => Math.round(n / 1000) * 1000;
  function costRows(fac, lv) {
    if (fac.type.includes('特別養護')) {
      return [
        { room: '多床室', care: careYen(UNITS.tokuMulti[lv], 1.2), live: 915 * 30, food: 1445 * 30 },
        { room: 'ユニット型個室', care: careYen(UNITS.tokuUnit[lv], 1.2), live: 2066 * 30, food: 1445 * 30 },
      ].map((x) => ({ ...x, total: r1000(x.care + x.live + x.food + 10000) }));
    }
    if (fac.type.includes('有料')) return [{ room: '個室（18㎡）', care: careYen(UNITS.tokutei[lv], 1.16), live: 82000 + 48000, food: 54000 }].map((x) => ({ ...x, total: r1000(x.care + x.live + x.food + 8000) }));
    return [{ room: '個室', care: careYen(UNITS.gh[lv], 1.18), live: 48000 + 18000 + 15000, food: 42000 }].map((x) => ({ ...x, total: r1000(x.care + x.live + x.food + 5000) }));
  }
  const MED = {
    f1: [['たんの吸引', '○', '日中は看護師、夜間は喀痰吸引等研修を修了した介護職員が対応'], ['インスリン注射', '△', '看護師が日中に対応できる1日1〜2回の注射は可'], ['胃ろう・経管栄養', '○', '受け入れ実績あり'], ['在宅酸素', '○', ''], ['人工透析', '△', '通院の送迎はご家族と相談'], ['看取り', '○', '看取り介護加算の体制あり']],
    f2: [['たんの吸引', '○', '看護職員が日中常駐、夜間はオンコール'], ['インスリン注射', '○', '看護職員が日中に対応'], ['胃ろう・経管栄養', '○', ''], ['在宅酸素', '○', ''], ['人工透析', '△', '協力医療機関への通院'], ['看取り', '○', '協力医と連携']],
    f3: [['たんの吸引', '△', '訪問看護と連携。頻回の場合は要相談'], ['インスリン注射', '△', 'ご自身で注射できる方、または訪問看護で対応可能な方'], ['胃ろう・経管栄養', '×', '原則お受けしていません'], ['在宅酸素', '△', '要相談'], ['人工透析', '×', ''], ['看取り', '△', '医療連携体制のもとで対応']],
  };
  const FAQ = ['費用はいくらですか？', '負担限度額認定とは？', '今、空きはありますか？', '申込に必要な書類は？', '見学はできますか？', 'たん吸引やインスリンは大丈夫？', '要介護2でも入れますか？', '面会はできますか？'];

  function consultAnswer(q, fac, ctx) {
    const L = KD.latest(fac.id), occupied = Math.round((fac.capacity * L.occupancy) / 100), vacant = Math.max(0, fac.capacity - occupied);
    const isTok = fac.type.includes('特別養護'), isGH = fac.type.includes('認知症');
    const lvM = q.match(/要介護\s*([1-5１-５一二三四五])/);
    if (lvM) ctx.level = ({ '１': 1, '２': 2, '３': 3, '４': 4, '５': 5, '一': 1, '二': 2, '三': 3, '四': 4, '五': 5 }[lvM[1]] || +lvM[1]);
    const has = (re) => re.test(q);
    const topic = (t) => { if (!ctx.topics.includes(t)) ctx.topics.push(t); };
    if (has(/限度|減額|補足給付|低所得|年金|非課税/)) {
      topic('負担限度額');
      if (!isTok) return `${fac.name}（${fac.type}）は、居住費・食費の「負担限度額認定（補足給付）」の対象外です。\n- 月額は家賃・食費・管理費＋介護保険の自己負担です\n- 市町村によっては家賃助成などの制度がありますので、担当ケアマネジャーにもご確認ください\n費用を抑えたい場合は、法人内の特養もご案内できます。`;
      return `# 負担限度額認定（介護保険負担限度額認定）\n所得や預貯金が一定以下の方は、市町村の認定を受けると**居住費と食費が軽くなります**。1日あたりの目安：\n- 第1段階：食費300円・居住費（多床室）0円・（ユニット個室）880円\n- 第2段階：食費390円・居住費（多床室）430円・（ユニット個室）880円\n- 第3段階①：食費650円・居住費（多床室）430円・（ユニット個室）1,370円\n- 第3段階②：食費1,360円・居住費（多床室）430円・（ユニット個室）1,370円\n認定がない場合は、食費1,445円・居住費（多床室）915円／（ユニット個室）2,066円です。申請は市町村の介護保険窓口で、毎年8月に更新があります。`;
    }
    if (has(/費用|料金|いくら|月額|お金|値段|かかる|場合は/)) {
      topic('費用');
      const lv = ctx.level || (isTok ? 4 : 2);
      const rows = costRows(fac, lv);
      return `# ${fac.name}の月額の目安（${KD.careLabel(lv)}・1割負担）\n${rows.map((x) => `- **${x.room}：約${KD.man(x.total)}**（介護サービス費 約${KD.man(x.care)}／${isTok ? '居住費' : '家賃・管理費等'} 約${KD.man(x.live)}／食費 約${KD.man(x.food)}）`).join('\n')}\n介護サービス費は各種加算・処遇改善加算を含む概算です。日用品費・理美容代・医療費は別途かかります。${isTok ? '\n所得に応じて「負担限度額認定」で居住費・食費が軽くなる場合があります。' : ''}${ctx.level ? '' : '\n※要介護度を教えていただくと、より正確な目安をお出しします（例：「要介護3の場合は？」）。'}`;
    }
    if (has(/空き|空床|待ち|待機|すぐ|いつ入|入れる時期/)) {
      topic('空き状況');
      return `# ${fac.name}の空き状況（${L.label}時点）\n- 定員${fac.capacity}名・稼働率${L.occupancy}%\n- **${vacant ? `空床 ${vacant}床` : '現在満床'}**${fac.shortStay ? `（ほかにショートステイ ${fac.shortStay}床）` : ''}\n- 入所をお待ちの方：${L.waiting}名\n${isTok ? '特養は申込順ではなく、要介護度やご家庭の状況をもとに「入所検討委員会」で優先順位を決めています。お急ぎの事情があれば、申込書に詳しくお書きください。' : vacant ? '空室は先着順でのご案内です。仮押さえ（1週間）も可能です。' : 'キャンセル待ちでのご登録を承っています。'}`;
    }
    if (has(/書類|必要なもの|申込|申し込み|手続/)) {
      topic('必要書類');
      return `# お申込みに必要な書類\n- 入所申込書（施設にございます。Webからも印刷できます）\n- 介護保険被保険者証のコピー\n- 介護保険負担割合証のコピー\n- 健康診断書または診療情報提供書（3か月以内のもの）\n- 直近のケアプラン（担当ケアマネジャーから）\n${isTok ? '- 負担限度額認定証のコピー（お持ちの方）\n' : ''}- お薬手帳のコピー\nお申込み後、生活相談員がご自宅や病院へ面談にうかがいます。`;
    }
    if (has(/見学|下見|見に行/)) {
      topic('見学');
      return `見学はいつでも歓迎しています。\n- 平日・土曜 10:00〜16:00（所要30〜40分）\n- 生活相談員が、居室・食堂・浴室などをご案内します\n- ご本人様とご一緒でも、ご家族だけでも大丈夫です\nご希望の日時をお知らせいただければ、職員から確定のご連絡をいたします。`;
    }
    if (has(/医療|吸引|インスリン|胃ろう|酸素|透析|看取|点滴|褥瘡|ストーマ|服薬|薬/)) {
      topic('医療対応');
      return `# ${fac.name}の医療的ケアの対応\n${(MED[fac.id] || MED.f1).map(([k, o, n]) => `- **${k}：${o}**${n ? '　' + n : ''}`).join('\n')}\n○＝対応可／△＝条件により対応／×＝原則不可。状態によって変わりますので、診療情報をもとに看護職員が個別に確認します。`;
    }
    if (has(/要介護\s*[12１２一二]|要支援|特例|対象|条件|入れますか|入所できる/)) {
      topic('入所の条件');
      if (isTok) return `特養は**原則として要介護3以上**の方が対象です。\n要介護1・2の方も、次のような事情があれば「特例入所」として申込みいただけます。\n- 認知症で、日常生活に支障をきたす症状が頻繁にある\n- 知的障害・精神障害などで在宅生活が困難\n- 家族による虐待が疑われる\n- 単身・家族が高齢などで支援が期待できず、地域での生活が困難\n市町村への意見照会を行ったうえで判定します。`;
      if (isGH) return `グループホームは、**要支援2以上で認知症の診断がある方**が対象です。また、施設のある市町村（${cityOf(fac)}）に住民票がある方に限られます（地域密着型サービスのため）。`;
      return '介護付き有料老人ホームは、**要支援1〜要介護5**の方がご入居いただけます。65歳以上が目安で、自立の方は別プランのご案内となります。';
    }
    if (has(/面会|会える|外出|外泊/)) {
      topic('面会');
      return '面会は予約制で、10:00〜16:30の間（1回30分程度）にお受けしています。\n- Webまたはお電話でご予約ください\n- 遠方のご家族向けにオンライン面会もございます\n- 外出・外泊も、事前にご相談いただければ可能です\n感染症の流行期は、制限をお願いする場合があります。';
    }
    if (has(/認知症|徘徊|帰宅願望|物忘れ/)) {
      topic('認知症');
      return `認知症の方も多く暮らしていらっしゃいます。${isGH ? '少人数（1ユニット9名）の家庭的な環境で、家事などの役割を持ちながら過ごしていただきます。' : 'なじみの職員が関わり、夜間に不安になられた際も、お話を伺いながら落ち着いて過ごせるよう支援します。'}\nお薬や対応方法は、主治医・看護職員と相談しながら決めていきます。`;
    }
    if (has(/ありがとう|助かり|わかりました/)) return 'どういたしまして。ほかにも気になることがあれば、何でもお聞きください。詳しくは職員からご連絡することもできます（下の「職員へ引き継ぐ」）。';
    topic('その他');
    return 'ご質問ありがとうございます。この内容は職員から詳しくご説明したほうがよさそうです。\n下の**「職員へ引き継ぐ」**を押していただくと、生活相談員から折り返しご連絡します。\nよくあるご質問：費用・空き状況・必要書類・見学・医療的ケア・入所の条件 など';
  }

  KD.page({
    id: 'pr/consult-chat', area: 'pr', group: '入所', nav: '入所相談チャット', title: '入所相談の一次対応チャット', ai: true,
    desc: 'ホームページやLINEからの入所相談に、AIが24時間一次対応します。費用・空き状況・医療的ケアなどは、表示中の施設のデータをもとに答え、必要に応じて職員へ引き継ぎます。',
    render(root) {
      const p = this, fac = KD.facility();
      const L = KD.latest(fac.id), occupied = Math.round((fac.capacity * L.occupancy) / 100), vacant = Math.max(0, fac.capacity - occupied);
      const ctx = { level: 0, topics: [], log: [] };
      let busy = false;
      root.innerHTML = STYLE + KD.pageHead(p, '<button class="btn" data-act="reset">会話をリセット</button>') + `
        <div class="grid g-side">
          <div class="card">
            <h2>${esc(fac.name)} 入所相談窓口 <span class="tag blue">Web・LINE</span></h2>
            <div class="chat" id="ccChat" style="min-height:320px"></div>
            <div class="chips mt">${FAQ.map((q) => `<button class="chip" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
            <div class="chat-input"><input class="input" id="ccIn" placeholder="例：要介護4の母の費用は？"><button class="btn primary" data-act="send">送信</button></div>
            <div class="row mt"><span class="small muted">AIで答えきれない内容は職員が対応します。</span><span class="right"></span><button class="btn ai" data-act="handoff">職員へ引き継ぐ</button></div>
          </div>
          <div class="stack">
            <div class="card"><h2>この施設のデータ</h2>
              <div class="grid g2" style="gap:8px">${KD.kpi('空床', vacant, '床', `定員${fac.capacity}`)}${KD.kpi('待機者', L.waiting, '名', `${L.label}時点`)}</div>
              <h3 class="mt">月額の目安（1割負担）</h3>
              ${KD.table(['要介護度', ...costRows(fac, 3).map((x) => x.room)], [1, 2, 3, 4, 5].map((lv) => [KD.careLabel(lv), ...costRows(fac, lv).map((x) => KD.man(x.total))]), { numCols: [1, 2] })}
              <p class="small muted" style="margin:6px 0 0">チャットはこの数字をもとに回答します。施設を切り替えると答えも変わります。</p>
            </div>
            <div class="card"><h2>引き継ぎ記録</h2><div id="ccLog"></div></div>
          </div>
        </div>`;
      const chat = KD.$('#ccChat', root);
      const me = (t) => { const m = document.createElement('div'); m.className = 'msg me'; m.textContent = t; chat.appendChild(m); chat.scrollTop = chat.scrollHeight; };
      const ask = async (q) => {
        q = String(q || '').trim(); if (!q || busy) return;
        busy = true; me(q); ctx.log.push({ who: '相談者', text: q });
        const a = consultAnswer(q, fac, ctx); ctx.log.push({ who: 'AI', text: a });
        try { await KD.ai.reply(chat, a); } finally { busy = false; }
      };
      const greet = () => { chat.innerHTML = ''; ctx.topics = []; ctx.log = []; ctx.level = 0; KD.ai.reply(chat, `こんにちは。${fac.name}の入所相談窓口です（AIが一次対応しています）。\n費用・空き状況・必要書類・見学・医療的ケアなど、お気軽にお尋ねください。`); };
      const drawLog = () => {
        const ls = KD.db.list('prConsultLog', (x) => x.facilityId === fac.id);
        KD.$('#ccLog', root).innerHTML = ls.length ? ls.map((x) => `<div style="border-bottom:1px solid var(--line);padding:8px 0"><div class="row"><b class="small">${esc(x.at)}</b><span class="small muted">${esc(x.name)}（${esc(x.relation)}）</span><span class="right"></span>${x.status === '未対応' ? `<button class="btn sm" data-done="${x.id}">対応済にする</button>` : '<span class="tag">対応済</span>'}</div>
          <div class="small">${x.topics.map((t) => `<span class="tag warm">${esc(t)}</span>`).join(' ')} ${esc(x.summary)}</div><div class="small muted">${esc(x.contact)}</div></div>`).join('') : '<div class="empty">まだありません</div>';
      };
      greet(); drawLog();
      KD.$('#ccIn', root).addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { ask(e.target.value); e.target.value = ''; } });
      KD.on(root, 'click', '[data-q]', (e, el) => ask(el.dataset.q));
      KD.on(root, 'click', '[data-done]', (e, el) => { KD.db.update('prConsultLog', el.dataset.done, { status: '対応済' }); KD.toast('対応済にしました'); drawLog(); });
      KD.on(root, 'click', '[data-act]', (e, el) => {
        const a = el.dataset.act;
        if (a === 'send') { const i = KD.$('#ccIn', root); ask(i.value); i.value = ''; }
        if (a === 'reset') greet();
        if (a === 'handoff') {
          const qs = ctx.log.filter((x) => x.who === '相談者').map((x) => x.text);
          const summary = qs.length ? `相談内容：${qs.join('／')}${ctx.level ? `（${KD.careLabel(ctx.level)}）` : ''}` : '（チャットでの質問なし）';
          KD.modal({
            title: '職員へ引き継ぐ', body: `<p class="small muted" style="margin-top:0">チャットの内容を相談記録として残し、生活相談員に通知します。</p>
              <div class="field"><label>相談者のお名前</label><input class="input" id="hoName" placeholder="例：山田（長女）"></div>
              <div class="grid g2" style="gap:0 10px"><div class="field"><label>続柄</label><input class="input" id="hoRel" value="長女"></div><div class="field"><label>ご連絡方法</label><select class="input" id="hoCt">${opts(['電話希望', 'メール希望', 'LINEで返信', '来所予定'])}</select></div></div>
              <div class="field"><label>相談の要約（AI）</label><textarea class="input" id="hoSum">${esc(summary)}</textarea></div>
              <div class="small">話題：${(ctx.topics.length ? ctx.topics : ['その他']).map((t) => `<span class="tag warm">${esc(t)}</span>`).join(' ')}</div>`,
            actions: [{ label: 'やめる' }, { label: '引き継ぐ', cls: 'primary', onClick: (m) => {
              const now = new Date();
              KD.db.add('prConsultLog', { facilityId: fac.id, at: `${KD.ymd(KD.today)} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`, name: KD.$('#hoName', m).value.trim() || '（Web相談）', relation: KD.$('#hoRel', m).value.trim() || '—', contact: KD.$('#hoCt', m).value, topics: ctx.topics.length ? ctx.topics.slice() : ['その他'], summary: KD.$('#hoSum', m).value.trim(), status: '未対応' });
              KD.toast('生活相談員へ引き継ぎました'); drawLog();
              KD.ai.reply(chat, 'ありがとうございます。担当の生活相談員から、ご希望の方法で折り返しご連絡いたします。');
            } }],
          });
        }
      });
    },
  });

  /* ======================================================================
   * 6. 採用 ★
   * ==================================================================== */
  const JOBS = ['介護職員', '看護職員', '生活相談員', '介護支援専門員', '夜勤専従介護職員', '管理栄養士'];
  const EMPLOY = ['正職員', 'パート', '夜勤専従'];
  const FEATURES = ['介護職員等処遇改善加算 取得', '資格取得支援（費用全額）', '未経験歓迎', '年間休日110日', '有給取得率が高い', '見守りセンサー・記録のICT化', '車通勤OK（駐車場無料）', '託児手当あり', '夜勤手当 1回7,000円', '外国人スタッフも活躍中'];
  const defSalary = (job, emp) => emp === 'パート' ? (job === '看護職員' ? '時給 1,700円〜1,900円' : '時給 1,150円〜1,300円') : emp === '夜勤専従' ? '1回 24,000円〜（16時間勤務）' :
    ({ '介護職員': '月給 225,000円〜285,000円', '看護職員': '月給 280,000円〜330,000円', '生活相談員': '月給 235,000円〜290,000円', '介護支援専門員': '月給 250,000円〜300,000円', '夜勤専従介護職員': '1回 24,000円〜', '管理栄養士': '月給 230,000円〜270,000円' }[job]);
  const QS = ['この仕事を選んだきっかけ', 'いまの仕事のやりがい', '職場の雰囲気・チームのこと', 'これから一緒に働く人へ'];
  const defMemo = (s) => {
    const y = yearsSince(s.hired);
    const m = ({
      '看護職員': ['病院勤務のあと、生活に寄り添う看護がしたくて', '入居者さんの小さな変化に気づき、介護職と一緒に悪化を防げたとき', '介護職との情報共有がこまめで、相談しやすい', 'ブランクがあっても大丈夫。一緒に学びましょう'],
      '生活相談員': ['介護職を経て、ご家族と施設をつなぐ役割に興味をもった', 'ご家族に「ここにお願いして良かった」と言われたとき', '多職種の距離が近く、施設長にも意見が言いやすい', '人と話すのが好きな人に向いています'],
      '介護支援専門員': ['介護福祉士として働くうちに、ケアの計画づくりに興味をもった', '記録から状態の変化を読み取り、プランに反映できたとき', 'AIで記録の要約ができ、書類の時間が減った', '現場の経験はきっと活きます'],
      '施設長': ['現場の介護職から始めて、働きやすい職場をつくりたくなった', '職員が長く働き続けてくれること', '施設長室のドアはいつも開けています', '一緒に、介護の仕事の価値を高めていきましょう'],
    })[s.role] || ['祖母の介護を手伝った経験から', '「ありがとう」と名前を呼んでもらえたとき', '先輩が丁寧。記録はタブレットの音声入力で、残業が減った', '未経験でも研修があるので安心して'];
    return m.map((x, i) => (i === 0 ? `${x}（入職${y + 1}年目）` : x));
  };

  function jobText(fac, o, staff) {
    const yrs = KD.avg(staff.map((s) => yearsSince(s.hired)));
    const paid = KD.avg(staff.map((s) => s.paidUsed));
    const ot = KD.avg(staff.map((s) => s.overtime));
    const kf = staff.filter((s) => s.quals.includes('介護福祉士')).length / Math.max(1, staff.length);
    const night = o.employ === '夜勤専従' || o.job.includes('夜勤');
    const catchy = [
      `${fac.area}の${fac.type}で、${o.job}として「その人らしい暮らし」を支えませんか`,
      '記録はAIとタブレットで。入居者さんと向き合う時間を大切にできる職場です',
      `${o.features.includes('未経験歓迎') ? '未経験から' : '経験を活かして'}、${fac.name}で${o.job}として働きませんか`,
    ][o.variant % 3];
    const duty = {
      '介護職員': `入居者${fac.capacity}名の生活全般の介護（食事・入浴・排泄・移乗）、レクリエーション、介護記録の入力など。記録はタブレットのタップと音声入力で行います。`,
      '看護職員': '入居者の健康管理、服薬管理、バイタル測定、たん吸引・経管栄養等の医療的ケア、協力医療機関との連絡調整。夜間はオンコール対応（手当あり）。',
      '生活相談員': '入所相談・見学対応、入退所の調整、ご家族との連絡、行政・関係機関との調整。AIの一次対応チャットと連携し、相談記録を効率化しています。',
      '介護支援専門員': '施設ケアプランの作成・モニタリング、サービス担当者会議の運営。介護記録から状態変化を要約する機能で、書類作成の負担を減らしています。',
      '夜勤専従介護職員': '夜間の見守り、排泄介助、体位変換、起床・就寝介助。見守りセンサーを導入し、巡回の負担を軽減しています。',
      '管理栄養士': '献立作成、栄養ケア・マネジメント、嚥下状態に合わせた食形態の調整、多職種での食事カンファレンス。',
    }[o.job];
    const hours = night ? '夜勤 16:30〜翌9:30（休憩2時間）' : o.employ === 'パート' ? '9:00〜16:00 など、週3日〜・1日4時間〜相談可' : '早番 7:00〜16:00／日勤 8:30〜17:30／遅番 10:30〜19:30' + (o.job === '介護職員' ? '／夜勤 16:30〜翌9:30' : '');
    return `# ${o.job}（${o.employ}）｜${fac.name}\n**${catchy}**\n\n# 仕事内容\n${duty}\n\n# 給与\n- ${o.salary}\n${o.employ === '正職員' ? '- 賞与 年2回（昨年度実績 計3.5か月分）\n' : ''}${o.features.includes('介護職員等処遇改善加算 取得') ? '- 処遇改善手当（介護職員等処遇改善加算Ⅰを取得）\n' : ''}${night || o.features.includes('夜勤手当 1回7,000円') ? '- 夜勤手当 1回7,000円\n' : ''}- 資格手当（介護福祉士 月10,000円 ほか）／通勤手当\n\n# 勤務時間・休日\n- ${hours}\n- ${o.employ === '正職員' ? '4週8休・年間休日110日' : 'シフト制（希望休に対応）'}\n\n# この職場の数字\n- 職員数 ${staff.length}名・平均勤続 ${yrs.toFixed(1)}年\n- 有給休暇の平均取得 ${paid.toFixed(1)}日（今年度）\n${ot < 12 ? `- 月平均残業 ${ot.toFixed(1)}時間\n` : ''}- 介護福祉士の割合 ${Math.round(kf * 100)}%\n\n# 職場の特徴\n${o.features.map((f) => `- ${f}`).join('\n') || '- 法人内に3施設。異動・キャリアの相談ができます'}\n\n# 応募方法\n採用サイトの応募フォーム、またはお電話で。見学だけでも歓迎です（所要30分）。`;
  }

  function interviewText(s, fac, memos, style, v) {
    const y = yearsSince(s.hired) + 1;
    const last = s.name.split(' ')[0];
    const quals = s.quals.filter((q) => q !== '無資格');
    const head = [`「${memos[1]}」が、いちばんのやりがい`, `${fac.name}で働く${s.role}・${last}さんに聞きました`, `入職${y}年目、${last}さんの毎日`][v % 3];
    if (style === '読み物') {
      return `# ${head}\n${fac.name}（${fac.area}）で${s.role}として働く${last}さん。${quals.length ? quals.join('・') + 'の資格を持ち、' : '働きながら資格取得をめざし、'}入職${y}年目を迎えました。\n\n# きっかけは\n${memos[0]}。そう話す${last}さんは、${s.employment}として現場を支えています。\n\n# やりがい\n「${memos[1]}」。日々のケアの中で、その瞬間がいちばんうれしいそうです。\n\n# チームのこと\n${memos[2]}。${last}さんは「一人で抱え込まずに済む職場です」と笑います。\n\n# 未来の仲間へ\n「${memos[3]}」\n\n${fac.name}では、一緒に働く仲間を募集しています。見学だけでもお気軽にどうぞ。`;
    }
    return `# ${head}\n${s.role}／入職${y}年目／${s.employment}\n\n# Q. この仕事を選んだきっかけは？\n**${last}さん**：${memos[0]}。最初は不安もありましたが、先輩が一つひとつ教えてくれました。\n\n# Q. いまの仕事のやりがいは？\n**${last}さん**：${memos[1]}ですね。毎日同じように見えて、同じ日は一日もないんです。\n\n# Q. 職場の雰囲気は？\n**${last}さん**：${memos[2]}。困ったときに「どうした？」と声をかけてもらえる雰囲気があります。\n\n# Q. これから一緒に働く人へ\n**${last}さん**：${memos[3]}。\n\n${fac.name}では、${s.role}をはじめ一緒に働く仲間を募集しています。`;
  }

  KD.page({
    id: 'pr/recruit', area: 'pr', group: '採用・地域', nav: '採用・応募者管理', title: '採用LP・求人票・職員インタビューと応募者管理', ai: true,
    desc: '応募者の選考状況をかんばんで管理し、求人票や職員インタビュー記事はAIが施設のデータ（職員数・勤続年数・有給取得など）を使って下書きします。',
    render(root) {
      const p = this, fac = KD.facility(), staff = KD.staff();
      const st = { tab: 'kanban', job: '介護職員', employ: '正職員', features: ['介護職員等処遇改善加算 取得', '見守りセンサー・記録のICT化', '資格取得支援（費用全額）'], variant: 0, sid: (staff.find((s) => s.role === '介護職員') || staff[0])?.id, style: 'インタビュー', text: '' };
      const apps = () => KD.db.list('prApplicants', (a) => a.facilityId === fac.id);
      root.innerHTML = STYLE + KD.pageHead(p) + `<div class="grid g4" id="rcKpi"></div>
        <div class="card mt"><div class="tabs" id="rcTabs">${[['kanban', '応募者管理'], ['job', '★ 求人票づくり'], ['interview', '★ 職員インタビュー記事'], ['lp', '採用LPプレビュー']].map(([k, l]) => `<button data-tab="${k}" class="${k === st.tab ? 'on' : ''}">${l}</button>`).join('')}</div><div id="rcBody"></div></div>`;
      const body = KD.$('#rcBody', root);

      const drawKpi = () => {
        const a = apps();
        const soon = a.filter((x) => x.stage === '面接' && x.next && KD.diffDays(x.next.slice(0, 10)) >= 0 && KD.diffDays(x.next.slice(0, 10)) <= 7).length;
        KD.$('#rcKpi', root).innerHTML = KD.kpi('応募（直近30日）', a.filter((x) => KD.diffDays(x.appliedAt) > -31).length, '名') + KD.kpi('選考中', a.filter((x) => ['応募', '書類選考', '面接'].includes(x.stage)).length, '名') +
          KD.kpi('面接予定（7日以内）', soon, '件') + KD.kpi('内定・入職', a.filter((x) => ['内定', '入職'].includes(x.stage)).length, '名', `職員${staff.length}名・直近12か月の退職 ${KD.monthly(fac.id).reduce((s, m) => s + m.resign, 0)}名`);
      };
      const nextLabel = (x) => x.stage === '面接' ? '面接 ' + KD.md(x.next.slice(0, 10)) + x.next.slice(10) : x.stage === '内定' ? '回答期限 ' + KD.md(x.next) : x.stage === '入職' ? '入職日 ' + KD.md(x.next) : esc(x.next);
      const kanban = () => {
        const a = apps();
        body.innerHTML = `<div class="row" style="margin-bottom:10px"><span class="small muted">カードの ◀ ▶ で選考段階を動かせます。</span><span class="right"></span><button class="btn sm primary" data-act="addapp">＋ 応募者を追加</button></div>
          <div class="pr-kan">${STAGES.map((sg, si) => {
            const cs = a.filter((x) => x.stage === sg);
            return `<div class="pr-col"><h3>${sg}<span class="tag ${si >= 3 ? '' : 'gray'}">${cs.length}</span></h3>${cs.map((x) => `<div class="pr-card"><b>${esc(x.name)}</b> <span class="muted">${x.age}歳</span><div>${esc(x.job)}・${esc(x.employ)}</div><div class="muted">${esc(x.qual)}</div><div class="row" style="gap:4px;margin-top:3px"><span class="tag blue">${esc(x.route)}</span><span class="small muted">応募 ${KD.md(x.appliedAt)}</span></div>${x.next ? `<div class="small" style="margin-top:3px;color:var(--warm-deep);font-weight:700">${nextLabel(x)}</div>` : ''}<div class="mv">${si > 0 ? `<button class="btn sm" data-mv="${x.id}|-1">◀</button>` : ''}<span class="right"></span>${si < STAGES.length - 1 ? `<button class="btn sm" data-mv="${x.id}|1">▶</button>` : ''}</div></div>`).join('') || '<div class="small muted" style="padding:6px">なし</div>'}</div>`;
          }).join('')}</div>`;
      };
      const jobForm = () => {
        body.innerHTML = `<div class="pr-2"><div>
            <div class="field"><label>職種</label><select class="input" id="jbJob">${opts(JOBS, st.job)}</select></div>
            <div class="field"><label>雇用形態</label>${chips(EMPLOY, st.employ, 'emp')}</div>
            <div class="field"><label>給与</label><input class="input" id="jbSal" value="${esc(defSalary(st.job, st.employ))}"></div>
            <div class="field"><label>アピールしたい特徴</label>${chips(FEATURES, st.features, 'feat')}</div>
            <div class="row"><button class="btn ai" data-act="genjob">★ 求人票を作成</button><button class="btn" data-act="altjob">別のキャッチコピー</button></div></div>
          <div>${KD.ai.box('AIの求人票案')}<div class="row mt"><button class="btn sm" data-act="copy">コピー</button><button class="btn sm primary" data-act="savejob">採用LPに掲載</button></div></div></div>`;
      };
      const interview = () => {
        const s = KD.staffById(st.sid) || staff[0];
        const memos = defMemo(s);
        body.innerHTML = `<div class="pr-2"><div>
            <div class="field"><label>インタビューする職員</label><select class="input" id="ivSid">${opts(staff.map((x) => [x.id, `${x.name}（${x.role}・${x.employment}）`]), st.sid)}</select></div>
            <div class="field"><label>記事の形式</label>${chips(['インタビュー', '読み物'], st.style, 'ivs')}</div>
            ${QS.map((q, i) => `<div class="pr-qa"><label>Q${i + 1}. ${q}（回答メモ）</label><textarea class="input" data-memo="${i}">${esc(memos[i])}</textarea></div>`).join('')}
            <div class="alert warn small" style="margin-bottom:10px"><b>同意</b><div>記事・写真の掲載は、本人の同意書を取ってから公開してください。</div></div>
            <div class="row"><button class="btn ai" data-act="geniv">★ 記事にする</button><button class="btn" data-act="altiv">別の見出し</button></div></div>
          <div>${KD.ai.box('AIのインタビュー記事')}<div class="row mt"><button class="btn sm" data-act="copy">コピー</button><button class="btn sm" data-act="toposts">ブログの確認待ちへ</button></div></div></div>`;
      };
      const lp = () => {
        const jobs = KD.db.list('prJobs', (j) => j.facilityId === fac.id);
        const shown = jobs.length ? jobs.slice(0, 3) : [{ job: '介護職員', employ: '正職員', salary: defSalary('介護職員', '正職員') }, { job: '介護職員', employ: 'パート', salary: defSalary('介護職員', 'パート') }, { job: '看護職員', employ: '正職員', salary: defSalary('看護職員', '正職員') }];
        const yrs = KD.avg(staff.map((s) => yearsSince(s.hired))), paid = KD.avg(staff.map((s) => s.paidUsed));
        const voice = staff.find((s) => s.role === '介護職員') || staff[0];
        const vm = defMemo(voice);
        body.innerHTML = `<p class="small muted" style="margin-top:0">求人票・インタビュー記事・施設のデータから組み立てた採用ページのイメージです。${jobs.length ? '' : '（「採用LPに掲載」した求人票がここに並びます）'}</p>
          <div class="pr-lp" style="--fc:${fac.color}">
            <div class="pr-lp-nav"><b>${esc(KD.CORP.name)} 採用サイト</b><span class="right"></span><span>仕事を知る</span><span>数字で見る</span><span>募集要項</span><span class="btn sm ai">応募する</span></div>
            <div class="pr-lp-hero"><div class="small" style="opacity:.85">${esc(fac.name)}｜${esc(fac.area)}</div><h3>記録はシンプルに。<br>入居者さんと向き合う時間を、もっと。</h3><p style="margin:.6em 0 0;opacity:.92;max-width:520px">タブレットと音声入力で記録の時間を減らし、AIが申し送りや家族への便りを手伝います。介護の仕事の「いちばん大事なところ」に集中できる職場です。</p></div>
            <div class="pr-lp-sec"><h4>数字で見る ${esc(fac.name)}</h4><div class="pr-lp-nums"><div><b>${staff.length}</b>名の職員</div><div><b>${yrs.toFixed(1)}</b>年 平均勤続</div><div><b>${paid.toFixed(1)}</b>日 有給の平均取得</div><div><b>${fac.capacity}</b>名 定員</div></div></div>
            <div class="pr-lp-sec"><h4>先輩の声</h4><div class="row" style="align-items:flex-start;flex-wrap:nowrap">${KD.avatar(voice.name, 48)}<div><b>${esc(voice.name.split(' ')[0])}さん</b> <span class="small muted">${esc(voice.role)}・入職${yearsSince(voice.hired) + 1}年目</span><p style="margin:.3em 0 0">「${esc(vm[1])}が、いちばんうれしい瞬間です。${esc(vm[2])}。」</p></div></div></div>
            <div class="pr-lp-sec"><h4>募集中の職種</h4><div class="pr-lp-jobs">${shown.map((j) => `<div><b>${esc(j.job)}</b> <span class="tag warm">${esc(j.employ)}</span><div class="small" style="margin-top:4px">${esc(j.salary)}</div></div>`).join('')}</div></div>
            <div class="pr-lp-sec" style="background:var(--warm-soft);text-align:center"><b>まずは見学から。</b><span class="small"> 所要30分・私服でOK</span><div class="mt"><span class="btn ai">見学・応募はこちら</span></div></div>
          </div>
          <div class="row mt"><button class="btn" data-tab="job">求人票をつくる</button><button class="btn" data-tab="interview">インタビュー記事をつくる</button></div>`;
      };
      const draw = () => { KD.$$('#rcTabs button', root).forEach((b) => b.classList.toggle('on', b.dataset.tab === st.tab)); st.text = ''; ({ kanban, job: jobForm, interview, lp })[st.tab](); };
      const genJob = () => { st.text = jobText(fac, { job: st.job, employ: st.employ, salary: val(root, '#jbSal'), features: st.features, variant: st.variant }, staff); KD.ai.write(KD.$('.ai-out', body), st.text, { thinkLabel: '施設のデータから求人票を組み立てています' }); };
      const genIv = () => {
        const s = KD.staffById(st.sid) || staff[0];
        const memos = KD.$$('[data-memo]', body).map((t) => t.value.trim().replace(/[。.]$/, '') || '（未記入）');
        st.text = interviewText(s, fac, memos, st.style, st.variant);
        KD.ai.write(KD.$('.ai-out', body), st.text, { thinkLabel: '回答メモを記事にまとめています' });
      };
      drawKpi(); draw();

      root.addEventListener('change', (e) => {
        if (e.target.id === 'jbJob') { st.job = e.target.value; if (st.job === '夜勤専従介護職員') st.employ = '夜勤専従'; else if (st.employ === '夜勤専従') st.employ = '正職員'; jobForm(); }
        if (e.target.id === 'ivSid') { st.sid = e.target.value; interview(); }
      });
      KD.on(root, 'click', '[data-tab]', (e, el) => { st.tab = el.dataset.tab; st.variant = 0; draw(); });
      KD.on(root, 'click', '[data-emp]', (e, el) => { st.employ = el.dataset.emp; jobForm(); });
      KD.on(root, 'click', '[data-feat]', (e, el) => { const f = el.dataset.feat, i = st.features.indexOf(f); if (i >= 0) st.features.splice(i, 1); else st.features.push(f); el.classList.toggle('on', i < 0); });
      KD.on(root, 'click', '[data-ivs]', (e, el) => { st.style = el.dataset.ivs; KD.$$('[data-ivs]', root).forEach((b) => b.classList.toggle('on', b === el)); if (st.text) genIv(); });
      KD.on(root, 'click', '[data-mv]', (e, el) => {
        const [id, d] = el.dataset.mv.split('|'), a = KD.db.find('prApplicants', id);
        const stage = STAGES[Math.max(0, Math.min(STAGES.length - 1, STAGES.indexOf(a.stage) + +d))];
        const next = stage === '面接' ? KD.daysFromToday(3) + ' 14:00' : stage === '内定' ? KD.daysFromToday(7) : stage === '入職' ? KD.daysFromToday(21) : '';
        KD.db.update('prApplicants', id, { stage, next }); KD.toast(`${a.name}さんを「${stage}」へ移動しました`); drawKpi(); kanban();
      });
      KD.on(root, 'click', '[data-act]', (e, el) => {
        const a = el.dataset.act;
        if (a === 'genjob') { st.variant = 0; genJob(); }
        if (a === 'altjob') { st.variant++; genJob(); }
        if (a === 'geniv') { st.variant = 0; genIv(); }
        if (a === 'altiv') { st.variant++; genIv(); }
        if (a === 'copy') { if (st.text) copyText(plain(st.text)); else KD.toast('先に作成してください'); }
        if (a === 'savejob') { if (!st.text) { KD.toast('先に求人票を作成してください'); return; } KD.db.add('prJobs', { facilityId: fac.id, job: st.job, employ: st.employ, salary: val(root, '#jbSal'), text: st.text, savedAt: KD.ymd(KD.today) }); KD.toast('採用LPに掲載しました（「採用LPプレビュー」で確認できます）'); }
        if (a === 'toposts') { if (!st.text) { KD.toast('先に記事を作成してください'); return; } KD.db.add('prPosts', { facilityId: fac.id, date: KD.ymd(KD.today), media: 'ブログ', theme: '職員紹介', title: firstLineTitle(st.text), text: st.text, status: '確認待ち' }); KD.toast('ブログの確認待ちに追加しました'); }
        if (a === 'addapp') {
          KD.modal({
            title: '応募者を追加', body: `<div class="grid g2" style="gap:0 10px"><div class="field"><label>氏名</label><input class="input" id="apName"></div><div class="field"><label>年齢</label><input class="input" id="apAge" type="number" value="30"></div>
              <div class="field"><label>職種</label><select class="input" id="apJob">${opts(JOBS)}</select></div><div class="field"><label>雇用形態</label><select class="input" id="apEmp">${opts(EMPLOY)}</select></div>
              <div class="field"><label>資格</label><select class="input" id="apQual">${opts(['介護福祉士', '実務者研修', '初任者研修', '看護師', '無資格・未経験'])}</select></div><div class="field"><label>応募経路</label><select class="input" id="apRoute">${opts(['自社採用サイト', 'ハローワーク', '求人サイト', '職員紹介', '養成校'])}</select></div></div>`,
            actions: [{ label: 'やめる' }, { label: '追加', cls: 'primary', onClick: (m) => {
              const name = KD.$('#apName', m).value.trim(); if (!name) { KD.toast('氏名を入れてください'); return false; }
              KD.db.add('prApplicants', { facilityId: fac.id, name, age: +KD.$('#apAge', m).value || 30, job: KD.$('#apJob', m).value, employ: KD.$('#apEmp', m).value, qual: KD.$('#apQual', m).value, route: KD.$('#apRoute', m).value, appliedAt: KD.ymd(KD.today), stage: '応募', next: '' });
              KD.toast('応募者を追加しました'); drawKpi(); if (st.tab === 'kanban') kanban();
            } }],
          });
        }
      });
    },
  });

  /* ======================================================================
   * 7. 地域交流・ボランティア
   * ==================================================================== */
  const ACTS = ['傾聴・話し相手', '演奏・歌', '書道・手芸の指導', '園芸・草取り', '行事の手伝い', '車いすでの散歩付き添い'];
  const DAYS = ['月', '火', '水', '木', '金', '土', '日'];
  const VSTAT = ['受付', '面談待ち', '活動中', '休止中'];
  KD.page({
    id: 'pr/community', area: 'pr', group: '採用・地域', nav: '地域交流・ボランティア', title: '地域交流・ボランティア受付',
    desc: 'ボランティアの受付から活動予定、地域行事への参加までを一か所で管理します。地域とのつながりは、運営推進会議や第三者評価の資料にもそのまま使えます。',
    render(root) {
      const p = this, fac = KD.facility();
      const st = { y: KD.today.getFullYear(), m: KD.today.getMonth(), acts: [], days: [] };
      const vols = () => KD.db.list('prVolunteers', (v) => v.facilityId === fac.id);
      const evs = () => KD.db.list('prCommunity', (x) => x.facilityId === fac.id).slice().sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1));
      root.innerHTML = STYLE + KD.pageHead(p, '<button class="btn primary" data-act="addev">＋ 予定を追加</button>') + `
        <div class="grid g4" id="cmKpi"></div>
        <div class="grid g-side mt">
          <div class="card"><div class="row" style="margin-bottom:10px"><h2 style="margin:0" id="cmTitle"></h2><span class="right"></span><button class="btn sm" data-act="prev">‹ 前月</button><button class="btn sm" data-act="next">次月 ›</button></div><div id="cmCal"></div>
            <div class="small muted" style="margin-top:8px"><span class="tag warm">ボランティア</span> <span class="tag blue">地域行事</span> <span class="tag gold">交流</span>　日付を押すと詳細</div></div>
          <div class="card"><h2>ボランティア受付</h2>
            <div class="field"><label>お名前</label><input class="input" id="cmName"></div>
            <div class="grid g2" style="gap:0 10px"><div class="field"><label>区分</label><select class="input" id="cmGroup">${opts(['個人', '町内会', '傾聴ボランティアの会', '大学ボランティアサークル', '音楽サークル', '企業の社会貢献活動'])}</select></div><div class="field"><label>年代</label><select class="input" id="cmAge">${opts(['10代', '20代', '30〜40代', '50〜60代', '70代以上'], '50〜60代')}</select></div></div>
            <div class="field"><label>やってみたい活動</label>${chips(ACTS, st.acts, 'vact')}</div>
            <div class="field"><label>希望の曜日</label>${chips(DAYS, st.days, 'vday')}</div>
            <div class="field"><label>連絡先（電話またはメール）</label><input class="input" id="cmContact"></div>
            <label class="small row" style="gap:6px;margin-bottom:10px;flex-wrap:nowrap"><input type="checkbox" id="cmAgree"> 活動時の感染対策（検温・手指消毒）と、個人情報の守秘に同意します</label>
            <button class="btn primary" data-act="addvol">受け付ける</button></div>
        </div>
        <div class="grid g2 mt">
          <div class="card"><h2>ボランティア登録者</h2><div id="cmVols"></div></div>
          <div class="card"><h2>地域行事・交流の予定</h2><div id="cmEvs"></div></div>
        </div>`;
      const kindCls = (k) => (k === 'ボランティア' ? 'w' : k === '地域行事' ? 'b' : 'g');
      const kindTag = (k) => (k === 'ボランティア' ? 'warm' : k === '地域行事' ? 'blue' : 'gold');
      const drawKpi = () => {
        const v = vols(), e = evs(), ym = ymKey(KD.today), nx = e.find((x) => KD.diffDays(x.date) >= 0);
        KD.$('#cmKpi', root).innerHTML = KD.kpi('活動中のボランティア', v.filter((x) => x.status === '活動中').length, '名', `受付・面談待ち ${v.filter((x) => x.status === '受付' || x.status === '面談待ち').length}名`) +
          KD.kpi('今月の受入・行事', e.filter((x) => x.date.startsWith(ym)).length, '件') + KD.kpi('次の予定', nx ? KD.md(nx.date) : '—', '', nx ? esc(nx.title) : '') +
          KD.kpi('施設主催の地域活動', e.filter((x) => x.role === '主催').length, '件', '認知症カフェ・介護者教室');
      };
      const drawCal = () => {
        KD.$('#cmTitle', root).textContent = `${st.y}年${st.m + 1}月の活動予定`;
        KD.$('#cmCal', root).innerHTML = calHtml(st.y, st.m, (d) => evs().filter((x) => x.date === d).map((x) => `<span class="ev ${kindCls(x.kind)}" title="${esc(x.time + ' ' + x.title)}">${esc(x.title)}</span>`).join(''), '');
      };
      const drawVols = () => {
        KD.$('#cmVols', root).innerHTML = KD.table(['お名前', '活動', '曜日', '状態'], vols().map((v) => [`<b>${esc(v.name)}</b><div class="small muted">${esc(v.group)}・登録 ${KD.md(v.since)}</div>`, v.acts.map((a) => `<span class="tag warm">${esc(a)}</span>`).join(' '), esc(v.days || '—'),
          `<select class="input" style="padding:4px 6px;font-size:12.5px;min-width:96px" data-vs="${v.id}">${opts(VSTAT, v.status)}</select>`]));
      };
      const drawEvs = () => {
        KD.$('#cmEvs', root).innerHTML = KD.table(['日時', '内容', '関わり', ''], evs().filter((x) => x.kind !== 'ボランティア' && KD.diffDays(x.date) > -30).map((x) => [`${KD.md(x.date)} ${x.time}`, `${esc(x.title)}<div class="small muted">${esc(x.host)}</div>`, `<span class="tag ${kindTag(x.kind)}">${esc(x.role)}</span>`,
          x.status === '予定' && KD.diffDays(x.date) <= 0 ? `<button class="btn sm" data-evdone="${x.id}">実施済</button>` : `<span class="tag ${x.status === '実施済' ? '' : 'gray'}">${x.status}</span>`]));
      };
      const all = () => { drawKpi(); drawCal(); drawVols(); drawEvs(); };
      all();

      root.addEventListener('change', (e) => { if (e.target.matches('[data-vs]')) { KD.db.update('prVolunteers', e.target.dataset.vs, { status: e.target.value }); KD.toast('状態を更新しました'); drawKpi(); } });
      KD.on(root, 'click', '[data-vact]', (e, el) => { const v = el.dataset.vact, i = st.acts.indexOf(v); if (i >= 0) st.acts.splice(i, 1); else st.acts.push(v); el.classList.toggle('on', i < 0); });
      KD.on(root, 'click', '[data-vday]', (e, el) => { const v = el.dataset.vday, i = st.days.indexOf(v); if (i >= 0) st.days.splice(i, 1); else st.days.push(v); el.classList.toggle('on', i < 0); });
      KD.on(root, 'click', '[data-evdone]', (e, el) => { KD.db.update('prCommunity', el.dataset.evdone, { status: '実施済' }); KD.toast('実施済にしました'); drawEvs(); });
      KD.on(root, 'click', '[data-day]', (e, el) => {
        const list = evs().filter((x) => x.date === el.dataset.day);
        if (list.length) KD.modal({ title: `${KD.md(el.dataset.day + 'T00:00')}の予定`, body: list.map((x) => `<p><span class="tag ${kindTag(x.kind)}">${esc(x.kind)}</span> <b>${esc(x.time)} ${esc(x.title)}</b><br><span class="small muted">${esc(x.host)}・${esc(x.role)}</span></p>`).join('') });
      });
      KD.on(root, 'click', '[data-act]', (e, el) => {
        const a = el.dataset.act;
        if (a === 'prev' || a === 'next') { const d = new Date(st.y, st.m + (a === 'next' ? 1 : -1), 1); st.y = d.getFullYear(); st.m = d.getMonth(); drawCal(); }
        if (a === 'addvol') {
          const name = val(root, '#cmName');
          if (!name) { KD.toast('お名前を入れてください'); return; }
          if (!KD.$('#cmAgree', root).checked) { KD.toast('感染対策・守秘への同意にチェックしてください'); return; }
          KD.db.add('prVolunteers', { facilityId: fac.id, name, group: val(root, '#cmGroup'), age: val(root, '#cmAge'), acts: st.acts.length ? st.acts.slice() : ['行事の手伝い'], days: st.days.join('・'), contact: val(root, '#cmContact'), since: KD.ymd(KD.today), status: '受付', last: '' });
          st.acts = []; st.days = []; KD.$$('[data-vact],[data-vday]', root).forEach((b) => b.classList.remove('on'));
          ['#cmName', '#cmContact'].forEach((s) => (KD.$(s, root).value = '')); KD.$('#cmAgree', root).checked = false;
          KD.toast(`${name}さんの登録を受け付けました（面談の日程を調整します）`); drawKpi(); drawVols();
        }
        if (a === 'addev') {
          KD.modal({
            title: '活動・行事の予定を追加', body: `<div class="field"><label>内容</label><input class="input" id="evTitle" placeholder="例：ハーモニカ演奏会"></div>
              <div class="grid g2" style="gap:0 10px"><div class="field"><label>日付</label><input class="input" type="date" id="evDate" value="${KD.daysFromToday(7)}"></div><div class="field"><label>時間</label><input class="input" id="evTime" value="14:00"></div>
              <div class="field"><label>種類</label><select class="input" id="evKind">${opts(['ボランティア', '地域行事', '交流'])}</select></div><div class="field"><label>施設の関わり</label><select class="input" id="evRole">${opts(['受入', '主催', '参加', '会場提供'])}</select></div></div>
              <div class="field"><label>主催・相手先</label><input class="input" id="evHost" placeholder="例：町内会"></div>`,
            actions: [{ label: 'やめる' }, { label: '追加', cls: 'primary', onClick: (m) => {
              const title = KD.$('#evTitle', m).value.trim(), date = KD.$('#evDate', m).value; if (!title || !date) { KD.toast('内容と日付を入れてください'); return false; }
              KD.db.add('prCommunity', { facilityId: fac.id, date, time: KD.$('#evTime', m).value, title, kind: KD.$('#evKind', m).value, role: KD.$('#evRole', m).value, host: KD.$('#evHost', m).value.trim() || '—', status: KD.diffDays(date) < 0 ? '実施済' : '予定' });
              const d = new Date(date + 'T00:00'); st.y = d.getFullYear(); st.m = d.getMonth(); KD.toast('予定を追加しました'); all();
            } }],
          });
        }
      });
    },
  });
})();
