// enter.js — 画面遷移の準備。描画の前に要るので、<head> の中で読み込む
// 押した場所を覚えておき、次の画面はそこから光が広がるように現れる
(() => {
  const root = document.documentElement;
  addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a) return;
    // キーボードで開いたときは座標がないので、リンクの中央を使う
    const r = a.getBoundingClientRect();
    const at = e.detail ? [e.clientX, e.clientY] : [r.left + r.width / 2, r.top + r.height / 2];
    const menu = Boolean(document.querySelector('.nav.is-open')); // スマホのメニューから開いたか
    try { sessionStorage.setItem('eve_at', JSON.stringify([...at, menu])); } catch {}
  }, true);
  addEventListener('pagereveal', (e) => {
    const vt = e.viewTransition;
    if (!vt) return;
    window.eveMoved = true;
    const back = window.navigation?.activation?.navigationType === 'traverse';
    vt.types?.add(back ? 'page-back' : 'page-go'); // 戻る・進むは、短く溶けるだけ
    let at = null;
    try { at = JSON.parse(sessionStorage.getItem('eve_at')); } catch {}
    const [x, y, menu] = at || [innerWidth / 2, 0];
    if (menu && !back) vt.types?.add('from-menu');
    root.style.setProperty('--vx', x + 'px');
    root.style.setProperty('--vy', y + 'px');
    // いちばん遠い角まで届く半径
    root.style.setProperty('--vr', Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 'px');
    vt.ready.catch(() => {});
    vt.finished.catch(() => {});
  });
})();
