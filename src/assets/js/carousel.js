// トップのカルーセル。スライドは build.mjs が games.json から作る(ゲームを足すと自動で増える)。
// JS が動かなくても、最初のスライドが静的に見える。個人情報・通信・Cookie は使わない。
const root = document.querySelector('.carousel');
if (root) {
  const slides = [...root.querySelectorAll('.slide')];
  const ctrl = root.querySelector('.carousel__ctrl');
  const dotsEl = root.querySelector('.carousel__dots');
  const INTERVAL = 5000;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cur = 0;
  let timer = null;
  let hold = false;

  function show(i) {
    cur = (i + slides.length) % slides.length;
    slides.forEach((s, k) => {
      s.classList.toggle('is-active', k === cur);
      s.querySelector('a').tabIndex = k === cur ? 0 : -1;
    });
    [...dotsEl.children].forEach((d, k) => (k === cur ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current')));
  }
  function stop() { clearInterval(timer); timer = null; }
  function start() {
    stop();
    if (reduce || hold || slides.length < 2) return;
    timer = setInterval(() => show(cur + 1), INTERVAL);
  }
  function go(i) { show(i); start(); }

  if (slides.length > 1) {
    slides.forEach((s, k) => {
      const d = document.createElement('button');
      d.type = 'button';
      d.className = 'carousel__dot';
      d.setAttribute('aria-label', `${k + 1}番目のゲームを見る`);
      d.addEventListener('click', () => go(k));
      dotsEl.appendChild(d);
    });
    ctrl.hidden = false;
    ctrl.querySelectorAll('[data-dir]').forEach((b) => b.addEventListener('click', () => go(cur + Number(b.dataset.dir))));
    // 最初に出るゲームは、開くたびに変える(いつも数独から、にならないように)
    show(Math.floor(Math.random() * slides.length));
    // 触れている間・フォーカス中・タブが見えていない間は止める
    root.addEventListener('pointerenter', () => { hold = true; stop(); });
    root.addEventListener('pointerleave', () => { hold = false; start(); });
    root.addEventListener('focusin', () => { hold = true; stop(); });
    root.addEventListener('focusout', () => { hold = false; start(); });
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    // スワイプ
    let x0 = null;
    root.addEventListener('pointerdown', (e) => { x0 = e.clientX; root._swiped = false; });
    root.addEventListener('pointerup', (e) => {
      if (x0 === null) return;
      const dx = e.clientX - x0;
      x0 = null;
      if (Math.abs(dx) > 40) {
        root._swiped = true;
        go(cur + (dx < 0 ? 1 : -1));
      }
    });
    root.addEventListener('pointercancel', () => { x0 = null; });
    // 画像やリンクを「つかんで動かす」ブラウザ標準の動きが、スワイプを横取りしないようにする
    root.addEventListener('dragstart', (e) => e.preventDefault());
    // スワイプ後に、リンクが押されたことにならないようにする
    root.addEventListener('click', (e) => { if (root._swiped) { e.preventDefault(); root._swiped = false; } }, true);
    start();
  }
}
