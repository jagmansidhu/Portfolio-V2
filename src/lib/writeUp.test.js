import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { writeUp } from './writeUp.js';

const content = JSON.parse(readFileSync('content/portfolio-content.json', 'utf8'));

test('a heading shows once something is written under it', () => {
  const { html, headings } = writeUp('## Did\n\n<!-- ask -->\n\nThis.\n\n## Problems\n\n<!-- ask -->\n\n## How\n\n### Tools\n\nVite.\n\n## Next\n');
  assert.deepEqual(headings, [
    { id: 'part-1', label: 'Did', sub: false },
    { id: 'part-2', label: 'How', sub: false },
    { id: 'part-3', label: 'Tools', sub: true },
  ]);
  assert.deepEqual(html.match(/<h\d.*?<\/h\d>/g), [
    '<h2 id="part-1" tabindex="-1">Did</h2>',
    '<h2 id="part-2" tabindex="-1">How</h2>',
    '<h3 id="part-3" tabindex="-1">Tools</h3>',
  ]);
  assert.ok(html.includes('<p>This.</p>') && !html.includes('ask'));
});

test('a bars block becomes charts, full at the stated total or the largest value', () => {
  const { html } = writeUp('```bars\nRight, of 50\n* A | 40\nB | 25\n\nWrong\nA | 2\nB | 4\n```\n\n```js\na | b\n```');
  assert.deepEqual(html.match(/width:[\d.]+%/g), ['width:80.0%', 'width:50.0%', 'width:50.0%', 'width:100.0%']);
  assert.equal(html.match(/<table>/g).length, 2);
  assert.ok(html.includes('<tr class="is-marked"><th scope="row">A</th>') && html.includes('<pre><code class="language-js">'));
});

test('a steps block becomes paths side by side, with the stopping point marked', () => {
  const { html } = writeUp('```steps\nBefore\nForm\n* Bank | Stopped here\n✓ Member\n\nNow\nForm\nMember\n```');
  assert.equal(html.match(/<ol role="list">/g).length, 2);
  assert.ok(html.includes('<li>Form</li><li class="is-marked">Bank<small>Stopped here</small></li><li class="is-done">Member</li>'));
});

test('{pending} becomes a placeholder with its note', () => {
  const { html } = writeUp('- Time saved: {pending}\n- Errors: {pending}');
  assert.equal(html.match(/<button type="button" class="pending">Still measuring/g).length, 2);
  assert.ok(!html.includes('{pending}'));
});

test('every entry has a one-liner and a write-up', () => {
  const { experience, projects, volunteering, dataProjects } = content;
  const entries = [experience, projects, volunteering, dataProjects].flat();
  assert.ok(entries.every(({ line }) => line));
  assert.deepEqual(
    entries.map(({ slug }) => `${slug}.md`).sort(),
    readdirSync('content/work').sort()
  );
  for (const { slug } of entries) assert.ok(writeUp(readFileSync(`content/work/${slug}.md`, 'utf8')).html, slug);
});
