import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { injectContent } from './content.mjs';
import { analyticsOptions } from './analytics.mjs';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const sourceDir = path.join(rootDir, 'site/pages');
const styleDir = path.join(rootDir, 'site/styles');
const styleSources = ['base.css', 'components.css', 'home.css', 'study.css', 'interior.css'];

const securityOrigins = Object.freeze({
  fonts: 'https://fonts.googleapis.com',
  fontAssets: 'https://fonts.gstatic.com',
  appsScript: 'https://script.google.com',
  appsScriptRedirect: 'https://script.googleusercontent.com',
  formSubmit: 'https://formsubmit.co',
  cloudflareScript: 'https://static.cloudflareinsights.com',
  cloudflareConnect: 'https://cloudflareinsights.com'
});

export const pageDefinitions = [
  {
    route: 'index.html',
    page: 'home',
    title: 'EMDP Lab | Energy Materials Design and Processing',
    description: 'EMDP Lab at DGIST develops energy materials, interfaces, and processing routes for durable devices.'
  },
  {
    route: 'team.html',
    page: 'team',
    title: 'EMDP Lab | Team',
    description: 'Meet the principal investigator, postdoctoral researchers, students, interns, and alumni of EMDP Lab at DGIST.'
  },
  {
    route: 'research.html',
    page: 'research',
    title: 'EMDP Lab | Research',
    description: 'Research on liquid metal–polymer interfaces, ion-based transistors, and stretchable thermal interfaces at DGIST.'
  },
  {
    route: 'research-facility.html',
    page: 'facility',
    title: 'EMDP Lab | Facility',
    scripts: ['assets/js/archive-search.js'],
    description: 'Explore fabrication, imaging, electrical testing, and materials-processing instruments at EMDP Lab.'
  },
  {
    route: 'projects.html',
    page: 'projects',
    title: 'EMDP Lab | Output',
    scripts: ['assets/js/archive-search.js'],
    description: 'Selected publications and the complete research output archive from EMDP Lab.'
  },
  {
    route: 'news.html',
    page: 'news',
    title: 'EMDP Lab | News',
    description: 'News, recruiting events, awards, and group activities from EMDP Lab at DGIST.'
  },
  {
    route: 'apply.html',
    page: 'apply',
    title: 'EMDP Lab | Apply',
    description: 'Apply to EMDP Lab with a current CV and a brief motivation and introduction.',
    moduleScripts: ['assets/js/application.js']
  },
  {
    route: 'study/index.html',
    page: 'study',
    title: 'EMDP Lab | Study Liquid Metal',
    description: 'A guided study hub for liquid metal, droplets, composites, and device applications.',
    bodyId: 'pageTop',
    bodyClass: 'study-page',
    studySection: 'overview'
  },
  {
    route: 'study/composites.html',
    page: 'study',
    title: 'EMDP Lab | Liquid Metal Composites',
    description: 'Study how liquid metal droplets interact with polymers to create conductive and resilient composites.',
    bodyId: 'pageTop',
    bodyClass: 'study-page',
    studySection: 'composites'
  },
  {
    route: 'study/devices.html',
    page: 'study',
    title: 'EMDP Lab | Liquid Metal Devices',
    description: 'Study liquid-metal processing routes for soft interconnects, vias, and functional devices.',
    bodyId: 'pageTop',
    bodyClass: 'study-page',
    studySection: 'devices'
  },
  {
    route: 'study/handbook.html',
    page: 'study',
    title: 'EMDP Lab | Liquid Metal Handbook',
    description: 'Explore key liquid-metal properties, comparisons, and design notes in an interactive handbook.',
    bodyId: 'pageTop',
    bodyClass: 'study-page',
    studySection: 'handbook',
    scripts: ['data/study-data.js', 'assets/js/study.js']
  }
];

