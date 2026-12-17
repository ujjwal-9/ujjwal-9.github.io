import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { parse } from 'parse5';
import { XMLParser } from 'fast-xml-parser';
import sharp from 'sharp';

const files = new Set(readdirSync('dist', { recursive: true }));
const read = file => readFileSync('dist/' + file, 'utf8');
const domain = 'https://' + read('CNAME').trim();
const articles = [...files].filter(f => f.startsWith('articles/') && f.endsWith('.html'));

test('illustrations load as SVGs and each plate has a wide sharing image', async () => {
  for (const file of files) {
    if (!/^(?:plates\/.+|diagrams\/.+|mark|favicon)\.svg$/.test(file)) continue;
    const svg = await sharp('dist/' + file).metadata();
    assert.equal(svg.format, 'svg', file);
    if (!file.startsWith('plates/')) continue;
    const png = await sharp('dist/' + file.replace(/\.svg$/, '.png')).metadata();
    assert.deepEqual([png.format, png.width, png.height], ['png', 1200, 630], file);
  }
});

test('archive and RSS link to every article at the original domain', () => {
  assert.equal(domain, 'https://ujjwal9.com');
  assert.ok(articles.length);
  const archive = read('writings.html');
  const feed = read('feed.xml');
  const { item } = new XMLParser().parse(feed).rss.channel;
  const links = [item].flat().map(entry => entry.link);
  assert.equal(articles.length, links.length);
  for (const file of articles) {
    const url = '/' + file.slice(0, -5);
    assert.ok(archive.includes(`href="${url}"`), url);
    assert.ok(links.includes(domain + url), url);
    assert.doesNotMatch(read(file), /\{%|katex-error|\$\$/);
  }
});

function* elements(node) {
  if (node.tagName) yield node;
  for (const child of node.childNodes ?? []) yield* elements(child);
}

test('navigation and canonical links use clean URLs in production', () => {
  for (const file of ['index', 'writings', 'research', 'scratchpad', ...articles.map(f => f.slice(0, -5))]) {
    const url = file === 'index' ? '/' : '/' + file;
    const page = read(file + '.html');
    assert.ok(page.includes('rel="canonical" href="' + domain + url + '"'), url);
    assert.ok(page.includes('aria-current="page"'), url);
  }
});

test('local links, section anchors and media resolve with exact casing', () => {
  const errors = [];
  for (const file of files) {
    if (!file.endsWith('.html')) continue;
    const nodes = [...elements(parse(read(file)))];
    const ids = new Set(nodes.flatMap(node => node.attrs.filter(a => a.name === 'id').map(a => a.value)));
    for (const node of nodes) {
      const attrs = Object.fromEntries(node.attrs.map(a => [a.name, a.value]));
      const path = attrs.href ?? attrs.src ?? (attrs.property === 'og:image' ? attrs.content : undefined);
      if (path === undefined) continue;
      const url = new URL(path, domain + '/' + file);
      if (url.origin !== domain) continue;
      const name = decodeURIComponent(url.pathname.slice(1)) || 'index.html';
      const hash = decodeURIComponent(url.hash.slice(1));
      if (!path || !(files.has(name) || files.has(name+'.html')) ||
          (name === file && hash && hash !== 'top' && !ids.has(hash))) {
        errors.push(file + ' → ' + path);
      }
    }
  }
  assert.deepEqual(errors, []);
});

test('research archive includes every Scholar record once and features the matching projects', () => {
  const papers = JSON.parse(readFileSync('src/data/papers.json', 'utf8'));
  const research = read('research.html');
  const citations = [...research.matchAll(/citation_for_view=lvpaXdEAAAAJ:([\w-]+)/g)].map(m => m[1]);
  const ids = papers.map(paper => paper.scholarId).filter(Boolean);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(citations.sort(), ids.sort());
  const home = read('index.html');
  for (const paper of papers.filter(p => p.feature)) {
    assert.ok(home.includes(`href="${paper.project ?? paper.url}"`), paper.title);
    assert.ok(home.includes(`/figures/${paper.feature.figure}.svg`), paper.title);
  }
});
