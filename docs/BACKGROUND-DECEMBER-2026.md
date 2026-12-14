# Reviewed background additions, 13 December 2026 ET

This is a dated, bounded supplement to the October catalogue plus the fourteen rows already shipped by f3c75429. The previous 3,338 records (1,782 distinct artwork × exact form pairs) and 269 art registrations are immutable prefixes. The 318 additions cover 18 art IDs: 146 new pairs in both lanes plus 26 shiny counterparts. Total: 3,656 records, 1,928 distinct pairs, 274 local art files. No generic expansion to alternate forms or costumes. New art uses only the existing Dittobase background provider, with exact original byte hashes and paths. The manifest's supplement checksum links to the grouped evidence file; the historical review date and holds are preserved as captured rather than silently redated.

[Pokémon Champions Celebration](https://pokemongo.com/news/pokemon-champions-celebration-event-2026) runs December 8–14 local. The five-star rotation starts on the 9th; the 15th does not extend the background. Regieleki, Regidrago, Cobalion, Terrakion and Virizion are present in both lanes. This is not the 2025 Ancients Recovered art and does not add other Regis or Keldeo. The [exact event index](https://www.dittobase.com/pokemon-go/backgrounds/sb-champions-2026) includes six evolved forms as well as fourteen raid catches. Frigibax and its two evolutions retain a separate Community Days choice.

## Evidence and boundaries

See data/background-december-2026-qualifications.json for event eligibility, regional restrictions, sources, exact catalogue IDs, event IDs, shiny evidence and parent IDs. The December 13 ET public Dittobase index snapshot was an audit lead, not a permission list. Across 268 background IDs there were 2,066 distinct background × form slugs. Two artwork-only IDs lacked eligible encounters and one grouped Ancients Recovered ID maps to separate existing artwork. Source dates for Gunma conflict; the exact artwork and Pokémon match, and no first-day claim is made. Shadow, fusion, unsupported/non-tradeable forms, uncertain costume mappings, withdrawn shiny lanes and insufficiently corroborated encounters have not been automatically added. Existing October holds are not a current count. This is not worldwide completeness or an independent relicensing of inherited art.

## Verification

- Run node scripts/backgrounds/december-2026-supplement.cjs to validate the pinned previous prefixes, five local files, approved exact lanes and byte-identical generated outputs. The --write mode is deliberately limited to this prefix or this exact supplement.
- Run node --test tests/background*.test.cjs tests/frontend-reference-completeness.test.cjs.
- Run npx playwright test tests/background-supplement.spec.js with the normal local test server. The test uses synthetic transport and a fresh second browser context; no production account, artwork host, or write is required. Optional APRI_BACKGROUND_EVIDENCE saves viewport captures and primary/fallback URL receipts.
- The image inventory is intentionally five exact new paths, with no change to release versions, workflows, validators, or startup resources.