const navItems = [
  ['home', 'index.html', 'Home'],
  ['team', 'team.html', 'Team'],
  ['research', 'research.html', 'Research'],
  ['facility', 'research-facility.html', 'Facility'],
  ['projects', 'projects.html', 'Output'],
  ['news', 'news.html', 'News'],
  ['study', 'study/index.html', 'Study'],
  ['apply', 'apply.html', 'Apply']
];

function prefixFor(route) {
  return route.includes('/') ? '../' : '';
}

function extractMain(html, route) {
  const match = html.match(/<main(?:\s[^>]*)?>[\s\S]*?<\/main>/i);
  if (!match) throw new Error(`Missing <main> in ${route}`);
  return match[0];
}

export function contentSecurityPolicy({ cloudflareWebAnalytics = false, googleAnalytics = false } = {}) {
  const scriptSources = ["'self'"];
  const connectSources = [
    "'self'",
    securityOrigins.appsScript,
    securityOrigins.appsScriptRedirect,
    securityOrigins.formSubmit
  ];

  if (cloudflareWebAnalytics) {
    scriptSources.push(securityOrigins.cloudflareScript);
    connectSources.push(securityOrigins.cloudflareConnect);
  }

  if (googleAnalytics) {
    scriptSources.push('https://www.googletagmanager.com');
    connectSources.push('https://*.google-analytics.com', 'https://*.analytics.google.com', 'https://*.googletagmanager.com');
  }

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    `script-src ${scriptSources.join(' ')}`,
    `style-src 'self' 'unsafe-inline' ${securityOrigins.fonts}`,
    `font-src 'self' ${securityOrigins.fontAssets}`,
    googleAnalytics ? "img-src 'self' https://*.google-analytics.com https://*.googletagmanager.com" : "img-src 'self'",
    `connect-src ${connectSources.join(' ')}`,
    `form-action 'self' ${securityOrigins.appsScript} ${securityOrigins.formSubmit}`,
    "frame-src 'none'",
    "media-src 'self'",
    "worker-src 'none'"
  ].join('; ');
}

function renderHead(definition, prefix, options = {}) {
  const extraScripts = (definition.scripts || [])
    .map((src) => `  <script src="${prefix}${src}" defer></script>`)
    .join('\n');
  const moduleScripts = (definition.moduleScripts || [])
    .map((src) => `  <script type="module" src="${prefix}${src}"></script>`)
    .join('\n');

  return `<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="${escapeAttribute(contentSecurityPolicy(options))}">
  <meta name="referrer" content="strict-origin-when-cross-origin">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="${definition.description}">
  <meta name="theme-color" content="#171918">
  <title>${definition.title}</title>
  <link rel="preload" href="${prefix}assets/fonts/archivo-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${prefix}assets/css/style.css?v=${options.styleVersion}">
  <link rel="icon" href="${prefix}assets/images/EMDP_Lab_logo.svg" type="image/svg+xml">
${extraScripts ? `${extraScripts}\n` : ''}${moduleScripts ? `${moduleScripts}\n` : ''}  <script src="${prefix}assets/js/scripts.js" defer></script>
</head>`;
}

function renderHeader(definition, prefix) {
  const links = navItems
    .map(([key, href, label]) => {
      const cta = key === 'apply' ? ' nav-link-cta' : '';
      const current = key === definition.page ? ' aria-current="page"' : '';
      return `        <a class="nav-link${cta}" data-nav="${key}" href="${prefix}${href}"${current}><span class="nav-window"><span class="nav-type">${label}</span></span></a>`;
    })
    .join('\n');

  return `<header class="site-header">
    <div class="container nav-wrap">
      <a class="brand" href="${prefix}index.html" aria-label="EMDP Lab Home">
        <img class="brand-logo" src="${prefix}assets/images/EMDP_Lab_logo.svg" alt="EMDP Lab logo" width="64" height="64">
        <span>
          <span class="brand-wordmark">${definition.page === 'home' ? 'DGIST' : 'EMDP LAB'}</span>
          <span class="brand-meta">${definition.page === 'home' ? 'Energy Science and Engineering' : 'Energy Materials Design &amp; Processing Lab'}</span>
        </span>
      </a>
      <nav id="siteNav" class="site-nav" aria-label="Primary">
${links}
      </nav>
      <button id="menuToggle" class="menu-toggle" type="button" aria-expanded="false" aria-controls="siteNav">Menu</button>
    </div>
  </header>`;
}

