/* ① 施設（現場・ケア） */
(function () {
  const watchLabel = { 'meal-down': '食事量↓', fever: '発熱', bedsore: '褥瘡', fall: '転倒注意', night: '夜間不穏' };
  const resPicker = (selId) => `<div class="stack pick-list">${KD.residents().map((r) => `
      <button class="resident-pill ${r.id === selId ? 'on' : ''}" data-rid="${r.id}">${KD.avatar(r.name)}
        <span style="flex:1;min-width:0"><b>${KD.esc(r.name)}</b> <span class="muted small">${r.room}号</span><br><span class="small muted">${KD.careLabel(r.careLevel)}・${KD.esc(r.diet)}</span></span>
        ${r.watch ? `<span class="tag warm">${watchLabel[r.watch]}</span>` : ''}</button>`).join('')}</div>`;
  const firstWatch = () => (KD.residents().find((r) => r.watch) || KD.residents()[0]);

  /* ============ 介護記録 ============ */
  const VOICE_SAMPLES = {
    default: 'えーと昼ごはんは主食半分くらいでおかずは全部食べました。お茶200飲んでます。食後にトイレ誘導して排尿あり。午後は体操に参加して笑顔も見られました。',
    'meal-down': '昼食、主食は3割くらい、おかずは半分ぐらい。途中で疲れたみたいで「もういい」って。水分はお茶150。むせ込みはなし。午後は居室でうとうとしてました。',
  };
  /** 話し言葉 → 記録文 と 項目の抽出（デモ用の簡易整形） */
  function shapeVoice(text, res) {
    const t = text.replace(/えーと|えっと|あの|まあ|なんか/g, '').replace(/\s+/g, '');
    const num = (re) => { const m = t.match(re); return m ? m[1] : null; };
    const frac = (s) => { if (!s) return null; if (/全部|完食|全量/.test(s)) return 100; const m = s.match(/(\d+)割/); if (m) return +m[1] * 10; if (/半分/.test(s)) return 50; if (/少し|ちょっと/.test(s)) return 20; return null; };
    const main = frac((t.match(/主食[はを]?((?:(?!おかず|副食)[^、。])*)/) || [])[1]);
    const side = frac((t.match(/(?:おかず|副食)[はを]?([^、。]*)/) || [])[1]);
    const water = num(/(?:お茶|水分|水|ジュース)[はを]?(\d{2,4})/);
    const meal = /朝/.test(t) ? '朝食' : /夕/.test(t) ? '夕食' : '昼食';
    const items = [];
    if (main != null || side != null) items.push(`${meal}：主食${main ?? '-'}%・副食${side ?? '-'}%`);
    if (water) items.push(`水分：${water}ml`);
    if (/排尿/.test(t)) items.push('排泄：排尿あり');
    if (/排便/.test(t)) items.push('排泄：排便あり');
    if (/むせ/.test(t)) items.push(/むせ[^。]*なし/.test(t) ? '嚥下：むせ込みなし' : '嚥下：むせ込みあり');
    const sentences = [];
    if (main != null) sentences.push(`${meal}は主食${main >= 100 ? '全量' : main / 10 + '割'}、副食${side == null ? '' : side >= 100 ? '全量' : side / 10 + '割'}摂取${/もういい|疲れ/.test(t) ? '。途中で疲労の様子があり「もういい」と発語あり、摂取を終了' : ''}。`);
    if (water) sentences.push(`水分${water}ml摂取${/むせ[^。]*なし/.test(t) ? '、むせ込みなし' : ''}。`);
    if (/トイレ誘導/.test(t)) sentences.push(`食後トイレ誘導し${/排尿/.test(t) ? '排尿あり' : '実施'}。`);
    if (/体操/.test(t)) sentences.push(`午後は体操に参加${/笑顔/.test(t) ? 'され、笑顔が見られた' : ''}。`);
    if (/うとうと|傾眠/.test(t)) sentences.push('午後は居室で傾眠傾向。');
    if (!sentences.length) sentences.push(t.replace(/。?$/, '。'));
    const advice = res.watch === 'meal-down' || (main != null && main <= 30) ? '直近10日で食事量の低下が続いています。看護師・管理栄養士への共有と、食形態・食事時間の見直しを提案します。' : '';
    return { text: sentences.join(''), items, advice, meal, main, side, water };
  }

  KD.page({
    id: 'facility/record', area: 'facility', group: '日々の記録', nav: '介護記録（タップ・音声）', title: '介護記録', ai: true,
    desc: '食事・水分・排泄・バイタル・入浴はタップで。様子は話すだけで、AIが記録文に整えます。',
    render(root, params) {
      const p = this;
      let rid = params.rid || firstWatch().id;
      let tab = params.tab || 'tap';
      const sel = { meal: '昼食', main: null, side: null, water: null, ex: [], bath: '' };
      const draw = () => {
        const res = KD.resident(rid);
        const recs = KD.recordsOf(rid, 7);
        const todayRec = recs[recs.length - 1];
        root.innerHTML = KD.pageHead(p, `<a class="btn" href="#/facility/handover">申し送りへ →</a>`) + `
        <div class="grid g-pick">
          <div class="card" style="padding:12px"><h3>入居者を選ぶ <span class="muted small">${KD.esc(KD.facility().name)}</span></h3>${resPicker(rid)}</div>
          <div class="stack">
            <div class="card">
              <div class="row">${KD.avatar(res.name, 46)}<div><h2 style="margin:0">${KD.esc(res.name)} 様 <span class="muted small">${res.age}歳・${res.sex}</span></h2>
                <div class="small muted">${KD.careLabel(res.careLevel)}／${res.room}号（${KD.esc(res.unit)}）／食形態：${KD.esc(res.diet)}／水分：${KD.esc(res.water)}${res.allergy ? `／<b class="down">アレルギー：${KD.esc(res.allergy)}</b>` : ''}</div></div>
                <span class="right small muted">${KD.jdate(KD.today)}</span></div>
            </div>
            <div class="tabs"><button data-tab="tap" class="${tab === 'tap' ? 'on' : ''}">タップで入力</button><button data-tab="voice" class="${tab === 'voice' ? 'on' : ''}">🎤 音声で入力 <span class="ai-chip">AI</span></button><button data-tab="week" class="${tab === 'week' ? 'on' : ''}">この1週間</button></div>
            <div id="tabBody"></div>
          </div>
        </div>`;
        const body = KD.$('#tabBody', root);
        if (tab === 'tap') {
          const opts = (key, vals, unit = '') => vals.map((v) => `<button class="tap ${sel[key] === v ? 'on' : ''}" data-set="${key}" data-v="${v}">${v === 100 ? '全量' : v}${v === 100 ? '' : unit}</button>`).join('');
          body.innerHTML = `<div class="card">
            <h3>食事</h3><div class="chips" style="margin-bottom:10px">${['朝食', '昼食', '夕食', '間食'].map((m) => `<button class="chip ${sel.meal === m ? 'on' : ''}" data-set="meal" data-v="${m}">${m}</button>`).join('')}</div>
            <div class="small muted">主食</div><div class="tap-grid">${opts('main', [0, 20, 50, 80, 100], '%')}</div>
            <div class="small muted mt" style="margin-top:8px">副食</div><div class="tap-grid">${opts('side', [0, 20, 50, 80, 100], '%')}</div>
            <h3 class="mt">水分</h3><div class="tap-grid">${opts('water', [50, 100, 150, 200, 300], 'ml')}</div>
            <h3 class="mt">排泄</h3><div class="tap-grid">${['排尿', '排便（普通）', '排便（軟便）', '失禁', 'パッド交換'].map((v) => `<button class="tap ${sel.ex.includes(v) ? 'on' : ''}" data-ex="${v}">${v}</button>`).join('')}</div>
            <h3 class="mt">入浴</h3><div class="tap-grid">${['一般浴', '個浴', '機械浴', '清拭', '中止'].map((v) => `<button class="tap ${sel.bath === v ? 'on' : ''}" data-set="bath" data-v="${v}">${v}</button>`).join('')}</div>
            <h3 class="mt">バイタル</h3><div class="grid g4">
              <div class="field"><label>体温</label><input class="input" id="vt" value="${todayRec.vital.t}" inputmode="decimal"></div>
              <div class="field"><label>血圧</label><input class="input" id="vbp" value="${todayRec.vital.bpH}/${todayRec.vital.bpL}"></div>
              <div class="field"><label>脈拍</label><input class="input" id="vp" value="${todayRec.vital.p}"></div>
              <div class="field"><label>SpO2</label><input class="input" id="vs" value="${todayRec.vital.spo2}"></div></div>
            <div class="row"><span class="small muted">押した項目だけが記録されます。</span><button class="btn primary right" data-act="saveTap">記録する</button></div></div>`;
        } else if (tab === 'voice') {
          body.innerHTML = `<div class="grid g2">
            <div class="card"><h3>話した内容</h3>
              <textarea class="input" id="vtext" style="min-height:150px" placeholder="マイクを押して話してください。例：昼ごはんは主食半分、おかずは全部…"></textarea>
              <div class="row mt" style="margin-top:10px"><button class="btn ai" data-act="mic" id="micBtn">🎤 話して記録</button><button class="btn" data-act="shape">文章に整える</button></div>
              <p class="small muted" style="margin:8px 0 0">会場では、マイクが使えないときは例文で「聞き取り」を再現します。</p></div>
            <div class="card">${KD.ai.box('AIが整えた記録文')}<div id="vitems" class="mt"></div>
              <div class="row mt" style="margin-top:10px"><button class="btn primary right" data-act="saveVoice" disabled id="saveVoice">この内容で記録する</button></div></div></div>`;
        } else {
          const rows = recs.map((r) => [KD.md(r.date), `${r.meals.b[0]}/${r.meals.l[0]}/${r.meals.d[0]}`, r.water + 'ml', `尿${r.excretion.urine}・便${r.excretion.bowel}`, `${r.vital.t}℃ ${r.vital.bpH}/${r.vital.bpL}`, r.bath || '-', r.notes.map((n) => `<span class="tag gray">${KD.esc(n.tag)}</span> ${KD.esc(n.text)}`).join('<br>')]);
          body.innerHTML = `<div class="card">${KD.table(['日付', '主食 朝/昼/夕%', '水分', '排泄', '体温・血圧', '入浴', '記録'], rows.reverse())}</div>`;
        }
      };
      let stopMic = null, shaped = null;
      KD.on(root, 'click', '[data-rid]', (e, el) => { rid = el.dataset.rid; shaped = null; draw(); });
      KD.on(root, 'click', '[data-tab]', (e, el) => { tab = el.dataset.tab; draw(); });
      KD.on(root, 'click', '[data-set]', (e, el) => { const k = el.dataset.set, v = isNaN(+el.dataset.v) ? el.dataset.v : +el.dataset.v; sel[k] = sel[k] === v ? null : v; draw(); });
      KD.on(root, 'click', '[data-ex]', (e, el) => { const v = el.dataset.ex; sel.ex = sel.ex.includes(v) ? sel.ex.filter((x) => x !== v) : [...sel.ex, v]; draw(); });
      const todayRecOf = () => KD.db.list('records').find((r) => r.rid === rid && r.date === KD.ymd(KD.today));
      KD.on(root, 'click', '[data-act]', async (e, el) => {
        const act = el.dataset.act, res = KD.resident(rid);
        if (act === 'saveTap') {
          const rec = todayRecOf(); const parts = [];
          const mk = { 朝食: 'b', 昼食: 'l', 夕食: 'd' }[sel.meal];
          if (mk && (sel.main != null || sel.side != null)) { rec.meals[mk] = [sel.main ?? rec.meals[mk][0], sel.side ?? rec.meals[mk][1]]; parts.push(`${sel.meal} 主${sel.main ?? '-'}%/副${sel.side ?? '-'}%`); }
          if (sel.water) { rec.water += sel.water; parts.push(`水分${sel.water}ml`); }
          if (sel.ex.length) parts.push(sel.ex.join('・'));
          if (sel.bath) { rec.bath = sel.bath; parts.push('入浴：' + sel.bath); }
          const [h, l] = KD.$('#vbp', root).value.split('/');
          rec.vital = { t: +KD.$('#vt', root).value, bpH: +h, bpL: +l, p: +KD.$('#vp', root).value, spo2: +KD.$('#vs', root).value };
          rec.notes.push({ time: new Date().toTimeString().slice(0, 5), tag: 'タップ', text: (parts.join('、') || 'バイタル測定') + '。', by: KD.me().name });
          KD.db.save(); Object.assign(sel, { main: null, side: null, water: null, ex: [], bath: '' });
          KD.toast(`${res.name}様の記録を保存しました`); draw();
        }
        if (act === 'mic') {
          if (stopMic) { stopMic(); stopMic = null; el.textContent = '🎤 話して記録'; return; }
          const ta = KD.$('#vtext', root); el.textContent = '■ 聞き取り中…（押すと終了）';
          stopMic = KD.ai.listen((t, fin) => { ta.value = t; if (fin) { stopMic = null; el.textContent = '🎤 話して記録'; KD.$('[data-act=shape]', root).click(); } }, VOICE_SAMPLES[res.watch] || VOICE_SAMPLES.default);
        }
        if (act === 'shape') {
          const ta = KD.$('#vtext', root); if (!ta.value.trim()) ta.value = VOICE_SAMPLES[res.watch] || VOICE_SAMPLES.default;
          shaped = shapeVoice(ta.value, res);
          const out = KD.$('.ai-out', root); KD.$('#vitems', root).innerHTML = '';
          await KD.ai.write(out, shaped.text + (shaped.advice ? `\n**AIからの気づき**：${shaped.advice}` : ''), { thinkLabel: '話し言葉を記録文に整えています' });
          KD.$('#vitems', root).innerHTML = `<div class="small muted">自動で入る項目</div><div class="chips" style="margin-top:4px">${shaped.items.map((i) => `<span class="tag">${KD.esc(i)}</span>`).join('') || '<span class="muted small">なし</span>'}</div>`;
          KD.$('#saveVoice', root).disabled = false;
        }
        if (act === 'saveVoice' && shaped) {
          const rec = todayRecOf(); const mk = { 朝食: 'b', 昼食: 'l', 夕食: 'd' }[shaped.meal];
          if (mk && shaped.main != null) rec.meals[mk] = [shaped.main, shaped.side ?? rec.meals[mk][1]];
          if (shaped.water) rec.water += +shaped.water;
          rec.notes.push({ time: new Date().toTimeString().slice(0, 5), tag: '音声', text: shaped.text, by: KD.me().name });
          KD.db.save(); KD.toast('記録しました。申し送り・家族レポートにも使われます'); tab = 'week'; draw();
        }
      });
      draw();
      return () => stopMic && stopMic();
    },
  });

  /* ============ 申し送りボード ============ */
  KD.page({
    id: 'facility/handover', area: 'facility', group: '日々の記録', nav: '申し送りボード', title: '申し送りボード',
    desc: '日勤⇔夜勤の引き継ぎを1か所に。誰が読んだかが分かり、「聞いていない」をなくします。',
    render(root) {
      const p = this; let filter = 'all';
      const meId = () => KD.staff()[3]?.id;
      const draw = () => {
        const staff = KD.staff(), careStaff = staff.filter((s) => s.role === '介護職員' || s.role === '看護職員');
        let list = KD.db.list('handovers', (h) => h.facilityId === KD.facilityId()).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
        if (filter === 'unread') list = list.filter((h) => !h.reads.includes(meId()));
        if (filter === 'high') list = list.filter((h) => h.priority !== '通常');
        const pri = { 至急: 'rose', 重要: 'warm', 通常: 'gray' };
        root.innerHTML = KD.pageHead(p, `<button class="btn primary" data-act="new">＋ 申し送りを書く</button>`) + `
          <div class="grid g-side">
            <div class="stack">
              <div class="chips">${[['all', 'すべて'], ['unread', '自分が未読'], ['high', '至急・重要']].map(([k, l]) => `<button class="chip ${filter === k ? 'on' : ''}" data-f="${k}">${l}</button>`).join('')}</div>
              ${list.map((h) => { const res = h.rid && KD.resident(h.rid), from = KD.staffById(h.from), read = h.reads.includes(meId()); return `
                <div class="card" style="${read ? '' : 'border-left:4px solid var(--warm)'}">
                  <div class="row"><span class="tag ${pri[h.priority]}">${h.priority}</span><span class="tag blue">${h.shift}</span><b>${res ? KD.esc(res.name) + ' 様' : '施設全体'}</b><span class="muted small right">${KD.md(h.date)}・${KD.esc(from?.name || '')}</span></div>
                  <p style="margin:8px 0">${KD.esc(h.text)}</p>
                  <div class="row small"><span class="muted">既読 ${h.reads.length}/${careStaff.length}人</span><div style="flex:1;max-width:180px">${KD.meter(h.reads.length / careStaff.length)}</div>
                  ${res ? `<a class="btn sm" href="#/facility/record?rid=${res.id}&tab=week">記録を見る</a>` : ''}
                  <button class="btn sm ${read ? '' : 'primary'} right" data-read="${h.id}">${read ? '✓ 既読' : '読みました'}</button></div>
                </div>`; }).join('') || '<div class="card empty">該当する申し送りはありません</div>'}
            </div>
            <div class="stack">
              <div class="card"><h3>まだ読んでいない人（今日）</h3>${careStaff.slice(0, 10).map((s) => { const n = KD.db.list('handovers', (h) => h.facilityId === KD.facilityId() && h.date === KD.ymd(KD.today) && !h.reads.includes(s.id)).length; return `<div class="row small" style="padding:4px 0">${KD.avatar(s.name, 26)}<span>${KD.esc(s.name)}</span><span class="right ${n ? 'down' : 'up'}">${n ? '未読 ' + n + '件' : '✓ 全部既読'}</span></div>`; }).join('')}</div>
              <div class="card">${KD.ai.box('AIの申し送り要約（朝礼用）')}<button class="btn ai mt" data-act="sum" style="margin-top:10px">今日の要点を3行で</button></div>
            </div>
          </div>`;
      };
      KD.on(root, 'click', '[data-f]', (e, el) => { filter = el.dataset.f; draw(); });
      KD.on(root, 'click', '[data-read]', (e, el) => { const h = KD.db.find('handovers', el.dataset.read); if (!h.reads.includes(meId())) { h.reads.push(meId()); KD.db.save(); KD.toast('既読にしました'); } draw(); });
      KD.on(root, 'click', '[data-act]', (e, el) => {
        if (el.dataset.act === 'sum') {
          const today = KD.db.list('handovers', (h) => h.facilityId === KD.facilityId() && KD.diffDays(h.date) >= -1);
          const lines = today.filter((h) => h.priority !== '通常').map((h) => `- **${h.rid ? KD.resident(h.rid).name + '様' : '全体'}**：${h.text.split('。')[0]}。`);
          const rest = today.filter((h) => h.priority === '通常').length;
          KD.ai.write(KD.$('.ai-out', root), `# 今日の申し送り（${KD.md(KD.today)}）\n${lines.join('\n')}\n- そのほか連絡 ${rest}件（設備・行事など）\n**最優先**：${lines[0] ? lines[0].replace(/^- /, '') : '特になし'}`, { thinkLabel: '申し送りを読んでいます' });
        }
        if (el.dataset.act === 'new') {
          const m = KD.modal({ title: '申し送りを書く', body: `
            <div class="grid g2"><div class="field"><label>区分</label><select class="input" id="hShift"><option>日勤→夜勤</option><option>夜勤→日勤</option></select></div>
            <div class="field"><label>重要度</label><select class="input" id="hPri"><option>通常</option><option>重要</option><option>至急</option></select></div></div>
            <div class="field"><label>対象</label><select class="input" id="hRes"><option value="">施設全体</option>${KD.residents().map((r) => `<option value="${r.id}">${KD.esc(r.name)}（${r.room}号）</option>`).join('')}</select></div>
            <div class="field"><label>内容</label><textarea class="input" id="hText" placeholder="例：夕食後に37.5℃。22時に再検温をお願いします。"></textarea></div>`,
            actions: [{ label: 'やめる' }, { label: '送る', cls: 'primary', onClick: (m) => { const text = KD.$('#hText', m).value.trim(); if (!text) { KD.toast('内容を入れてください'); return false; } KD.db.add('handovers', { facilityId: KD.facilityId(), date: KD.ymd(KD.today), shift: KD.$('#hShift', m).value, priority: KD.$('#hPri', m).value, rid: KD.$('#hRes', m).value, text, from: meId(), reads: [meId()] }); KD.toast('申し送りを送りました'); draw(); } }] });
          KD.$('#hText', m).focus();
        }
      });
      draw();
    },
  });

  /* ============ 夜間巡視 ============ */
  KD.seed('patrol', () => ({}));
  KD.page({
    id: 'facility/patrol', area: 'facility', group: '日々の記録', nav: '夜間巡視チェック表', title: '夜間巡視チェック表',
    desc: '巡視の時間ごとに、安否・睡眠・体位変換をワンタップで。体位変換の漏れは色で知らせます。',
    render(root) {
      const p = this, HOURS = ['22:00', '0:00', '2:00', '4:00', '6:00'];
      const STATES = ['', '睡眠', '覚醒', '離床', '不在'], POS = ['', '右', '仰', '左'];
      const key = () => KD.ymd(KD.today) + '-' + KD.facilityId();
      const data = () => { const all = KD.db.get('patrol'); if (!all[key()]) { all[key()] = {}; const r = KD.rng(5); KD.residents().forEach((res) => { all[key()][res.id] = HOURS.map((h, i) => (i < 2 ? { s: res.watch === 'night' && i === 1 ? '覚醒' : '睡眠', pos: res.careLevel >= 4 ? POS[1 + ((i + res.room) % 3)] : '' } : { s: '', pos: '' })); }); KD.db.save(); } return all[key()]; };
      const draw = () => {
        const d = data(); const rs = KD.residents();
        const need = rs.filter((r) => r.careLevel >= 4 || r.watch === 'bedsore');
        const done = HOURS.map((_, i) => rs.filter((r) => d[r.id][i].s).length);
        root.innerHTML = KD.pageHead(p, `<span class="tag blue">${KD.md(KD.today)} 夜勤</span>`) + `
          <div class="grid g4">${HOURS.map((h, i) => KD.kpi(h + ' の巡視', done[i] + '/' + rs.length, '人', done[i] === rs.length ? '✓ 完了' : done[i] ? '途中' : '未実施')).slice(0, 4).join('')}</div>
          <div class="card mt"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>居室</th><th>入居者</th>${HOURS.map((h) => `<th style="text-align:center">${h}</th>`).join('')}</tr></thead><tbody>
            ${rs.map((r) => `<tr><td>${r.room}</td><td><b>${KD.esc(r.name)}</b><br><span class="small muted">${KD.careLabel(r.careLevel)}${need.includes(r) ? '・<span class="down">体位変換2h</span>' : ''}</span></td>
              ${HOURS.map((h, i) => { const c = d[r.id][i]; const miss = need.includes(r) && c.s && !c.pos; return `<td style="text-align:center;${miss ? 'background:var(--rose-soft)' : ''}">
                <button class="btn sm" data-s="${r.id}|${i}" style="min-width:58px;${c.s === '覚醒' || c.s === '離床' ? 'border-color:var(--warm);color:var(--warm-deep)' : c.s ? 'border-color:var(--green);color:var(--green-deep)' : ''}">${c.s || '—'}</button>
                ${need.includes(r) ? `<button class="btn sm" data-pos="${r.id}|${i}" style="margin-top:3px;min-width:58px">${c.pos ? '体位:' + c.pos : '体位？'}</button>` : ''}</td>`; }).join('')}</tr>`).join('')}
          </tbody></table></div><p class="small muted" style="margin:8px 0 0">ボタンを押すたびに 睡眠→覚醒→離床→不在 と切り替わります。体位は 右側臥位→仰臥位→左側臥位。</p></div>`;
      };
      KD.on(root, 'click', '[data-s]', (e, el) => { const [rid, i] = el.dataset.s.split('|'); const c = data()[rid][i]; c.s = STATES[(STATES.indexOf(c.s) + 1) % STATES.length]; KD.db.save(); draw(); });
      KD.on(root, 'click', '[data-pos]', (e, el) => { const [rid, i] = el.dataset.pos.split('|'); const c = data()[rid][i]; c.pos = POS[(POS.indexOf(c.pos) + 1) % POS.length]; if (!c.s) c.s = '睡眠'; KD.db.save(); draw(); });
      draw();
    },
  });

  /* ============ 褥瘡・体重・食事形態 ============ */
  KD.seed('bedsores', () => {
    const r = KD.db.list('residents').find((x) => x.watch === 'bedsore');
    return [0, 1, 2, 3, 4, 5].map((i) => ({ id: 'bs' + i, rid: r.id, date: KD.daysFromToday(-35 + i * 7), site: '仙骨部', size: [3.2, 3.0, 2.6, 2.1, 1.8, 1.4][i], depth: i < 3 ? 'd2' : 'd1', designR: [14, 13, 11, 9, 8, 6][i] }));
  });
  KD.page({
    id: 'facility/health', area: 'facility', group: '状態の管理', nav: '褥瘡・体重・食事形態', title: '褥瘡・体重・食事形態の管理',
    desc: '毎日の記録から、体重・食事量・水分の推移を自動でグラフに。褥瘡はDESIGN-R®の点数で経過を追います。',
    render(root, params) {
      const p = this; let rid = params.rid || firstWatch().id;
      const draw = () => {
        const res = KD.resident(rid), recs = KD.recordsOf(rid, 30), ws = KD.db.list('weights', (w) => w.rid === rid);
        const bs = KD.db.list('bedsores', (b) => b.rid === rid).sort((a, b) => (a.date < b.date ? -1 : 1));
        const w0 = ws[0].kg, w1 = ws[ws.length - 1].kg, wPct = ((w1 - w0) / w0) * 100;
        const dietCount = {}; KD.residents().forEach((r) => (dietCount[r.diet] = (dietCount[r.diet] || 0) + 1));
        root.innerHTML = KD.pageHead(p) + `
          <div class="grid g-pick">
            <div class="card" style="padding:12px"><h3>入居者</h3>${resPicker(rid)}</div>
            <div class="stack">
              <div class="grid g4">
                ${KD.kpi('体重（今月）', w1, 'kg', `6か月で <b class="${wPct < -3 ? 'down' : ''}">${wPct > 0 ? '+' : ''}${wPct.toFixed(1)}%</b>`)}
                ${KD.kpi('食事量（直近7日）', Math.round(KD.avg(recs.slice(-7).map(KD.mealAvg))), '%', `前の3週間 ${Math.round(KD.avg(recs.slice(0, -7).map(KD.mealAvg)))}%`)}
                ${KD.kpi('水分（直近7日平均）', Math.round(KD.avg(recs.slice(-7).map((r) => r.water))), 'ml', '目安 1,000〜1,500ml')}
                ${KD.kpi('食形態', res.diet, '', '水分：' + res.water)}
              </div>
              ${wPct < -3 ? `<div class="alert bad"><b>体重減少</b>6か月で${Math.abs(wPct).toFixed(1)}%減っています。低栄養リスクのスクリーニングと、管理栄養士への相談をおすすめします。</div>` : ''}
              <div class="grid g2">
                <div class="card"><h3>体重の推移（6か月）</h3><div id="cW"></div></div>
                <div class="card"><h3>食事量と水分（30日）</h3><div id="cM"></div></div>
              </div>
              ${bs.length ? `<div class="card"><h3>褥瘡の経過（${KD.esc(bs[0].site)}）</h3><div class="grid g2"><div id="cB"></div><div>${KD.table(['日付', '大きさ', '深さ', 'DESIGN-R'], bs.slice().reverse().map((b) => [KD.md(b.date), b.size + 'cm', b.depth, b.designR + '点']))}</div></div></div>` : `<div class="card"><h3>褥瘡</h3><p class="muted small">現在、褥瘡の記録はありません。リスク評価（OHスケール）：${res.careLevel >= 4 ? '<span class="tag warm">中リスク</span>' : '<span class="tag">低リスク</span>'}</p></div>`}
              <div class="card"><h3>施設全体の食事形態（${KD.esc(KD.facility().name)}）</h3><div id="cD"></div></div>
            </div>
          </div>`;
        KD.chart.line(KD.$('#cW', root), { labels: ws.map((w) => w.label), series: [{ name: '体重', data: ws.map((w) => w.kg) }], yMin: Math.floor(Math.min(...ws.map((w) => w.kg)) - 2), yMax: Math.ceil(Math.max(...ws.map((w) => w.kg)) + 2), unit: 'kg' });
        KD.chart.line(KD.$('#cM', root), { labels: recs.map((r) => KD.md(r.date).replace(/\(.\)/, '')), series: [{ name: '食事量(%)', data: recs.map(KD.mealAvg) }, { name: '水分(×10ml)', data: recs.map((r) => Math.round(r.water / 10)), color: '#2a6db2' }], yMin: 0, yMax: 150 });
        if (bs.length) KD.chart.line(KD.$('#cB', root), { labels: bs.map((b) => KD.md(b.date)), series: [{ name: 'DESIGN-R', data: bs.map((b) => b.designR), color: '#b5575a' }], yMin: 0, yMax: 20, unit: '点' });
        KD.chart.hbar(KD.$('#cD', root), Object.entries(dietCount).map(([k, v]) => ({ label: k, value: v })), { unit: '人' });
      };
      KD.on(root, 'click', '[data-rid]', (e, el) => { rid = el.dataset.rid; draw(); });
      draw();
    },
  });

  /* ============ ケアプラン見直し支援 ============ */
  function monitoringText(res, tone) {
    const recs = KD.recordsOf(res.id, 30), early = recs.slice(0, 20), late = recs.slice(-10);
    const mE = Math.round(KD.avg(early.map(KD.mealAvg))), mL = Math.round(KD.avg(late.map(KD.mealAvg)));
    const wE = Math.round(KD.avg(early.map((r) => r.water))), wL = Math.round(KD.avg(late.map((r) => r.water)));
    const fevers = recs.filter((r) => r.vital.t >= 37.5);
    const ws = KD.db.list('weights', (w) => w.rid === res.id), wd = Math.round((ws[ws.length - 1].kg - ws[0].kg) * 10) / 10;
    const notes = recs.flatMap((r) => r.notes.map((n) => ({ ...n, date: r.date })));
    const byTag = (t) => notes.filter((n) => n.tag === t);
    const inc = KD.db.list('incidents', (i) => i.rid === res.id && KD.diffDays(i.date) > -90);
    const baths = recs.filter((r) => r.bath).length;
    const changes = [];
    if (mL < mE - 8) changes.push(`食事摂取量が低下（前半${mE}% → 直近10日${mL}%）。${byTag('食事').length ? '「' + byTag('食事')[0].text.slice(0, 22) + '…」など、主食が進まない・途中で疲れる様子の記録が' + byTag('食事').length + '件あります。' : ''}`);
    if (wL < wE - 120) changes.push(`水分摂取量も減少（平均${wE}ml → ${wL}ml）。`);
    if (wd <= -1.5) changes.push(`体重が6か月で${Math.abs(wd)}kg減少。`);
    if (fevers.length) changes.push(`${KD.md(fevers[0].date)}に${fevers[0].vital.t}℃の発熱。${fevers.length}日間で解熱。`);
    if (byTag('夜間').length) changes.push(`夜間の覚醒・帰宅願望が${byTag('夜間').length}回記録されています（主に2〜3時台）。`);
    if (byTag('褥瘡').length) changes.push(`仙骨部の褥瘡は処置継続中。記録上は縮小傾向。`);
    if (inc.length) changes.push(`直近3か月でヒヤリハット・事故が${inc.length}件（${[...new Set(inc.map((i) => i.type))].join('・')}）。`);
    if (!changes.length) changes.push('大きな状態変化はみられず、安定して過ごされています。');
    const goodNotes = notes.filter((n) => ['レク', 'リハ', '様子'].includes(n.tag) && /笑顔|参加|穏やか|談笑/.test(n.text));
    const s = tone === 'short';
    return `# モニタリング記録（下書き）
**対象**：${res.name} 様（${KD.careLabel(res.careLevel)}／${res.room}号）　**期間**：${KD.md(recs[0].date)}〜${KD.md(recs[recs.length - 1].date)}（30日分の記録 ${recs.length}日・メモ${notes.length}件から作成）
# 1. 状態の変化
${changes.map((c) => '- ' + c).join('\n')}
# 2. サービスの実施状況
- 食事：${KD.esc(res.diet)}で提供。平均摂取量 ${Math.round(KD.avg(recs.map(KD.mealAvg)))}%
- 入浴：${baths}回実施（週${(baths / 4.3).toFixed(1)}回）${res.careLevel >= 4 ? '、機械浴' : ''}
- 活動：${goodNotes.length ? `レク・体操への参加が${goodNotes.length}回あり、笑顔が見られる（好きなこと：${KD.esc(res.likes)}）` : '居室で過ごす時間が中心'}${s ? '' : `
- 排泄：${recs[0].excretion.method}。排便は${recs.filter((r) => r.excretion.bowel).length}日／30日`}
# 3. 目標の達成度と課題
${mL < mE - 8 || wd <= -1.5 ? `- 「おいしく食べて体力を保つ」の目標は**未達成**。食事量と体重の低下があり、**ケアプランの見直しが必要**です。` : '- 現在の目標はおおむね達成。継続が妥当です。'}
${s ? '' : `- ご本人の思い：「${res.watch === 'night' ? '家に帰りたい' : res.watch === 'meal-down' ? 'もういい、疲れた' : 'ここは楽しい'}」という発言が記録されています。\n`}# 4. 見直しの提案（案）
${mL < mE - 8 ? `- 食形態を${res.diet === '常食' ? '軟菜食' : 'ソフト食'}へ変更を検討（言語聴覚士・管理栄養士と評価）
- 少量高カロリーの補助食品を1日1回追加
- 食事時間を2回に分ける／疲れにくい姿勢（クッション調整）\n` : ''}${byTag('夜間').length ? '- 日中の活動（散歩・役割づくり）を増やし、夜間の睡眠リズムを整える\n' : ''}${inc.length ? '- 転倒予防：起き上がり時のセンサー活用と、トイレ誘導の時間見直し\n' : ''}- 次回モニタリング：${KD.md(KD.addDays(KD.today, 30))}ごろ
※ この下書きは記録から自動で作成しています。担当者が確認・修正してください。`;
  }
  KD.page({
    id: 'facility/careplan', area: 'facility', group: '状態の管理', nav: 'ケアプラン見直し支援', title: 'ケアプラン見直し支援', ai: true,
    desc: '1か月分の記録をAIが読み、状態の変化を要約。モニタリング記録の下書きまで作ります。',
    render(root, params) {
      const p = this; let rid = params.rid || firstWatch().id;
      const draw = () => {
        const res = KD.resident(rid), recs = KD.recordsOf(rid, 30);
        const flags = KD.residents().map((r) => { const rc = KD.recordsOf(r.id, 30); const d = KD.avg(rc.slice(-10).map(KD.mealAvg)) - KD.avg(rc.slice(0, 20).map(KD.mealAvg)); return { r, d }; }).filter((x) => x.d < -8 || x.r.watch);
        root.innerHTML = KD.pageHead(p) + `
          <div class="alert info"><b>見直し候補</b>記録から状態変化が見つかった方：${flags.map((f) => `<a href="#/facility/careplan?rid=${f.r.id}">${KD.esc(f.r.name)}様</a>`).join('、') || 'なし'}</div>
          <div class="grid g-pick mt">
            <div class="card" style="padding:12px"><h3>入居者</h3>${resPicker(rid)}</div>
            <div class="stack">
              <div class="card"><h3>30日間の記録（AIが読む材料）</h3><div id="c1"></div>
                <div class="row small muted">記録 ${recs.length}日分・メモ ${KD.sum(recs.map((r) => r.notes.length))}件・ヒヤリ/事故 ${KD.db.list('incidents', (i) => i.rid === rid && KD.diffDays(i.date) > -90).length}件（3か月）</div></div>
              <div class="card">${KD.ai.box('モニタリング記録の下書き')}
                <div class="row mt" style="margin-top:12px"><button class="btn ai" data-act="gen">記録から下書きを作る</button><button class="btn" data-act="short">短くまとめる</button><button class="btn right" data-act="print">印刷</button></div></div>
            </div>
          </div>`;
        KD.chart.line(KD.$('#c1', root), { labels: recs.map((r) => KD.md(r.date).replace(/\(.\)/, '')), series: [{ name: '食事量(%)', data: recs.map(KD.mealAvg) }, { name: '水分(×10ml)', data: recs.map((r) => Math.round(r.water / 10)), color: '#2a6db2' }, { name: '体温(×2.5)', data: recs.map((r) => Math.round(r.vital.t * 2.5)), color: '#b5575a', dash: true }], yMin: 0, yMax: 150, height: 180 });
      };
      KD.on(root, 'click', '[data-rid]', (e, el) => { rid = el.dataset.rid; draw(); });
      KD.on(root, 'click', '[data-act]', (e, el) => {
        const a = el.dataset.act;
        if (a === 'gen' || a === 'short') KD.ai.write(KD.$('.ai-out', root), monitoringText(KD.resident(rid), a), { thinkLabel: '30日分の記録を読んでいます' });
        if (a === 'print') window.print();
      });
      draw();
    },
  });

  /* ============ ヒヤリハット・事故報告 ============ */
  KD.page({
    id: 'facility/incident', area: 'facility', group: '状態の管理', nav: 'ヒヤリハット・事故報告', title: 'ヒヤリハット・事故報告', ai: true,
    desc: '報告はスマホで1分。集まった報告から、AIが時間帯・場所・人の傾向を見つけ、再発防止案を出します。',
    render(root) {
      const p = this; let tab = 'analysis';
      const draw = () => {
        const list = KD.db.list('incidents', (i) => i.facilityId === KD.facilityId());
        const months = KD.lastMonths(6);
        const byMonth = months.map((m) => list.filter((i) => i.date.startsWith(`${m.y}-${String(m.m).padStart(2, '0')}`)));
        const hours = [[0, 4, '0-4時'], [4, 8, '4-8時'], [8, 12, '8-12時'], [12, 16, '12-16時'], [16, 20, '16-20時'], [20, 24, '20-24時']];
        const cnt = (arr, f) => { const o = {}; arr.forEach((x) => { const k = f(x); o[k] = (o[k] || 0) + 1; }); return Object.entries(o).sort((a, b) => b[1] - a[1]); };
        root.innerHTML = KD.pageHead(p, `<button class="btn primary" data-act="new">＋ 報告する</button>`) + `
          <div class="grid g4">
            ${KD.kpi('今月の件数', byMonth[5].length, '件', `前月 ${byMonth[4].length}件`)}
            ${KD.kpi('うち事故', byMonth[5].filter((i) => i.level !== 'ヒヤリハット').length, '件', '受診あり ' + byMonth[5].filter((i) => i.level === '事故（受診あり）').length + '件')}
            ${KD.kpi('最も多い種類', cnt(list.slice(0, 40), (i) => i.type)[0]?.[0] || '-', '', '直近40件')}
            ${KD.kpi('対策検討中', list.filter((i) => i.status !== '完了').length, '件', '')}
          </div>
          <div class="tabs mt"><button data-tab="analysis" class="${tab === 'analysis' ? 'on' : ''}">傾向分析 <span class="ai-chip">AI</span></button><button data-tab="list" class="${tab === 'list' ? 'on' : ''}">報告一覧</button></div>
          <div id="body"></div>`;
        const body = KD.$('#body', root);
        if (tab === 'list') {
          body.innerHTML = `<div class="card">${KD.table(['日時', '入居者', '種類', '区分', '場所', '状況', '状態'], list.slice(0, 40).map((i) => [`${KD.md(i.date)} ${i.time}`, KD.esc(KD.resident(i.rid)?.name || ''), KD.esc(i.type), `<span class="tag ${i.level === 'ヒヤリハット' ? 'gold' : i.level === '事故（軽微）' ? 'warm' : 'rose'}">${i.level}</span>`, i.place, `<span class="small">${KD.esc(i.situation)}</span>`, i.status === '完了' ? '<span class="tag">完了</span>' : '<span class="tag warm">検討中</span>']))}</div>`;
          return;
        }
        body.innerHTML = `<div class="grid g2">
            <div class="card"><h3>月別の件数</h3><div id="cMon"></div></div>
            <div class="card"><h3>時間帯別（6か月）</h3><div id="cHour"></div></div>
            <div class="card"><h3>種類</h3><div id="cType"></div></div>
            <div class="card"><h3>場所</h3><div id="cPlace"></div></div>
          </div>
          <div class="card mt">${KD.ai.box('AIの傾向分析と再発防止案')}<div class="row mt" style="margin-top:12px"><button class="btn ai" data-act="analyze">6か月分を分析する</button><span class="small muted">事故防止委員会の資料にそのまま使えます</span></div></div>`;
        KD.chart.bar(KD.$('#cMon', root), { labels: months.map((m) => m.label), series: [{ name: 'ヒヤリハット', data: byMonth.map((a) => a.filter((i) => i.level === 'ヒヤリハット').length), color: '#b8892b' }, { name: '事故', data: byMonth.map((a) => a.filter((i) => i.level !== 'ヒヤリハット').length), color: '#b5575a' }], stacked: true, unit: '件', height: 190 });
        KD.chart.bar(KD.$('#cHour', root), { labels: hours.map((h) => h[2]), series: [{ name: '件数', data: hours.map(([a, b]) => list.filter((i) => +i.time.slice(0, 2) >= a && +i.time.slice(0, 2) < b).length), colors: hours.map(([a]) => (a < 8 ? '#6b4fa0' : '#1f7a57')) }], unit: '件', height: 190 });
        KD.chart.hbar(KD.$('#cType', root), cnt(list, (i) => i.type).slice(0, 6).map(([k, v]) => ({ label: k, value: v })), { unit: '件' });
        KD.chart.hbar(KD.$('#cPlace', root), cnt(list, (i) => i.place).slice(0, 6).map(([k, v]) => ({ label: k, value: v, color: '#2a6db2' })), { unit: '件' });
      };
      const analyze = () => {
        const list = KD.db.list('incidents', (i) => i.facilityId === KD.facilityId());
        const months = KD.lastMonths(6), ym = (m) => `${m.y}-${String(m.m).padStart(2, '0')}`;
        const recent = list.filter((i) => i.date >= ym(months[4])), older = list.filter((i) => i.date < ym(months[4]));
        const night = list.filter((i) => +i.time.slice(0, 2) < 8 || +i.time.slice(0, 2) >= 20);
        const falls = list.filter((i) => i.type === '転倒' || i.type === '転落');
        const fallPlaces = {}; falls.forEach((i) => (fallPlaces[i.place] = (fallPlaces[i.place] || 0) + 1));
        const topPlace = Object.entries(fallPlaces).sort((a, b) => b[1] - a[1])[0];
        const per = {}; list.forEach((i) => (per[i.rid] = (per[i.rid] || 0) + 1));
        const [topRid, topN] = Object.entries(per).sort((a, b) => b[1] - a[1])[0];
        const top = KD.resident(topRid);
        const mRecent = recent.length / 2, mOld = older.length / 4;
        const bins = []; for (let h = 0; h < 24; h += 2) bins.push({ h, n: list.filter((i) => Math.floor(+i.time.slice(0, 2) / 2) * 2 === h).length });
        const [b1, b2] = bins.slice().sort((a, b) => b.n - a.n);
        const span = (b) => `${b.h}〜${b.h + 2}時`;
        const peak = [b1, b2].sort((a, b) => a.h - b.h);
        const ot = KD.latest(KD.facilityId()).overtime;
        return `# ${KD.facility().name}　ヒヤリハット・事故の傾向（6か月・${list.length}件）
# わかったこと
- **件数**：直近2か月は月平均${mRecent.toFixed(1)}件で、それ以前（${mOld.toFixed(1)}件）の${(mRecent / mOld).toFixed(1)}倍${mRecent > mOld * 1.2 ? 'に増えています' : 'で、横ばいです'}。
- **時間帯**：全体の${Math.round((night.length / list.length) * 100)}%が夜間〜早朝（20時〜8時）。特に**${span(peak[0])}**（${peak[0].n}件）と**${span(peak[1])}**（${peak[1].n}件）に集中しています。
- **種類と場所**：転倒・転落が${falls.length}件（${Math.round((falls.length / list.length) * 100)}%）。転倒は「${topPlace[0]}」が最多（${topPlace[1]}件）で、トイレに行こうとして一人で立ち上がった場面がほとんどです。
- **人**：${top.name}様が${topN}件と最多。${KD.careLabel(top.careLevel)}・${top.conditions.join('、')}。
${ot > 15 ? `- **背景**：同じ時期に職員の残業が月平均${ot}時間まで増えており、人手が薄い時間帯と重なっている可能性があります。\n` : ''}# 再発防止案
- **排泄のタイミングに合わせた先回り誘導**：夜間の排尿記録から、${top.name}様は4時台と6時台の誘導を追加。
- **起き上がりセンサー**の設置（${topPlace[0]}付近）と、ベッドの高さ・手すり位置の見直し。
- **${span(b1)}の見守りを2名体制に**（${b1.h < 9 ? '早番の出勤を30分前倒し' : b1.h >= 20 || b1.h < 6 ? '夜勤の休憩時間をずらす' : '遅番の入りを30分早める'}。シフト作成画面で試算できます）。
- ${span(b2)}は**ホールでの見守り担当を1名固定**し、記録業務は音声入力で短縮。
# 次の一手
- 事故防止委員会（今月）で上記を検討し、1か月後に件数と時間帯を再評価します。
※ 分析は報告データからの推測です。最終判断は委員会で行ってください。`;
      };
      KD.on(root, 'click', '[data-tab]', (e, el) => { tab = el.dataset.tab; draw(); });
      KD.on(root, 'click', '[data-act]', (e, el) => {
        if (el.dataset.act === 'analyze') KD.ai.write(KD.$('.ai-out', root), analyze(), { thinkLabel: '報告を集計・分析しています' });
        if (el.dataset.act === 'new') {
          KD.modal({ title: 'ヒヤリハット・事故を報告', body: `
            <div class="field"><label>入居者</label><select class="input" id="iRes">${KD.residents().map((r) => `<option value="${r.id}">${KD.esc(r.name)}（${r.room}号）</option>`).join('')}</select></div>
            <div class="grid g2"><div class="field"><label>種類</label><select class="input" id="iType">${['転倒', '転落', '誤薬', '誤嚥・むせ', '皮膚剥離・内出血', '離設・行方不明', '異食', 'その他'].map((t) => `<option>${t}</option>`).join('')}</select></div>
            <div class="field"><label>区分</label><select class="input" id="iLv"><option>ヒヤリハット</option><option>事故（軽微）</option><option>事故（受診あり）</option></select></div>
            <div class="field"><label>場所</label><select class="input" id="iPlace">${['居室', 'トイレ', 'ホール', '廊下', '浴室', '食堂'].map((t) => `<option>${t}</option>`).join('')}</select></div>
            <div class="field"><label>時刻</label><input class="input" id="iTime" type="time" value="${new Date().toTimeString().slice(0, 5)}"></div></div>
            <div class="field"><label>状況（話して入力もできます）</label><textarea class="input" id="iSit" placeholder="例：トイレに行こうとベッドから立ち上がった際にふらつき、しりもちをついた。"></textarea></div>`,
            actions: [{ label: 'やめる' }, { label: '報告する', cls: 'primary', onClick: (m) => { KD.db.add('incidents', { facilityId: KD.facilityId(), date: KD.ymd(KD.today), time: KD.$('#iTime', m).value, rid: KD.$('#iRes', m).value, type: KD.$('#iType', m).value, level: KD.$('#iLv', m).value, place: KD.$('#iPlace', m).value, situation: KD.$('#iSit', m).value || '（状況未記入）', injury: '', status: '対策検討中' }); KD.toast('報告しました。法人本部の集計にも反映されます'); draw(); } }] });
        }
      });
      draw();
    },
  });

  /* ============ 服薬・受診 ============ */
  KD.seed('meds', () => {
    const r = KD.rng(11), out = [];
    const DRUGS = ['アムロジピン5mg', 'マグミット330mg', 'ドネペジル5mg', 'ランソプラゾール15mg', 'メトホルミン250mg', 'フロセミド20mg', 'アセトアミノフェン200mg', '酸化マグネシウム250mg'];
    KD.db.list('residents').forEach((res) => { ['朝', '昼', '夕', '寝る前'].forEach((t) => { if (r() < (t === '昼' ? 0.3 : 0.65)) out.push({ id: KD.uid(), rid: res.id, facilityId: res.facilityId, timing: t, drug: KD.pick(r, DRUGS), set: r() < 0.85, given: '' }); }); });
    return out;
  });
  KD.seed('visits', () => {
    const rs = KD.db.list('residents'), out = [];
    const H = ['整形外科（中央病院）', '内科（みなと医院）', '歯科往診', '眼科（さくら眼科）', '皮膚科往診', '精神科（往診）'];
    rs.forEach((r, i) => { if (i % 3 === 0) out.push({ id: KD.uid(), rid: r.id, facilityId: r.facilityId, date: KD.daysFromToday((i % 14) - 2), time: ['9:30', '10:00', '13:30', '14:00'][i % 4], where: H[i % H.length], escort: i % 2 ? 'ご家族' : '相談員', transport: i % 2 ? 'ご家族の車' : '施設車両' }); });
    return out;
  });
  KD.page({
    id: 'facility/meds', area: 'facility', group: '予定', nav: '服薬セット確認・受診予定', title: '服薬セット確認、受診・通院予定',
    desc: 'お薬のセットと配薬を、タイミングごとにダブルチェック。受診・通院の予定と付き添い・車両も一覧に。',
    render(root) {
      const p = this; let timing = '朝';
      const draw = () => {
        const meds = KD.db.list('meds', (m) => m.facilityId === KD.facilityId() && m.timing === timing);
        const vs = KD.db.list('visits', (v) => v.facilityId === KD.facilityId() && KD.diffDays(v.date) >= -2).sort((a, b) => (a.date < b.date ? -1 : 1));
        root.innerHTML = KD.pageHead(p) + `<div class="grid g2">
          <div class="card"><div class="row"><h2 style="margin:0">服薬セット</h2><div class="chips right">${['朝', '昼', '夕', '寝る前'].map((t) => `<button class="chip ${t === timing ? 'on' : ''}" data-t="${t}">${t}</button>`).join('')}</div></div>
            <div class="row small mt" style="margin:10px 0"><span>セット済み ${meds.filter((m) => m.set).length}/${meds.length}</span><span>配薬済み ${meds.filter((m) => m.given).length}/${meds.length}</span></div>
            ${KD.table(['入居者', 'お薬', 'セット', '配薬'], meds.map((m) => { const r = KD.resident(m.rid); return [`<b>${KD.esc(r.name)}</b> <span class="small muted">${r.room}</span>`, KD.esc(m.drug), `<button class="btn sm ${m.set ? '' : 'danger'}" data-set="${m.id}">${m.set ? '✓ 済' : '未セット'}</button>`, `<button class="btn sm ${m.given ? 'primary' : ''}" data-give="${m.id}">${m.given ? '✓ ' + m.given : '配薬'}</button>`]; }))}</div>
          <div class="card"><h2>受診・通院の予定</h2>${KD.table(['日時', '入居者', '受診先', '付き添い', '移動'], vs.map((v) => [`${KD.diffDays(v.date) === 0 ? '<span class="tag warm">今日</span> ' : ''}${KD.md(v.date)} ${v.time}`, KD.esc(KD.resident(v.rid).name), KD.esc(v.where), v.escort, v.transport]))}</div></div>`;
      };
      KD.on(root, 'click', '[data-t]', (e, el) => { timing = el.dataset.t; draw(); });
      KD.on(root, 'click', '[data-set]', (e, el) => { const m = KD.db.find('meds', el.dataset.set); m.set = !m.set; KD.db.save(); draw(); });
      KD.on(root, 'click', '[data-give]', (e, el) => { const m = KD.db.find('meds', el.dataset.give); if (!m.set) { KD.toast('先にセットの確認をしてください'); return; } m.given = m.given ? '' : new Date().toTimeString().slice(0, 5); KD.db.save(); draw(); });
      draw();
    },
  });

  /* ============ 入浴・リハ・レク・行事 ============ */
  KD.page({
    id: 'facility/schedule', area: 'facility', group: '予定', nav: '入浴・リハ・レク・行事', title: '入浴・リハ・レク・行事スケジュール',
    desc: '週間の入浴割り当てと、リハ・レク・行事を1つのカレンダーに。',
    render(root) {
      const p = this;
      const first = new Date(KD.today.getFullYear(), KD.today.getMonth(), 1);
      const EV = [[3, 'レク：書道', 'gold'], [6, '誕生日会', 'warm'], [10, '音楽療法', 'blue'], [13, '理美容', 'gray'], [17, '保育園との交流', 'warm'], [20, '避難訓練（夜間想定）', 'rose'], [23, 'クリスマス会', 'warm'], [24, 'ケーキ作り', 'gold'], [27, '家族会', 'blue'], [31, '年越しそば', 'gold']];
      const rs = KD.residents();
      const start = KD.addDays(first, -first.getDay());
      let cal = '日月火水木金土'.split('').map((d) => `<div class="dow">${d}</div>`).join('');
      for (let i = 0; i < 42; i++) {
        const d = KD.addDays(start, i); const other = d.getMonth() !== first.getMonth();
        const evs = other ? [] : EV.filter((e) => e[0] === d.getDate());
        const baths = other ? 0 : rs.filter((r, k) => (k + d.getDate()) % 4 === 0).length;
        cal += `<div class="day ${other ? 'other' : ''} ${KD.ymd(d) === KD.ymd(KD.today) ? 'today' : ''}"><div class="d">${d.getDate()}</div>${evs.map((e) => `<span class="ev" style="background:var(--${e[2]}-soft,#eef0ef)">${e[1]}</span>`).join('')}${!other && d.getDay() % 6 ? `<span class="ev" style="background:#f2f6f4;color:var(--muted);font-weight:500">入浴${baths}名・体操</span>` : ''}</div>`;
      }
      const week = '月火水木金土'.split('');
      root.innerHTML = KD.pageHead(p) + `<div class="card"><h2>${first.getMonth() + 1}月の予定</h2><div class="cal">${cal}</div></div>
        <div class="card mt"><h2>今週の入浴割り当て</h2>${KD.table(['入居者', '方法', ...week], rs.map((r, k) => [KD.esc(r.name), r.careLevel >= 4 ? '機械浴' : r.careLevel >= 3 ? '個浴' : '一般浴', ...week.map((_, d) => ((k + d) % 3 === 0 ? '<span class="tag blue">午前</span>' : (k + d) % 3 === 1 && d > 2 ? '' : ''))]))}</div>`;
    },
  });

  /* ============ 新人向けQ&Aボット ============ */
  const MANUAL = [
    { k: ['転倒', '転んだ', 'しりもち'], a: '**転倒を発見したとき**\n- まず動かさず、声をかけて意識・痛みを確認\n- 看護師（夜間はオンコール）に連絡、バイタル測定\n- 頭を打った可能性があれば24時間は1時間ごとに観察\n- 事故報告は当日中に（この画面の「ヒヤリハット・事故報告」から）\n📖 施設マニュアル「事故発生時の対応」p.12' },
    { k: ['発熱', '熱', '37'], a: '**発熱時の対応**\n- 37.5℃以上で看護師へ報告。水分補給とクーリング\n- 38℃以上・SpO2 93%以下・意識の変化は**すぐに**看護師／協力医療機関へ\n- 感染症が疑われるときは居室対応、ガウン・手袋を着用\n📖 「感染症対応マニュアル」p.5' },
    { k: ['誤嚥', 'むせ', 'とろみ'], a: '**むせ込み・誤嚥の予防**\n- 食事は90度に近い座位、あごを軽く引く\n- とろみは個人ごとの濃さ（薄い／中間／濃い）を食札で確認\n- むせたら前かがみにして咳を促す。呼吸が苦しそうなら吸引・看護師へ\n📖 「食事介助の手順」p.8' },
    { k: ['身体拘束', '拘束', 'ミトン', '柵'], a: '**身体拘束について**\n- 4点柵・ミトン・Y字ベルト・つなぎ服などは身体拘束にあたります\n- 「切迫性・非代替性・一時性」の3要件をすべて満たし、委員会で検討した場合のみ例外的に認められます\n- 迷ったら必ずリーダーに相談。自己判断で行わないでください\n📖 「身体拘束適正化のための指針」' },
    { k: ['申し送り', '引き継ぎ'], a: '**申し送りのコツ**\n- 「誰が・いつ・何が・どうした・何をしてほしいか」の順で\n- 重要度（通常／重要／至急）を必ず選ぶ\n- 読んだら「読みました」を押す。未読が残ると夜勤リーダーに通知されます' },
    { k: ['入浴', 'お風呂', '機械浴'], a: '**入浴の前に**\n- 体温37.5℃以上・血圧180以上は中止して清拭に\n- 脱衣所と浴室の温度差に注意（冬は脱衣所を暖める）\n- 入浴時間は15分以内、湯温は40℃前後\n📖 「入浴介助マニュアル」p.3' },
    { k: ['夜勤', '巡視'], a: '**夜勤の流れ**\n- 巡視は22時・0時・2時・4時・6時\n- 体位変換が必要な方は2時間ごと（夜間巡視チェック表で確認）\n- 急変時：看護師オンコール → 必要なら救急 → 施設長・家族の順に連絡' },
    { k: ['有給', '休み', '希望休'], a: '**休みの申請**\n- 希望休は前月10日までにシフト画面から入力\n- 有給は年5日以上の取得が義務です。残り日数は勤怠画面で確認できます' },
  ];
  KD.page({
    id: 'facility/qa', area: 'facility', group: '人を育てる', nav: '新人向けQ&Aボット', title: '新人向けQ&Aボット', ai: true,
    desc: '施設のマニュアルを読み込ませたAIが、新人さんの「これどうするんだっけ？」に24時間答えます。',
    render(root) {
      const p = this;
      root.innerHTML = KD.pageHead(p) + `<div class="grid g-side">
        <div class="card"><div class="chat" id="chat"><div class="msg bot">こんにちは。${KD.esc(KD.facility().name)}のマニュアルを読み込んだQ&Aボットです。仕事で迷ったことを、なんでも聞いてください。</div></div>
          <div class="chips mt" style="margin-top:10px">${['入居者さんが転んでいたら？', '熱が37.8℃あります', '食事でむせる方の注意は？', 'ベッド柵は何本までOK？', '夜勤の巡視の時間は？', '希望休はいつまで？'].map((q) => `<button class="chip" data-q="${q}">${q}</button>`).join('')}</div>
          <form class="chat-input" id="f"><input class="input" id="q" placeholder="質問を入力（例：入浴を中止する基準は？）"><button class="btn primary">送信</button></form></div>
        <div class="stack"><div class="card"><h3>読み込んだマニュアル</h3>${['事故発生時の対応', '感染症対応マニュアル', '食事介助の手順', '入浴介助マニュアル', '身体拘束適正化のための指針', '夜勤業務の手引き', '就業規則（抜粋）'].map((m) => `<div class="row small" style="padding:4px 0">📄 ${m}<span class="tag right">学習済み</span></div>`).join('')}
          <button class="btn sm mt" style="margin-top:10px" data-act="up">＋ マニュアルを追加</button></div>
          <div class="alert info small">答えには必ず「どのマニュアルの何ページか」を付けます。マニュアルにないことは「わからない」と答え、リーダーへの相談を促します。</div></div></div>`;
      const chat = KD.$('#chat', root);
      const ask = async (q) => {
        if (!q.trim()) return;
        const m = document.createElement('div'); m.className = 'msg me'; m.textContent = q; chat.appendChild(m);
        const hit = MANUAL.find((x) => x.k.some((k) => q.includes(k)));
        await KD.ai.reply(chat, hit ? hit.a : 'すみません、そのことは読み込んだマニュアルに見当たりませんでした。リーダーか看護師に確認してください。\n（この質問は「マニュアルに追加してほしい項目」として記録しました）');
      };
      KD.on(root, 'click', '[data-q]', (e, el) => ask(el.dataset.q));
      KD.on(root, 'click', '[data-act=up]', () => KD.toast('PDF・Word・写真からマニュアルを読み込めます（デモでは省略）'));
      KD.$('#f', root).onsubmit = (e) => { e.preventDefault(); const i = KD.$('#q', root); ask(i.value); i.value = ''; };
    },
  });
})();
