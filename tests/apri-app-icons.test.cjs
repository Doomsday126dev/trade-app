const{test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');const root=path.join(__dirname,'..'),manifest=require('../manifest.json'),inventory=require('../scripts/pages/validate-release.cjs').loadFrontendManifest(root);const expected=[32,96,180,192,512].map(n=>`assets/brand/apri-icon-${n}.png`).concat('assets/brand/apri-icon-512-maskable.png');
test('Apri install icons preserve application identity and every shortcut URL',()=>{assert.equal(manifest.name,'PoGo Trades');assert.equal(manifest.short_name,'PoGo Trades');assert.equal(manifest.start_url,'./');assert.equal(manifest.scope,'./');assert.equal(manifest.display,'standalone');assert.equal(manifest.id,undefined);assert.deepEqual(manifest.shortcuts.map(s=>s.url),['./?action=add','./?action=strings','./?action=browse','./?action=schedule']);assert.deepEqual(manifest.icons.map(i=>[i.sizes,i.purpose]),[['192x192','any'],['512x512','any'],['512x512','maskable']]);for(const s of manifest.shortcuts)assert.equal(s.icons[0].src,'assets/brand/apri-icon-96.png');});
test('all install, Apple touch and favicon raster references are included in the exact frontend artifact and precache',()=>{const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');assert.match(html,/rel="apple-touch-icon" href="assets\/brand\/apri-icon-180.png" sizes="180x180"/);assert.match(html,/rel="icon" href="assets\/brand\/apri-icon-32.png"/);for(const file of expected){assert(inventory.files.includes(file),file);assert(sw.includes("'./"+file+"'"),file);const bytes=fs.readFileSync(path.join(root,file));assert.equal(bytes.subarray(1,4).toString(),'PNG');const size=Number(file.match(/icon-(\d+)/)[1]);assert.equal(bytes.readUInt32BE(16),size);assert.equal(bytes.readUInt32BE(20),size);}assert(!inventory.files.includes('assets/brand/apri-source-256.png'),'source raster is build provenance, not a mandatory download');});
test('legacy installed icon paths contain the same Apri raster bytes and SVG fallback embeds that raster',()=>{for(const n of [96,180,192,512])assert(fs.readFileSync(path.join(root,`assets/tradeloop-icon-${n}.png`)).equals(fs.readFileSync(path.join(root,`assets/brand/apri-icon-${n}.png`))));const svg=fs.readFileSync(path.join(root,'assets/tradeloop-icon.svg'),'utf8');const bytes=Buffer.from(svg.match(/base64,([A-Za-z0-9+/=]+)/)[1],'base64');assert(bytes.equals(fs.readFileSync(path.join(root,'assets/brand/apri-icon-96.png'))));});

test('the initial page keeps the language and public copy icons within the 140 KiB shell budget',()=>{
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const app=fs.readFileSync(path.join(root,'js/app/application.js'),'utf8');
  const ids=text=>[...text.matchAll(/<symbol id="(ui-icon-[a-z-]+)"/g)].map(m=>m[1]);
  const uses=text=>[...text.matchAll(/<use href="#(ui-icon-[a-z-]+)"/g)].map(m=>m[1]);
  const shell=ids(html);
  assert.ok(Buffer.byteLength(html)<=140*1024,'Keep the decoded document within the browser budget');
  assert.deepEqual(shell.sort(),['ui-icon-close','ui-icon-copy','ui-icon-globe']);
  const login=html.slice(html.indexOf('id="login-pg"'),html.indexOf('id="app"'));
  // Anonymous readers use the same Language dialog without application.js.
  const header=html.slice(html.indexOf('id="settings-modal"'),html.indexOf('id="settings-layout"'));
  assert.deepEqual(uses(header),['ui-icon-close']);
  const shared=['js/ui/stringHtml.js','js/ui/stringPanels.js','js/app/publicShareApp.js']
    .map(file=>fs.readFileSync(path.join(root,file),'utf8')).join('\n');
  assert.ok(uses(login).includes('ui-icon-globe'));
  assert.ok(uses(shared).includes('ui-icon-copy'));
  for(const id of uses(login+header+shared))assert.ok(shell.includes(id),id+' must work before the full app loads');

  const all=[...shell,...ids(app)];
  assert.equal(new Set(all).size,all.length,'An SVG reference must have only one definition');
  for(const id of uses(html+shared+app))assert.ok(all.includes(id),id);
  for(const icon of ['list','columns','search','calendar','trash','grip','refresh']){
    assert.ok(ids(app).includes('ui-icon-'+icon),icon);
  }
});
