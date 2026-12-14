/* ホーム：4方向の入口とデータの流れ */
KD.page({
  id: 'home', area: '', title: 'ホーム',
  render(root) {
    const facs = KD.db.list('facilities');
    const todayRecs = KD.db.list('records', (r) => r.date === KD.ymd(KD.today)).length;
    const unread = KD.db.list('handovers', (h) => h.date === KD.ymd(KD.today)).length;
    const inc = KD.db.list('incidents', (i) => KD.diffDays(i.date) > -30).length;
    const occ = KD.avg(facs.map((f) => KD.latest(f.id).occupancy));
    const areaCard = (a) => {
      const ps = KD.pages.filter((p) => p.area === a.id);
      const stars = ps.filter((p) => p.ai);
      return `<a class="area-card" style="--c:${a.color}" href="#/${ps[0]?.id || 'home'}">
        <span class="num">${a.num} ${ps.length}機能（AI ${stars.length}）</span>
        <h2>${a.name}</h2>
        <ul>${ps.slice(0, 7).map((p) => `<li>${p.ai ? '<span class="star">★</span> ' : '・'}${KD.esc(p.nav || p.title)}</li>`).join('')}${ps.length > 7 ? `<li>ほか ${ps.length - 7} 機能</li>` : ''}</ul>
      </a>`;
    };
    root.innerHTML = `
      <section class="hero">
        <div class="small" style="opacity:.85;font-weight:700">${KD.esc(KD.CORP.name)}（デモ法人）・${facs.length}施設</div>
        <h1 class="mincho">記録はシンプルに。<br>入れたデータを、AIが介護の改善に使う。</h1>
        <p>現場で一度入れた記録が、家族への便り・事故の分析・法人の経営判断まで、そのままつながります。施設ごとに必要なAIを、一緒につくる「介護まるごとAI」のデモです。</p>
      </section>

      <div class="grid g4 mt">
        ${KD.kpi('今日の介護記録', todayRecs, '件', 'タップと音声で入力')}
        ${KD.kpi('今日の申し送り', unread, '件', '既読を管理')}
        ${KD.kpi('直近30日のヒヤリ・事故', inc, '件', 'AIが傾向を分析')}
        ${KD.kpi('法人の平均稼働率', occ.toFixed(1), '%', facs.length + '施設を一括で確認')}
      </div>

      <h2 class="mt" style="font-size:17px;margin-top:26px">4つの方向から、施設をまるごと支える</h2>
      <div class="grid g4 mt" style="margin-top:12px">${KD.areas.map(areaCard).join('')}</div>

      <div class="card mt" style="margin-top:22px">
        <h2>データがつながる流れ <span class="muted small" style="font-weight:500">— 入力は一度、使い道はいくつも</span></h2>
        <div class="flow">
          <div class="node" style="border-top:4px solid var(--a-facility)"><b>① 介護記録・申し送り</b>食事・排泄・バイタル・音声メモ</div>
          <div class="arrow">→</div>
          <div class="node" style="border-top:4px solid var(--a-facility)"><b>① ケアプラン・事故分析</b>状態変化の要約、再発防止案</div>
          <div class="arrow">→</div>
          <div class="node" style="border-top:4px solid var(--a-pr)"><b>② 家族への近況レポート</b>記録と写真から毎月の便り</div>
          <div class="arrow">→</div>
          <div class="node" style="border-top:4px solid var(--a-office)"><b>③ 稼働・在庫・運営指導</b>書類の不足も自動で洗い出し</div>
          <div class="arrow">→</div>
          <div class="node" style="border-top:4px solid var(--a-mgmt)"><b>④ 法人ダッシュボード</b>全施設を比較、異常値をアラート</div>
        </div>
        <p class="small muted" style="margin:10px 0 0">※ 請求（国保連伝送）は、お使いの市販ソフトをそのまま使う前提です。データの取り込みで連携します。</p>
      </div>

      <div class="card mt">
        <h2>おすすめのデモの回り方（約5分）</h2>
        <div class="grid g3">
          ${[
            ['facility/record', '1. 音声で記録する', '話した内容がそのまま記録文に整います。'],
            ['facility/handover', '2. 申し送りを確認', '夜勤→日勤の引き継ぎと既読の管理。'],
            ['facility/careplan', '3. ケアプラン見直し', '1か月の記録から状態変化を要約。'],
            ['facility/incident', '4. 事故の傾向分析', '時間帯・場所の偏りと再発防止案。'],
            ['pr/family-report', '5. 家族へ近況レポート', '同じ記録から、ご家族向けの便りを作成。'],
            ['mgmt/dashboard', '6. 法人ダッシュボード', '3施設を1画面で比較、異常値をAIが説明。'],
          ].map(([id, t, d]) => `<a class="area-card" style="--c:var(--green);border-top-width:1px;padding:14px" href="#/${id}"><b>${t}</b><span class="small muted">${d}</span></a>`).join('')}
        </div>
      </div>`;
  },
});