function renderFooter(prefix, options = {}) {
  return `<footer class="site-footer">
    <div class="container footer-inner">
      <div>
        <img class="footer-logo" src="${prefix}assets/images/dgist-logo.svg" alt="DGIST logo" width="116" height="36" loading="lazy">
        <p class="footer-meta">Energy Materials Design and Processing Lab, Department of Energy Science and Engineering</p>
      </div>
      <nav class="footer-links" aria-label="Explore EMDP Lab">
        <a href="${prefix}research.html">Research</a>
        <a href="${prefix}projects.html">Publications</a>
        <a href="${prefix}team.html">Team</a>
        <a href="${prefix}news.html">Lab life</a>
        <a href="${prefix}apply.html">Apply</a>
        <a href="mailto:hodh123@dgist.ac.kr">Contact</a>
      </nav>
      ${options.googleAnalytics ? '<p class="analytics-notice">This site uses Google Analytics and cookies to understand visits and site usage. <a href="https://policies.google.com/privacy">Privacy information</a></p>' : ''}
      ${options.cloudflareWebAnalytics ? '<p class="analytics-notice">This site uses Cloudflare Web Analytics for aggregate visitor and performance statistics. <a href="https://www.cloudflare.com/privacypolicy/">Privacy information</a></p>' : ''}
      <p>&copy; ${new Date().getUTCFullYear()} Energy Materials Design and Processing Lab, DGIST</p>
    </div>
  </footer>`;
}

function renderBodyAttributes(definition) {
  return [
    definition.bodyId ? `id="${definition.bodyId}"` : '',
    `data-page="${definition.page}"`,
    definition.studySection ? `data-study-section="${definition.studySection}"` : '',
    definition.bodyClass ? `class="${definition.bodyClass}"` : ''
  ]
    .filter(Boolean)
    .join(' ');
}

function decodeHtmlText(value) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&copy;/g, '©')
    .replace(/&nbsp;/g, '\u00a0');
}

function escapeHtmlText(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttribute(value) {
  return escapeHtmlText(value).replace(/"/g, '&quot;');
}

function translatedValue(value, catalog) {
  return catalog[decodeHtmlText(value)] || '';
}

export function translateHtml(html, catalog) {
  const excluded = new Set(['script', 'style', 'code']);
  const stack = [];

  return html.split(/(<[^>]+>)/g).map((part) => {
    if (!part) return part;
    if (part.startsWith('<')) {
      const closing = part.match(/^<\s*\/\s*([a-z0-9-]+)/i);
      if (closing) {
        if (excluded.has(closing[1].toLowerCase())) stack.pop();
        return part;
      }

      const opening = part.match(/^<\s*([a-z0-9-]+)/i);
      const tagName = opening?.[1]?.toLowerCase();
      const translatedTag = part.replace(/\b(alt|aria-label|placeholder|title|content)="([^"]*)"/g, (match, name, value) => {
        const translated = translatedValue(value, catalog);
        return translated ? `${name}="${escapeAttribute(translated)}"` : match;
      });
      if (tagName && excluded.has(tagName) && !/\/\s*>$/.test(part)) stack.push(tagName);
      return translatedTag;
    }

    if (stack.length) return part;
    const leading = part.match(/^\s*/)?.[0] || '';
    const trailing = part.match(/\s*$/)?.[0] || '';
    const value = part.trim();
    if (!value) return part;
    const translated = translatedValue(value, catalog);
    return translated ? `${leading}${escapeHtmlText(translated)}${trailing}` : part;
  }).join('');
}

