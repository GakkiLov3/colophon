// Read-only production verifier for Colophon 0.6.8 demo sites.
// Run: NODE_USE_ENV_PROXY=1 /Users/gyk/.local/bin/with-proxy node docs/acceptance-0.6.8/verify-live.mjs
const sites = [
  ['colophon-multiterm', 'https://gakkilov3.github.io/colophon-multiterm/'],
  ['colophon-zaggonaut', 'https://gakkilov3.github.io/colophon-zaggonaut/'],
  ['colophon-misthaven', 'https://gakkilov3.github.io/colophon-misthaven/'],
  ['colophon-starfolio', 'https://gakkilov3.github.io/colophon-starfolio/'],
  ['colophon-constructa', 'https://gakkilov3.github.io/colophon-constructa/'],
  ['colophon-whono', 'https://gakkilov3.github.io/colophon-whono/'],
  ['colophon-gyoza', 'https://gakkilov3.github.io/colophon-gyoza/'],
  ['colophon-firefly', 'https://gakkilov3.github.io/colophon-firefly/'],
  ['colophon-demo', 'https://gakkilov3.github.io/colophon-demo/'],
  ['colophon-fuwari', 'https://gakkilov3.github.io/colophon-fuwari/'],
  ['colophon-cactus', 'https://gakkilov3.github.io/colophon-cactus/'],
  ['colophon-sphere', 'https://gakkilov3.github.io/colophon-sphere/'],
];
const postSlug = 'graduation-project-fourth-version';
const projectSlug = 'repairable-everyday-objects';
const routes = [
  '',
  `posts/${postSlug}/`,
  `projects/${projectSlug}/`,
  'projects/',
  'en/projects/',
  'notes/',
  'archive/',
  'tags/',
  'about/',
  'en/',
  `en/posts/${postSlug}/`,
  `en/projects/${projectSlug}/`,
  'en/notes/',
  'rss.xml',
  'robots.txt',
  'sitemap-index.xml',
];
let pass = 0;
let fail = 0;
const failures = [];
const check = (ok, msg) => {
  if (ok) pass += 1;
  else {
    fail += 1;
    failures.push(msg);
  }
};
const get = async (url) => {
  const res = await fetch(url, { headers: { 'Cache-Control': 'no-cache, no-store', Pragma: 'no-cache' }, signal: AbortSignal.timeout(30000) });
  return { status: res.status, text: await res.text() };
};
const parseJsonScript = (html, attr) => {
  const m = html.match(new RegExp(`<script[^>]*${attr}[^>]*>([\\s\\S]*?)</script>`));
  if (!m) return null;
  try {
    return JSON.parse(m[1]);
  } catch {
    return null;
  }
};
const visibleText = (html) => html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');

