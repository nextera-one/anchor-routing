const siteStyleHash=createHash('sha256').update(await readFile(new URL('./styles.css',import.meta.url))).digest('hex').slice(0,16);
import {seoHead} from './seo.mjs';
import { readFile, writeFile, mkdir, copyFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { Marked } from './vendor/marked/marked.mjs';
import { packSourcePackages } from '../scripts/pack-source.mjs';

export const root = fileURLToPath(new URL('../', import.meta.url));
const here = join(root, 'website');
export const origin = 'https://anchor-routing.openat.nextera.one';
export const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
export const csp = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'";
export async function loadDemo() {
  const output = await build({entryPoints:[join(here,'demo.mjs')],bundle:true,format:'esm',platform:'neutral',target:'es2022',write:false,logLevel:'silent'});
  return import('data:text/javascript;base64,'+Buffer.from(output.outputFiles[0].contents).toString('base64'));
}
export function renderMarkdown(markdown) {
  const parser = new Marked({renderer:{
    heading({depth,tokens}) { const level=Math.min(depth+1,6); return `<h${level}>${this.parser.parseInline(tokens)}</h${level}>\n`; },
    html({text}) { return escape(text); },
    image({text}) { return escape(text); },
    link({href,tokens}) {
      const label=this.parser.parseInline(tokens);
      if (!href || /^\s*(?:javascript|data|vbscript|file):/i.test(href) || href.startsWith('//')) return label;
      if (!/^(?:https?:\/\/|\/?[A-Za-z0-9_.#-])/.test(href)) return label;
      return `<a href="${escape(href)}">${label}</a>`;
    },
  }});
  return parser.parse(markdown);
}
const jsonBlock = value => `<pre><code>${escape(JSON.stringify(value,null,2))}</code></pre>`;
const link = (href,label) => `<a href="${escape(href)}">${escape(label)}</a>`;

function documentPage(title, description, body, record, path='/', scripts=false) {
  return `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)} · Anchor Routing</title><meta name="description" content="${escape(description)}">
<meta http-equiv="Content-Security-Policy" content="${escape(csp)}"><meta name="referrer" content="no-referrer">
${path==='/404.html'?'':`<link rel="canonical" href="${origin}${escape(path)}">`}<link rel="icon" type="image/svg+xml" href="/assets/mark.svg">
<link rel="stylesheet" href="/assets/styles.css?v=${siteStyleHash}"><link data-openat-static-style rel="stylesheet" href="/assets/openat-static.css?v=00c5431f10f8"><link rel="https://opp.openat.nextera.one/relations/project/" type="application/json" href="/opp.json">
${scripts?'<script type="module" src="/assets/playground.js"></script>':''}${seoHead({siteName:'Anchor Routing',title:title+' · Anchor Routing',description,url:origin+path})}</head><body>${scripts?'<div class="openat-js-note" data-openat-js-notice role="note"><span aria-hidden="true">⚠️</span><span>This page contains JavaScript.</span></div>':''}
<a class="skip" href="#main">Skip to content</a><header class="site-header"><nav class="nav" aria-label="Main navigation">
<a class="brand" href="/"><span class="brand-mark" aria-hidden="true">/~</span>Anchor Routing</a><div class="nav-links">
${[['/spec/','Specification'],['/playground/','Playground'],['/packages/','Packages'],['/history/','History']].map(([url,text])=>`<a href="${url}"${path===url?' aria-current="page"':''}>${text}</a>`).join('')}
<a href="https://github.com/nextera-one/anchor-routing">Source ↗</a></div></nav></header>
<div class="wrap openat-appearance"><!-- openat-reading:tools -->
<div class="openat-reading-tools" role="group" aria-label="Page appearance">
  <label><input type="checkbox" id="openat-dark" autocomplete="off"> Dark mode</label>
  <label><input type="checkbox" id="openat-reading" autocomplete="off"> Reading mode</label>
</div>
<!-- /openat-reading:tools --></div>
<main id="main" class="wrap">${body}</main><footer><div class="footer-links"><a href="https://openat.nextera.one/">Open@Nextera index</a><a href="/opp.json">Project record (JSON)</a><a href="/license/">License</a><a href="/spec/declaration/">Discovery declaration</a></div>
<p>Maintained by <a href="${escape(record.owner)}">Nextera</a> · Project ${escape(record.state)} · Release maturity ${escape(record.payload.release_status)} · Deployment ${escape(record.payload.deployment_status)}<br>Record updated ${escape(record.updated_at)}. The workspace has independently versioned packages.</p></footer></body></html>\n`;
}
function routePlayground(demo) {
  const snapshot=demo.inspectAnchor(demo.examples[3].input);
  return `<div class="demo-shell"><p class="eyebrow">Local SDK experiment · no navigation</p><form id="route-form">
<label for="anchor-input">Anchor text</label><input id="anchor-input" name="anchor" type="text" value="${escape(demo.examples[3].input)}" maxlength="2048" autocomplete="off" spellcheck="false" aria-describedby="anchor-help">
<p id="anchor-help" class="help">Use one of the four examples, or type your own. Parsing and resolution run locally; the input is never fetched or submitted.</p>
<div class="example-buttons">${demo.examples.map((ex,i)=>`<button type="button" data-example="${i}" disabled>${escape(ex.label)}</button>`).join('')}</div>
<div class="form-row"><div><label for="named-policy">Unknown named arguments</label><select id="named-policy"><option value="reject">Reject (default)</option><option value="ignore">Ignore</option><option value="keep">Keep in metadata</option></select></div><button type="submit" disabled>Inspect route</button></div></form>
<noscript><p class="notice">JavaScript is required for interactive inspection. The example outputs below and all documentation remain readable.</p></noscript>
<p id="route-status" class="status" role="status" aria-live="polite" data-valid="true">Resolved against the example registry.</p>
<div class="outputs"><div><h3>Parsed instruction</h3><pre><code id="parsed-output">${escape(JSON.stringify(snapshot.parsed,null,2))}</code></pre></div><div><h3>Serialized anchor</h3><pre><code id="canonical-output">${escape(snapshot.canonical)}</code></pre></div><div><h3>Validation result</h3><pre><code id="validation-output">${escape(JSON.stringify(snapshot.validation,null,2))}</code></pre></div><div><h3>Resolved route record</h3><pre><code id="resolved-output">${escape(JSON.stringify(snapshot.resolved,null,2))}</code></pre></div></div>
<details class="registry"><summary>Inspect the fixed example registry</summary>${jsonBlock(demo.registry)}</details>
<p class="help">This bundle uses current repository core sources, including unpublished correctness fixes beyond npm core 0.2.0. It is not a new npm release. Result paths are examples; route records do not execute requests or grant authorization.</p></div>`;
}
function declarationPlayground(demo) {
  const snapshot=demo.inspectDeclaration(demo.sampleDeclarationText);
  return `<section class="section declaration" id="declaration-playground"><h2>Parse an <code>anchor-routing.txt</code> declaration</h2><p class="section-intro">Core 0.2 introduced declaration parsing and serialization. The current parser is deliberately tolerant: unknown fields are ignored and missing fields can receive defaults. Its output is not a conformance or security verdict.</p>
<form id="declaration-form"><label for="declaration-input">Declaration text</label><textarea id="declaration-input" rows="14" maxlength="12000" spellcheck="false">${escape(demo.sampleDeclarationText)}</textarea><p><button type="submit" disabled>Parse declaration</button></p></form><p id="declaration-status" role="status" aria-live="polite" class="help">A static result for the supplied example is shown below.</p>
<div class="outputs"><div><h3>Parsed JSON</h3><pre><code id="declaration-json-output">${escape(snapshot.json)}</code></pre></div><div><h3>Serialized text</h3><pre><code id="declaration-text-output">${escape(snapshot.text)}</code></pre></div></div></section>`;
}

export async function buildPresence(destination=join(root,'dist/presence')) {
  const out=resolve(destination);
  const [record,demo] = await Promise.all([readFile(join(here,'opp.json'),'utf8').then(JSON.parse),loadDemo()]);
  const manifests=await Promise.all(['core','vue','react','framework7','svelte'].map(async name=>({area:name,...JSON.parse(await readFile(join(root,name,'package.json'),'utf8'))})));
  const sourcePackages=join(root,'dist/source-packages');
  const packageManifest=await packSourcePackages({outputDir:sourcePackages});
  const downloadsPath='/packages/downloads/';
  for (const pkg of packageManifest.packages) {
    if (!/^[A-Za-z0-9_.-]+\.tgz$/.test(pkg.filename)) throw new Error('Invalid source package filename');
    const declared=manifests.find(item=>item.name===pkg.name);
    if (!declared || pkg.version!==declared.version || pkg.status!=='unreleased') throw new Error('Source download differs from current unreleased package');
    const bytes=await readFile(join(sourcePackages,pkg.filename));
    if(bytes.length!==pkg.bytes || createHash('sha256').update(bytes).digest('hex')!==pkg.sha256) throw new Error('Source download checksum mismatch');
  }
  if (packageManifest.packages.length!==manifests.length || new Set(packageManifest.packages.map(pkg=>pkg.name)).size!==manifests.length) throw new Error('Incomplete source package downloads');
  const coreDownload=packageManifest.packages.find(pkg=>pkg.name===manifests[0].name);
  const reactDownload=packageManifest.packages.find(pkg=>pkg.name===manifests.find(item=>item.area==='react').name);
  const roles={core:'Parser, validation, registry resolver, builders, discovery declarations',vue:'Vue Router and Quasar adapter',react:'React Router adapter',framework7:'Framework7 adapter',svelte:'Svelte / SvelteKit-style navigation adapter'};
  const packageTable=`<div class="table-wrap"><table><caption class="visually-hidden">Independently versioned packages</caption><thead><tr><th scope="col">Package</th><th scope="col">Published npm</th><th scope="col">Current source</th><th scope="col">Purpose</th></tr></thead><tbody>${manifests.map(pkg=>`<tr><td>${link('https://www.npmjs.com/package/'+pkg.name,pkg.name)}</td><td>${pkg.area==='core'?'0.2.0':'0.1.0'}</td><td>${escape(pkg.version)}<br><small>Unreleased patch</small></td><td>${escape(roles[pkg.area])}</td></tr>`).join('')}</tbody></table></div>`;
  const intro=`<section class="hero"><p class="eyebrow">Optional routing helper · TypeScript</p><h1>Anchor Routing</h1><p class="lead">Turn a symbolic anchor into a route record using your application’s registry.</p><p>Your existing router keeps control of navigation. This helper parses, validates and binds arguments; access policy stays with the application.</p><div class="link-row"><a href="/spec/">Grammar and APIs</a><a href="#playground">Try a route</a><a href="/packages/">Packages and adapters</a></div><p class="notice">The playground uses the unreleased core patch. Published versions and source downloads remain separate.</p></section>`;
  const cases=`<section class="section" id="cases"><h2>Four forms, one registry</h2><p class="section-intro">Choose a form for what the route expresses. Ordinary resource URLs can stay ordinary URLs.</p><div class="case-grid">${[
    ['page','Page case','/settings~security','A section within a named page. The registry resolves the page and section together.'],
    ['param','Param case','/~profile;42','A symbolic key with positional arguments. The example binds 42 to a query parameter.'],
    ['dot','Dot case','/~billing.invoice.list','A namespaced symbolic destination. Dot-separated key tokens stay distinct from argument values.'],
    ['intent','Intent case','/~search;q.routing;page.2','Named values make bindings explicit. Unknown argument behavior is an application choice.'],
  ].map(([kind,label,input,text])=>`<article class="case ${kind}-case"><span class="case-label">${label}</span><h3><code>${escape(input)}</code></h3><p>${text}</p></article>`).join('')}</div></section>`;
  const how=`<section class="section" id="how"><h2>From anchor text to a route record</h2><ol class="steps"><li><strong>Parse</strong><p>Normalize the input and identify a page, positional, dot, or named-argument instruction.</p></li><li><strong>Validate</strong><p>Check registered destinations, required arguments, argument limits and unknown named values.</p></li><li><strong>Resolve</strong><p>Bind params, query values and a hash. Pass the result to your framework’s router after your application’s checks.</p></li></ol><p class="notice">A route registry is not an authorization policy. Permission metadata does not enforce permissions. Validate access independently, and keep sensitive route mappings private.</p></section>`;
  const api=`<section class="section" id="api"><h2>Use the core APIs</h2><p class="section-intro">The parser can throw an <code>AnchorRouteError</code>. The validator and resolver return structured diagnostics. Builders handle escaping; do not concatenate untrusted arguments into route strings.</p><pre><code>import { buildIntentAnchor, parseAnchor, validateAnchor, resolveAnchor }
  from '@nextera.one/anchor-routing-core';

const anchor = buildIntentAnchor('search', { q: 'route.registry', page: '2' });
// /~search;q.route%2Eregistry;page.2

const instruction = parseAnchor(anchor);
const check = validateAnchor(instruction, registry);
const result = resolveAnchor(instruction, registry);
// This example registry binds q and page into query values.
// Inspect result.success before handing it to a router.</code></pre><p>Reserved dots, tildes and semicolons inside values must be percent-escaped. Serialization preserves named-argument insertion order; it does not promise alphabetic canonical ordering. A resolved <code>path</code> is not automatic interpolation of <code>:params</code>; adapters may need an explicit mapping.</p><div class="link-row"><a href="/spec/">API and grammar notes</a><a href="/spec/declaration/">Discovery declaration draft</a><a href="/packages/">Adapters and versions</a></div></section>`;
  const faq=`<section class="section" id="faq"><h2>Questions about the boundary</h2>${[
    ['Does it replace Vue Router, React Router, or Framework7?', 'No. Anchor Routing adds symbolic parsing and resolution. Native routers continue to own browser history and navigation. Adapter bindings must match the installed framework and package versions.'],
    ['Can a symbolic route identify a user or authorize an action?', 'A registry can bind values to a destination, but the result is navigation metadata. Keep authorization and ordinary resource identifiers in the application and its API contracts.'],
    ['Is the discovery declaration a route registry?', 'No. The draft declaration describes supported grammar and discovery locations. It should not disclose private route mappings, permission rules, or hidden modules.'],
    ['Which version does this site describe?', 'It describes the current repository and its unpublished patch sources, while listing published package versions separately. Core and adapters have their own versions. There is no new umbrella release or release date.'],
    ['Does the playground send my input anywhere?', 'No. Parsing, declaration handling and route resolution use a locally bundled SDK with a fixed fictitious registry. No resolver server, analytics, CDN dependency, account or input storage is used by the playground. Appearance controls are local to the current page and use no JavaScript or storage.'],
  ].map(([q,a])=>`<details class="faq-item"><summary>${q}</summary><p>${a}</p></details>`).join('')}</section>`;
  const pages=new Map();
  pages.set('/',documentPage('Symbolic navigation through explicit registries',record.payload.summary,intro
    + `<section class="section" id="cases"><h2>Choose a route form.</h2><p>The parser supports page, positional, dot and named-argument anchors. <a href="/spec/">See all four forms and their bindings →</a></p></section>`
    + `<section class="section" id="how"><h2>Parse. Validate. Resolve.</h2><p>Check a supplied anchor against a known registry, then inspect the route record before handing it to a router. A route registry does not enforce authorization.</p></section>`
    + `<section class="section" id="playground"><h2>Inspect one route.</h2><p>The dedicated playground parses and resolves anchors against a fictitious registry without navigating or sending your input anywhere.</p><p><a href="/playground/">Open the route and declaration playground</a>.</p></section>`
    + `<section class="section" id="api"><h2>Use the same core functions.</h2><pre><code>const instruction = parseAnchor('/~search;q.routing;page.2');
const result = resolveAnchor(instruction, registry);
// Check result.success before using the route record.</code></pre><p>Supply your registry and use builders for escaped argument values. <a href="/spec/">API and grammar</a> · <a href="/playground/">Route and declaration playgrounds</a></p></section>`
    + `<section class="section" id="faq"><h2>Keep it optional.</h2><p>Anchor Routing is a focused helper, not another application router or permission system. Existing adapters remain available; broader routing-platform expansion is paused.</p><a href="/packages/">Versions and adapters</a> · <a href="/spec/declaration/">Discovery draft</a></section>`,record,'/'));
  const spec=`<section class="hero"><p class="eyebrow">Technical reference · current source</p><h1>Grammar and API notes</h1><p class="lead">Four route forms, explicit bindings, structured diagnostics.</p></section><div class="prose">${cases}${how}${api}<section class="section"><h2>Normalization and errors</h2><p>The core trims input, can extract the pathname from an absolute URL, removes query and fragment suffixes, and normalizes repeated or trailing slashes. It parses data; it does not fetch the URL.</p><p>Use the SDK’s own builders for literal values. Malformed percent escapes, duplicate named arguments, unknown registry entries and missing required arguments produce diagnostics. The current unpublished patch also rejects inherited object-property lookups; do not assume earlier npm artifacts contain that fix.</p><p>For targets with <code>namedBind</code>, unknown named arguments default to rejection. The <code>ignore</code> and <code>keep</code> policies change how extra names are treated; they do not grant access. The demo limits positional arguments to eight.</p></section><section class="section"><h2>Discovery is a separate draft</h2><p><a href="/spec/declaration/">Declaration draft version 1</a> defines <code>/.well-known/anchor-routing.json</code>, its text counterpart, and optional <code>/ar.txt</code>. Core 0.2 added helpers for these declarations.</p><p>The current SDK parser is tolerant. A parsed declaration does not establish conformance, endpoint availability or trust.</p></section></div>`;
  pages.set('/spec/',documentPage('Grammar and API notes','Route grammar, bindings and diagnostics from the current Anchor Routing SDK.',spec,record,'/spec/'));
  pages.set('/playground/',documentPage('SDK playground','Inspect symbolic route and discovery text with the actual bundled Anchor Routing core.',`<section class="hero"><p class="eyebrow">Non-normative local tool</p><h1>SDK playground</h1><p class="lead">Inspect parsing, serialization, validation and registry resolution.</p></section>${routePlayground(demo)}${declarationPlayground(demo)}`,record,'/playground/',true));
  const sourceSpec=await readFile(join(root,'AR_TXT_SPEC.md'),'utf8');
  pages.set('/spec/declaration/',documentPage('Routing capability declaration draft','The repository draft for anchor-routing.txt and anchor-routing.json discovery.',`<section class="hero"><p class="eyebrow">Repository specification · draft version 1</p><h1>Routing capability declaration</h1><p class="notice">This page renders the checked-out draft. It is distinct from the SDK package version. The local playground is not a remote resolver or a declaration conformance service.</p><div class="link-row"><a href="/AR_TXT_SPEC.md">Markdown source</a><a href="/playground/#declaration-playground">Declaration parser</a></div></section><article class="prose">${renderMarkdown(sourceSpec)}</article>`,record,'/spec/declaration/'));
  let commit='unavailable',dirty=null;
  try {commit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();dirty=Boolean(execFileSync('git',['status','--porcelain'],{cwd:root,encoding:'utf8'}).trim());}catch{}
  const downloadSection=`<section class="section prose" id="source-downloads"><h2>Unreleased source patches</h2><p>These package archives include the current source correctness fixes, built JavaScript, TypeScript declarations and Apache-2.0 license. They are available here for review and integration before an npm release.</p><ul>${packageManifest.packages.map(pkg=>`<li>${link(downloadsPath+pkg.filename,pkg.name+' '+pkg.version+' (.tgz)')} <small>· ${new Intl.NumberFormat('en').format(pkg.bytes)} bytes</small></li>`).join('')}</ul><div class="link-row">${link(downloadsPath+'SHA256SUMS','SHA-256 checksums')}${link(downloadsPath+'manifest.json','Package manifest (JSON)')}</div><h3>Try the core and React source patches together</h3><p>Install both archives in the same command so the adapter uses the matching core patch. Install your framework’s peer dependencies separately. For another adapter, substitute its archive URL from the list above.</p><pre><code>${escape('npm install '+origin+downloadsPath+coreDownload.filename+' '+origin+downloadsPath+reactDownload.filename)}</code></pre><p>To check downloaded files locally, save <code>SHA256SUMS</code> beside the five archives and run:</p><pre><code>sha256sum --check SHA256SUMS</code></pre></section>`;
  pages.set('/packages/',documentPage('Packages and integration','Published package versions and downloadable unreleased Anchor Routing source patches.',`<section class="hero"><p class="eyebrow">Independent package versions</p><h1>Packages and adapters</h1><p class="lead">Use the published npm versions or inspect the unreleased source patches used by this playground.</p><p class="notice">The source patches contain correctness fixes beyond the earlier npm core 0.2.0. Core and adapters have independent versions.</p></section>${packageTable}${downloadSection}<section class="section prose"><h2>Integration checks</h2><p>Use the core for parsing, builders, validation and resolution. Vue, React, Framework7 and Svelte integrations have framework-specific navigation contracts. Check their README and peer/dependency requirements instead of treating the package versions as interchangeable.</p><p>Do not assume a path such as <code>/profile/:id</code> will be interpolated by every adapter. The demo uses concrete paths with query bindings. React and Svelte integrations may need an explicit name-to-path function.</p><h2>Source and package references</h2><ul>${manifests.map(pkg=>`<li>${link('https://github.com/nextera-one/anchor-routing/tree/main/'+pkg.area,pkg.name+' source')} · ${link('https://www.npmjs.com/package/'+pkg.name,'Published npm package')}</li>`).join('')}</ul></section>`,record,'/packages/'));
  pages.set('/history/',documentPage('Source and publication history','Repository source status, independently versioned packages, and the draft declaration history.',`<section class="hero"><p class="eyebrow">Source history · not a release announcement</p><h1>Source and publication</h1><p class="lead">There is no unified release version or release date for this workspace.</p></section><section class="section prose"><h2>Current source snapshot</h2><div class="source-meta"><p>Git commit: <code>${escape(commit)}</code></p><p>Build included uncommitted changes: <strong>${dirty===null?'unknown':dirty?'yes':'no'}</strong></p></div><p>The current source includes unreleased correctness fixes and separate core/adapter patch versions. A commit, local package file, or deployed documentation page is not an npm publication.</p><h2>Version boundaries</h2><ul><li>Published core <code>0.2.0</code> added declaration parsing, serialization and discovery helpers.</li><li>Published adapters use <code>0.1.0</code>; verify their declared compatibility before integrating newer core sources.</li><li>The declaration document is <strong>draft version 1</strong>, independently of package semver.</li></ul><p>${link('https://github.com/nextera-one/anchor-routing/commits/main/','Repository commit history')} · ${link('https://github.com/nextera-one/anchor-routing/releases','GitHub release listings')}</p></section>`,record,'/history/'));
  const license=await readFile(join(root,'LICENSE'),'utf8');
  const markedLicense=await readFile(join(here,'vendor/marked/LICENSE'),'utf8');
  pages.set('/license/',documentPage('Software license','Apache-2.0 software licensing and third-party notices for the Anchor Routing presence site.',`<section class="hero"><p class="eyebrow">Software terms</p><h1>License and notices</h1><p class="lead">The software package manifests declare Apache-2.0. The canonical license accompanies the current source patches.</p></section><section class="section prose"><p>This scoped software declaration does not assign a new release number or publication date to the protocol draft. Upstream dependencies retain their own license terms.</p><div class="link-row"><a href="/LICENSE">Apache-2.0 text</a><a href="/licenses/marked.txt">Marked license</a><a href="https://github.com/nextera-one/anchor-routing">Source repository</a></div><h2>Apache License 2.0</h2><pre><code>${escape(license)}</code></pre><h2>Static documentation renderer</h2><p>The build vendors Marked under its upstream MIT license. It does not load Marked or a Markdown service in the browser.</p><pre><code>${escape(markedLicense)}</code></pre></section>`,record,'/license/'));
  await rm(out,{recursive:true,force:true});await mkdir(join(out,'assets'),{recursive:true});
  for (const [path,html] of pages) {const file=join(out,path==='/'?'index.html':path.slice(1)+'index.html');await mkdir(dirname(file),{recursive:true});await writeFile(file,html);}
  const downloads=join(out,downloadsPath);
  await mkdir(downloads,{recursive:true});
  for (const pkg of packageManifest.packages) await copyFile(join(sourcePackages,pkg.filename),join(downloads,pkg.filename));
  await writeFile(join(downloads,'manifest.json'),JSON.stringify(packageManifest,null,2)+'\n');
  await writeFile(join(downloads,'SHA256SUMS'),packageManifest.packages.map(pkg=>pkg.sha256+'  '+pkg.filename+'\n').join(''));
  for(const name of ['openat-reading.css','openat-reading.js','openat-static.css'])await copyFile(join(here,name),join(out,'assets',name));
  await copyFile(join(here,'styles.css'),join(out,'assets/styles.css'));
  await writeFile(join(out,'assets/mark.svg'),'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#151e32"/><path d="M17 47 28 17M32 30c4-8 8 8 15 0" fill="none" stroke="#c4c7ff" stroke-width="5" stroke-linecap="round"/></svg>');
  await build({entryPoints:[join(here,'playground.mjs')],outfile:join(out,'assets/playground.js'),bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true,legalComments:'eof',logLevel:'silent'});
  await copyFile(join(here,'opp.json'),join(out,'opp.json'));
  await copyFile(join(root,'AR_TXT_SPEC.md'),join(out,'AR_TXT_SPEC.md'));
  await copyFile(join(root,'LICENSE'),join(out,'LICENSE'));
  await mkdir(join(out,'licenses'),{recursive:true});await copyFile(join(here,'vendor/marked/LICENSE'),join(out,'licenses/marked.txt'));
  await mkdir(join(out,'.well-known'),{recursive:true});
  await writeFile(join(out,'.well-known/anchor-routing.txt'),demo.sampleDeclarationText);
  await writeFile(join(out,'.well-known/anchor-routing.json'),demo.inspectDeclaration(demo.sampleDeclarationText).json);
  await writeFile(join(out,'ar.txt'),demo.sampleDeclarationText);
  await writeFile(join(out,'robots.txt'),`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
  await writeFile(join(out,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...pages.keys()].map(path=>`  <url><loc>${origin}${path}</loc></url>`).join('\n')}\n</urlset>\n`);
  await writeFile(join(out,'llms.txt'),`# Anchor Routing\n\n${record.payload.summary}\n\nProject active; specification draft; current source patches are unpublished. No unified release version or release date.\n\n- [Project record](${origin}/opp.json)\n- [Grammar and APIs](${origin}/spec/)\n- [Declaration draft](${origin}/spec/declaration/)\n- [Local SDK playground](${origin}/playground/)\n- [Package version boundaries](${origin}/packages/)\n- [Source history](${origin}/history/)\n- [Software licensing](${origin}/license/)\n\nThe playground bundles actual current repository core sources; it does not fetch arbitrary URLs, navigate, authorize actions, or claim that old npm artifacts contain the new correctness fixes.\n`);
  await writeFile(join(out,'404.html'),documentPage('Page not found','This path is not part of the Anchor Routing presence.',`<section class="hero"><h1>Page not found</h1><p>Open the <a href="/">project home</a>, <a href="/spec/">reference</a> or <a href="/playground/">local playground</a>.</p></section>`,record,'/404.html'));
  return {destination:out,pages:[...pages.keys()],commit,dirty,sourcePackages:packageManifest.packages.length};
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) console.log(JSON.stringify(await buildPresence()));
