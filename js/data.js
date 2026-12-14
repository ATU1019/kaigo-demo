/* 介護まるごとAI デモ — 共通のデモデータ（架空の法人・施設・人物）
 * どの画面からも使う「法人・施設・入居者・職員・介護記録・申し送り・事故・月次数値」をここで用意する。
 */
(function () {
  const { seed, rng, pick, daysFromToday, lastMonths } = KD;

  KD.CORP = { name: '社会福祉法人 みらいケア会', short: 'みらいケア会', hq: '法人本部（静岡市葵区）' };

  seed('facilities', () => [
    { id: 'f1', name: '特養 みらいの杜', type: '特別養護老人ホーム', capacity: 80, shortStay: 10, area: '静岡市葵区', manager: '杉山 和彦', opened: '2009-04', color: '#1f7a57' },
    { id: 'f2', name: '介護付き有料 ひだまり', type: '介護付き有料老人ホーム', capacity: 50, shortStay: 0, area: '静岡市駿河区', manager: '望月 理恵', opened: '2015-10', color: '#2a6db2' },
    { id: 'f3', name: 'グループホーム こもれび', type: '認知症対応型共同生活介護', capacity: 18, shortStay: 0, area: '焼津市', manager: '鈴木 拓也', opened: '2018-06', color: '#e8875a' },
  ]);

  const FAM = ['佐藤', '鈴木', '高橋', '田中', '渡辺', '伊藤', '山本', '中村', '小林', '加藤', '吉田', '山田', '松本', '井上', '木村', '林', '清水', '山口', '池田', '石川', '望月', '杉山', '大石', '海野', '増田', '村松', '長谷川', '服部', '内田', '青木', '森', '小澤'];
  const GIVEN_F = ['ハル', 'キヨ', 'トメ', '美代子', '和子', '節子', '静江', 'ミツ', '幸子', '文子', '久子', '千代', '富美子', '照子', '貞子', '房子', '登美子', 'フミ'];
  const GIVEN_M = ['正一', '清', '茂', '勇', '武', '実', '博', '進', '昭二', '勝', '義男', '一郎', '健三', '忠', '弘'];
  const STAFF_G = ['美咲', '健太', '彩', '大輔', '真由美', '翔', '奈々', '亮', '恵', '拓海', '由香', '直樹', '優子', '陽菜', '誠', '千尋', '浩二', '沙織', '裕子', '一輝', 'グエン', 'マリア'];

  /* ---------- 入居者 ---------- */
  seed('residents', () => {
    const r = rng(42), out = [];
    const plan = [['f1', 16, '東', '西'], ['f2', 12, '2F', '3F'], ['f3', 10, 'さくら', 'もみじ']];
    let n = 0;
    plan.forEach(([fid, count, u1, u2]) => {
      for (let i = 0; i < count; i++) {
        const female = r() < 0.72;
        const name = `${FAM[(n * 7 + 3) % FAM.length]} ${female ? GIVEN_F[n % GIVEN_F.length] : GIVEN_M[n % GIVEN_M.length]}`;
        const level = fid === 'f3' ? 1 + Math.floor(r() * 3) : fid === 'f1' ? 3 + Math.floor(r() * 3) : 1 + Math.floor(r() * 5);
        const diet = level >= 5 ? pick(r, ['ミキサー食', 'ソフト食']) : level >= 4 ? pick(r, ['刻み食', '軟菜食', '常食']) : pick(r, ['常食', '常食', '軟菜食']);
        const baseW = Math.round((female ? 40 : 50) + r() * 14);
        out.push({
          id: 'r' + (n + 1), facilityId: fid, name, sex: female ? '女' : '男', age: 76 + Math.floor(r() * 20), careLevel: level,
          unit: i % 2 ? u2 : u1, room: (fid === 'f1' ? 100 : fid === 'f2' ? 200 : 1) + i + 1,
          diet, water: level >= 5 ? 'とろみ（中）' : level >= 4 ? 'とろみ（薄）' : 'なし',
          dementia: fid === 'f3' ? pick(r, ['IIa', 'IIb', 'IIIa']) : pick(r, ['自立', 'I', 'IIa', 'IIb', 'IIIa']),
          conditions: pick(r, [['高血圧', '骨粗しょう症'], ['糖尿病'], ['脳梗塞後遺症（右片麻痺）'], ['心不全', '高血圧'], ['パーキンソン病'], ['アルツハイマー型認知症'], ['慢性腎臓病'], ['大腿骨頸部骨折（術後）']]),
          allergy: r() < 0.15 ? pick(r, ['卵', 'そば', 'ペニシリン系']) : '',
          family: { name: `${name.split(' ')[0]} ${pick(r, ['一郎', '健一', '由美', '恵子', '浩之', '直美'])}`, relation: pick(r, ['長男', '長女', '次男', '長男の妻', '次女']), visitsPerMonth: Math.floor(r() * 5) },
          admitted: `${2017 + Math.floor(r() * 9)}-${String(1 + Math.floor(r() * 12)).padStart(2, '0')}-01`,
          baseWeight: baseW,
          likes: pick(r, ['演歌を聴くこと', '塗り絵', '庭の花を見ること', '相撲中継', '昔の写真の話', '編み物', 'お茶の時間', '体操']),
          status: '入居',
        });
        n++;
      }
    });
    // デモの見どころ用に、何人かへ「状態変化」をつけておく
    out[0].watch = 'meal-down';   // 食事量の低下 → ケアプラン見直し
    out[2].watch = 'fever';       // 最近の発熱
    out[4].watch = 'bedsore';     // 褥瘡（仙骨部）
    out[16].watch = 'fall';       // 転倒が続く
    out[28].watch = 'night';      // 夜間の不穏
    return out;
  });

  /* ---------- 職員 ---------- */
  seed('staff', () => {
    const r = rng(7), out = [];
    const plan = { f1: 18, f2: 13, f3: 9 };
    let n = 0;
    Object.entries(plan).forEach(([fid, count]) => {
      const fac = KD.db.find('facilities', fid);
      for (let i = 0; i < count; i++) {
        const role = i === 0 ? '施設長' : i === 1 ? '生活相談員' : i === 2 ? '介護支援専門員' : i === 3 || (fid === 'f1' && i === 4) ? '看護職員' : i === 5 && fid !== 'f3' ? '機能訓練指導員' : i === 6 && fid === 'f1' ? '管理栄養士' : '介護職員';
        const name = i === 0 ? fac.manager : `${FAM[(n * 5 + 11) % FAM.length]} ${STAFF_G[n % STAFF_G.length]}`;
        const quals = role === '看護職員' ? ['看護師'] : role === '介護支援専門員' ? ['介護支援専門員', '介護福祉士'] : role === '管理栄養士' ? ['管理栄養士'] : role === '機能訓練指導員' ? ['理学療法士'] : pick(r, [['介護福祉士'], ['介護福祉士'], ['実務者研修'], ['初任者研修'], ['介護福祉士', '喀痰吸引等研修'], ['無資格']]);
        const full = r() < 0.75 || i < 4;
        const hireY = 2010 + Math.floor(r() * 16);
        out.push({
          id: 's' + (n + 1), facilityId: fid, name, role, quals, employment: full ? '常勤' : '非常勤', fte: full ? 1 : 0.5 + Math.round(r() * 3) / 10,
          hired: `${hireY}-${String(1 + Math.floor(r() * 12)).padStart(2, '0')}-01`, age: 22 + Math.floor(r() * 40),
          night: role === '介護職員' && full, overtime: Math.round(r() * 14 + (i % 7 === 3 ? 18 : 0)), paidLeft: Math.round(r() * 15 + 2), paidUsed: Math.round(r() * 8),
          foreign: STAFF_G[n % STAFF_G.length] === 'グエン' || STAFF_G[n % STAFF_G.length] === 'マリア',
        });
        n++;
      }
    });
    return out;
  });

  /* ---------- 介護記録（直近30日、入居者×日） ---------- */
  const NOTE_POOL = [
    ['表情穏やか。居室でテレビを見て過ごされる。', '様子'],
    ['レクリエーション（歌）に参加。笑顔が多く見られた。', 'レク'],
    ['ご家族より電話あり。近況をお伝えした。', '家族'],
    ['午後、ホールで他利用者と談笑。', '様子'],
    ['口腔ケア実施。義歯洗浄。', 'ケア'],
    ['体操に参加。最後まで立位で行えた。', 'リハ'],
    ['夕食後、自室で早めに休まれる。', '様子'],
  ];
  seed('records', () => {
    const r = rng(2024), out = [];
    KD.db.list('residents').forEach((res, ri) => {
      for (let d = -29; d <= 0; d++) {
        const date = daysFromToday(d), late = d >= -10;
        let mealBase = res.careLevel >= 5 ? 0.7 : 0.85;
        if (res.watch === 'meal-down' && late) mealBase = 0.55 + (d + 10) * -0.015;
        const meal = () => { const v = Math.round(Math.max(1, Math.min(10, (mealBase + (r() - 0.5) * 0.3) * 10))) * 10; return [v, Math.max(10, Math.min(100, v - 10 + Math.round(r() * 2) * 10))]; };
        const fever = res.watch === 'fever' && (d === -3 || d === -2);
        const rec = {
          id: `rc-${res.id}-${d + 30}`, rid: res.id, facilityId: res.facilityId, date,
          meals: { b: meal(), l: meal(), d: meal() },
          water: Math.round((res.watch === 'meal-down' && late ? 900 : 1150) + (r() - 0.5) * 350) / 10 * 10 | 0,
          excretion: { urine: 5 + Math.floor(r() * 4), bowel: r() < 0.55 ? 1 : 0, form: pick(r, ['普通', '普通', '軟便', '硬便']), method: res.careLevel >= 4 ? 'おむつ' : res.careLevel >= 3 ? 'リハパン＋トイレ誘導' : 'トイレ' },
          vital: { t: fever ? 37.8 + Math.round(r() * 5) / 10 : Math.round((36.2 + r() * 0.7) * 10) / 10, bpH: 112 + Math.floor(r() * 30), bpL: 64 + Math.floor(r() * 16), p: 64 + Math.floor(r() * 20), spo2: fever ? 94 : 95 + Math.floor(r() * 4) },
          bath: (ri + d + 300) % 4 === 0 ? pick(r, ['個浴', '機械浴', '一般浴']) : '',
          notes: [],
        };
        if (rec.bath && res.careLevel >= 4) rec.bath = '機械浴';
        if (r() < 0.45) { const [t, tag] = pick(r, NOTE_POOL); rec.notes.push({ time: pick(r, ['10:30', '14:00', '15:20', '19:40']), tag, text: t, by: '' }); }
        if (res.watch === 'meal-down' && late && r() < 0.6) rec.notes.push({ time: '12:40', tag: '食事', text: pick(r, ['昼食、主食を半分ほどで「もういい」と箸を置かれる。', '咀嚼に時間がかかり、途中で疲れた様子。', 'おかずは食べるが主食が進まない。']), by: '' });
        if (fever && d === -3) rec.notes.push({ time: '15:00', tag: '体調', text: '検温37.9℃。悪寒あり。看護師へ報告、水分補給とクーリング実施。', by: '' });
        if (res.watch === 'bedsore' && d % 3 === 0) rec.notes.push({ time: '11:00', tag: '褥瘡', text: '仙骨部の発赤、処置実施（洗浄・保護）。前回より縮小傾向。', by: '' });
        if (res.watch === 'night' && late && r() < 0.5) rec.notes.push({ time: '02:30', tag: '夜間', text: '夜間覚醒あり。廊下を歩かれ「家に帰る」と話される。傾聴し、温かいお茶で落ち着かれる。', by: '' });
        out.push(rec);
      }
    });
    return out;
  });

  /* 体重（月1回、6か月） */
  seed('weights', () => {
    const r = rng(99), out = [];
    KD.db.list('residents').forEach((res) => {
      lastMonths(6).forEach((m, i) => {
        let w = res.baseWeight + (r() - 0.5) * 0.8;
        if (res.watch === 'meal-down') w = res.baseWeight + 1 - i * 0.6 - (i >= 4 ? 0.8 : 0);
        out.push({ id: `w-${res.id}-${i}`, rid: res.id, month: `${m.y}-${String(m.m).padStart(2, '0')}`, label: m.label, kg: Math.round(w * 10) / 10 });
      });
    });
    return out;
  });

  /* ---------- 申し送り ---------- */
  seed('handovers', () => {
    const rs = KD.db.list('residents'), st = KD.db.list('staff');
    const items = [];
    const mk = (fid, dOff, shift, rIdx, text, pri, readN) => {
      const staff = st.filter((s) => s.facilityId === fid);
      items.push({ id: KD.uid(), facilityId: fid, date: daysFromToday(dOff), shift, from: staff[4 + (items.length % 5)]?.id || staff[0].id, rid: rIdx == null ? '' : rs[rIdx].id, text, priority: pri, reads: staff.slice(3, 3 + readN).map((s) => s.id) });
    };
    mk('f1', 0, '夜勤→日勤', 2, '22時と4時に37.6℃。朝は37.1℃まで下がりました。水分は夜間で300ml。日中も検温を多めにお願いします。', '至急', 2);
    mk('f1', 0, '夜勤→日勤', 0, '朝食は主食2割、副食4割。ここ1週間ほど食事量が落ちています。昼食時の様子を見てください。', '重要', 3);
    mk('f1', 0, '夜勤→日勤', null, '西ユニットの浴室シャワーの出が悪いです。施設管理に連絡済み（本日午前に業者）。', '通常', 5);
    mk('f1', -1, '日勤→夜勤', 4, '仙骨部の処置、夕方に実施済み。夜間の体位変換を2時間ごとに必ずお願いします。', '重要', 6);
    mk('f1', -1, '日勤→夜勤', 6, '明日9:30から通院（整形外科）。朝食後の内服は通常どおり。付き添いは相談員。', '通常', 6);
    mk('f2', 0, '夜勤→日勤', 16, '2:10 居室内でしりもち。外傷なし、バイタル安定。事故報告書を作成済み、ご家族へは9時以降に連絡予定。', '至急', 1);
    mk('f2', -1, '日勤→夜勤', null, '新しいおむつ（Mサイズ）の在庫が少ないです。明日発注予定。', '通常', 4);
    mk('f3', 0, '夜勤→日勤', 28, '夜間3回覚醒。「家に帰る」と玄関へ。お茶とお話で落ち着かれました。日中の活動量を増やしたいです。', '重要', 1);
    mk('f3', -1, '日勤→夜勤', null, '明日は地域の保育園の子どもたちが来訪（10時〜）。朝食を少し早めにお願いします。', '通常', 3);
    return items;
  });

  /* ---------- ヒヤリハット・事故（直近6か月） ---------- */
  seed('incidents', () => {
    const r = rng(314), out = [], rs = KD.db.list('residents');
    const TYPES = ['転倒', '転倒', '転倒', '転落', '誤薬', '誤嚥・むせ', '皮膚剥離・内出血', '離設・行方不明', '異食', 'その他'];
    const PLACES = ['居室', '居室', 'トイレ', 'ホール', '廊下', '浴室', '食堂'];
    const per = { f1: [5, 6, 7, 6, 8, 11], f2: [4, 3, 5, 4, 4, 5], f3: [2, 3, 2, 4, 3, 3] }; // 月別件数（f1は直近で増加）
    const months = lastMonths(6);
    Object.entries(per).forEach(([fid, counts]) => {
      const frs = rs.filter((x) => x.facilityId === fid);
      counts.forEach((c, mi) => {
        for (let k = 0; k < c; k++) {
          const m = months[mi], day = 1 + Math.floor(r() * (mi === 5 ? Math.max(1, KD.today.getDate()) : 28));
          const hour = pick(r, [2, 3, 5, 6, 7, 10, 14, 16, 17, 18, 21, 22]);
          let type = pick(r, TYPES);
          if (fid === 'f1' && mi >= 4 && r() < 0.5) type = '転倒';
          const res = (fid === 'f2' && type === '転倒' && r() < 0.5) ? frs[0] : pick(r, frs);
          const level = r() < 0.62 ? 'ヒヤリハット' : r() < 0.8 ? '事故（軽微）' : '事故（受診あり）';
          out.push({
            id: KD.uid(), facilityId: fid, date: `${m.y}-${String(m.m).padStart(2, '0')}-${String(day).padStart(2, '0')}`, time: `${String(hour).padStart(2, '0')}:${pick(r, ['05', '20', '40', '50'])}`,
            rid: res.id, type, level, place: type === '誤薬' ? '食堂' : type === '誤嚥・むせ' ? '食堂' : pick(r, PLACES),
            situation: {
              '転倒': 'ベッドから立ち上がり、トイレへ向かう途中でバランスを崩し転倒。',
              '転落': '車いすから前方へずり落ちているところを発見。',
              '誤薬': '配薬時、同じテーブルの別の方の薬を渡しかけた。服用前に気づく。',
              '誤嚥・むせ': '昼食中、汁物でむせ込み。背部をタッピングし落ち着く。',
              '皮膚剥離・内出血': '移乗介助後、前腕に内出血を発見。',
              '離設・行方不明': '玄関から一人で外へ出ようとしているところを職員が発見。',
              '異食': 'ティッシュを口に入れているところを発見し、取り除いた。',
              'その他': 'ナースコールが手の届かない位置にあった。',
            }[type],
            injury: level === 'ヒヤリハット' ? 'なし' : level === '事故（軽微）' ? '軽い擦り傷・発赤' : '受診（打撲の診断）',
            reporter: '', status: mi === 5 && r() < 0.4 ? '対策検討中' : '完了',
          });
        }
      });
    });
    return out.sort((a, b) => (a.date + a.time < b.date + b.time ? 1 : -1));
  });

  /* ---------- 月次の経営数値（直近12か月、施設別） ----------
   * revenue: 介護報酬, fee: 利用料等, labor: 人件費, food: 食材費, util: 水道光熱費, other: その他経費 （単位: 円）
   */
  seed('monthly', () => {
    const r = rng(777), out = [];
    const base = {
      f1: { cap: 80, occ: 96, rev: 26_500_000, fee: 9_800_000, labor: 23_200_000, food: 2_650_000, util: 1_350_000, other: 3_100_000, ot: 9, wait: 42 },
      f2: { cap: 50, occ: 92, rev: 13_800_000, fee: 12_400_000, labor: 15_100_000, food: 1_600_000, util: 820_000, other: 2_900_000, ot: 7, wait: 6 },
      f3: { cap: 18, occ: 100, rev: 4_950_000, fee: 2_700_000, labor: 4_600_000, food: 560_000, util: 300_000, other: 780_000, ot: 6, wait: 9 },
    };
    lastMonths(12).forEach((m, i) => {
      Object.entries(base).forEach(([fid, b]) => {
        let occ = b.occ + (r() - 0.5) * 3;
        let ot = b.ot + (r() - 0.5) * 3;
        if (fid === 'f2' && i >= 9) occ -= (i - 8) * 3.2;      // ひだまり：直近で稼働率が低下
        if (fid === 'f1' && i >= 10) ot += (i - 9) * 5.5;      // みらいの杜：残業が急増
        if (fid === 'f3') occ = Math.min(100, occ + 2);
        const winter = [12, 1, 2].includes(m.m) ? 1.18 : [7, 8].includes(m.m) ? 1.12 : 1;
        const k = occ / b.occ;
        out.push({
          id: `m-${fid}-${i}`, facilityId: fid, ym: `${m.y}-${String(m.m).padStart(2, '0')}`, label: m.label,
          occupancy: Math.round(Math.min(100, occ) * 10) / 10,
          revenue: Math.round(b.rev * k * (1 + (r() - 0.5) * 0.02)), fee: Math.round(b.fee * k * (1 + (r() - 0.5) * 0.02)),
          labor: Math.round(b.labor * (1 + (r() - 0.5) * 0.02) * (1 + Math.max(0, ot - b.ot) * 0.006)), food: Math.round(b.food * k * (1 + (r() - 0.5) * 0.04)),
          util: Math.round(b.util * winter * (1 + (r() - 0.5) * 0.05)), other: Math.round(b.other * (1 + (r() - 0.5) * 0.06)),
          overtime: Math.round(Math.max(2, ot) * 10) / 10, waiting: Math.max(0, Math.round(b.wait + (r() - 0.5) * 4 - (fid === 'f2' && i >= 9 ? 3 : 0))),
          admissions: Math.floor(r() * 3) + (fid === 'f1' ? 1 : 0), discharges: Math.floor(r() * 3) + (fid === 'f2' && i >= 9 ? 2 : 0),
          avgCare: Math.round((fid === 'f1' ? 3.9 : fid === 'f2' ? 2.6 : 2.1 + 0) * 100 + (r() - 0.5) * 10) / 100,
          staffFill: Math.round((fid === 'f1' ? 101 : fid === 'f2' ? 106 : 104) + (r() - 0.5) * 4 - (fid === 'f1' && i >= 10 ? 4 : 0)),
          resign: r() < 0.25 ? 1 : 0,
        });
      });
    });
    return out;
  });
  /** 施設の月次データ（古い→新しい） */
  KD.monthly = (fid) => KD.db.list('monthly', (x) => x.facilityId === fid);
  KD.latest = (fid) => { const a = KD.monthly(fid); return a[a.length - 1]; };

  /* 記録の小道具 */
  KD.recordsOf = (rid, days = 30) => KD.db.list('records', (x) => x.rid === rid && KD.diffDays(x.date) > -days).sort((a, b) => (a.date < b.date ? -1 : 1));
  KD.mealAvg = (rec) => Math.round(KD.avg([rec.meals.b[0], rec.meals.l[0], rec.meals.d[0]]));
  KD.careLabel = (n) => `要介護${n}`;
})();
