import { marked } from 'marked';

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
