# Asset and Data Provenance

This record covers Apri (PoGo Trades). The original policy review dates from August 30, 2026. Source decisions below include later, bounded additions. The December 15 review describes local candidate files. A reviewer still needs to check reuse rights before any publication.

Following a source site's reuse or hosting instructions does not create a blanket license to Pokémon intellectual property. Pokémon Support's current public answer asks projects not to use or associate Pokémon characters, names, or designs with a project. There is therefore no zero-risk way to promise complete costume artwork while also claiming universal rights-holder permission. This repository's controls are a conservative provenance and source-site-compliance boundary, not a representation of legal authorization.

## Policy

If a source expressly says its material should not be reused, PoGo Trades does not copy or serve that material. Attribution does not substitute for permission.

Researching names, dates, eligibility, or catalog mappings is different from copying or serving a source's prose or artwork. User records store normalized IDs and app-owned metadata, never volatile source URLs. The user-facing acknowledgements are plain text and contain no outbound source links.

## Current Runtime Sources

### PokéAPI data and sprite repositories

- URLs: https://pokeapi.co/ ; https://github.com/PokeAPI/pokeapi ; https://github.com/PokeAPI/sprites ; https://raw.githubusercontent.com/PokeAPI/sprites/master/README.md ; https://raw.githubusercontent.com/PokeAPI/pokeapi/master/LICENSE.md
- Use: species/form data generation, localized species-name generation, and base/form/regional/gender sprite URLs under `raw.githubusercontent.com/PokeAPI/sprites/`.
- Copy/serve/reference: the app references and the browser fetches sprite-repository files; generated local data catalogs contain normalized data. No third-party prose is copied into the product.
- Stated position: the sprite repository README invites downloading the repository for use. The PokeAPI code/data repository uses a BSD-style license with notice conditions. The sprite repository now includes [LICENCE.txt](https://raw.githubusercontent.com/PokeAPI/sprites/master/LICENCE.txt), with a CC0 repository statement and an explicit Pokémon image copyright reservation. This does not create blanket rights-holder permission; the earlier claim that there was no license file was incorrect.
- Underlying IP: Pokémon names, characters, and artwork belong to their respective rights holders.
- Decision: **KEEP**, constrained to exact PokeAPI repository paths and with the rights-holder notice retained.

### Pokémon Database

- 2026-09-23 focused correction: individually reviewed the GO gallery at https://pokemondb.net/sprites/spinda. Its explicit Pattern #1–#8 captions correspond to the existing Spinda (Form 1)–(Form 8) identities and the numbered files `spinda-01.png`–`spinda-08.png`. Pattern #9 (`spinda-09.png`) was visually checked for the heart-shaped forehead marking and maps to the existing Spinda (Heart) identity. All nine are distinct, SHA-256-pinned, self-hosted files; no saved names or IDs change. The Spinda snapshot page carries its own review date; the older pages' capture date is unchanged.

- URLs: https://pokemondb.net/about ; https://pokemondb.net/sprites ; https://img.pokemondb.net/sprites/
- Use: selected Pokémon HOME form/gender fallbacks and a reviewed catalog of exact Pokémon GO costume sprites.
- Copy/serve/reference: reviewed GO sprite files are saved under `assets/sprites/go/` and served by PoGo Trades, following the sprite gallery's request to self-host images instead of consuming its bandwidth. The app does not copy Pokémon Database prose, page layout, or data presentation. HOME fallbacks remain constrained runtime references while their broader replacement is evaluated separately.
- Stated position: the site's About page says its written content, displayed data, and design generally may not be reused, while official Pokémon artwork and sprites are not its creations. Its sprite gallery explicitly offers website use and asks users either to use its linked code or save images to their own hosting.
- Underlying IP: the Pokémon imagery is owned by the relevant Pokémon rights holders, not PoGo Trades or Pokémon Database.
- Decision: **KEEP** for reviewed sprite files and constrained fallback paths only. Do not copy Pokémon Database text, tables, data presentation, or design. Never infer a costume filename at runtime.

### weserv.nl image proxy

- URLs: https://images.weserv.nl/ ; https://github.com/weserv/images
- Use: legacy CORS-compatible transport for validated Pokémon Database targets in signed-in export/canvas paths. Public-share optical sizing uses direct CORS-readable or self-hosted sources and does not use this proxy.
- Copy/serve/reference: no independent artwork comes from weserv.nl. Runtime validation accepts a proxy URL only when its decoded target is `img.pokemondb.net/sprites/`.
- Stated position: open-source image proxy service/software; it does not grant rights to proxied source material.
- Underlying IP: unchanged from the constrained Pokémon Database target.
- Decision: **KEEP** as transport only; never treat the proxy as provenance or use it to bypass the source allowlist.

### Repository-owned interface assets

- URLs: local files under `assets/`, including `assets/max-cloud.svg`.
- These files provide interface decoration and the fallback cloud treatment. Third-party Pokémon imagery has separate source records below.
- Stated position: project-authored interface treatment. It may describe Pokémon-related concepts without copying or imitating official background artwork.
- Underlying IP: Pokémon names and related marks remain with their respective owners.
- Decision: **KEEP**.

## Reviewed local artwork

Backgrounds are active for qualified wants. The candidate's [art manifest](../data/background-art-manifest.json) records a URL and digest for every local file. The 275 unique background images comprise **234 from PokeMiners**, **24 from Dittobase** and **17 from Serebii**. Multiple forms can share one image. Check each form and its release evidence separately. [Background maintenance](POKEMON-GO-BACKGROUNDS.md) explains the review and rollback steps.

### PokeMiners Pokémon GO assets

The [LocationCards directory](https://github.com/PokeMiners/pogo_assets/tree/master/Images/LocationCards) is a discovery source. The app contains reviewed local background files and the separate [Thailand costume record](../data/pokeminers-thailand-costume-assets.json). An image in this repository alone cannot establish availability in the game. The project describes educational use. Keep the general remote fallback blocked.

### Serebii

The [background index](https://www.serebii.net/pokemongo/backgrounds.shtml) supports roster, timing and eligibility research. The candidate also includes selected local images with source records, including [costume assets](../data/serebii-reviewed-costume-assets.json), [starter sprites](../data/starter-costume-shiny-assets.json) and background art. Review [Serebii's copyright notice](https://www.serebii.net/copyright.shtml) before redistribution. The app has no general remote Serebii image fallback.

### Dittobase

See the [background index](https://www.dittobase.com/pokemon-go/backgrounds), the art manifest, [costume assets](../data/dittobase-reviewed-costume-assets.json) and the individual review records below. The candidate includes local copies. Provider IDs are cross-references. A provider rename must preserve saved Apri IDs.

## Research-only sources

### Pokémon GO Hub

- URLs: https://pokemongohub.net/ ; https://pokemongohub.net/terms-of-service/
- Use: historical metadata comparison only; it is not an authoritative runtime or catalog dependency.
- Copy/serve/reference: reference only. No GO Hub image URL is permitted by the runtime or service-worker sprite allowlist.
- Stated position: the site's terms reserve its and third parties' intellectual-property rights and do not grant a general right to republish graphics or protected material.
- Underlying IP: GO Hub and the applicable Pokémon rights holders.
- Decision: **REMOVE / DO NOT SERVE** for images; **REFERENCE ONLY** for non-copied research. Former `cdn08.net` costume URLs are removed.

### Official Pokémon GO and Pokémon sources

- URLs: https://pokemongolive.com/ ; https://www.pokemon.com/uk/news/pokemon-gos-2026-pokemon-world-championships-event ; https://support.pokemon.com/hc/en-us/articles/360000634094-Can-I-use-Pok%C3%A9mon-images-or-materials ; https://www.pokemon.com/us/legal/terms-of-use ; https://www.pokemon.com/us/legal/information
- Use: official terminology and confirmation of ambiguous or recent events/backgrounds.
- Copy/serve/reference: reference only. No official announcement prose or background artwork is copied or served by this feature.
- Stated position: official terms reserve the protected content and marks and do not provide a general reuse license for product assets. Pokémon Support's January 2026 answer says it cannot review reuse requests and asks projects not to use or associate Pokémon IP with a project.
- Underlying IP: The Pokémon Company group, Nintendo, Niantic/Scopely, and other applicable rights holders.
- Decision: **REFERENCE ONLY**.

## Enforcement

- `data/costume-sprite-catalog.json` records every reviewed exact mapping, local asset path, and SHA-256 digest. `js/domain/costumeSpriteCatalog.js` is generated from that manifest and fails closed for known variants without exact art.
- `js/domain/publicPokemonDex.js` is generated from the public catalog labels and contains only normalized names and dex numbers. It lets anonymous shares select CORS-readable base-species art without loading account-oriented `data.js` or any trainer fields.
- `isApprovedRuntimeSpriteUrl()` accepts only exact approved hosts and path prefixes, reviewed local `assets/sprites/go/*.png`, plus repository-owned `assets/max-cloud.svg`.
- The weserv proxy target is decoded and independently checked against the Pokémon Database sprite path.
- `sw.js` caches approved artwork on demand. A catalog addition does not put the whole gallery into the startup download.
- Known costumes without exact art stay out of active selectors. Older rows remain readable. The [pending review](PENDING-COSTUME-ARTWORK.md) tracks the ambiguous and unverified identities. Older status snapshots in this file reflect their dates.
- The [daily catalog workflow](../.github/workflows/sprite-catalog-freshness.yml) runs two read-only checks. Offline validation also runs on matching pull requests. Reviewers get job summaries and artifacts. Live jobs compare upstream evidence, and a maintainer reviews any proposed additions and their exact files. The workflow has no release or repository-write permissions.
- Preserve source digests, exact normal and Shiny mappings, form IDs and user-saved IDs when regenerating files. Verify identity and release separately from artwork. Do not treat a mined asset or similar costume as proof.
- October 29 and 30 in the runtime catalog refer to the initial capture and review. The later supplements have their own dates and digests in the art manifest.

## Targeted Pokemod costume source decision — 2026-10-26 (local candidate)

The user explicitly requested public Pokemod mined assets under their chosen fan-use risk; the earlier internal research-only boundary is not treated as a legal prohibition. This candidate accepts only the twenty original, byte-preserved PNGs for Fossil/Excavator, Marathon visor, and Mystic/Valor/Instinct caps from The-Pokemod-Group/pogo_assets commit `80a2323099f9c00207a8c9ee20d9386831f6b0ca`. Normal/Shiny and default/female-tail variants were individually inspected against official costume references. Full paths and SHA-256 values are in `data/pokemod-reviewed-costume-assets.json`. These are self-hosted files; no remote runtime provider or generic fallback is added.

The provider README labels its content educational/archival and retains underlying owners' rights; this decision does not claim a rights-holder license, legal certainty, or commercial permission. It does not authorize arbitrary mined assets, alternate costumes, guessed gender/Shiny conversions, scraping official pages, or bypassing access restrictions. Existing Serebii/GO Hub/official-image boundaries are unchanged. The six newer missing Pikachu identities are not in this pinned source inventory and remain unresolved.

## Targeted six-costume Dittobase candidate — 2026-10-26

The user requested the remaining six exact Pikachu costumes under their explicitly chosen fan-use risk. This local candidate retrieves only eighteen image URLs actually published in the six corresponding public Dittobase Pokédex pages, not an entire catalogue or a recurring scraper. The September 10, 2026 terms at https://www.dittobase.com/terms prohibit scraping/copying/redistributing at scale without permission and identify Pokémon material as belonging to its owners; this bounded decision is not a blanket reuse licence or commercial-rights assurance. No access restriction, paid limit, or prior 403 was bypassed.

Original bytes, source page/URL, capture/review evidence, per-variant SHA-256 and exact identity mappings are recorded in `data/dittobase-reviewed-costume-assets.json`. All six have separately inspected normal and Shiny art. Willow's Assistant, Turquoise and Blue have published female normal/Shiny variants; Astronaut, Cosmog Spacesuit and Worlds 2026 expose no female image links in the inspected pages, and explicit female requests remain unavailable. Never infer a nonexistent variant, substitute male art, recolour normal art, or reuse another costume. Runtime serves only local reviewed files, without expanding remote host access.

Maintenance review IDs preserve the pre-promotion pending identity for delta accounting; persisted trainer catalogue IDs and list data do not change. The six mappings intentionally require explicit baseline review before publication. Production remains .139 until a separately approved release passes its gates.

## Nine released non-Pikachu costumes — 2026-10-26 local candidate

This candidate closes nine confirmed released identities using targeted public image imports under the user's existing fan-use decision. `data/pokemod-released-costume-assets.json` records fourteen unmodified PNGs from immutable PokéMod commit `80a2323099f9c00207a8c9ee20d9386831f6b0ca`: Halloween 2025 witch-hat Teddiursa/Ursaring/Ursaluna, headband Noibat/Noivern, and Spring 2026 Galarian Corsola with pink sunglasses. Both SHA-256 and upstream Git blob hashes were checked. Ursaring uses distinct g2 female artwork; the other five use the same exact non-dimorphic costume model for gender qualifiers. Absence of a g2 file alone is not evidence of a gender's release availability.

`data/margxt-friede-costume-assets.json` records six images directly published in Margxt's Horizons 2026 event article: normal/Shiny Charmander, Charmeleon and Charizard with Friede's goggles. Original WebP hashes are retained; PNG conversion was checked against every decoded RGBA component (262,144 per image, zero differences). Official Pokémon GO announcements establish all nine identities and Shiny availability, including the Friede evolution chain. No costume was generated, recoloured or substituted. All twenty runtime images are local and follow the existing PNG filename allowlist; remote access rules are unchanged. This is not a claim of commercial rights or a blanket source licence.

The three Friede entries were absent from the selectable catalogue despite existing release-review records; they are now explicitly included. Stable maintenance review IDs survive promotion, and the seven ambiguous legacy labels remain unresolved without rewriting saved entries. Existing monitoring baseline acknowledgements and expiry are not renewed by this candidate.

## Bounded classic Shiny Pikachu augmentation — 2026-10-26 local candidate

`data/classic-pikachu-shiny-assets.json` records twenty-one specifically published original PNGs for twelve released Shiny costumes: Ash, Santa, Witch, Summer, Flower Crown, Fragment, Straw, Explorer, Captain, Libre, Rock Star and Pop Star. Serebii's published Shiny index provides the release/identity reference and twelve original images. Nine female counterparts are pinned to Gabrielense/pogorewind commit `5c6bb56c4026e5fe3cd146910c7e9dad9f07d716`, using actual paths published in Pikachu GO Collection's sprite mapping. Every source file has a SHA-256 and was visually reviewed with alpha compositing; tail shape and costume were checked, not inferred from successful HTTP responses. No source restriction was bypassed and no broad or recurring scraper was added.

Existing normal artwork remains unchanged. Libre, Rock Star and Pop Star share one female-only cosplay model; the collection's published `VARIANTS_RAW` metadata explicitly marks them F, not merely a female image filename. That evidence is added to the per-costume gender review. Existing incompatible saved qualifiers are not silently reassigned. No Shiny art is manufactured for Clone, Ph.D. or unresolved Detective subidentities. The source choice follows the user's fan-use risk decision; it does not establish commercial licensing or legal certainty.

## Ten released starter Shiny costumes — separate local follow-up

`data/starter-costume-shiny-assets.json` records ten original Shiny PNGs specifically published on Serebii for the three Halloween 2019 starters, three red-party-hat starters, three Pikachu-visor starters, and sunglasses Squirtle. Independently supplied hashes matched all twenty normal/Shiny reference downloads; their actual pixels were reviewed locally. Only the ten Shiny files are added; all existing normal artwork remains unchanged. Male/female selectors share these non-dimorphic exact models, with no generic or alternate-costume substitution. Official release announcements and the visor event's Shiny debut list are linked per identity. This targeted source decision follows the existing user-authorized fan-use scope, does not grant broader rights, and adds no remote runtime provider, source bypass or recurring scraping.

## Bounded released form extension — local follow-up

`data/reviewed-form-shiny-assets.json` adds 47 exact Shiny models from the same reviewed immutable Gabrielense/pogorewind source: 28 Unown, 18 released regional Vivillon patterns and Heart Spinda. All 94 normal/Shiny references were independently checked against pinned Git blob hashes and inspected locally; only the 47 original Shiny files are imported. Existing normal images are retained. Release evidence is distinct from repository asset presence, and source debut dates are qualified rather than asserted. Fancy/Poké Ball Vivillon and eight spot-pattern-mismatched Spinda candidates are not imported. No new remote host, generic fallback, source access bypass, recurring scrape, saved-data migration or commercial-rights claim is added.

## Final bounded 28-costume extension — local follow-up

`data/reviewed-evolution-shiny-assets.json` records 47 original Shiny PNGs for 12 Raichu, nine Pichu and seven Eevee costumes from the same pinned source. All 94 normal/Shiny references were hash-checked against the immutable tree and locally pixel-reviewed. Existing normal male/female files remain byte-identical; Raichu/Eevee Shiny tail models are distinct, while Pichu shares its non-dimorphic model. Release evidence is outfit/species-specific, including independent official evidence for Holiday 2023 Raichu. Generic Detective Raichu stays unresolved rather than merging years or rewriting saved entries. This bounded user-authorized fan-use decision adds no remote runtime provider, recurring scrape, access bypass or broader rights claim.
