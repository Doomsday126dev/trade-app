# Reviewed background additions, 13 December 2026 ET

This is a dated, bounded supplement to the October catalogue plus the fourteen rows already shipped by f3c75429. The previous 3,338 records (1,782 distinct artwork × exact form pairs) and 269 art registrations are immutable prefixes. The first 318 additions cover 18 art IDs: 146 new pairs in both lanes plus 26 shiny counterparts. First-cut total: 3,656 records, 1,928 distinct pairs, 274 local art files. No generic expansion to alternate forms or costumes. New art uses only the existing Dittobase background provider, with exact original byte hashes and paths. The manifest's supplement checksum links to the grouped evidence file; the historical review date and holds are preserved as captured rather than silently redated.

[Pokémon Champions Celebration](https://pokemongo.com/news/pokemon-champions-celebration-event-2026) runs December 8–14 local. The five-star rotation starts on the 9th; the 15th does not extend the background. Regieleki, Regidrago, Cobalion, Terrakion and Virizion are present in both lanes. This is not the 2025 Ancients Recovered art and does not add other Regis or Keldeo. The [exact event index](https://www.dittobase.com/pokemon-go/backgrounds/sb-champions-2026) includes six evolved forms as well as fourteen raid catches. Frigibax and its two evolutions retain a separate Community Days choice.

## Second-pass source reconciliation

The [Ancients Recovered raid schedule and artwork](https://pokemongo.com/news/2025-ancients-recovered) identify all six shiny-eligible Regis and six designs. All six raid bosses appeared June 27; the index distinguishes that raid event (2342) from the GO Pass. [Serebii](https://www.serebii.net/pokemongo/backgrounds.shtml) links each design to one species; the [grouped index](https://www.dittobase.com/pokemon-go/backgrounds/sb-go-fest-2025) flags each shiny. Existing separate designs remain in place. [GO Fest Global](https://pokemongo.com/news/go-fest-2025-ultra-unlock-challenges) and the [Crowned raid announcement](https://pokemongo.com/news/crowned-energy-resource-zacian-zamazenta) support two shiny *Hero* catches, not a blanket expansion to Crowned forms.

[Road to Kalos](https://pokemongo.com/news/road-to-kalos-event) explicitly pairs the Kanto birds with only the corresponding team's background, Red and Leaf hats with all three, and Hilbert, Hilda, Nate and Rosa hats/visors with both Unova cards. These are raids, not research rewards. All seventeen new exact pairs have both lanes. The two alternate Pikachu costume IDs are explicitly constrained in the generator.

Second cut: 42 more choices (eight shiny additions and 17 new pairs in both lanes), all on existing artwork. Combined delta: **360 choices across 197 affected pairs and 31 backgrounds**, with 163 new pairs. Second-cut totals: **3,698 choices, 1,945 pairs, 274 artwork files**. The first-cut rows are protected by a second full-prefix hash. Held index claims are not a count of missing released combinations.

## Third-pass Mega raid reconciliation

At [Los Angeles Mega Night](https://pokemongo.com/gotour/losangeles/mega-night) and [Tainan Mega Night](https://pokemongo.com/gotour/tainan/mega-night?hl=zh-tw), the two separate city cards apply to the caught forms of Charizard, Ampharos, Altaria, Salamence and Garchomp, in standard and shiny variants. Sceptile already had both choices in each city. Ticketed daytime Malamar encounters are separate from Mega Night: see [Los Angeles](https://pokemongo.com/gotour/losangeles/gameplay) and [Tainan](https://pokemongo.com/pl/gotour/tainan/gameplay).

For the [global Mega Finale](https://pokemongo.com/en/gofest/megafinale?hl=en), only 27 already-registered standard-form cards gain a shiny counterpart. Each is in both the [special background list](https://leekduck.com/gofest/special-backgrounds/) and [shiny raid list](https://leekduck.com/gofest/shiny/) with an exact shiny-index match for the event. No blanket rule applies to starters, evolutions, alternate forms or other events.

Third cut: 20 Mega Night, four daytime Malamar and 27 global choices; the previous 3,698 records remain an immutable prefix. The cumulative **411 choices across 236 affected pairs and 32 backgrounds** add 175 new pairs in both lanes and 61 shiny counterparts. Total: **3,749 choices, 1,957 pairs and 274 artwork files**. No new artwork in this cut.

## Evidence and boundaries

See data/background-december-2026-qualifications.json for event eligibility, regional restrictions, sources, exact catalogue IDs, event IDs, shiny evidence and parent IDs. The December 13 ET public Dittobase index snapshot was an audit lead, not a permission list. Across 268 background IDs there were 2,066 distinct background × form slugs. Two artwork-only IDs lacked eligible encounters and one grouped Ancients Recovered ID maps to separate existing artwork. Source dates for Gunma conflict; the exact artwork and Pokémon match, and no first-day claim is made. Shadow, fusion, unsupported/non-tradeable forms, uncertain costume mappings, withdrawn shiny lanes and insufficiently corroborated encounters have not been automatically added. Existing October holds are not a current count. This is not worldwide completeness or an independent relicensing of inherited art.

## Verification

- Run node scripts/backgrounds/december-2026-supplement.cjs to validate the pinned previous prefixes, five local files, approved exact lanes and byte-identical generated outputs. The --write mode is deliberately limited to this prefix or this exact supplement.
- Run node --test tests/background*.test.cjs tests/frontend-reference-completeness.test.cjs.
- Run npx playwright test tests/background-supplement.spec.js with the normal local test server. The test uses synthetic transport and a fresh second browser context; no production account, artwork host, or write is required. Optional APRI_BACKGROUND_EVIDENCE saves viewport captures and primary/fallback URL receipts.
- The image inventory is intentionally five exact new paths, with no change to release versions, workflows, validators, or startup resources.
