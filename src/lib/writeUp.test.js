import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { writeUp } from './writeUp.js';

const content = JSON.parse(readFileSync('content/portfolio-content.json', 'utf8'));

test('a heading shows once something is written under it', () => {
  const html = writeUp('## Did\n\n<!-- ask -->\n\nThis.\n\n## Problems\n\n<!-- ask -->\n\n## How\n\n### Tools\n\nVite.\n\n## Next\n');
  assert.deepEqual(html.match(/<h\d>.*?<\/h\d>/g), ['<h2>Did</h2>', '<h2>How</h2>', '<h3>Tools</h3>']);
  assert.ok(html.includes('<p>This.</p>') && !html.includes('ask'));
});

test('every entry has a one-liner and a write-up', () => {
  const { experience, projects, volunteering, dataProjects } = content;
  const entries = [experience, projects, volunteering, dataProjects].flat();
  assert.ok(entries.every(({ line }) => line));
  assert.deepEqual(
    entries.map(({ slug }) => `${slug}.md`).sort(),
    readdirSync('content/work').sort()
  );
  for (const { slug } of entries) assert.ok(writeUp(readFileSync(`content/work/${slug}.md`, 'utf8')), slug);
});
