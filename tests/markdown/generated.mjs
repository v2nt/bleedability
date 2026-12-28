// Seeded pages for roundtrip.mjs: tables with spans and row groups, titles, alt text and listings
// full of characters Markdown reads, in lists and block quotes.
export function generator(seed) {
  let s = seed >>> 0;
  const next = () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const int = (n) => Math.floor(next() * n), pick = (a) => a[int(a.length)], chance = (p) => next() < p;
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const BITS = ['a', 'b2', ' ', ' ', '&copy;', '&amp;', '&#65;', '&', '"', "'", '\\', '|', '\\|', '`', '``', '*', '**x**', '_y_', '[', ']', '](z)', '(', ')', '<b>', '<', '>', '!', '![', '~~', '#', '1.', '-', '$', '$x$', '$5', '$HOME', ':', '\\"', '&quot;', 'é', '[^1]', 'http://e.org'];
  const noise = (n) => Array.from({ length: 1 + int(n) }, () => pick(BITS)).join('');
  let id = 0;
  const word = () => `w${++id}`;
  const inline = () => {
    switch (int(11)) {
      case 0: return `<a href="https://e.org/${++id}" title="${esc(noise(6))}">${word()}</a>`;
      case 1: return `<img src="https://e.org/${++id}.png" alt="${esc(noise(6))}" title="${esc(noise(6))}">`;
      case 2: return `<code>${esc(`${word()}${noise(5)}`)}</code>`;
      case 3: return `<b>${word()}</b>`;
      case 4: return `${word()} ${esc(noise(5))} ${word()}`;
      case 5: return `<a href="https://e.org/${++id}"><img src="https://e.org/${id}.png" alt="${esc(noise(4))}"></a>`;
      case 6: return `<a href="https://e.org/${++id}?a=1&amp;copy=2" title="${esc(noise(3))}"><code>${esc(noise(4))}x</code></a>`;
      case 7: return `<code>${esc(noise(3))}x</code><code>${esc(noise(3))}y</code>`;
      // Not generated: emphasis that ends in `)` or `]` right before a word, which Markdown cannot close.
      case 8: { const t = pick(['i', 'b', 'del']); return `${word()}<${t}>${esc(noise(3))}${word()}</${t}>${word()}`; }
      default: return word();
    }
  };
  const table = () => {
    const width = 2 + int(4);
    let open = [];
    const rows = (n, tag, last) => {
      let out = '';
      open = [];
      for (let y = 0; y < n; y++) {
        let row = '', x = 0;
        const covered = open.map((v) => v > 0);
        open = open.map((v) => Math.max(0, v - 1));
        while (x < width) {
          if (covered[x]) { x++; continue; }
          if (last && chance(0.05)) break; // A short row.
          let w = chance(0.2) ? 1 + int(width - x) : 1;
          for (let k = 1; k < w; k++) if (covered[x + k]) w = k;
          const r = chance(0.2) ? pick([0, 2, 3, 70]) : 1;
          for (let k = 0; k < w; k++) open[x + k] = r === 0 ? 1e9 : r - 1;
          row += `<${tag}${w > 1 ? ` colspan="${w}"` : ''}${r !== 1 ? ` rowspan="${r}"` : ''}>${chance(0.1) ? '' : inline()}</${tag}>`;
          x += w;
        }
        out += `<tr>${row}</tr>`;
      }
      return out;
    };
    const head = 1 + int(3);
    let out = chance(0.8) ? `<thead>${rows(head, 'th')}</thead>` : `<tbody>${rows(1, 'th')}</tbody>`;
    for (let g = 1 + int(2); g > 0; g--) out += `<tbody>${rows(1 + int(4), 'td', true)}</tbody>`;
    if (chance(0.3)) out += `<tfoot>${rows(1, 'td', true)}</tfoot>`;
    const [open1, close1] = pick([['', ''], ['', ''], ['', ''], ['<b>', '</b>'], ['<a href="https://e.org/t" title="$">', '</a>']]);
    if (open1) out = out.replace(/<a (?:[^">]|"[^"]*")*>|<\/a>/g, ''); // No link in a link.
    return `${open1}<table>${chance(0.2) ? `<caption>${word()}</caption>` : ''}${out}</table>${close1}`;
  };
  const LINES = ['', '', ' ', '    x', '```', '~~~', '````js', '> q', '- i', '1. n', '# h', '<b>', '&copy;', '\\', '| a | b |', '---', '$$', '\tt', '[^1]: n', '</pre>'];
  const pre = () => {
    const text = [word(), ...Array.from({ length: int(6) }, () => pick(LINES))].join('\n') + '\n'.repeat(int(4));
    const lang = pick(['', '', 'js', 'c++', 'c#', 'objective-c', 'a`b', 'x&copy;y']);
    return `<pre>${chance(0.2) ? '\n\n' : ''}<code${lang ? ` class="language-${esc(lang)}"` : ''}>${chance(0.2) ? '\n' : ''}${esc(text)}</code></pre>`;
  };
  const block = (depth) => {
    const k = int(depth > 2 ? 3 : 6);
    if (k === 0) return `<p>${chance(0.3) ? esc(noise(3)) : ''}${inline()} ${inline()}${chance(0.2) ? `<br>${esc(noise(3))}${word()}` : ''}</p>`;
    if (k === 1) return pre();
    if (k === 2) return depth && chance(0.5) ? pre() : table();
    if (k === 3) return `<blockquote>${block(depth + 1)}${chance(0.5) ? block(depth + 1) : ''}</blockquote>`;
    const items = Array.from({ length: 1 + int(3) }, () => `<li>${chance(0.7) ? inline() : ''}${block(depth + 1)}</li>`).join('');
    return k === 4 ? `<ul>${items}</ul>` : `<ol start="${pick([1, 9, 99])}">${items}</ol>`;
  };
  return () => block(0);
}
