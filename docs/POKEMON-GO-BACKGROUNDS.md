# Pokémon GO background wants

## What a choice means

A trainer can request a particular released background for a form. An entry without a background has no background requirement. Compare describes published wants. It makes no claim about which trainer owns a Pokémon. A Pokémon GO search can find candidate species. Check the actual background, form, and other preferences in the game.

Keep the saved background ID, form ID and Shiny state intact across editing, import, public sharing, copying and export. A name change upstream must not rewrite user data. Retain existing fields for an unrecognized historical choice. Never silently relabel one costume, size or background as another.

## Which inputs matter

- [Archived registry](../data/backgrounds.json) and [source snapshot](../data/background-upstream-snapshot.json) record earlier labels, dates, IDs and file observations. The archived registry is deliberately immutable.
- [Reviewed corrections and decisions](../data/background-discovery-review.json) describe source changes, including aliases for provider renames. [Observation pins](../data/background-observation-pins.json) bind the reviewed source versions. The [overlay](../scripts/backgrounds/accepted-observation.cjs) applies the changes to the discovery view.
- [Historical holds](../data/background-review-holds.json) are an audit snapshot. [Decision reconciliation](../scripts/backgrounds/decisions.cjs) accounts for exact later qualifications, previous coverage, superseded claims, exclusions and remaining holds. The current source queue and historical claims overlap. Do not add the two counts.
- [December review](../data/background-december-2026-qualifications.json) and [event qualifications](../data/background-event-qualifications.json) identify specific encounters. An art file can identify a design. Eligibility also needs release evidence for the form, event and normal or Shiny state. A species name alone does not resolve an outfit, evolution, size or regional form.
- [Runtime choices](../data/background-runtime-catalog.json) and the [art manifest](../data/background-art-manifest.json) are generated. The original capture dates belong to the base review. Each supplement has its own receipt. The released subset is deliberately incomplete. See [provenance](ASSET-DATA-PROVENANCE.md) for the source boundary.

## December review against .194

The review adds 275 exact choices to 3,749 earlier records. Each choice is a combination of background, form and normal or Shiny appearance. There are 115 new normal and 160 new Shiny choices across 44 designs. Earlier records keep their order, IDs and artwork.

- Of the original 50 source leads, 13 connect to 61 new choices, 11 needed corrections, 21 were already covered, two had no eligible encounter and three await evidence. Two later announcements have separate dispositions.
- Of 474 historical claims, 258 match new choices directly, 22 already existed, 158 were ineligible, 10 were superseded and 26 still need evidence.
- The two sources overlap on 47 choices. The remaining three additions are both appearances of the Batik Shirt Pikachu in Jakarta and the normal Alolan Ninetales in Nagasaki.

The [museum tasks](https://www.nwtv.nl/322513/dit-zijn-de-european-space-agency-event-timed-en-field-research-tasks) and [event index](https://godex.site/changelog?from=9.20) tie the Elgyem family to six museum designs. The [party hat roster](https://godex.site/changelog?from=9.5) separates party hats from visors on the three team cards. The [2026 Rays game](https://pokemongo.com/news/mlb-2026) and two indexes identify Tropicana and both Shiny choices.

The [2024 Global ticket](https://pokemongo.com/news/special-backgrounds?hl=en) offered persistent research. The index for the original event still shows a negative Shiny flag. Only the later claims qualify. The [independent register](https://pogokit.com/backgrounds/) and public captures of [Radiance](https://www.reddit.com/r/pokemongo/comments/1vbm8l4/people_who_saved_the_background_solgaleo_for_over/) and [Umbra](https://www.reddit.com/r/TheSilphRoad/comments/1xxi6hv/shiny_bg_lunala/) show the specific designs. A [second Umbra capture](https://www.reddit.com/r/pokemongobrag/comments/1xxh653/1_of_none_background_shiny/) shows a different catch. These observations do not qualify city cards, other years or fusions. The report separates each remaining evidence gap.

## Reproduce the local checks

From a clean checkout with the locked dependencies installed, run the following commands. Use a separate checkout or directory for each observation to prevent mixing old report files with a failed attempt.

```sh
node scripts/check-background-catalog.cjs
node scripts/backgrounds/december-2026-supplement.cjs
node scripts/update-background-catalog.cjs --offline
node --test tests/asset-generation.test.cjs tests/asset-source.test.cjs tests/asset-workflow.test.cjs tests/background-*.test.cjs
```

The offline mode checks file integrity. It cannot establish current upstream coverage. To request a non-publishing comparison, run `node scripts/update-background-catalog.cjs --check-upstream`. Read `background-freshness.md` and the detailed JSON beside it. Exit 0 means no new findings in the sources compared, 1 indicates a source or validation failure, and 2 means a maintainer must review changes or stale evidence. No run promotes an image on its own.

## Take a reviewed change through the picker

1. Review the job summary and download the matching report and observation together. On any failure, retain the last good catalog, inspect the status and retry from a clean directory. An old observation without a matching digest and timestamp cannot be accepted.
2. Check published roster and dates, event-specific form and Shiny evidence, exact art, source terms and file digest. Record the decision for each changed key. Leave unconfirmed variants in review. Keep the existing Apri ID for a renamed provider entry.
3. Update the reviewed decision file and any exact event qualifications. Verify the handoff with `node scripts/backgrounds/review-observation.cjs /path/to/report`. After checking the decisions, use the same command with `--write` to regenerate pins in the isolated branch. It rejects mismatched receipts or unreviewed rows.
4. Run `node scripts/backgrounds/december-2026-supplement.cjs --write` only for reviewed inputs. This checks the existing prefix and stages changed files together. A failed write rolls back. If rollback itself fails, retain and restore the reported `.previous` copies before retrying.
5. Repeat the offline checks. Confirm the old choices remain in order. Run `APRI_ALL_REVIEW_CHOICES=1 npx playwright test tests/background-approved-roundtrip.spec.js` against the local build and inspect the selected form, art digest, saved ID, reload and export. Verify the Pages file list against the intended artwork. Hold the release on a mismatch.

The [catalog workflow](../.github/workflows/sprite-catalog-freshness.yml) runs at 09:17 UTC daily and on manual dispatch. Matching pull requests use offline checks. The Actions run page, summaries and maintenance artifacts are the operational record. Maintainers should check failed runs in Actions. This workflow sets up no direct email, chat or release action.

## Repeat the full selector check with pinned art

Use a separate cache directory and the URL of a running local build. The first preparation can request public HOME artwork. It checks every file against the reviewed SHA-256 and stages the entire change before replacing a previous cache. A missing or changed image fails the offline run. The real application still chooses each URL and renders the export.

```sh
export CATALOG_SPRITE_CACHE="$(mktemp -d)"
export PLAYWRIGHT_BASE_URL=http://127.0.0.1:4592
node scripts/prepare-recent-catalog-sprite-fixture.cjs --selectable-repair --backgrounds
node scripts/prepare-recent-catalog-sprite-fixture.cjs --selectable-repair --backgrounds --offline
APRI_CHOICE_SPRITE_CACHE="$CATALOG_SPRITE_CACHE" APRI_ALL_REVIEW_CHOICES=1 npx playwright test tests/background-approved-roundtrip.spec.js
```

To check provider delivery separately, omit `APRI_CHOICE_SPRITE_CACHE` and use `APRI_PUBLIC_SPRITES=1`. A pinned replay does not establish provider availability.
