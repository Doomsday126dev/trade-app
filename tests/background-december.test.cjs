'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {outputs} = require('../scripts/backgrounds/december-2026-supplement.cjs');
const review = require('../data/background-december-2026-qualifications.json');
const {records} = require('../data/background-runtime-catalog.json');
const pair = r => r.id + '|' + r.catalogId;
const delta = records.slice(review.baseRecords,review.baseRecords+318);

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
  assert.equal(new Set(records.slice(0,3656).map(pair)).size,1928);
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

test('raid cross-check adds only six individual Ancients, two Hero shiny lanes and exact Road to Kalos raids', () => {
  const raid = records.slice(3656,3698);
  assert.equal(raid.length,42);
  assert.equal(new Set(raid.map(pair)).size,25);
  assert.equal(new Set(records.slice(0,3698).map(pair)).size,1945);
  const history = new Set(records.slice(0,3656).map(pair));
  const shinyOnly = raid.filter(r=>history.has(pair(r)));
  assert.equal(shinyOnly.length,8);
  for (const r of shinyOnly) {
    assert.equal(r.shiny,true);
    const species=decodeURIComponent(r.catalogId.split(':').pop()).toLowerCase();
    if (species.startsWith('regi')) assert.equal(r.id,'serebii:ancientsrecovered'+species);
    else {
      assert.ok(['zacian (hero)','zamazenta (hero)'].includes(species));
      assert.equal(r.id,'sb-'+species.split(' ')[0]+'-go-fest-2025');
    }
  }
  const expected = {
    'sb-team-leader-blue':['Articuno','Pikachu (Leaf)','Pikachu (Red)'],
    'sb-team-leader-red':['Moltres','Pikachu (Leaf)','Pikachu (Red)'],
    'sb-team-leader-yellow':['Zapdos','Pikachu (Leaf)','Pikachu (Red)']
  };
  for (const version of ['black','white']) expected['sb-go-tour-2025-'+version]=[
    'Pikachu (Hilbert)','Pikachu (Hilda)','PIKACHU_GOTOUR_2025_B','PIKACHU_GOTOUR_2025_B_02'
  ];
  for (const [id,forms] of Object.entries(expected)) for (const shiny of [false,true]) {
    const names = raid.filter(r=>r.id===id && r.shiny===shiny).map(r=>decodeURIComponent(r.catalogId.split(':').pop()));
    assert.deepEqual(names.sort(),[...forms].sort());
  }
});

test('Mega Night, ticketed Malamar and the global Mega Finale keep separate exact catches', () => {
  const extra=records.slice(3698,3749);
  assert.equal(extra.length,51);
  assert.equal(new Set(records.slice(0,3749).map(pair)).size,1957);
  assert.equal(new Set(records.slice(0,3929).map(pair)).size,2028);
  assert.equal(new Set(records.slice(0,3936).map(pair)).size,2030);
  assert.equal(new Set(records.slice(0,3942).map(pair)).size,2033);
  assert.equal(new Set(records.slice(0,3945).map(pair)).size,2036);
  assert.equal(new Set(records.map(pair)).size,2072);
  const byDex=rows=>rows.map(r=>Number(r.catalogId.split(':')[1])).sort((a,b)=>a-b);
  for (const city of ['los-angeles','tainan']) {
    const local=extra.filter(r=>r.id==='lc-go-tour-2026-'+city);
    assert.ok(local.every(r=>r.category==='wishlist' && r.catalogId.includes(':standard:legacy:')));
    for (const shiny of [false,true]) {
      assert.deepEqual(byDex(local.filter(r=>r.shiny===shiny)),[6,181,334,373,445,687]);
    }
  }
  const global=extra.filter(r=>r.id==='sb-go-tour-2026-mega');
  const previous=new Set(records.slice(0,3698).filter(r=>!r.shiny).map(pair));
  assert.ok(global.every(r=>r.shiny && previous.has(pair(r))));
  assert.deepEqual(byDex(global),[15,26,65,80,94,127,130,142,149,181,208,227,229,302,303,306,308,310,319,323,334,354,362,428,460,531,870]);
});
