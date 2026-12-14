'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {outputs} = require('../scripts/backgrounds/december-2026-supplement.cjs');
const review = require('../data/background-december-2026-qualifications.json');
const {records} = require('../data/background-runtime-catalog.json');
const pair = r => r.id + '|' + r.catalogId;
const delta = records.slice(review.baseRecords);

test('December catalogue and artwork replay byte-for-byte on the immutable previous prefix', () => {
  for (const [file, bytes] of outputs()) assert.equal(fs.readFileSync(path.resolve(__dirname,'..',file),'utf8'),bytes);
  assert.equal(review.baseRecords,3338);
  assert.equal(review.baseAssets,269);
  assert.equal(delta.length,318);
  assert.equal(review.assets.length,5);
  assert.equal(new Set(delta.map(pair)).size,172);
  const previous = new Set(records.slice(0,review.baseRecords).map(pair));
  assert.equal(previous.size,1782);
  const additions = delta.filter(r=>previous.has(pair(r)));
  assert.equal(additions.length,26);
  assert.ok(additions.every(r=>r.shiny));
  assert.equal(new Set(records.map(pair)).size,1928);
  assert.equal(new Set(records.map(r=>pair(r)+'|'+r.shiny)).size,records.length);
});

test('Champions Celebration only offers the twenty verified standard identities in both lanes', () => {
  const ids = [26,371,372,373,380,381,445,485,638,639,640,725,726,727,812,894,895,996,997,998];
  const rows = records.filter(r=>r.id==='sb-champions-2026');
  assert.equal(rows.length,40);
  assert.ok(rows.every(r=>r.category==='wishlist' && r.catalogId.includes(':standard:legacy:')));
  for (const shiny of [false,true]) {
    assert.deepEqual(rows.filter(r=>r.shiny===shiny).map(r=>Number(r.catalogId.split(':')[1])).sort((a,b)=>a-b),ids);
    for (const n of [996,997,998]) {
      const family = records.filter(r=>r.shiny===shiny && Number(r.catalogId.split(':')[1])===n &&
        ['sb-champions-2026','sb-community-days-2026'].includes(r.id));
      assert.equal(family.length,2);
      assert.equal(new Set(family.map(r=>r.url)).size,2);
    }
  }
});

test('Gunma Poké Lid rewards Pikachu, with only standard Raichu inherited', () => {
  const rows=records.filter(r=>r.id==='lc-pokelid-gunma');
  for (const shiny of [false,true]) {
    assert.deepEqual(rows.filter(r=>r.shiny===shiny).map(r=>r.catalogId).sort(),
      ['pokemon:25:standard:legacy:Pikachu','pokemon:26:standard:legacy:Raichu']);
  }
});
