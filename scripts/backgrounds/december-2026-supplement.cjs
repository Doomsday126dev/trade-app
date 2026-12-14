'use strict';
// Replay the reviewed December delta. No network, guesses, automatic expansion
// from species or rewriting previous registrations. Historical source holds
// remain a snapshot; supplemental decisions override only their exact lanes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const root = path.resolve(__dirname, '../..');
const source = 'data/background-december-2026-qualifications.json';
const runtime = 'data/background-runtime-catalog.json';
const art = 'data/background-art-manifest.json';
const read = file => fs.readFileSync(path.join(root, file));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const key = (id, catalogId, shiny) => JSON.stringify([id,catalogId,shiny]);
function outputs() {
  const input = read(source), review = JSON.parse(input);
  const catalogue = JSON.parse(read(runtime)), manifest = JSON.parse(read(art));
  const {records, ...meta} = catalogue;
  const base = records.slice(0,review.baseRecords);
  const assets = manifest.assets.slice(0,review.baseAssets);
  assert.strictEqual(review.coverageComplete,false);
  assert.strictEqual(meta.releaseScope,'verified-subset');
  assert.strictEqual(digest(JSON.stringify(base)),review.baseRecordsSha256);
  assert.strictEqual(digest(JSON.stringify(assets)),review.baseAssetsSha256);
  // This is a bounded replay, never a migration or an in-place rebase.
  const isBase = records.length === review.baseRecords && manifest.assets.length === review.baseAssets;
  if (!isBase) {
    assert.strictEqual(manifest.reviewSupplement?.path,source);
    assert.strictEqual(manifest.reviewSupplement.sha256,digest(input));
    assert.strictEqual(records.length,review.baseRecords + manifest.reviewSupplement.recordCount);
    assert.strictEqual(manifest.assets.length,review.baseAssets + review.assets.length);
  }
  const approved = new Set(base.map(r => key(r.id,r.catalogId,r.shiny)));
  const withdrawn = new Set(require('../../data/background-review-holds.json').withdrawnShiny.map(row => key(...row)));
  const artwork = new Map(base.map(r => [r.id,r]));
  for (const {id,...a} of review.assets) {
    assert(!artwork.has(id) && !assets.some(old => a.sha256 === old.sha256));
    assert.strictEqual(a.sourceUrl,'https://assets.dittobase.com/go/backgrounds/'+id+path.extname(a.url));
    assert.strictEqual(a.url,'assets/backgrounds/'+a.sha256+path.extname(a.url));
    const bytes = read(a.url);
    assert.strictEqual(bytes.length,a.bytes);
    assert.strictEqual(digest(bytes),a.sha256);
    assets.push(a);
    artwork.set(id,a);
  }
  const sourceEvents = new Map();
  const delta = [];
  for (const {id,label,sources,entries} of review.groups) {
    assert(sources.includes('https://www.dittobase.com/pokemon-go/backgrounds/'+id));
    assert(sources.length >= 2);
    const a = artwork.get(id);
    assert(a && (!a.label || a.label === label));
    const {url,sha256} = a;
    for (const {catalogId,shiny,parent,event} of entries) {
      const k = key(id,catalogId,shiny);
      assert(Number.isInteger(event) && typeof shiny === 'boolean');
      assert(!approved.has(k) && !withdrawn.has(k),k);
      const lane = catalogId.split(':')[2];
      assert(['standard','gmax','dynamax'].includes(lane));
      if (parent) {
        assert.strictEqual(parent.split(':')[2],lane);
        const parentKey = key(id,parent,shiny);
        assert(approved.has(parentKey),k);
        if (sourceEvents.has(parentKey)) assert.strictEqual(sourceEvents.get(parentKey),event);
      }
      const category = lane === 'standard' ? 'wishlist' : lane;
      const evidenceTier = parent ? 'reviewed-same-event-evolution' : 'reviewed-exact-event-variant';
      delta.push({id,label,category,catalogId,shiny,url,sha256,evidenceTier});
      approved.add(k);
      sourceEvents.set(k,event);
    }
  }
  assert(review.assets.every(a => delta.some(r => r.url===a.url)));
  const result = [...base,...delta];
  const reviewSupplement = {path:source,sha256:digest(input),recordCount:delta.length,reviewedAsOf:review.reviewedAsOf};
  const compiled = {...manifest,recordCount:result.length,assetCount:assets.length,assets,reviewSupplement};
  return new Map([[runtime,JSON.stringify({...meta,records:result})+'\n'],[art,JSON.stringify(compiled,null,2)+'\n']]);
}
if (require.main===module) {
  const files=outputs(),write=process.argv[2]==='--write';
  for (const [file,bytes] of files) {
    if (write) fs.writeFileSync(path.join(root,file),bytes);
    else assert(read(file).equals(Buffer.from(bytes)),file+' does not match the reviewed supplement');
  }
}
module.exports={outputs};
