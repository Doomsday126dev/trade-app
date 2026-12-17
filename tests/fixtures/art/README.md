# Exact ordinary Pikachu fixture

`pikachu-normal.png` is the unchanged published PokeAPI HOME normal Pikachu front PNG:
https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/25.png

SHA256: `6a9305fbd6f02345153567f4142faf019380b1a1c839cfa3f2349cc36d536a40`.
512x512,79,086bytes. It was visually inspected as ordinary male normal-colour Pikachu. This is a test-only interception fixture, excluded from the frontend artifact; it replaces the former executor-only `/tmp/max-originals/pikachu.png` dependency. No generated pixels or species/costume substitutions.

## Exact Shiny Origin Giratina fixture

`giratina-origin-shiny.png` is the unchanged published PokéAPI HOME Shiny form 10007 PNG:
https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/shiny/10007.png

SHA256: `4aee66e9c669fa2c469fe218e7c666a2c6635ce50bf493d05515575d21282a55`.
512 × 512, 167,863 bytes. Preserves the previously inspected exact Origin-form artwork; no new download or generated pixels. This test-only file is excluded from the frontend artifact and replaces the executor-only `/tmp` dependency.

## Exact Shiny female Eevee fixture

The Max preview regression uses the unchanged [PokéAPI HOME Shiny female Eevee](https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/shiny/female/133.png) published at the URL the app requests. This is the same test-only resource the review workflow previously fetched into a shared temporary directory.

The PNG is 512 × 512 pixels. Its SHA-256 is `0c8718dfe61be9c47dd6ceea72a35fbe46d76d416771c2c3ce9613bc17cffbd0`. It is excluded from the Pages artifact.

## Ordinary Pikachu fallback

The Max preview also exercises the deployed [ordinary Pikachu sprite fallback](https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/25.png) when the primary source is unavailable. It uses the provider's unchanged 96 × 96 `pikachu-front.png` with SHA-256 `80d30eb1b9f2a05eb4a216d53034e2a0bb16f2619ec43d281f36d601e5819c2c`. This test fixture is distinct from the 512 × 512 HOME image above.
