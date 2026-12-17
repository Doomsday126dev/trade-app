'use strict';
// Replay the reviewed December delta. No network, guesses, automatic expansion
// from species or rewriting previous registrations. Historical source holds
// remain a snapshot; supplemental decisions override only their exact lanes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {additions}=require('./reviewed-additions.cjs');
const {reviewedFiles} = require('../assets/reviewed-files.cjs');
const root = path.resolve(__dirname, '../..');
const source = 'data/background-december-2026-qualifications.json';
const runtime = 'data/background-runtime-catalog.json';
const art = 'data/background-art-manifest.json';
const readLocal = file => fs.readFileSync(path.join(root, file));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const key = (id, catalogId, shiny) => JSON.stringify([id,catalogId,shiny]);
function outputs(read=readLocal) {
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
    const prior = review.raidSupplement;
    const previousDigest = manifest.reviewSupplement.sha256 === prior.sha256;
    if (previousDigest) assert.strictEqual(manifest.reviewSupplement.recordCount,prior.recordCount);
    else assert.strictEqual(manifest.reviewSupplement.sha256,digest(input));
    assert.strictEqual(digest(JSON.stringify(records.slice(0,review.baseRecords + prior.recordCount))),prior.recordsSha256);
    assert.strictEqual(records.length,review.baseRecords + manifest.reviewSupplement.recordCount + (manifest.eventReview?.recordCount??0));
    assert.strictEqual(manifest.assets.length,review.baseAssets + review.assets.length + (manifest.eventReview?.assetCount??0));
  }
  const approved = new Set(base.map(r => key(r.id,r.catalogId,r.shiny)));
  const withdrawn = new Set(JSON.parse(read('data/background-review-holds.json')).withdrawnShiny.map(row => key(...row)));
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
  for (const {id,label,sources,entries,sourceArtGroup} of review.groups) {
    if (sourceArtGroup) {
      assert.strictEqual(sourceArtGroup,'sb-go-fest-2025');
      assert.strictEqual(entries.length,1);
      assert.strictEqual(entries[0].event,2342);
      assert.strictEqual(id,'serebii:ancientsrecovered'+entries[0].slug);
      assert(approved.has(key(id,entries[0].catalogId,false)));
    }
    assert(sources.includes('https://www.dittobase.com/pokemon-go/backgrounds/'+(sourceArtGroup||id)));
    assert(sources.length >= 2);
    const a = artwork.get(id);
    assert(a && (!a.label || a.label === label));
    const {url,sha256} = a;
    for (const {catalogId,shiny,parent,event,slug} of entries) {
      const k = key(id,catalogId,shiny);
      assert(Number.isInteger(event) && typeof shiny === 'boolean');
      assert(!approved.has(k) && !withdrawn.has(k),k);
      const lane = catalogId.split(':')[2];
      if (lane==='costume') {
        const costume = { 'pikachu-nate':'PIKACHU_GOTOUR_2025_B','pikachu-rosa':'PIKACHU_GOTOUR_2025_B_02' };
        assert(Object.hasOwn(costume,slug) && /^sb-go-tour-2025-(black|white)$/.test(id));
        assert.strictEqual(catalogId,'pokemon:25:costume:'+costume[slug]);
      } else assert(['standard','gmax','dynamax'].includes(lane));
      if (parent) {
        assert.strictEqual(parent.split(':')[2],lane);
        const parentKey = key(id,parent,shiny);
        assert(approved.has(parentKey),k);
        if (sourceEvents.has(parentKey)) assert.strictEqual(sourceEvents.get(parentKey),event);
      }
      const category = lane === 'standard' || lane === 'costume' ? 'wishlist' : lane;
      const evidenceTier = parent ? 'reviewed-same-event-evolution' : 'reviewed-exact-event-variant';
      delta.push({id,label,category,catalogId,shiny,url,sha256,evidenceTier});
      approved.add(k);
      sourceEvents.set(k,event);
    }
  }
  assert(review.assets.every(a => delta.some(r => r.url===a.url)));
  const result = [...base,...delta];
  assert.strictEqual(digest(JSON.stringify(result.slice(0,review.baseRecords + review.previousSupplement.recordCount))),review.previousSupplement.recordsSha256);
  assert.strictEqual(digest(JSON.stringify(result.slice(0,review.baseRecords + review.raidSupplement.recordCount))),review.raidSupplement.recordsSha256);
  const reviewSupplement = {path:source,sha256:digest(input),recordCount:delta.length,reviewedAsOf:review.reviewedAsOf};
  const {delta:latest,eventReview,assets:latestAssets}=additions(read,result,withdrawn);
  assets.push(...latestAssets);
  assert.deepStrictEqual(assets.slice(0,manifest.assets.length),manifest.assets,'Existing background artwork changed');
  result.push(...latest);
  // A later approved batch can append new choices but must never silently
  // reorder, replace, or shorten any previously generated part of the list.
  assert.deepStrictEqual(result.slice(0,records.length),records,'Existing background approvals changed');
  const compiled = {...manifest,recordCount:result.length,assetCount:assets.length,assets,reviewSupplement,eventReview};
  return new Map([[runtime,JSON.stringify({...meta,records:result})+'\n'],[art,JSON.stringify(compiled,null,2)+'\n']]);
}
if (require.main===module) {
  const changed=reviewedFiles(root,outputs(),{check:!process.argv.includes('--write')});
  console.log(changed.length?'Updated '+changed.join(', '):'Reviewed background supplement is current.');
}
module.exports={outputs};
