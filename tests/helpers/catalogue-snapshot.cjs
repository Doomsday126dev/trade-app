'use strict';
// Independent .194 snapshot. Treat removals and saved ID renames as migrations.
const previousCount=1765;
const previousDigest='80d2349d63e3f6ce52cd02b30561aebb490fae91153be5c8779e38a2bbe931f2';
const additions=Object.freeze({
  'pokemon:68:costume:modern-jacket-2026':'Machamp (Modern Jacket)',
  'pokemon:678:dynamax:legacy:Meowstic%20(Dynamax)':'Meowstic (Dynamax)'
});
const selectableCount=previousCount+Object.keys(additions).length;
module.exports={previousCount,previousDigest,additions,selectableCount};
