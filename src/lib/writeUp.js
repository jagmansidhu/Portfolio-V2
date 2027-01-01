import { marked } from 'marked';

/** One chart: a title, then `name | value` lines. `*` marks the row to notice, and a title ending "of 50" sets a full bar. */
function bars(text) {
  const [title, ...lines] = text.split('\n');
  const rows = lines.map((line) => {
    const [name, value] = line.split('|').map((part) => part.trim());
    return { name: name.replace(/^\*\s*/, ''), value: Number(value), marked: name.startsWith('*') };
  });
  const full = Number(title.match(/of (\d+)$/)?.[1]) || Math.max(...rows.map((r) => r.value));
  const body = rows.map(
    (r) =>
      `<tr${r.marked ? ' class="is-marked"' : ''}><th scope="row">${r.name}</th><td><i style="width:${((r.value / full) * 100).toFixed(1)}%"></i>${r.value}</td></tr>`
  );
  return `<table><caption>${title}</caption><tbody>${body.join('')}</tbody></table>`;
}

// A ```bars block is a set of charts with a blank line between them.
marked.use({
  renderer: {
    code: ({ lang, text }) => lang === 'bars' && `<div class="bars">${text.trim().split(/\n\s*\n/).map(bars).join('')}</div>\n`,
  },
});

/** A Markdown write-up as HTML, without its notes to self or the headings nothing is written under yet. */
export function writeUp(markdown) {
  const tokens = marked
    .lexer(markdown)
    .filter(({ type, raw }) => type !== 'space' && !(type === 'html' && raw.startsWith('<!--')));
  return marked.parser(
    tokens.filter(({ type, depth }, i) => {
      const next = tokens[i + 1];
      return type !== 'heading' || (next && !(next.type === 'heading' && next.depth <= depth));
    })
  );
}
