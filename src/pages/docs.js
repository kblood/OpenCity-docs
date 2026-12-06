import { marked } from 'marked';
import { chrome, $, h, getJSON, url, esc, fail, ready, REPO, DOCS_REPO } from '../common.js';

chrome('docs');
const app = $('#app');
const GROUP_ORDER = ['Architecture', 'Project', 'Milestones', 'Research', 'Lane notes', 'Test reports', 'Test runbooks', 'Releases'];
const RAW = 'https://raw.githubusercontent.com/kblood/OpenCity/master/';

const slug = text => text.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^\p{L}\p{N}\s-]/gu, '').trim().replace(/\s+/g, '-');
function normalize(path) {
  const out = [];
  for (const part of path.split('/')) { if (part === '..') out.pop(); else if (part && part !== '.') out.push(part); }
  return out.join('/');
}

try {
  const docs = await getJSON('docs.json');
  const pin = (await getJSON('build.json').catch(() => ({}))).opencity || 'master';
  const byId = new Map(docs.map(d => [d.id, d]));
  const byRepo = new Map(docs.map(d => [d.repo, d]));
  let searchIndex = null;
  let current = null;

  app.replaceChildren(
    h('h1', {}, 'Documentation'),
    h('p', { class: 'lede' }, `${docs.length} documents from the repository: architecture overviews written for this site, then the project's own design notes, research reports, milestone lists and test reports, unedited. Milestone lists are in Danish, as written for the players.`),
    h('div', { class: 'docs' },
      h('aside', { class: 'sidebar collapsed', id: 'sidebar' }, h('button', { class: 'toggle', onclick: () => $('#sidebar').classList.toggle('collapsed') }, 'Browse all documents'), h('input', { type: 'search', id: 'q', placeholder: 'Search all documents...', 'aria-label': 'Search documents' }),
        h('div', { class: 'tree', id: 'tree' })),
      h('article', { class: 'md', id: 'doc' })));

  function renderTree(hits) {
    const tree = $('#tree');
    tree.replaceChildren();
    if (hits) {
      tree.append(h('h4', {}, `${hits.length} result${hits.length === 1 ? '' : 's'}`));
      for (const hit of hits.slice(0, 60)) tree.append(h('a', { href: `#/${hit.doc.id}`, class: hit.doc.id === current ? 'cur' : '' }, hit.doc.title, h('small', {}, hit.snippet || hit.doc.group)));
      return;
    }
    for (const group of GROUP_ORDER) {
      const list = docs.filter(d => d.group === group).sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'en', { numeric: true }));
      if (!list.length) continue;
      tree.append(h('h4', {}, `${group} (${list.length})`));
      for (const d of list) tree.append(h('a', { href: `#/${d.id}`, class: d.id === current ? 'cur' : '' }, d.title));
    }
  }

  async function search(query) {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return renderTree(null);
    searchIndex ??= new Map((await getJSON('search.json')).map(e => [e.id, e.t]));
    const hits = [];
    for (const d of docs) {
      const body = searchIndex.get(d.id) ?? '';
      const title = d.title.toLowerCase(), heads = d.headings.join(' ').toLowerCase();
      if (!terms.every(t => title.includes(t) || heads.includes(t) || body.includes(t))) continue;
      const score = terms.reduce((s, t) => s + (title.includes(t) ? 8 : 0) + (heads.includes(t) ? 3 : 0) + Math.min(5, body.split(t).length - 1) * 0.3, 0);
      const i = body.indexOf(terms[0]);
      const snippet = i >= 0 ? `...${body.slice(Math.max(0, i - 40), i + 90)}...` : '';
      hits.push({ doc: d, score, snippet });
    }
    hits.sort((a, b) => b.score - a.score);
    renderTree(hits);
  }
  let timer;
  $('#q').addEventListener('input', e => { $('#sidebar').classList.remove('collapsed'); clearTimeout(timer); timer = setTimeout(() => search(e.target.value).catch(console.error), 120); });

  function configure(doc) {
    const base = doc.repo.includes('/') ? doc.repo.slice(0, doc.repo.lastIndexOf('/')) : '';
    const renderer = {
      heading({ tokens, depth }) {
        const text = this.parser.parseInline(tokens);
        return `<h${depth} id="${slug(text)}">${text}</h${depth}>\n`;
      },
      link({ href, title, tokens }) {
        const text = this.parser.parseInline(tokens);
        const t = title ? ` title="${esc(title)}"` : '';
        if (/^(https?:|mailto:)/.test(href)) return `<a href="${esc(href)}"${t} target="_blank" rel="noopener">${text}</a>`;
        if (href.startsWith('#/') || /^[a-z-]+\.html(#.*)?$/.test(href)) return `<a href="${esc(href)}"${t}>${text}</a>`;
        if (href.startsWith('#')) return `<a href="#/${doc.id}::${esc(href.slice(1))}"${t}>${text}</a>`;
        const [path, anchor] = href.split('#');
        const full = normalize(path.startsWith('/') ? path.slice(1) : `${base}/${path}`);
        const target = byRepo.get(full);
        if (target) return `<a href="#/${target.id}${anchor ? `::${esc(anchor)}` : ''}"${t}>${text}</a>`;
        const kind = /\.[a-z0-9]+$/i.test(full) ? 'blob' : 'tree';
        return `<a href="${REPO}/${kind}/${pin}/${esc(full)}"${t} target="_blank" rel="noopener">${text}</a>`;
      },
      image({ href, title, text }) {
        const src = /^(https?:|data:)/.test(href) ? href : RAW + normalize(`${base}/${href}`);
        return `<img src="${esc(src)}" alt="${esc(text)}"${title ? ` title="${esc(title)}"` : ''} loading="lazy">`;
      },
    };
    marked.use({ renderer, gfm: true });
  }

  async function show(id, anchor) {
    const doc = byId.get(id) ?? byId.get('architecture/overview') ?? docs[0];
    current = doc.id;
    const article = $('#doc');
    if (anchor == null) article.replaceChildren(h('p', { class: 'muted' }, 'Loading...'));
    document.title = `${doc.title} | OpenCity docs`;
    try {
      const response = await fetch(url(`docs/${doc.id}.md`));
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.text();
      configure(doc);
      article.innerHTML = marked.parse(text);
      article.prepend(h('p', { class: 'muted small', style: 'margin-bottom:0' }, doc.group, ' / ', h('a', { href: doc.own ? `${DOCS_REPO}/blob/master/${doc.repo}` : `${REPO}/blob/${pin}/${doc.repo}`, target: '_blank', rel: 'noopener' }, doc.repo)));
      for (const table of article.querySelectorAll('table')) table.classList.add('tbl');
    } catch (error) { article.replaceChildren(h('div', { class: 'err' }, `Could not load ${doc.id}: ${error.message}`)); }
    if (!$('#q').value) renderTree(null);
    else for (const a of $('#tree').querySelectorAll('a')) a.classList.toggle('cur', a.getAttribute('href') === `#/${doc.id}`);
    if (anchor) document.getElementById(anchor)?.scrollIntoView(); else scrollTo({ top: $('.docs').offsetTop - 70 });
    $('#sidebar').classList.add('collapsed');
    ready({ doc: doc.id });
  }

  function route() {
    const raw = decodeURIComponent(location.hash.replace(/^#\/?/, '')) || 'architecture/overview';
    const [id, anchor] = raw.split('::');
    return show(id, anchor);
  }
  addEventListener('hashchange', route);
  renderTree(null);
  await route();
} catch (error) { fail(error, app); }
