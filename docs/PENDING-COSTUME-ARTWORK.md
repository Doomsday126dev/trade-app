# Costume artwork review

## Review built from .194 · December 15, 2026

The candidate adds one exact identity, **Machamp (Modern Jacket)**, with separate normal and Shiny files. Its release and Shiny evidence covers [Mexico City](https://pokemongo.com/gowildarea/mexico-city/gameplay), [Sendai](https://pokemongo.com/gowildarea/sendai/gameplay) and [Global](https://pokemongo.com/gowildarea/global). The provider and file hashes are recorded in the [sprite catalog](../data/costume-sprite-catalog.json). See the [background review](POKEMON-GO-BACKGROUNDS.md) for the six corresponding choices.

The candidate has **397 exact identities out of 404** in that register. This is a count of catalog identities. It does not guarantee every gender or Shiny route. The candidate freshness check covered all 128 registered PokémonDB galleries and 27 release evidence entries. The separate release queue still needs human review.

### Why seven old names stay off the picker

Keep the saved keys and show the unavailable-art treatment. Do not infer missing details from a favorite, adjacent form, location name or picture. The [seven records](../data/pending-costume-artwork.json) and [previous evidence](verification/costume-gap-review-2026-12-12.md) identify the gallery candidates. File counts below include gender variants.

| Old label | Candidate files | Decision and evidence needed |
| --- | ---: | --- |
| Pikachu (Gloria) | 0 | No exact GO encounter or matching outfit established in the [gallery](https://pokemondb.net/sprites/pikachu) or [GO form list](https://www.serebii.net/pokemongo/pokemon/025.shtml). Require a GO release and exact matching art. |
| Pikachu (Victor) | 0 | Same two sources. No reliable GO release and no matching image for this label. Avoid inferring an outfit from another Pokémon title. |
| Pikachu (GO Fest 2023) | 10 | Five named gem crowns have distinct art. The year does not choose a crown. Require the crown identity. See [amethyst example](https://pokemongo.com/news/special-anniversary-pikachu-celebration). |
| Pikachu (GO Fest 2024) | 4 | Sun and Moon have separate entries and gender art. Require the specific crown. |
| Pikachu (Jeju) | 4 | [Pokémon Korea](https://pokemongo.com/ko/news/ko-jeju-stamp-rally-event) identifies the citrus shirt. Shirt and orange balloons already have distinct routes. Require evidence for which was saved. |
| Slakoth (Night Cap) | 1 | The [publisher](https://pokemongo.com/news/slumbering-sands-2024) names a visor for Slakoth and a nightcap for Snorlax. The [visor](https://pokemondb.net/sprites/slakoth) already has its own entry. Require a distinct release and exact artwork. |
| Pumpkaboo (Spooky) | 4 | The [event costume](https://pokemongo.com/news/halloween-2022-event-details-part-2) has [four sizes](https://pokemondb.net/sprites/pumpkaboo). Require small, average, large or super for a unique match. |

### Maintenance

[Sprite catalog freshness](../.github/workflows/sprite-catalog-freshness.yml) runs daily at 09:17 UTC and on manual dispatch. Matching pull requests use offline checks. The sprite and background jobs produce separate summaries and artifacts, `costume-maintenance-review` and `background-maintenance-review`. A maintainer reviews the workflow results. Repository notification preferences determine who receives failure mail. There is no additional notification service here.

1. Check the source status and individual step outcomes. A failed, partial or stale capture leaves the previous reviewed files in place. Re-run after the source recovers. A clean gallery diff can coexist with new announcement leads or unresolved identities.
2. Match announcement, event window, species, exact form, gender, normal and Shiny eligibility independently. Use the [release register](../data/costume-release-evidence.json) and record the supporting URLs. The announcement review expires after seven days. Snapshot and pending reviews expire after fourteen days. Advance dates only after reviewing the evidence.
3. Review the complete capture and each filename or label change before refreshing the snapshot. A mined image alone cannot establish release. Recorded candidate files document inspection only. Remote artwork checks in release discovery compare the preferred sprite URL with the archived decode receipt. They do not download each image on every run. Any identity, route, or palette conflict requires review.
4. Follow the promotion checklist. Run the commands from a disposable checkout. Confirm the generated diff contains only the intended records and files. If validation fails, keep the last reviewed source and generated files together and rebuild from that pair.

```sh
node scripts/check-release-discovery.cjs --offline --report-only
node scripts/check-costume-sprite-freshness.cjs --offline
node scripts/check-deployed-costume-catalog.cjs --candidate-only
npm run check:costume-sprites
node --test tests/costume-sprite-freshness.test.cjs tests/catalogue-reconciliation.test.cjs tests/asset-*.test.cjs
```

Use `node scripts/check-costume-sprite-freshness.cjs --report /tmp/costume-review.json --summary /tmp/costume-review.md --capture /tmp/costume-observation.json` for a fresh public gallery observation. Inspect [reuse and provenance](ASSET-DATA-PROVENANCE.md) separately before publication.

## Promotion Checklist

1. Confirm the existing canonical identity, species, form, event/year, size and gender against authoritative evidence. An ambiguous legacy identity stays excluded; any compatibility/migration decision is a separate task.
2. Verify the source's current reuse/hosting position against [provenance policy](ASSET-DATA-PROVENANCE.md). For a new source, obtain and record the permission decision before downloading product assets.
3. Find the actual GO sprite file in the accepted gallery. Visually inspect the normal sprite and any female variant against the identity evidence. Record reviewer, date, evidence URL, exact source page/file/label/URL and the mapping rationale in the catalog record (not merely a substring match).
4. Save only the reviewed PNGs under `assets/sprites/go/`; record each local path and SHA-256 in `data/costume-sprite-catalog.json`. Reuse an existing reviewed local asset only with an explicit identity-to-art rationale. Add new local files to `scripts/pages/frontend-files.json`; keep them lazy, out of startup precache.
5. Remove the promoted identity from the pending register, retain its release evidence, update inventory counts and focused expectations, and run `npm run generate:costume-sprites`. Check `npm run check:costume-sprites`, the freshness tests and `--offline`; digest/source-path/generation failures block promotion.
6. Run the signed-in and anonymous costume browser checks on desktop/mobile; inspect the new art and verify unresolved variants still cannot fall through to base art. Use the normal reviewed PR, release gates and deployment controls for a runtime release.

## Historical evidence

<details>
<summary>September and October decisions, including the original 21 holds</summary>

These counts, runtime references and catalog status describe those dates. See the seven current entries above for outstanding work.

### October 19, 2026 freshness review

The scheduled run [39285537441](https://github.com/Doomsday126dev/trade-app/actions/runs/39285537441) required maintenance: September 22 reviews had expired, and Astronaut Pikachu's October 4 debut was no longer upcoming. All 128 accepted galleries were retrieved and compared; no filenames or labels changed, and all 25 prior candidate dispositions remain valid. The source snapshot and pending review dates now reflect that completed review.

The official [World Space Week announcement](https://pokemongo.com/news/world-space-week-2026) confirms Astronaut Pikachu. The [Singapore announcement](https://pokemongo.com/news/event-singapore-30th-anniversary-2026) also says the Blue PokéXciting Pikachu cross-region stamp encounter is already live; October 19 records confirmed availability, not an inferred first debut or the November 7 dedicated-event start. Both identities now fail closed with unavailable artwork, bringing the catalog to 391 records: 364 exact and 27 pending. No images were downloaded or promoted.

Public News discovery also queued the October 27 Halloween debuts: Pikachu wearing a hat and capelet, Zubat wearing a top hat, and Sinistea wearing a bow. Before those debuts, review their exact identities and accepted galleries (including Sinistea if not already monitored). Batik's announced October event has elapsed and is recorded as released; existing artwork stays unchanged. Festival of Lights and Fall Marathon announcements reuse already recorded costume identities. Events remains gated by sign-in; this bounded News review is not exhaustive discovery. Retrieval times and SHA-256 evidence are recorded in the release and pending registers.

Review discovery expires after seven days and artwork/pending reviews after fourteen days. Future alerts still require actual review; no threshold or workflow failure behavior was relaxed. The older sections below retain historical review context.

### September 6, 2026 baseline

Reviewed 2026-09-06 against production `2026-09-06.95`, main `1521b742819c574a12b346a6b9f7e3d1f4f04543`.

Before and after this audit: **376 canonical records, 355 exact, 21 unsupported**; 402 exact active costume rows and 21 excluded rows. No new art was accepted. Unsupported identities are excluded from active selectors; historical stored rows remain readable with honest unavailable artwork, never base-species substitutions. Backgrounds remain outside the active product. No identity migration or user-data change is part of this work.

The machine-readable review inventory is [pending-costume-artwork.json](../data/pending-costume-artwork.json). Every excluded identity now has a specific blocker, accepted source page, search terms, candidate disposition, next action and review date. The old .80/.86 comparison and claims that all gaps were valid, newly announced costumes were obsolete.

### Root Cause

- The accepted source itself has gaps: live comparison of all 127 captured species galleries found no new filenames compared with August 30. Pikachu's gallery reaches Worlds 2025 but not Worlds 2026. A release announcement does not mean accepted sprite publication.
- The old check ran monthly, compared filenames only, and reported "current" even when reviews were old. It had no fetch timeout, empty-parser guard, label diff, pending-candidate crosswalk or release-identity queue.
- Some art already exists but the legacy identity cannot choose it: generic festival, location and size labels are not deterministic costume mappings.
- Previous pending classifications included unsupported assertions: Gloria/Victor variants were not established; Slakoth's official visor was conflated with a nightcap; Jeju and GO Fest 2023 were incorrectly described as restricted-only artwork.
- There was no explicit promotion checklist connecting identity evidence, source review, local SHA-256, generated assets and browser checks.

The complete September 6 observation also exposed 260 label-format differences across 15 pages: gender caption order/case and duplicate gender tokens in the old normalized snapshot. Review found no changed costume meaning and no added or removed files. The snapshot is rebaselined to the actual parser output, with a fresh capture timestamp; none of these label-only changes authorizes new artwork.

### Source Decision

[Pokémon Database's Pikachu gallery](https://pokemondb.net/sprites/pikachu) continues to permit saving sprite files to one's own hosting. Retain the existing individually reviewed, self-hosted GO sprite boundary; do not copy its prose or layouts. This is source-site compliance, not a blanket license from the Pokémon rights holders.

[PokeAPI sprites](https://github.com/PokeAPI/sprites) remains an accepted base/form source, but its documented inventory does not supply exact GO versions of the 21 gaps. Its [current license file](https://raw.githubusercontent.com/PokeAPI/sprites/master/LICENCE.txt) has a CC0 repository statement while expressly retaining Pokémon image copyright; the former "no license file" statement has been corrected.

[Official news](https://pokemongo.com/news) establishes identity and availability, not permission to republish event images. [PokeMiners](https://github.com/PokeMiners/pogo_assets) is a useful discovery source but retains an educational-only disclaimer, so mined art is not imported. Serebii and GO Hub remain reference-only under [the existing provenance policy](ASSET-DATA-PROVENANCE.md); no new reusable-image grant was established. Search results and publicly accessible image URLs alone do not qualify a new source.

Worlds 2026 and Cosmog Spacesuit are distinct costumes confirmed in [the official August 25 announcement](https://www.pokemon.com/uk/news/pokemon-gos-2026-pokemon-world-championships-event). Both remain unsupported: the accepted gallery has neither exact costume, and official/mined artwork cannot be copied under the current policy. Do not map either to Worlds 2025, World Cap or each other.

### Remaining Inventory

14 accepted-source gaps, four ambiguous identities, three unverified legacy identities.

| Identity | Blocker | Next Action |
| --- | --- | --- |
| Pikachu (Cosmog Spacesuit) | PIKACHU_PXP_2026 is confirmed by the official Worlds announcement; no Cosmog/spacesuit GO sprite is listed in the live accepted Pikachu gallery. Official event imagery is reference-only. | Recheck Cosmog/spacesuit candidates; require the PXP costume, not the distinct WCS 2026 outfit. |
| Pikachu (Fossil) | The official museum event identifies Excavator Pikachu, but the accepted Pikachu gallery has no Excavator/Fossil sprite. Adventure and safari hats are different costumes. | Review an exact Excavator candidate against the museum identity; never substitute Adventure Hat. |
| Pikachu (Gloria) | No Gloria-labelled GO sprite exists in the accepted gallery and this audit found no authoritative announcement establishing the legacy Gloria costume. The previous multiple-variants claim was not substantiated. | Establish that this exact GO costume exists and resolve its identity before considering artwork. |
| Pikachu (GO Fest 2023) | Five gem-crown variants are already in the accepted gallery; the legacy GO Fest 2023 label does not select a crown colour. This is an identity gap, not missing artwork. | Keep excluded until explicit user-safe identity evidence selects one crown; do not choose a default colour. |
| Pikachu (GO Fest 2024) | Moon Crown and Sun Crown sprites are both in the accepted gallery; the legacy GO Fest 2024 label does not choose between them. | Resolve the intended tiara through a separate identity compatibility decision, not an art-only alias guess. |
| Pikachu (Instinct) | Team Instinct hat Pikachu is officially confirmed for GO Fest 2026; the live accepted gallery contains no Instinct hat sprite. | Review only Team Instinct hat artwork, not another team's hat. |
| Pikachu (Jeju) | Official Jeju evidence names Blue Shirt (Citrus) and multiple balloon costumes, which have accepted sprites. The legacy location-only label does not establish which one it means; the previous restricted-only claim was incorrect. | Obtain evidence tying the legacy Jeju identity specifically to Blue Shirt (Citrus) or an explicit balloon variant before mapping. |
| Pikachu (Marathon) | The official Spring Marathon announcement confirms a marathon visor. The accepted gallery has Nate and Rosa visors, but no marathon-visor sprite. | Review the exact marathon visor; Nate/Rosa visors are not substitutes. |
| Pikachu (Mystic) | Team Mystic hat Pikachu is officially confirmed for GO Fest 2026; the live accepted gallery contains no Mystic hat sprite. | Review only Team Mystic hat artwork, not another team's hat. |
| Pikachu (Professor Willow's Assistant) | Professor Willow's assistant Pikachu debuted at the official July 21 birthday event; its outfit is absent from the accepted gallery. The Ph.D. sprite is a different costume. | Review the assistant outfit against the official identity; do not use Ph.D. Pikachu or merchandise artwork. |
| Pikachu (Valor) | Team Valor hat Pikachu is officially confirmed for GO Fest 2026; the live accepted gallery contains no Valor hat sprite. | Review only Team Valor hat artwork, not another team's hat. |
| Pikachu (Victor) | No Victor-labelled GO sprite exists in the accepted gallery and this audit found no authoritative announcement establishing the legacy Victor costume. The previous multiple-variants claim was not substantiated. | Establish that this exact GO costume exists and resolve its identity before considering artwork. |
| Pikachu (Worlds 2026) | PIKACHU_WCS_2026 is confirmed by the official August 25 Worlds announcement. The accepted gallery lists Worlds 2022, 2023, 2024 and 2025, but no 2026 outfit. Official and mined images are not approved for copying. | Review only the WCS 2026 costume when published by an accepted sprite source; do not reuse Worlds 2025 or Cosmog Spacesuit. |
| Teddiursa Witch Hat | The accepted Teddiursa GO gallery contains only teddiursa.png, with no witch-hat version. The official Halloween 2025 announcement confirms the costume but does not grant image reuse. | Wait for an accepted Teddiursa witch-hat sprite or separately documented source permission. |
| Ursaring Witch Hat | The accepted Ursaring GO gallery contains only ordinary male/female sprites, with no witch-hat version. An evolved costume must have its own exact art. | Review an Ursaring witch-hat asset; neither base Ursaring nor Teddiursa art is acceptable. |
| Galarian Corsola Pink Sunglasses | The official Sustainability Week announcement confirms Galarian Corsola with pink sunglasses. The accepted gallery contains ordinary Corsola and Galarian Corsola only, neither wearing sunglasses. | Review the Galarian pink-sunglasses version; reject ordinary Galarian or Johto Corsola. |
| Slakoth (Night Cap) | The official Slumbering Sands event names Slakoth wearing a visor and Snorlax wearing a nightcap. The accepted Slakoth visor sprite exists, but it does not validate the legacy Night Cap label. | Resolve the legacy label with identity evidence; do not silently rename it or map the visor as if it were a nightcap. |
| Pumpkaboo (Spooky) | Four accepted Spooky Festival sprites exist (small, average, large, super); the legacy Spooky label does not encode a size. | Resolve the stored size before selecting exact artwork; do not assume average. |
| Noibat Headband | The accepted Noibat GO gallery contains only noibat.png, without a headband. The official Halloween 2025 announcement is identity evidence, not an artwork license. | Review exact Noibat headband artwork from an accepted source. |
| Noivern Headband | The accepted Noivern GO gallery contains only noivern.png, without a headband. Noibat's headband image cannot stand in for its evolution. | Review exact Noivern headband artwork from an accepted source. |
| Ursaluna Witch Hat | The accepted Ursaluna GO gallery contains only ursaluna.png, without a witch hat. Neither base Ursaluna nor an earlier evolution's costume is exact. | Review exact Ursaluna witch-hat artwork from an accepted source. |

### Identity Evidence

- Nine confirmed 2026 gaps have individual URLs and availability dates in [costume-release-evidence.json](../data/costume-release-evidence.json), including Worlds, Cosmog, Excavator, team hats, marathon visor, Willow's assistant and Galarian Corsola.
- [Halloween 2025 Part II](https://pokemongo.com/news/halloween-part-2-2025?hl=en) names the Teddiursa/Ursaring/Ursaluna witch hats and Noibat/Noivern headbands.
- [Jeju's official event page](https://pokemongo.com/en/events/airadventures-jejuisland?hl=en) names Blue Shirt (Citrus) and balloon variants, not a unique location-only identity.
- [Slumbering Sands](https://pokemongo.com/post/slumbering-sands-2024?hl=en) distinguishes Slakoth's visor from Snorlax's nightcap.
- Exact gem-crown, sun/moon and Pumpkaboo size candidates are recorded in the accepted source snapshot. Their availability does not resolve the generic legacy identity.

The September 6 [official News review](https://pokemongo.com/news) found four **upcoming**, not yet released identities missing from the catalog: [Turquoise PokeXciting Pikachu](https://pokemongo.com/news/event-kuala-lumpur-30th-anniversary-2026) on September 12 and [Charmander, Charmeleon and Charizard wearing Friede's goggles](https://pokemongo.com/news/pokemon-horizons-celebration-event-2026) on September 16. All four are in the evidence queue; none is added to product identity data. Their accepted galleries currently have no exact files. Reports show them as upcoming now and flag missing catalog entries on their release dates. Further regional PokeXciting colours require local announcement details; do not guess those identities.

</details>
