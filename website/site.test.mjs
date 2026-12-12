import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {buildPresence,loadDemo,renderMarkdown,origin} from './build.mjs';
const demo=await loadDemo();

test('all four examples execute the real SDK parser, serializer, validator and resolver',()=>{
  for (const [index,example] of demo.examples.entries()) {
    const result=demo.inspectAnchor(example.input);
    assert.equal(result.parsed.mode,['page','param','dot','intent'][index]);
    assert.equal(result.canonical,example.input);
    assert.equal(result.validation.valid,true);
    assert.equal(result.resolved.success,true);
  }
  assert.deepEqual(demo.inspectAnchor('/~profile;42').resolved.query,{id:'42'});
  assert.deepEqual(demo.inspectAnchor('/~search;q.routing;page.2').resolved.query,{q:'routing',page:'2'});
  assert.equal(demo.inspectAnchor('/settings~security').resolved.hash,'#security');
});
test('malformed escapes, missing bindings, unknown entries and inherited keys fail in the actual core',()=>{
  for (const input of ['/~search;q.%ZZ','/~profile','/~toString','/~constructor','/constructor~name','/~search;q.one;q.two']) {
    const result=demo.inspectAnchor(input);
    assert.equal(result.validation.valid,false,input);
    assert.equal(result.resolved.success,false,input);
  }
  assert.equal(demo.inspectAnchor('/~profile').resolved.errorCode,'ANCHOR_RESOLVE_BINDING_MISSING_ARG');
});
test('percent-escaped values round-trip and canonical output does not invent argument ordering',()=>{
  const result=demo.inspectAnchor('/~search;page.2;q.route%2Eregistry');
  assert.equal(result.parsed.namedArgs.q,'route.registry');
  assert.equal(result.canonical,'/~search;page.2;q.route%2Eregistry');
  assert.deepEqual(result.resolved.query,{q:'route.registry',page:'2'});
});
test('unknown named argument behavior follows SDK policy explicitly',()=>{
  const input='/~search;q.routing;extra.value';
  assert.equal(demo.inspectAnchor(input).resolved.success,false);
  assert.equal(demo.inspectAnchor(input,'ignore').resolved.success,true);
  const result=demo.inspectAnchor(input,'keep');
  assert.deepEqual(result.resolved.meta.unknownNamedArgs,{extra:'value'});
});
test('declaration demonstration exposes tolerant parsing without claiming conformance',()=>{
  const parsed=demo.inspectDeclaration('Name: A local demo\nCases: page,unknown,intent\nUnknown-Field: ignored\n');
  assert.deepEqual(parsed.parsed.cases,['page','intent']);
  assert.equal(parsed.parsed.anchorRouting,1);
  assert.equal(parsed.parsed.name,'A local demo');
  assert.equal(parsed.parsed['Unknown-Field'],undefined);
  assert.deepEqual(JSON.parse(parsed.json),parsed.parsed);
  assert.deepEqual(demo.inspectDeclaration(parsed.text).parsed,parsed.parsed);
  assert.deepEqual(demo.inspectDeclaration('').parsed,{anchorRouting:1,cases:[]});
});
test('documentation rendering escapes HTML and rejects executable or tracking markup',()=>{
  const html=renderMarkdown('# Title\n\n<script>globalThis.injected=true</script>\n\n[x](javascript:alert%281%29) ![tracking](https://example.invalid/pixel)\n');
  assert.match(html,/<h2>Title<\/h2>/);
  assert.doesNotMatch(html,/<script|<img|href="javascript:/i);
  assert.match(html,/&lt;script&gt;/);
});
test('built presence has durable fragments, same project metadata, real static docs and no CDN runtime',async t=>{
  const out=await mkdtemp(join(tmpdir(),'anchor-presence-'));t.after(()=>rm(out,{recursive:true,force:true}));
  const result=await buildPresence(out);
  const record=JSON.parse(await readFile(join(out,'opp.json'),'utf8'));
  assert.equal(record.payload.links.home,origin+'/');
  assert.equal(record.payload.license,'Apache-2.0');
  assert.equal(record.payload.license_scope,'software');
  assert.equal(Object.hasOwn(record,'version'),false);
  assert.equal(Object.hasOwn(record,'released'),false);
  const home=await readFile(join(out,'index.html'),'utf8');
  for (const id of ['cases','playground','how','api','faq']) assert.ok(home.includes(`id="${id}"`));
  assert.match(home,/type="application\/json" href="\/opp.json"/);
  assert.match(home,/The playground uses the unreleased core patch/);
  assert.ok(home.includes('href="/playground/"'));assert.doesNotMatch(home,/<form\b|id="resolved-output"|src="\/assets\/playground.js"/);
  assert.doesNotMatch(home,/<script[^>]+src="https?:|<link[^>]+(?:fonts.googleapis|cdn.jsdelivr)/);
  for (const path of result.pages) {
    const text=await readFile(join(out,path==='/'?'index.html':path.slice(1)+'index.html'),'utf8');
    assert.equal(text.includes('<div class="openat-js-note" data-openat-js-notice role="note"><span aria-hidden="true">⚠️</span><span>This page contains JavaScript.</span></div>'),path==='/playground/');
    assert.ok(/<body\b[^>]*>/.test(text));
    if(path==='/playground/')assert.ok(text.slice(text.indexOf('>',text.indexOf('<body'))+1).startsWith('<div class="openat-js-note" data-openat-js-notice role="note"><span aria-hidden="true">⚠️</span><span>This page contains JavaScript.</span></div>'));
    assert.equal((text.match(/<h1(?:\s|>)/g)||[]).length,1,path);
    assert.match(text,/Skip to content/);assert.match(text,/\/assets\/styles.css/);
    for (const match of text.matchAll(/(?:href|src)="(\/[^"#]*)"/g)) {
      const location=new URL(match[1],origin);
      let file=join(out,location.pathname);
      try {if((await stat(file)).isDirectory())file=join(file,'index.html');}catch{}
      assert.ok((await stat(file)).isFile(),`${path} links missing ${location.pathname}`);
    }
  }
  const packages=await readFile(join(out,'packages/index.html'),'utf8');
  assert.match(packages,/0\.2\.0/);assert.match(packages,/0\.1\.0/);assert.match(packages,/Unreleased patch/);
  const downloads=join(out,'packages/downloads');
  const manifest=JSON.parse(await readFile(join(downloads,'manifest.json'),'utf8'));
  assert.equal(manifest.packages.length,5);
  const checksums=await readFile(join(downloads,'SHA256SUMS'),'utf8');
  const install=packages.match(/<pre><code>(npm install [^<]+)<\/code>/)?.[1];
  assert.ok(install,'Source archive installation example');
  for(const pkg of manifest.packages) {
    assert.equal(pkg.status,'unreleased');
    const bytes=await readFile(join(downloads,pkg.filename));
    assert.equal(bytes.length,pkg.bytes);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),pkg.sha256);
    assert.ok(checksums.includes(pkg.sha256+'  '+pkg.filename+'\n'));
    assert.ok(packages.includes('href="/packages/downloads/'+pkg.filename+'"'));
    if(pkg.name.endsWith('-core')||pkg.name.endsWith('-react'))assert.ok(install.includes(origin+'/packages/downloads/'+pkg.filename),'Install core and adapter archives together');
  }
  const json=JSON.parse(await readFile(join(out,'.well-known/anchor-routing.json'),'utf8'));
  assert.equal(json.internalAnchorRouting,false);assert.equal(json.resolverEndpoint,undefined);
  const sitemap=await readFile(join(out,'sitemap.xml'),'utf8');
  for(const path of result.pages)assert.ok(sitemap.includes(`<loc>${origin}${path}</loc>`));
});
