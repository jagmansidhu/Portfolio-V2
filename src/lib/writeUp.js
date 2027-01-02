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

/** One path: a title, then `step | note` lines. `*` marks where people stopped, so the rest fades, and `✓` marks the result. */
function steps(text) {
  const [title, ...lines] = text.split('\n');
  const items = lines.map((line) => {
    const [step, note] = line.replace(/^[*✓]\s*/, '').split('|').map((part) => part.trim());
    const mark = { '*': ' class="is-marked"', '✓': ' class="is-done"' }[line[0]] ?? '';
    return `<li${mark}>${step}${note ? `<small>${note}</small>` : ''}</li>`;
  });
  return `<div><p>${title}</p><ol role="list">${items.join('')}</ol></div>`;
}

const BLOCKS = { bars, steps };

// Stands in for a number that isn't confirmed. The note is inside the button, so a screen reader hears it too.
const PENDING =
  '<button type="button" class="pending">Still measuring <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 7.25v4M8 4.75v.01" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="8" cy="8" r="6.75" fill="none" stroke="currentColor" stroke-width="1.25"/></svg><span>We’re still analyzing the numbers. Early results look positive, but we’re waiting for the full outcome.</span></button>';

marked.use({
  renderer: {
    heading({ tokens, depth, id }) {
      return `<h${depth} id="${id}" tabindex="-1">${this.parser.parseInline(tokens)}</h${depth}>\n`;
    },
    // A ```bars or ```steps block is a set of them with a blank line between each.
    code: ({ lang, text }) =>
      Object.hasOwn(BLOCKS, lang) && `<div class="${lang}">${text.trim().split(/\n\s*\n/).map(BLOCKS[lang]).join('')}</div>\n`,
  },
});

/**
 * A Markdown write-up as HTML, without its notes to self or the headings nothing is written under yet.
 * @returns {{ html: string, headings: { id: string, label: string, sub: boolean }[] }}
 */
export function writeUp(markdown) {
  const written = marked
    .lexer(markdown)
    .filter(({ type, raw }) => type !== 'space' && !(type === 'html' && raw.startsWith('<!--')))
    .filter(({ type, depth }, i, tokens) => {
      const next = tokens[i + 1];
      return type !== 'heading' || (next && !(next.type === 'heading' && next.depth <= depth));
    });
  // Numbered, since two parts of a write-up can share a heading.
  const headings = written.filter(({ type }) => type === 'heading');
  headings.forEach((token, i) => (token.id = `part-${i + 1}`));
  return {
    html: marked.parser(written).replaceAll('{pending}', PENDING),
    headings: headings.map(({ id, text, depth }) => ({ id, label: text, sub: depth > 2 })),
  };
}