async function verifySite([name, base]) {
  const pages = await Promise.all(routes.map(async (r) => [r, await get(base + r)]));
  for (const [r, res] of pages) {
    check(res.status === 200, `${name} ${r || '/'} status=${res.status}`);
    const t = res.text;
    if (!r.endsWith('.xml') && !r.endsWith('.txt')) {
      check(t.includes('data-colophon-credit'), `${name} ${r || '/'} credit`);
      check((t.match(/<h1[\s>]/g) || []).length === 1, `${name} ${r || '/'} single h1`);
    }
  }
  const byRoute = Object.fromEntries(pages.map(([r, res]) => [r, res.text]));

  // Localized share on post/project detail pages (zh + en), no share elsewhere.
  for (const [route, lang, labelShare, labelCopy] of [
    [`posts/${postSlug}/`, 'zh', '分享', '复制链接'],
    [`en/posts/${postSlug}/`, 'en', 'Share', 'Copy link'],
    [`projects/${projectSlug}/`, 'zh', '分享', '复制链接'],
    [`en/projects/${projectSlug}/`, 'en', 'Share', 'Copy link'],
  ]) {
    const html = byRoute[route];
    const expected = `${base}${route}`;
    check((html.match(/\bdata-colophon-share\b/g) || []).length === 1, `${name} ${route} one share root`);
    check(html.includes(`data-share-url="${expected}"`), `${name} ${route} share url`);
    check(html.includes('data-share-qr') && html.includes('data-share-copy'), `${name} ${route} share controls`);
    const cfg = parseJsonScript(html, 'data-share-config');
    check(!!cfg && cfg.url === expected, `${name} ${route} share config URL`);
    check(!!cfg && cfg.labels?.share === labelShare && cfg.labels?.copyLink === labelCopy, `${name} ${route} localized share labels`);
  }
  for (const route of ['', 'projects/', 'notes/', 'archive/', 'tags/', 'about/', 'en/', 'en/projects/', 'en/notes/']) {
    check(!/<[^>]*\bdata-colophon-share\b/.test(byRoute[route]), `${name} ${route || '/'} no share outside detail`);
  }
  const home = byRoute[''];
  check(home.includes('林小满'), `${name} persona 林小满`);
  check(!/CuteLeaf|Lovely firefly|Reddened|xiaye@msn|blog\.cuteleaf/i.test(home), `${name} no upstream defaults`);
  if (name === 'colophon-gyoza') check(!/lxchapu|gyoza\.lxchapu|astro-gyoza|Powered by Astro/i.test(home), 'colophon-gyoza no upstream defaults');
  check(!home.includes('Powered by Astro'), `${name} no old credit`);

  // Search index: zh + en shells, localized labels and URLs, no notes, no drafts/extra entries.
  const zhSearchHtml = home.includes('data-colophon-search-index') ? home : (await get(base + 'search/')).text;
  check(zhSearchHtml.includes('data-colophon-search-index'), `${name} zh search index`);
  const zhSearch = parseJsonScript(zhSearchHtml, 'data-colophon-search-index');
  const zhRecs = zhSearch?.records || [];
  check(zhSearch?.labels?.placeholder === '搜索文章与作品…' && zhSearch?.labels?.noResults === '没有找到匹配的内容。', `${name} zh search labels`);
  check(Array.isArray(zhRecs) && zhRecs.length === 22, `${name} 22 zh search records (got ${zhRecs.length})`);
  check(zhRecs.every((x) => x.kind === 'post' || x.kind === 'project'), `${name} zh search kinds`);
  check(zhRecs.every((x) => !String(x.url).includes('/notes/')), `${name} zh search no notes`);
  check(zhRecs.every((x) => String(x.url).startsWith(`/${name}/`) && !String(x.url).startsWith(`/${name}/en/`)), `${name} zh search urls base`);
  check(zhRecs.some((x) => x.kind === 'post') && zhRecs.some((x) => x.kind === 'project'), `${name} zh posts+projects`);
  let enSearchHtml = byRoute['en/'].includes('data-colophon-search-index') ? byRoute['en/'] : byRoute['en/notes/'];
  if (!enSearchHtml.includes('data-colophon-search-index')) {
    const enSearchPage = await get(base + 'en/search/');
    check(enSearchPage.status === 200, `${name} en search route status=${enSearchPage.status}`);
    enSearchHtml = enSearchPage.text;
  }
  const enSearch = parseJsonScript(enSearchHtml, 'data-colophon-search-index');
  const enRecs = enSearch?.records || [];
  check(enSearch?.labels?.placeholder === 'Search posts and projects…', `${name} en search labels`);
  check(Array.isArray(enRecs) && enRecs.length === 22, `${name} 22 en search records (got ${enRecs.length})`);
  check(enRecs.every((x) => String(x.url).startsWith(`/${name}/en/`)), `${name} en search localized urls`);
  check(enRecs.every((x) => (x.kind === 'post' || x.kind === 'project') && !String(x.url).includes('/notes/')), `${name} en search kinds/no notes`);

  // Notes: heatmap 365 cells, localized shell, no search index and no share.
  for (const [route, lang] of [['notes/', 'zh'], ['en/notes/', 'en']]) {
    const notes = byRoute[route];
    check((notes.match(/data-notes-heatmap-cell/g) || []).length >= 365, `${name} ${route} 365 cells`);
    check(notes.includes('data-notes-heatmap'), `${name} ${route} heatmap`);
    check(!notes.includes('data-colophon-search-index') && !notes.includes('data-colophon-search-results'), `${name} ${route} no search index/results`);
    check(!/<[^>]*\bdata-colophon-share\b/.test(notes), `${name} ${route} no share`);
  }

  // 404 custom page.
  const nf = await get(base + '__colophon_missing_068__/');
  check(nf.status === 404, `${name} 404 status=${nf.status}`);
  if (name === 'colophon-gyoza') {
    check(nf.text.includes('404 ·') && nf.text.includes('find') === false && /<h1[^>]*>\s*404/.test(nf.text), 'colophon-gyoza 404 h1');
    check(nf.text.includes('data-colophon-credit'), 'colophon-gyoza 404 credit');
    for (const [route, presentWord] of [['projects/', '至今'], ['en/projects/', 'Present']]) {
      const projectList = visibleText(byRoute[route]);
      check((projectList.match(/data-project-period=/g) || []).length >= 5, `colophon-gyoza ${route} five project periods`);
      check(projectList.includes(presentWord), `colophon-gyoza ${route} localized present period`);
      check(!/data-project-period="[\d-]+"/.test(projectList), `colophon-gyoza ${route} localized period not raw date`);
      check((projectList.match(/href="\/colophon-gyoza(?:\/en)?\/projects\/[a-z0-9-]+\//g) || []).length >= 5, `colophon-gyoza ${route} links to project details`);
    }
    for (const route of ['search/', 'en/search/']) {
      const res = await get(base + route);
      check(res.status === 200, `colophon-gyoza ${route} status=${res.status}`);
      check(res.text.includes('data-colophon-search'), `colophon-gyoza ${route} shared search component`);
    }
    const homeHtml = byRoute[''];
    check(homeHtml.includes('data-gy-theme="light"') && homeHtml.includes('data-gy-theme="system"') && homeHtml.includes('data-gy-theme="dark"'), 'colophon-gyoza three-state theme switcher');
    check(homeHtml.includes('id="gy-menu-toggle"') && homeHtml.includes('id="gy-mobile-drawer"'), 'colophon-gyoza mobile navigation drawer');
  }
  if (name === 'colophon-multiterm') {
    check(nf.status === 404 && /<h1[^>]*>\s*404/.test(nf.text) && nf.text.includes('data-colophon-credit'), 'colophon-multiterm 404 h1/credit');
    for (const route of ['projects/', 'en/projects/']) {
      const res = await get(base + route); const html = res.text;
      check(res.status === 200, `colophon-multiterm ${route} status=${res.status}`);
      check((html.match(/data-project-period=/g) || []).length >= 5, `colophon-multiterm ${route} five project periods`);
      check(html.includes(route.startsWith('en/') ? 'Present' : '至今'), `colophon-multiterm ${route} localized present period`);
      check(!/data-project-period="[\d-]+"/.test(html), `colophon-multiterm ${route} period not raw date`);
      check((html.match(/href="\/colophon-multiterm(?:\/en)?\/projects\/[a-z0-9-]+\//g) || []).length >= 5, `colophon-multiterm ${route} links to project details`);
    }
    for (const route of ['search/', 'en/search/']) {
      const res = await get(base + route);
      check(res.status === 200 && res.text.includes('data-colophon-search'), `colophon-multiterm ${route} shared search`);
    }
    const homeHtml = (await get(base)).text;
    check(homeHtml.includes('--theme-hue: 142'), 'colophon-multiterm hue 142 on html');
    check(homeHtml.includes('mt-hero') && homeHtml.includes('mt-work') && homeHtml.includes('mt-journal-item') && homeHtml.includes('mt-mark'), 'colophon-multiterm terminal home');
    check((homeHtml.match(/class="mt-work"/g) || []).length === 3, 'colophon-multiterm home three selected works');
    check((homeHtml.match(/class="mt-journal-item"/g) || []).length === 4, 'colophon-multiterm home four journal entries');
    check(homeHtml.includes('mt-theme-toggle') && homeHtml.includes('data-colophon-search'), 'colophon-multiterm toggle + shared search');
    check(!homeHtml.includes('mt-shape') && !homeHtml.includes('mt-marquee'), 'colophon-multiterm no hidden shapes/marquee');
    check(!/RATIU5|configuration\.toml|Powered by Astro|Enjoy the little things/i.test(homeHtml), 'colophon-multiterm no upstream defaults');
    const cssLinks = [...homeHtml.matchAll(/href="(\/colophon-multiterm\/_astro\/[^"]+\.css)"/g)].map((m) => m[1]).filter((h) => !h.includes('/katex.'));
    let hueCss = false;
    for (const link of cssLinks) { const css = await get('https://gakkilov3.github.io' + link); if (css.status === 200 && /hsl\(var\(--theme-hue/.test(css.text) && css.text.includes('--mt-accent')) hueCss = true; }
    check(cssLinks.length > 0 && hueCss, 'colophon-multiterm hue-driven visible accent CSS');
    let notesCss = '';
    const notesHtml = (await get(base + 'notes/')).text;
    for (const link of [...notesHtml.matchAll(/href="(\/colophon-multiterm\/_astro\/[^"]+\.css)"/g)].map((m) => m[1]).filter((h) => !h.includes('/katex.'))) notesCss += (await get('https://gakkilov3.github.io' + link)).text;
    check(notesCss.includes('--notes-accent: var(--mt-accent)') && notesCss.includes('--notes-muted: var(--mt-muted)') && notesCss.includes('--notes-border: var(--mt-line)'), 'colophon-multiterm notes heatmap tokens mapped to theme vars');
    check((notesHtml.match(/data-notes-heatmap-cell/g) || []).length === 365 && !notesHtml.includes('data-colophon-search-index') && !notesHtml.includes('data-colophon-share'), 'colophon-multiterm notes 365/no search/no share');
    const archiveHtml = (await get(base + 'archive/')).text;
    check((archiveHtml.match(/data-timeline=/g) || []).length >= 2 && !archiveHtml.includes('data-archive-filter'), 'colophon-multiterm pure archive timelines');
  }
  if (name === 'colophon-zaggonaut') {
    check(nf.status === 404 && /<h1[^>]*>\s*404/.test(nf.text) && nf.text.includes('data-colophon-credit'), 'colophon-zaggonaut 404 h1/credit');
    for (const route of ['projects/', 'en/projects/']) {
      const res = await get(base + route); const html = res.text;
      check(res.status === 200, `colophon-zaggonaut ${route} status=${res.status}`);
      check((html.match(/data-project-period=/g) || []).length >= 5, `colophon-zaggonaut ${route} five project periods`);
      check(html.includes(route.startsWith('en/') ? 'Present' : '至今'), `colophon-zaggonaut ${route} localized present period`);
      check(!/data-project-period="[\d-]+"/.test(html), `colophon-zaggonaut ${route} period not raw date`);
      check((html.match(/href="\/colophon-zaggonaut(?:\/en)?\/projects\/[a-z0-9-]+\//g) || []).length >= 5, `colophon-zaggonaut ${route} links to project details`);
    }
    for (const route of ['search/', 'en/search/']) {
      const res = await get(base + route);
      check(res.status === 200 && res.text.includes('data-colophon-search'), `colophon-zaggonaut ${route} shared search`);
    }
    const homeHtml = (await get(base)).text;
    check(homeHtml.includes('--theme-hue: 152'), 'colophon-zaggonaut hue 152 on html');
    check(homeHtml.includes('zg-hero') && homeHtml.includes('zg-work') && homeHtml.includes('zg-journal-item'), 'colophon-zaggonaut high-contrast home');
    check((homeHtml.match(/class="zg-work"/g) || []).length === 3, 'colophon-zaggonaut home three selected works');
    check((homeHtml.match(/class="zg-journal-item"/g) || []).length === 4, 'colophon-zaggonaut home four journal entries');
    check(homeHtml.includes('template-theme-toggle') && homeHtml.includes('data-colophon-search'), 'colophon-zaggonaut toggle + shared search');
    check(homeHtml.includes('zg-marquee') && homeHtml.includes('zg-shape'), 'colophon-zaggonaut marquee + geometric shapes rendered');
    check(!/RATIU5|configuration\.toml|Powered by Astro|Enjoy the little things/i.test(homeHtml), 'colophon-zaggonaut no upstream defaults');
    const cssLinks = [...homeHtml.matchAll(/href="(\/colophon-zaggonaut\/_astro\/[^"]+\.css)"/g)].map((m) => m[1]).filter((h) => !h.includes('/katex.'));
    let hueCss = false;
    for (const link of cssLinks) { const css = await get('https://gakkilov3.github.io' + link); if (css.status === 200 && /hsl\(var\(--theme-hue/.test(css.text) && css.text.includes('--zg-accent')) hueCss = true; }
    check(cssLinks.length > 0 && hueCss, 'colophon-zaggonaut hue-driven visible accent CSS');
    let notesCss = '';
    const notesHtml = (await get(base + 'notes/')).text;
    for (const link of [...notesHtml.matchAll(/href="(\/colophon-zaggonaut\/_astro\/[^"]+\.css)"/g)].map((m) => m[1]).filter((h) => !h.includes('/katex.'))) notesCss += (await get('https://gakkilov3.github.io' + link)).text;
    check(notesCss.includes('--notes-accent: var(--zg-accent)') && notesCss.includes('--notes-muted: var(--zg-muted)') && notesCss.includes('--notes-border: var(--zg-line)'), 'colophon-zaggonaut notes heatmap tokens mapped to theme vars');
    check((notesHtml.match(/data-notes-heatmap-cell/g) || []).length === 365 && !notesHtml.includes('data-colophon-search-index') && !notesHtml.includes('data-colophon-share'), 'colophon-zaggonaut notes 365/no search/no share');
    const archiveHtml = (await get(base + 'archive/')).text;
    check((archiveHtml.match(/data-timeline=/g) || []).length >= 2 && !archiveHtml.includes('data-archive-filter'), 'colophon-zaggonaut pure archive timelines');
  }
  if (name === 'colophon-misthaven') {
    check(nf.status === 404 && /<h1[^>]*>\s*404/.test(nf.text) && nf.text.includes('data-colophon-credit'), 'colophon-misthaven 404 h1/credit');
    for (const route of ['projects/', 'en/projects/']) {
      const projectRes = await get(base + route);
      const projectList = projectRes.text;
      check(projectRes.status === 200, `colophon-misthaven ${route} status=${projectRes.status}`);
      const presentWord = route.startsWith('en/') ? 'Present' : '至今';
      check((projectList.match(/data-project-period=/g) || []).length >= 5, `colophon-misthaven ${route} five project periods`);
      check(projectList.includes(presentWord), `colophon-misthaven ${route} localized present period`);
      check(!/data-project-period="[\d-]+"/.test(projectList), `colophon-misthaven ${route} localized period not raw date`);
      check((projectList.match(/href="\/colophon-misthaven(?:\/en)?\/projects\/[a-z0-9-]+\//g) || []).length >= 5, `colophon-misthaven ${route} links to project details`);
    }
    for (const route of ['search/', 'en/search/']) {
      const res = await get(base + route);
      check(res.status === 200, `colophon-misthaven ${route} status=${res.status}`);
      check(res.text.includes('data-colophon-search'), `colophon-misthaven ${route} shared search component`);
    }
    const homeHtml = (await get(base)).text;
    check(homeHtml.includes('--theme-hue: 210'), 'colophon-misthaven hue var on html');
    check(homeHtml.includes('mh-hero') && homeHtml.includes('mh-works-grid') && homeHtml.includes('mh-journal-list'), 'colophon-misthaven quiet editorial home');
    check((homeHtml.match(/class="mh-work"/g) || []).length === 3, 'colophon-misthaven home three selected works');
    check((homeHtml.match(/class="mh-journal-item"/g) || []).length === 4, 'colophon-misthaven home four journal entries');
    check(!homeHtml.includes('mh-shape') && !homeHtml.includes('mh-marquee'), 'colophon-misthaven no hidden Constructa shapes/marquee');
    check(homeHtml.includes('template-theme-toggle') && homeHtml.includes('data-colophon-search'), 'colophon-misthaven theme toggle + topbar search');
    check(!/CnBarrier404|astro-theme-misthaven|Artalk|Powered by Astro/i.test(homeHtml), 'colophon-misthaven no upstream defaults');
    const cssLinks = [...homeHtml.matchAll(/href="(\/colophon-misthaven\/_astro\/[^"]+\.css)"/g)].map((m) => m[1]).filter((h) => !h.includes('/katex.'));
    let hueCss = false;
    let notesCss = '';
    for (const link of cssLinks) {
      const css = await get('https://gakkilov3.github.io' + link);
      if (css.status === 200 && /hsl\(var\(--theme-hue/.test(css.text) && css.text.includes('--mh-accent')) hueCss = true;
    }
    const notesHtml = (await get(base + 'notes/')).text;
    for (const link of [...notesHtml.matchAll(/href="(\/colophon-misthaven\/_astro\/[^"]+\.css)"/g)].map((m) => m[1]).filter((h) => !h.includes('/katex.'))) notesCss += (await get('https://gakkilov3.github.io' + link)).text;
    check(cssLinks.length > 0 && hueCss, 'colophon-misthaven hue-driven visible accent CSS');
    check(notesCss.includes('--notes-accent: var(--mh-accent)') && notesCss.includes('--notes-muted: var(--mh-muted)') && notesCss.includes('--notes-border: var(--mh-line)'), 'colophon-misthaven notes heatmap tokens mapped to theme vars');
    const archiveHtml = (await get(base + 'archive/')).text;
    check((archiveHtml.match(/data-timeline=/g) || []).length >= 2 && !archiveHtml.includes('data-archive-filter'), 'colophon-misthaven pure archive timelines');
  }
  if (name === 'colophon-starfolio') {
    check(nf.status === 404 && /<h1[^>]*>\s*404/.test(nf.text) && nf.text.includes('data-colophon-credit'), 'colophon-starfolio 404 h1/credit');
    for (const route of ['projects/', 'en/projects/']) {
      const projectRes = await get(base + route);
      const projectList = projectRes.text;
      check(projectRes.status === 200, `colophon-starfolio ${route} status=${projectRes.status}`);
      const presentWord = route.startsWith('en/') ? 'Present' : '至今';
      check((projectList.match(/data-project-period=/g) || []).length >= 5, `colophon-starfolio ${route} five project periods`);
      check(projectList.includes(presentWord), `colophon-starfolio ${route} localized present period`);
      check(!/data-project-period="[\d-]+"/.test(projectList), `colophon-starfolio ${route} localized period not raw date`);
      check((projectList.match(/href="\/colophon-starfolio(?:\/en)?\/projects\/[a-z0-9-]+\//g) || []).length >= 5, `colophon-starfolio ${route} links to project details`);
    }
    for (const route of ['search/', 'en/search/']) {
      const res = await get(base + route);
      check(res.status === 200, `colophon-starfolio ${route} status=${res.status}`);
      check(res.text.includes('data-colophon-search'), `colophon-starfolio ${route} shared search component`);
    }
    const homeHtml = (await get(base)).text;
    check(homeHtml.includes('--theme-hue: 262'), 'colophon-starfolio hue var on html');
    check(homeHtml.includes('sf-hero') && homeHtml.includes('sf-works-grid') && homeHtml.includes('sf-journal-list'), 'colophon-starfolio portfolio home');
    check((homeHtml.match(/class="sf-work"/g) || []).length === 3, 'colophon-starfolio home three selected works');
    check((homeHtml.match(/class="sf-journal-item"/g) || []).length === 4, 'colophon-starfolio home four journal entries');
    check((homeHtml.match(/class="sf-nav-num"/g) || []).length === 7, 'colophon-starfolio numbered nav');
    check(homeHtml.includes('template-theme-toggle') && homeHtml.includes('data-colophon-search'), 'colophon-starfolio theme toggle + topbar search');
    check(!/webrating|astro-portfolio-template|shadcn|Powered by Astro/i.test(homeHtml), 'colophon-starfolio no upstream defaults');
    const cssLinks = [...homeHtml.matchAll(/href="(\/colophon-starfolio\/_astro\/[^"]+\.css)"/g)].map((m) => m[1]).filter((h) => !h.includes('/katex.'));
    let hueCss = false;
    for (const link of cssLinks) {
      const css = await get('https://gakkilov3.github.io' + link);
      if (css.status === 200 && /hsl\(var\(--theme-hue/.test(css.text) && css.text.includes('--sf-accent')) hueCss = true;
    }
    check(cssLinks.length > 0 && hueCss, 'colophon-starfolio hue-driven visible accent CSS');
    const notesHtml = (await get(base + 'notes/')).text;
    const notesCssLinks = [...notesHtml.matchAll(/href="(\/colophon-starfolio\/_astro\/[^"]+\.css)"/g)].map((m) => m[1]).filter((h) => !h.includes('/katex.'));
    let notesCss = '';
    for (const link of notesCssLinks) notesCss += (await get('https://gakkilov3.github.io' + link)).text;
    check(notesCss.includes('--notes-accent: var(--sf-accent-text)') && notesCss.includes('--notes-muted: var(--sf-muted)') && notesCss.includes('--notes-border: var(--sf-line)'), 'colophon-starfolio notes heatmap tokens mapped to theme vars');
    check(!notesCss.includes('--notes-accent: var(--accent)') && !notesCss.includes('--notes-muted: var(--muted)'), 'colophon-starfolio notes no undefined generic vars');
    const archiveHtml = (await get(base + 'archive/')).text;
    check((archiveHtml.match(/data-timeline=/g) || []).length >= 2 && !archiveHtml.includes('data-archive-filter'), 'colophon-starfolio pure archive timelines');
  }
  if (name === 'colophon-constructa') {
    check(nf.status === 404 && /<h1[^>]*>\s*404/.test(nf.text) && nf.text.includes('data-colophon-credit'), 'colophon-constructa 404 h1/credit');
    for (const [route, presentWord] of [['projects/', '至今'], ['en/projects/', 'Present']]) {
      const projectList = visibleText(byRoute[route]);
      check((projectList.match(/data-project-period=/g) || []).length >= 5, `colophon-constructa ${route} five project periods`);
      check(projectList.includes(presentWord), `colophon-constructa ${route} localized present period`);
      check(!/data-project-period="[\d-]+"/.test(projectList), `colophon-constructa ${route} localized period not raw date`);
      check((projectList.match(/href="\/colophon-constructa(?:\/en)?\/projects\/[a-z0-9-]+\//g) || []).length >= 5, `colophon-constructa ${route} links to project details`);
    }
    for (const route of ['search/', 'en/search/']) {
      const res = await get(base + route);
      check(res.status === 200, `colophon-constructa ${route} status=${res.status}`);
      check(res.text.includes('data-colophon-search'), `colophon-constructa ${route} shared search component`);
    }
    const homeHtml = byRoute[''];
    check(homeHtml.includes('--theme-hue: 10') && homeHtml.includes('--theme-hue'), 'colophon-constructa hue var on html');
    check(homeHtml.includes('con-hero') && homeHtml.includes('con-works-grid') && homeHtml.includes('con-journal-list'), 'colophon-constructa poster home');
    check((homeHtml.match(/class="con-work"/g) || []).length === 3, 'colophon-constructa home three selected works');
    check((homeHtml.match(/class="con-journal-item"/g) || []).length === 4, 'colophon-constructa home four journal entries');
    check((homeHtml.match(/class="con-nav-num"/g) || []).length === 7, 'colophon-constructa numbered nav');
    check(homeHtml.includes('template-theme-toggle') && homeHtml.includes('data-colophon-search'), 'colophon-constructa theme toggle + topbar search');
    check(!/MiraHikari|astro-constructivist|Powered by Astro/i.test(homeHtml), 'colophon-constructa no upstream defaults');
    const cssLinks = [...homeHtml.matchAll(/href="(\/colophon-constructa\/_astro\/[^"]+\.css)"/g)].map((m) => m[1]).filter((h) => !h.includes('/katex.'));
    let hueCss = false;
    for (const link of cssLinks) {
      const css = await get('https://gakkilov3.github.io' + link);
      if (css.status === 200 && /hsl\(var\(--theme-hue/.test(css.text) && css.text.includes('--con-accent')) hueCss = true;
    }
    check(cssLinks.length > 0 && hueCss, 'colophon-constructa hue-driven visible accent CSS');
    const archiveHtml = visibleText(byRoute['archive/']);
    check((archiveHtml.match(/data-timeline=/g) || []).length >= 2 && !archiveHtml.includes('data-archive-filter'), 'colophon-constructa pure archive timelines');
  }
  if (name === 'colophon-whono') {
    check(nf.text.includes('404 ·') && /<h1[^>]*>\s*404/.test(nf.text), 'colophon-whono 404 h1');
    check(nf.text.includes('data-colophon-credit'), 'colophon-whono 404 credit');
    for (const [route, presentWord] of [['projects/', '至今'], ['en/projects/', 'Present']]) {
      const projectList = visibleText(byRoute[route]);
      check((projectList.match(/data-project-period=/g) || []).length >= 5, `colophon-whono ${route} five project periods`);
      check(projectList.includes(presentWord), `colophon-whono ${route} localized present period`);
      check((projectList.match(/href="\/colophon-whono(?:\/en)?\/projects\/[a-z0-9-]+\//g) || []).length >= 5, `colophon-whono ${route} links to project details`);
    }
    for (const route of ['search/', 'en/search/']) {
      const res = await get(base + route);
      check(res.status === 200, `colophon-whono ${route} status=${res.status}`);
      check(res.text.includes('data-colophon-search'), `colophon-whono ${route} shared search component`);
    }
    const homeHtml = byRoute[''];
    check(homeHtml.includes('class="shell"') && homeHtml.includes('id="site-sidebar"'), 'colophon-whono two-column shell');
    check(homeHtml.includes('id="theme-toggle"') && homeHtml.includes('class="icon icon-system"') && homeHtml.includes('class="icon icon-moon"') && homeHtml.includes('class="icon icon-sun"'), 'colophon-whono three-state theme toggle');
    check(homeHtml.includes('id="reader-toggle"'), 'colophon-whono reader toggle');
    check(homeHtml.includes("url(") === false || homeHtml.includes('whono-search'), 'colophon-whono sidebar search');
    check(!/lxchapu|astro-whono|cxro|Powered by Astro/i.test(homeHtml), 'colophon-whono no upstream defaults');
    const coverPost = await get(base + 'posts/pour-over-coffee-at-home/');
    check(coverPost.status === 200 && coverPost.text.includes('width="1536"') && coverPost.text.includes('height="1024"'), 'colophon-whono cover dimensions on detailed post');
    const archiveHtml = visibleText(byRoute['archive/']);
    check((archiveHtml.match(/data-timeline=/g) || []).length >= 2 && !archiveHtml.includes('data-archive-filter'), 'colophon-whono pure archive timelines');
  }
  if (name === 'colophon-firefly') {
    check(nf.text.includes('404 | 林小满'), 'colophon-firefly 404 title');
    check((nf.text.match(/<h1[\s>]/g) || []).length === 1 && /<h1[^>]*>\s*404/.test(nf.text), 'colophon-firefly 404 h1');
    check(nf.text.includes('data-colophon-credit'), 'colophon-firefly 404 credit');
    // Firefly project list periods + working project search, calendar endpoint.
    for (const [route, presentWord] of [['projects/', '至今'], ['en/projects/', 'Present']]) {
      const projectList = visibleText(byRoute[route]);
      check((projectList.match(/data-project-period=/g) || []).length >= 5, `colophon-firefly ${route} five project periods`);
      check(projectList.includes(presentWord), `colophon-firefly ${route} localized present period`);
      check(!/data-project-period="[\d-]+"/.test(projectList), `colophon-firefly ${route} localized period not raw date`);
      check(!projectList.includes('data-status='), `colophon-firefly ${route} no dead status filters`);
    }
    for (const route of ['api/allPostMeta.json', 'en/api/allPostMeta.json']) {
      const res = await get(base + route);
      check(res.status === 200, `colophon-firefly ${route} status=${res.status}`);
      try {
        const meta = JSON.parse(res.text);
        check(Array.isArray(meta) && meta.length === 17, `colophon-firefly ${route} 17 posts`);
        check(meta.some((p) => p.id === postSlug) && meta.every((p) => typeof p.published === 'string' && !Number.isNaN(Date.parse(p.published))), `colophon-firefly ${route} valid post metadata`);
      } catch {
        check(false, `colophon-firefly ${route} valid JSON`);
      }
    }
    check(byRoute[''].includes('data-wallpaper-mode="banner"') || byRoute[''].includes('data-wallpaper-mode'), 'colophon-firefly wallpaper mode present');
  }
  console.log(`${name}: checked`);
}

for (const site of sites) await verifySite(site);
for (const f of failures) console.log('FAIL', f);
console.log(`RESULT passed=${pass} failed=${fail}`);
process.exit(fail ? 1 : 0);
