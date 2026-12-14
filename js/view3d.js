/* 3Dの詰め所と通常画面の切り替え
 * 3D（station/）は全画面の iframe として重ねる。初めて開いたときに読み込み、あとは隠すだけ。
 * 1ファイル版（build-offline.mjs）では window.KD_STATION_HTML に 3D の中身が入っている。
 */
window.KD3D = (function () {
  let box = null, frame = null;
  const remember = (v) => { try { localStorage.setItem('kd-view', v); } catch { /* 保存できなくても動く */ } };
  function show() {
    if (!box) {
      box = document.createElement('div'); box.id = 'view3d';
      frame = document.createElement('iframe'); frame.title = '3Dの詰め所';
      if (window.KD_STATION_HTML) frame.srcdoc = window.KD_STATION_HTML; else frame.src = 'station/index.html';
      box.appendChild(frame); document.body.appendChild(box);
    } else frame.contentWindow.stationShow?.();
    KD.$$('.modal-bg').forEach((m) => m.remove());
    document.body.classList.add('is-3d'); remember('3d');
    frame.focus();
  }
  function hide(id) {
    document.body.classList.remove('is-3d'); remember('flat');
    frame?.contentWindow.stationHide?.();
    if (id) { if (KD.current() === id) KD.render(); else KD.go(id); }
    document.getElementById('to3d').focus({ preventScroll: true });
  }
  function start() {
    document.getElementById('to3d').onclick = show;
    let v = new URLSearchParams(location.search).get('view');
    if (!v) { try { v = localStorage.getItem('kd-view'); } catch { /* なし */ } }
    if (v === '3d') show();
  }
  return { show, hide, start };
})();
