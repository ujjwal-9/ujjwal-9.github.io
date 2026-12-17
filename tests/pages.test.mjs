import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { parse } from 'parse5';
import { XMLParser } from 'fast-xml-parser';
import sharp from 'sharp';

const files = new Set(readdirSync('dist', { recursive: true }));
const read = file => readFileSync('dist/' + file, 'utf8');
const domain = 'https://' + read('CNAME').trim();
const articles = [...files].filter(f => f.startsWith('articles/') && f.endsWith('.html'));
const talks = [...files].filter(f => f.startsWith('presentations/') && f.endsWith('.html'));

test('site pages default to dark mode, expose one accessible toggle and support both palettes', () => {
  for (const file of files) {
    if (!file.endsWith('.html') || file === 'blog.html') continue;
    const nodes = [...elements(parse(read(file)))];
    const root = nodes.find(node => node.tagName === 'html');
    assert.equal(root.attrs.find(a => a.name === 'data-theme')?.value, 'dark', file);
    const controls = nodes.filter(node => node.tagName === 'button' &&
      node.attrs.some(a => a.name === 'id' && a.value === 'theme-toggle'));
    assert.equal(controls.length, 1, file);
    const attrs = Object.fromEntries(controls[0].attrs.map(a => [a.name, a.value]));
    assert.equal(attrs['aria-label'], 'Dark mode', file);
    assert.equal(attrs['aria-pressed'], 'true', file);
    for (const pre of nodes.filter(node => node.tagName === 'pre')) {
      const style = pre.attrs.find(a => a.name === 'style')?.value;
      if (style?.includes('background-color:')) assert.match(style, /--shiki-dark-bg:/, file);
    }
  }
});

test('homepage portrait variants match their advertised widths and are smaller than the original', async () => {
  const home = read('index.html');
  const original = readFileSync('dist/assets/img/ujjwal.webp');
  assert.ok(home.includes('href="/assets/img/ujjwal.webp"'));
  const variants = [...home.matchAll(/(\/portrait\/\d+\.webp) (\d+)w/g)];
  assert.ok(variants.length >= 2);
  for (const [, url, width] of variants) {
    const data = readFileSync('dist' + url);
    assert.equal((await sharp(data).metadata()).width, Number(width), url);
    assert.ok(data.length < original.length, url);
  }
});

test('only pages with rendered math load the KaTeX stylesheet', () => {
  for (const file of [...articles, ...talks, 'scratchpad.html']) {
    const html = read(file);
    assert.equal(/<link [^>]*href="[^"]*katex[^"]*\.css"/i.test(html), html.includes('class="katex"'), file);
  }
});

