import { FIXTURES } from './fixtures.js';

const list = document.getElementById('list');
const rc = (i, cols) => `${Math.floor(i / cols) + 1}行${(i % cols) + 1}列`;

function note(f, o) {
  if (f.id.startsWith('SD-F1')) return `空いているマスは ${rc(o.empty, 9)}。正解は「${o.answer}」です。`;
  if (f.id === 'SD-F2') return `${rc(o.empty, 9)} に、まちがった数字が入っています(正解は「${o.answer}」)。`;
  if (f.id === 'CW-F1') return `空いているマスの正解は「${o.answer}」です(選択中のマス)。`;
  if (f.id === 'CW-F2') return `選択中のマスに、まちがった文字が入っています(正解は「${o.answer}」)。`;
  if (f.id === 'WS-F1') return `のこりの言葉は「${o.left}」です。`;
  if (f.id === 'MM-F1') return `のこっている2枚は、盤面の ${o.pair.map((i) => i + 1).join('番目と')}番目のカードです(左上から数える)。`;
  if (f.id.startsWith('SC-F')) return `対象の牌(行・列は1から数える): ${o.cells}。`;
  return '';
}

for (const f of FIXTURES) {
  const li = document.createElement('li');
  li.style.cssText = 'padding:14px 16px;border:1px solid var(--line);border-radius:12px;background:var(--surface)';
  li.innerHTML = `<strong>${f.id}</strong> ${f.title}<br><button type="button" class="btn" style="margin-top:8px">この盤面で開く</button><span class="tf-note" style="margin-left:12px"></span>`;
  li.querySelector('button').addEventListener('click', () => {
    const o = f.build();
    try {
      for (const [k, v] of Object.entries(o)) if (k.startsWith('asobinoheya.')) localStorage.setItem(k, JSON.stringify(v));
    } catch {
      li.querySelector('.tf-note').textContent = '保存できませんでした(ブラウザの設定を確認してください)。';
      return;
    }
    const n = note(f, o);
    li.querySelector('.tf-note').innerHTML = `${n ? n + ' ' : ''}<a href="${f.url}">ゲームを開く →</a>`;
  });
  list.appendChild(li);
}

document.getElementById('clear-all').addEventListener('click', () => {
  const keys = Object.keys(localStorage).filter((k) => k.startsWith('asobinoheya.'));
  keys.forEach((k) => localStorage.removeItem(k));
  document.getElementById('clear-msg').textContent = `${keys.length}件の保存データを消しました。`;
});
