// トランプ系ゲーム(ソリティア・スパイダー)の共通部品。ブラウザ専用。

export const SYMBOL = { s: '♠', h: '♥', d: '♦', c: '♣' };
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const isRed = (s) => s === 'h' || s === 'd';

export function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// カード1枚の部品。card = { s, r, up }
export function cardEl(card, pile, index, left, top) {
  const el = document.createElement('div');
  el.className = 'card ' + (card.up ? 'up' + (isRed(card.s) ? ' red' : '') : 'down');
  el.dataset.pile = pile;
  el.dataset.index = String(index);
  el.style.left = left + 'px';
  el.style.top = top + 'px';
  if (card.up) {
    el.innerHTML =
      `<span class="rk">${RANKS[card.r - 1]}${SYMBOL[card.s]}</span>` + `<span class="ct">${SYMBOL[card.s]}</span>`;
  }
  return el;
}

// カードを置く場所の枠
export function slotEl(text) {
  const el = document.createElement('div');
  el.className = 'slot';
  el.textContent = text || '';
  return el;
}

// 画面の幅に合わせて、カードの大きさを決める
export function fitTable(table, cols, maxCw = 92, gap = 6) {
  const cs = getComputedStyle(table);
  const pad = parseFloat(cs.paddingLeft) || 0;
  const w = table.clientWidth - pad * 2;
  const cw = Math.max(28, Math.min(maxCw, Math.floor((w - gap * (cols - 1)) / cols)));
  const ch = Math.round(cw * 1.42);
  table.style.setProperty('--cw', cw + 'px');
  table.style.setProperty('--ch', ch + 'px');
  table.style.setProperty('--gap', gap + 'px');
  table.style.setProperty('--cols', String(cols));
  return { cw, ch, gap };
}

// ドラッグ(つかんで動かす)とタップ(ちょんと押す)の処理。
//  pick(pile, index)         … つかめるなら、動かす枚数(1以上)。つかめないなら 0
//  drop(pile, index, target) … ドロップされた。target は data-drop の値
//  tap(pile, index)          … ドラッグせずに押された
export function enableDrag(table, { pick, drop, tap }) {
  let drag = null;

  const cleanup = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
  };

  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0;
    const dy = e.clientY - drag.y0;
    if (!drag.started) {
      if (Math.hypot(dx, dy) < 6) return;
      drag.started = true;
      const layer = document.createElement('div');
      layer.className = 'drag-layer';
      drag.els.forEach((el, i) => {
        const r = drag.rects[i];
        const c = el.cloneNode(true);
        c.classList.remove('ghost', 'hint');
        c.style.left = r.left + 'px';
        c.style.top = r.top + 'px';
        layer.appendChild(c);
        el.classList.add('ghost');
      });
      document.body.appendChild(layer);
      drag.layer = layer;
    }
    drag.dx = dx;
    drag.dy = dy;
    drag.layer.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    cleanup();
    const d = drag;
    drag = null;
    if (!d.started) {
      tap(d.pile, d.index);
      return;
    }
    d.layer.remove();
    d.els.forEach((el) => el.classList.remove('ghost'));
    const r0 = d.rects[0];
    const box = { left: r0.left + d.dx, top: r0.top + d.dy, right: r0.right + d.dx, bottom: r0.bottom + d.dy };
    let best = null;
    let bestArea = 0;
    table.querySelectorAll('[data-drop]').forEach((t) => {
      const r = t.getBoundingClientRect();
      const w = Math.min(box.right, r.right) - Math.max(box.left, r.left);
      const h = Math.min(box.bottom, r.bottom) - Math.max(box.top, r.top);
      if (w > 0 && h > 0 && w * h > bestArea) {
        bestArea = w * h;
        best = t;
      }
    });
    if (best) drop(d.pile, d.index, best.dataset.drop);
  }

  function onCancel(e) {
    if (!drag || e.pointerId !== drag.id) return;
    cleanup();
    if (drag.layer) drag.layer.remove();
    drag.els.forEach((el) => el.classList.remove('ghost'));
    drag = null;
  }

  table.addEventListener('pointerdown', (e) => {
    if (drag) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const el = e.target.closest('.card');
    if (!el || !table.contains(el)) return;
    const pile = el.dataset.pile;
    const index = Number(el.dataset.index);
    if (!pick(pile, index)) return;
    const els = [...table.querySelectorAll(`.card[data-pile="${pile}"]`)].filter((c) => Number(c.dataset.index) >= index);
    drag = {
      id: e.pointerId,
      pile,
      index,
      els,
      rects: els.map((c) => c.getBoundingClientRect()),
      x0: e.clientX,
      y0: e.clientY,
      started: false,
      dx: 0,
      dy: 0,
      layer: null,
    };
    e.preventDefault();
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  });
}