test('published copy and metadata contain no em dashes', () => {
  for (const file of files) {
    if (/\.(?:html|xml|svg|json)$/.test(file)) {
      assert.doesNotMatch(read(file), /\u2014|&(?:mdash|#0*8212|#x0*2014);/i, file);
    }
  }
});

test('illustrated posts and notes sections include an explanatory figure in the body', () => {
  const notes = read('scratchpad.html').split('<h2').slice(1);
  assert.ok(notes.length >= 3);
  // A generated cover also appears on plain text posts without custom illustrations.
  const illustrated = articles.map(read).filter(html => /src="\/plates\/(?!study-)/.test(html));
  assert.ok(illustrated.length);
  for (const body of [...illustrated, ...notes]) {
    assert.match(body, /<figure[\s>][\s\S]*?<img [^>]*alt="[^"]+"[\s\S]*?<figcaption>/);
  }
});

test('figures have descriptive captions, readable alternatives and correctly sized local images', async () => {
  for (const file of [...articles, ...talks, 'scratchpad.html']) {
    for (const figure of elements(parse(read(file)))) {
      if (figure.tagName !== 'figure') continue;
      const nodes = [...elements(figure)];
      const caption = nodes.find(node => node.tagName === 'figcaption');
      assert.ok(caption, file);
      const text = textContent(caption).trim();
      assert.ok(text, file);
      assert.doesNotMatch(text, /^(?:fig(?:ure)?\.?|table)\s*\d/i, file);
      for (const media of nodes.filter(node => ['img', 'video'].includes(node.tagName))) {
        const attrs = Object.fromEntries(media.attrs.map(a => [a.name, a.value]));
        const label = file + ' ' + attrs.src;
        if (media.tagName === 'video') {
          assert.ok(attrs['aria-label']?.trim() && 'controls' in attrs, label);
          if (attrs.poster?.startsWith('/')) assert.ok(files.has(attrs.poster.slice(1)), label);
          continue;
        }
        assert.ok(attrs.alt?.trim(), label);
        if (!attrs.src.startsWith('/')) continue;
        const { width, height } = await sharp('dist' + attrs.src).metadata();
        // Explicit dimensions reserve space while lazy images load. Allow rounding.
        if (attrs.width && attrs.height) {
          assert.ok(Math.abs(attrs.width * height / width - attrs.height) < 2, label);
        }
      }
    }
  }
});

test('each presentation is an illustrated article with one complete PDF download', () => {
  const pdfs = [...files].filter(file => file.startsWith('assets/pdf/') && file.endsWith('.pdf'));
  assert.ok(talks.length);
  assert.equal(talks.length, pdfs.length);
  for (const pdf of pdfs) {
    const slug = pdf.split('/').pop().slice(0,-4).toLowerCase();
    const page = read('presentations/' + slug + '.html');
    assert.ok(read('writings.html').includes(`href="/presentations/${slug}"`));
    assert.doesNotMatch(page, /href="\/assets\/pdf\//);
    assert.ok(page.match(/<figure[\s>]/g)?.length >= 3, slug);
    assert.ok(page.match(/<h2[\s>]/g)?.length >= 4, slug);
    assert.match(page, /type="range"/);
    assert.doesNotMatch(page, /katex-error|\$\$|\{%/);
    for (const figure of page.matchAll(/<figure[\s>][\s\S]*?<\/figure>/g)) {
      assert.match(figure[0], /<img [^>]*alt="[^"]+"[\s\S]*?<figcaption>/, slug);
    }
    const downloads = [...elements(parse(page))].filter(el =>
      el.tagName === 'a' && el.attrs.some(attr => attr.name === 'download'));
    const path = `downloads/${slug}.pdf`;
    assert.equal(downloads.length, 1);
    assert.equal(downloads[0].attrs.find(attr => attr.name === 'href').value, '/' + path);
    const data = readFileSync('dist/' + path);
    assert.equal(data.subarray(0, 5).toString(), '%PDF-');
    assert.match(data.subarray(-32).toString(), /%%EOF/);
  }
});

test('each post, presentation and notes page has distinct poster art and a unique preview', async () => {
  const posters = new Map();
  const previews = new Map();
  const archive = [...elements(parse(read('writings.html')))];
  const attr = (node, name) => node?.attrs.find(a => a.name === name)?.value;
  for (const file of [...articles, ...talks, 'scratchpad.html']) {
    const nodes = [...elements(parse(read(file)))];
    const poster = nodes.find(node => node.tagName === 'img' && attr(node, 'src')?.startsWith('/plates/'));
    const src = attr(poster, 'src');
    assert.ok(src, file);
    const pixels = await sharp('dist' + src).raw().toBuffer();
    const hash = createHash('sha256').update(pixels).digest('hex');
    assert.ok(!posters.has(hash), `${file} repeats the poster from ${posters.get(hash)}`);
    posters.set(hash, file);

    const preview = attr(nodes.find(node => attr(node, 'property') === 'og:image'), 'content');
    assert.ok(preview, file);
    assert.ok(!previews.has(preview), `${file} repeats the preview from ${previews.get(preview)}`);
    previews.set(preview, file);
    if (file === 'scratchpad.html') continue;
    const link = archive.find(node => node.tagName === 'a' && attr(node, 'href') === '/' + file.slice(0, -5));
    assert.ok(link, file);
    assert.equal(attr([...elements(link)].find(node => node.tagName === 'img'), 'src'), src, file);
  }
});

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

function textContent(node) {
  return node.value ?? node.childNodes?.map(textContent).join('') ?? '';
}

test('navigation and canonical links use clean URLs in production', () => {
  for (const file of ['index', 'writings', 'research', 'scratchpad', ...[...articles,...talks].map(f => f.slice(0, -5))]) {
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

test('each research entry has a summary, a dated venue and distinct artwork', async () => {
  const papers = JSON.parse(readFileSync('src/data/papers.json', 'utf8'));
  const entries = [...elements(parse(read('research.html')))].filter(node => node.tagName === 'article');
  assert.equal(entries.length, papers.length);
  const art = new Map();
  for (const entry of entries) {
    const nodes = [...elements(entry)];
    const title = textContent(nodes.find(node => node.tagName === 'h3')).trim();
    const paper = papers.find(p => p.title === title);
    assert.ok(paper?.figure, title);
    assert.ok(paper.summary?.trim(), title);
    const details = nodes.filter(node => node.tagName === 'details');
    assert.equal(details.length, 1, title);
    const content = [...elements(details[0])];
    assert.equal(textContent(content.find(node => node.tagName === 'summary')), 'Summary', title);
    assert.equal(textContent(content.find(node => node.tagName === 'p')), paper.summary, title);
    const pdfLinks = nodes.filter(node => node.tagName === 'a' && textContent(node).trim() === 'PDF');
    assert.equal(pdfLinks.length, paper.pdf ? 1 : 0, title);
    if (paper.pdf) {
      const link = Object.fromEntries(pdfLinks[0].attrs.map(a => [a.name, a.value]));
      assert.equal(link.href, paper.pdf, title);
      assert.equal(new URL(link.href).protocol, 'https:', title);
      assert.equal(link.type, 'application/pdf', title);
      assert.ok(link['aria-label'].includes(title), title);
      assert.equal(link.title, paper.pdfNote, title);
    }
    const venue = nodes.find(node => node.attrs.some(a => a.name === 'class' && a.value === 'venue'));
    assert.ok(venue, title);
    const label = textContent(venue);
    assert.match(label, /\b(?:19|20)\d{2}\b/, title);
    if (paper.year) assert.ok(label.includes(String(paper.year)), title);
    const src = '/figures/' + paper.figure + '.svg';
    const images = nodes.filter(node => node.tagName === 'img');
    assert.equal(images.length, 1, title);
    assert.equal(images[0].attrs.find(a => a.name === 'src')?.value, src, title);
    const pixels = await sharp('dist' + src).resize(140, 112).raw().toBuffer();
    const hash = createHash('sha256').update(pixels).digest('hex');
    assert.ok(!art.has(hash), `${title} repeats the artwork for ${art.get(hash)}`);
    art.set(hash, title);
    if (paper.feature) assert.ok(read('index.html').includes(`src="${src}"`), title);
  }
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
  }
});
