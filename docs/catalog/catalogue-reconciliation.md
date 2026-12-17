# Catalogue reconciliation and remaining release treatment

## December 15 review against .194

The candidate keeps all 1,765 existing choices and adds Machamp (Modern Jacket) and Meowstic (Dynamax). The editor keeps a trainer’s request separate from a release claim. The exact model and evidence for each addition are in the [costume catalog](../../data/costume-sprite-catalog.json) and [recent release records](../../data/recent-release-coverage.json). The [Sendai event](https://www.pokemongo.com/en/gowildarea/sendai/gameplay) and [encounter and evolution details](https://leekduck.com/events/pokemon-go-wild-area-2026-sendai-japan/) support the updated Hisuian Sliggoo, Hisuian Goodra and Gigantamax Duraludon records. The [Hisuian Zoroark release record](https://db.pokemongohub.net/pokemon/571-Hisuian) still leaves Shiny availability unverified.

### Verifying the runtime records

The last matching archived resolver was release .165. I recovered all 1,198 matching fingerprints from it. The catalog check covers 677 distinct identities in those records. Chromium and WebKit produced identical results in local builds of .165, .194 and this candidate for each version’s full picker. The replay exercised the normal and Shiny paths with no gender preference, female and male. Each case compared the entry URL, rendered image URL, inline fallback list, public list and export routes. It did not re-download every provider image.

All 1,811 observation records keep their original source hashes, identity assignments and decisions. Of the 1,765 .194 identities, 876 had identical routes. Another 883 gained fallbacks from their existing public routes. Four moved to reviewed regional HOME models. Two genderless forms, Armored Mewtwo and Green Core Minior, no longer show substitute artwork for a conflicting gender in a saved entry. The two additions were checked separately.

For the two genderless forms, normal male, normal female and Shiny male requests now agree with the public list, which already withheld the image. Shiny female was already withheld. Default normal and Shiny routes stayed exact. The editor announces the conflict and retains the saved gender until the trainer changes it.

After the trainer and search changes, a second pass found the same 10,602 routes per browser and unchanged image evidence for all 677 identities. The picker already stores fully qualified names. A separate check covers the older format with a bare species and a Gigantamax category. Each of the 33 Gigantamax names resolved identically to its qualified counterpart for all six color and gender combinations. Missing or ambiguous identities still return no artwork. See `tests/sprite-identity-contract.test.cjs`, `tests/apri-trainers.spec.js` and `tests/share-export-content.spec.js`.

The updated review links 370 additional existing HOME receipts to exact first-choice URLs and drops seven unused paths from the runtime proof set. The seven consist of three older regional paths and four female files on male-only costume entries. The original files and prior checks remain available. The resulting 2,001 paths cover 1,346 of 1,354 default color combinations among the 677 identities. Spinda and Gigantamax Urshifu lack an unambiguous form for either color. Detective Pikachu and three fully evolved Kanto starter clones lack safe Shiny mappings. The unresolved costume artwork elsewhere in the catalog is tracked separately.

Run `node --test tests/catalogue-review-summary.test.cjs tests/catalogue-reconciliation.test.cjs` to check the rules. The register test checks all 1,198 bindings, including past observations outside the current discovery queue. The monitor never renews its own review. Changes to a source, selector, resolver or qualified image trigger review again. A successful offline run only checks cached evidence.

## Earlier catalog review

The following snapshot records an earlier candidate and its source counts. Use the dated review above and a fresh discovery run for current decisions.

The earlier candidate restored 342 base/default identities, 14 regional entries, ten released Dynamax identities and Caterpie wearing a Poké Ball hat. Two further regional art mappings are preserved for review. It fixes the Origin Giratina Shiny numeric-form resolver and duplicate base/Max names in the global picker. This is a repair batch and discovery safeguard, not a claim that the full backlog has been resolved.

### Independent coverage at the earlier review

| Source | Denominator | Role and limit |
| --- | ---: | --- |
| Official GO English/Korean news and current season | Current index links and Max cards | Announcements and dates; an announcement is not release eligibility. Indexes can omit old or locale-only articles. |
| Serebii GO generation/Hisui inventories | 1,333 rows | Normal species/forms and explicit unavailable markers. A missing marker is only a secondary release claim. |
| Serebii GO Shiny inventory | 1,363 rows | Shiny identity and availability claims. Duplicate labels can describe different sprite files and must remain ambiguous. |
| Serebii GO Max inventory | 138 species rows | Includes future announcements. 135 rows map to the app, including generic rows mapped explicitly to both Toxtricity/Urshifu forms; three remain announced for November. |
| Pokemod Pokémon subtree | 5,920 PNGs: 3,611 icons, 96 portraits, 2,213 legacy images | Art discovery, including pre-release files. These form 1,597 addressable groups and 1,112 legacy groups; groups can overlap in game identity. No release inference. The observed master commit is dated June 8, 2026; a successful current HEAD check does not make the miner's content newer. |
| Leek Duck events / GO Hub feed | Current returned links | Broader event discovery and archived release evidence; new links require review. |

PoGoAPI released/Shiny endpoints returned HTTP 403 during the earlier audit and remain excluded. They are not retried or accessed through an alternate route. The official Caterpie tweet also returned 403; its direct source is not retried. Its announcement is preserved in an embedded official post, and the archived Leek Duck event corroborates the released costume. The old official Tokyo URL now redirects to Mega Finale.

## One queue, existing workflow

`scripts/check-release-discovery.cjs` retains the existing official announcement check and adds the source observations/reconciliation helpers. The existing `sprite-catalog-freshness.yml` schedule produces **one** `catalogue-reconciliation.json` artifact plus its summary. No service, credentials, permissions, paid component or separate scheduler is introduced.

Each open item retains its source URL, discovery/observation time, canonical matches, art state, release state, priority and disposition. New or changed mined PNGs are flagged even when their file group already maps to an app identity. Source removals and alias changes remain review items. Different files with the same label cannot silently satisfy one another. An older `unavailable` art record becomes an urgent open item; that label cannot close it.

The default live check fails while review is needed; fetch, parse, hash or staleness failures are explicit. A PR's `--offline --report-only` mode checks cached integrity and publishes the open backlog without claiming live freshness. Source failures still fail that mode. The existing cadence is daily, not instantaneous discovery. An hourly lightweight source-only cadence is a follow-up option for the parent to review alongside alert volume; do not promise detection at the moment a sprite appears.

## Historical proposal

Keep a separate read-only **Upcoming / artwork catalogue**, with separate labels for **Artwork available**, **Announced**, **Released**, and **Release uncertain**. Show exact mapped normal/Shiny/gender artwork there as soon as it is verified. A mined file must not enable trade actions or assert obtainability. Uncertain mappings remain in the owner queue until their identity is established.

At that review the trade editor could not express “normal released, Shiny artwork available, Shiny release unverified.” Normal Hisuian Zoroark debuted on July 8, 2025, but its Shiny release remains unverified. Hisuian Goodra and Hisuian Sliggoo are announced for the November 6–8, 2026 Sendai event, along with Dynamax Dialga/Palkia and Gigantamax Duraludon. Exact art/mappings are preserved without adding these as new released trade entries. Known eligibility holds remain explicit, including any entries already selectable in the older baseline. The parent should choose the read-only catalogue and per-variant eligibility treatment before enabling these entries. Existing future/battle-only entries also require that audit; this candidate does not retroactively claim they are tradeable.

## Scope of the remaining backlog

The generated queue contains alias ambiguities, source-only identities, exact-art verification, legacy file-number mappings, and seven older unresolved art labels. Its row count is not a count of missing Pokémon. In particular, Mega/Primal/battle-only forms, normal-only releases, costume-size combinations, true gender-only releases and newly mined identities still need release/identity review. Do not clear these by guessing a generic form or substituting normal art for Shiny art.

The source/art checks and focused regression tests are deliberately separate from release eligibility. Exact artwork is verified by provenance, hashes, decoding and renderer paths; main-series existence alone never authorizes a GO release claim.

Alolan Raticate, Rattata and Raichu each use a single regional model across genders, as documented by the [GO gender reference](https://pokemongo.fandom.com/wiki/List_of_Pok%C3%A9mon_gender_differences) and [regional variant reference](https://bulbapedia.bulbagarden.net/wiki/Regional_variant). The shared models are scoped to these three species and exact regional forms. All six normal and Shiny images have separate SHA-256 checks. The editor preserves each gender choice, and the Kantonian models remain distinct. The original Raticate request returned 403 and remains in the history without a retry.