function renderDocument(definition, main, catalog, options = {}) {
  const prefix = prefixFor(definition.route);
  const korean = definition.route === 'apply.html';
  const document = `<!DOCTYPE html>
<html lang="${korean ? 'ko' : 'en'}">
${renderHead(definition, prefix, options)}
<body ${renderBodyAttributes(definition)}>
  <a class="skip-link" href="#main-content">Skip to main content</a>
  ${renderHeader(definition, prefix)}

  ${main}

  ${renderFooter(prefix, options)}
  ${(options.analyticsMarkup || '').replace('src="/assets/', `src="${prefix}assets/`)}
</body>
</html>
`;
  return (korean ? translateHtml(document, catalog) : document).replace(/^[ \t]+$/gm, '');
}

function renderPublicationsRedirect(options = {}) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="${escapeAttribute(contentSecurityPolicy(options))}">
  <meta name="referrer" content="strict-origin-when-cross-origin">
  <meta http-equiv="refresh" content="0; url=projects.html">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="robots" content="noindex">
  <link rel="canonical" href="projects.html">
  <link rel="icon" href="assets/images/EMDP_Lab_logo.svg" type="image/svg+xml">
  <title>Redirecting to Output | EMDP Lab</title>
</head>
<body>
  <p>Redirecting to <a href="projects.html">EMDP Lab output</a>...</p>
</body>
</html>
`;
}

export async function renderSite(options = {}) {
  const rendered = new Map();
  const [publications, team, instruments, translations, analytics, css] = await Promise.all([
    readFile(path.join(rootDir, 'data/publications-data.json'), 'utf8').then(JSON.parse),
    readFile(path.join(rootDir, 'data/team-data.json'), 'utf8').then(JSON.parse),
    readFile(path.join(rootDir, 'data/instruments-data.json'), 'utf8').then(JSON.parse),
    readFile(path.join(rootDir, 'data/i18n-ko.json'), 'utf8').then(JSON.parse),
    readFile(path.join(rootDir, 'data/analytics.json'), 'utf8').then(JSON.parse),
    renderStyles()
  ]);

  const pageOptions = {
    ...options,
    ...analyticsOptions(options.analytics || analytics),
    styleVersion: createHash('sha256').update(css).digest('hex').slice(0, 12)
  };

  for (const definition of pageDefinitions) {
    const mainSource = await readFile(path.join(sourceDir, definition.route), 'utf8');
    const main = injectContent(extractMain(mainSource, definition.route), { publications, team, instruments });
    const catalog = definition.route === 'apply.html'
      ? { ...translations.common, ...(translations.pages[definition.route] || {}) }
      : {};
    rendered.set(definition.route, renderDocument(definition, main, catalog, pageOptions));
  }

  rendered.set('publications.html', renderPublicationsRedirect());
  return rendered;
}

export async function renderStyles() {
  const sources = await Promise.all(styleSources.map((file) => readFile(path.join(styleDir, file), 'utf8')));
  return `${sources.map((source) => source.trimEnd()).join('\n')}\n`;
}

export async function extractPageSources() {
  for (const definition of pageDefinitions) {
    const current = await readFile(path.join(rootDir, definition.route), 'utf8');
    const destination = path.join(sourceDir, definition.route);
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, `${extractMain(current, definition.route)}\n`);
  }
}

export async function writeSite(options = {}) {
  const pages = await renderSite(options);
  for (const [route, html] of pages) {
    const destination = path.join(rootDir, route);
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, html);
  }
  await writeFile(path.join(rootDir, 'assets/css/style.css'), await renderStyles());
  return pages;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--extract-sources')) {
    await extractPageSources();
    console.log(`Extracted ${pageDefinitions.length} page sources.`);
  } else {
    const pages = await writeSite();
    console.log(`Built ${pages.size} public routes.`);
  }
}
