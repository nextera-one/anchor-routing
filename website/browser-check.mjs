import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {mkdtemp,readFile,rm,stat,writeFile,mkdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {csp} from './build.mjs';
import {createHash} from 'node:crypto';

const root=fileURLToPath(new URL('../',import.meta.url));
const site=resolve(process.argv[2] || join(root,'dist/presence'));
const chromePath=process.env.CHROMIUM_PATH || ['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(existsSync);
if(!chromePath)throw new Error('Set CHROMIUM_PATH to a Chrome/Chromium executable before running browser checks.');
const packagesOnly=process.env.PACKAGES_ONLY==='1';
const mimes={'.tgz':'application/gzip','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json; charset=utf-8','.xml':'application/xml; charset=utf-8','.txt':'text/plain; charset=utf-8','.md':'text/plain; charset=utf-8'};
const server=createServer(async(req,res)=>{
  try {
    const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    let file=resolve(site,'.'+pathname);
    if(file!==site&&!file.startsWith(site+sep)){res.writeHead(403).end();return;}
    if((await stat(file)).isDirectory())file=join(file,'index.html');
    const content=await readFile(file);
    res.writeHead(200,{'Content-Type':mimes[extname(file)] || 'text/plain; charset=utf-8','Content-Security-Policy':csp,'X-Content-Type-Options':'nosniff'});
    res.end(content);
  }catch{res.writeHead(404,{'Content-Type':'text/plain'}).end('Not found');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}`;
const profile=await mkdtemp(join(tmpdir(),'anchor-chrome-'));
const chrome=spawn(chromePath,['--headless=new','--no-sandbox','--disable-gpu','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
let ws;
const summary={routes:[],checks:[],runtimeExceptions:[],externalRequests:[]};
try {
  let port;
  for(let i=0;i<100;i++){try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);break;}catch{await new Promise(r=>setTimeout(r,50));}}
  assert.ok(port,'Chrome debugger became available');
  const tabs=await(await fetch(`http://127.0.0.1:${port}/json`)).json();
  ws=new WebSocket(tabs.find(tab=>tab.type==='page').webSocketDebuggerUrl);
  await new Promise(r=>ws.addEventListener('open',r,{once:true}));
  let id=0;const pending=new Map();
  ws.addEventListener('message',event=>{
    const m=JSON.parse(event.data);
    if(m.id){const p=pending.get(m.id);pending.delete(m.id);if(p){m.error?p.reject(m.error):p.resolve(m.result);}}
    if(m.method==='Runtime.exceptionThrown')summary.runtimeExceptions.push(m.params.exceptionDetails.text);
    if(m.method==='Network.requestWillBeSent'&&/^https?:/.test(m.params.request.url)&&!m.params.request.url.startsWith(base+'/'))summary.externalRequests.push(m.params.request.url);
  });
  const call=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
  const evaluate=async expression=>{
    const value=await call('Runtime.evaluate',{expression,returnByValue:true});
    if(value.exceptionDetails)throw new Error('Browser evaluation failed: '+value.exceptionDetails.text);
    return value.result.value;
  };
  await call('Page.enable');await call('Runtime.enable');await call('Network.enable');
  async function navigate(path,interactive=false){
    await call('Page.navigate',{url:base+path});
    for(let i=0;i<100;i++){
      const ready=await evaluate(`location.pathname===${JSON.stringify(path)} && document.readyState==='complete' ${interactive?"&& document.documentElement.dataset.playground==='ready'":''}`);
      if(ready)return;
      await new Promise(r=>setTimeout(r,50));
    }
    throw new Error('Page did not become ready: '+path);
  }
  async function screenshot(name){
    if(!process.env.SCREENSHOT_DIR)return;
    await mkdir(process.env.SCREENSHOT_DIR,{recursive:true});
    const result=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    await writeFile(join(process.env.SCREENSHOT_DIR,name),Buffer.from(result.data,'base64'));
  }
  if(!packagesOnly){
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1050,deviceScaleFactor:1,mobile:false});
  await navigate('/',true);await screenshot('site-desktop.png');
  assert.equal(await evaluate('JSON.parse(document.getElementById("resolved-output").textContent).success'),true);
  summary.checks.push('Real bundled SDK initializes with resolved static example');
  await navigate('/playground/',true);
  for(const [input,mode] of [['/settings~security','page'],['/~profile;42','param'],['/~billing.invoice.list','dot'],['/~search;q.routing;page.2','intent']]){
    const output=await evaluate(`(()=>{document.getElementById('anchor-input').value=${JSON.stringify(input)};document.getElementById('route-form').requestSubmit();return JSON.parse(document.getElementById('resolved-output').textContent)})()`);
    assert.equal(output.success,true,input);assert.equal(output.mode,mode);
  }
  const unknown=await evaluate(`(()=>{document.getElementById('anchor-input').value='/~toString';document.getElementById('route-form').requestSubmit();return JSON.parse(document.getElementById('resolved-output').textContent)})()`);
  assert.equal(unknown.success,false);summary.checks.push('Four grammar forms and inherited-key rejection use actual SDK');
  const payload='<img src=x onerror=__anchorInjected=1>';
  const injected=await evaluate(`(()=>{document.getElementById('anchor-input').value=${JSON.stringify('/~search;q.'+encodeURIComponent(payload))};document.getElementById('route-form').requestSubmit();return {value:JSON.parse(document.getElementById('resolved-output').textContent).query.q,inserted:!!document.querySelector('#parsed-output img,#resolved-output img'),executed:typeof globalThis.__anchorInjected!=='undefined'}})()`);
  assert.equal(injected.value,payload);assert.equal(injected.inserted,false);assert.equal(injected.executed,false);
  const invalid=await evaluate(`(()=>{document.getElementById('anchor-input').value='/~profile';document.getElementById('route-form').requestSubmit();return {result:JSON.parse(document.getElementById('resolved-output').textContent),status:document.getElementById('route-status').textContent}})()`);
  assert.equal(invalid.result.success,false);assert.match(invalid.status,/Not resolved/);
  await evaluate(`document.getElementById('anchor-input').value='https://example.invalid/~search;q.safe';document.getElementById('route-form').requestSubmit()`);
  const declaration=await evaluate(`(()=>{document.getElementById('declaration-input').value=${JSON.stringify('Anchor-Routing: 1\nName: '+payload+'\nCases: page,unknown,intent\n')};document.getElementById('declaration-form').requestSubmit();return {value:JSON.parse(document.getElementById('declaration-json-output').textContent),inserted:!!document.querySelector('#declaration-json-output img,#declaration-text-output img')}})()`);
  assert.deepEqual(declaration.value.cases,['page','intent']);assert.equal(declaration.value.name,payload);assert.equal(declaration.inserted,false);
  summary.checks.push('Route/declaration markup input remains text; absolute input URL is not fetched; missing arguments produce errors');
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  for(const path of ['/','/spec/','/playground/','/spec/declaration/','/packages/','/history/','/license/']){
    await navigate(path,path==='/'||path==='/playground/');
    const layout=await evaluate('({viewport:innerWidth,width:document.documentElement.scrollWidth,h1:document.querySelectorAll("h1").length,main:!!document.querySelector("main")})');
    assert.ok(layout.width<=layout.viewport,`${path} overflows: ${JSON.stringify(layout)}`);assert.equal(layout.h1,1);assert.equal(layout.main,true);
    summary.routes.push(path);
  }
  await navigate('/',true);await screenshot('site-mobile-390.png');
  await call('Emulation.setScriptExecutionDisabled',{value:true});
  await navigate('/');
  const noJS=await evaluate(`({facts:document.querySelector('h1').textContent,fragments:['cases','playground','how','api','faq'].every(id=>!!document.getElementById(id)),output:document.getElementById('resolved-output').textContent.includes('"success": true'),disabled:document.querySelector('#route-form button').disabled})`);
  assert.equal(noJS.facts,'Anchor Routing');assert.equal(noJS.fragments,true);assert.equal(noJS.output,true);assert.equal(noJS.disabled,true);
  await navigate('/spec/declaration/');assert.ok((await evaluate('document.querySelector("main").textContent')).includes('Registry-Visibility'));
  summary.checks.push('All seven routes fit390px; home examples and declaration draft remain readable without JavaScript');
  }
  await call('Emulation.setScriptExecutionDisabled',{value:true});
  for(const width of [1440,390]){
    await call('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:width===390});
    await navigate('/packages/');
    const layout=await evaluate(`({viewport:innerWidth,width:document.documentElement.scrollWidth,links:[...document.querySelectorAll('#source-downloads a')].map(a=>a.getAttribute('href')),install:document.querySelector('#source-downloads pre').textContent})`);
    assert.ok(layout.width<=layout.viewport,'Packages downloads overflow at '+width);
    assert.equal(layout.links.filter(href=>href.endsWith('.tgz')).length,5);
    assert.match(layout.install,/npm install https:\/\/anchor-routing\.openat\.nextera\.one\/packages\/downloads\/\S+core-0\.2\.1\.tgz https:\/\/anchor-routing\.openat\.nextera\.one\/packages\/downloads\/\S+react-0\.1\.1\.tgz/);
    await screenshot('packages-'+width+'.png');
    await evaluate("document.getElementById('source-downloads').scrollIntoView()");
    await screenshot('packages-downloads-'+width+'.png');
  }
  const manifestResponse=await fetch(base+'/packages/downloads/manifest.json');
  assert.match(manifestResponse.headers.get('content-type'),/^application\/json/);
  const manifest=await manifestResponse.json();assert.equal(manifest.packages.length,5);
  const sums=await(await fetch(base+'/packages/downloads/SHA256SUMS')).text();
  for(const pkg of manifest.packages){
    const response=await fetch(base+'/packages/downloads/'+pkg.filename);
    assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/^application\/gzip/);
    const bytes=Buffer.from(await response.arrayBuffer());
    assert.equal(bytes.length,pkg.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),pkg.sha256);
    assert.ok(sums.includes(pkg.sha256+'  '+pkg.filename+'\n'));
  }
  summary.routes.push('/packages/');
  summary.checks.push('Packages fits desktop/390px without JavaScript; five archive downloads match SHA-256 manifest and core+adapter installation URLs');
  for(const path of ['/opp.json','/.well-known/anchor-routing.json']){
    const response=await fetch(base+path);assert.match(response.headers.get('content-type'),/^application\/json/);await response.json();
  }
  assert.deepEqual(summary.runtimeExceptions,[]);assert.deepEqual(summary.externalRequests,[]);
  summary.checks.push('JSON resources have correct MIME; no browser runtime exceptions or external requests');
  if(process.env.SCREENSHOT_DIR)await writeFile(join(process.env.SCREENSHOT_DIR,packagesOnly?'packages-browser-check.json':'browser-check.json'),JSON.stringify(summary,null,2)+'\n');
  console.log(JSON.stringify(summary,null,2));
}finally{
  ws?.close();chrome.kill();server.close();await new Promise(r=>setTimeout(r,200));await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100});
}
