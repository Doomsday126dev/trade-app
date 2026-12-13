# Bounded costume evidence refresh, 2026-12-12

The exact live gallery check completed 128/128 accepted PokémonDB GO pages at 2026-12-12T04:32:31.632Z. The parsed snapshot differs from the accepted snapshot in observation time only. There were no failed responses, changed filenames/labels, local integrity problems, unreviewed candidate files, or missing identities among the 26 already registered release entries. This is not a review of everything released since the previous discovery review.

Capture SHA-256: `b0f18f832ae4eab49b536eeb420162a7f1651d2eb495ed383fdf036312864fff`. The three galleries for the seven legacy holds were fetched separately and matched the same accepted candidate sets.

- **Pikachu (Gloria)** (0 current candidate files): No Gloria-labelled GO record in the accepted gallery; a bounded official-announcement search did not substantiate the legacy identity. Not evidence of nonexistence.
- **Pikachu (GO Fest 2023)** (10 current candidate files): Ten unchanged labelled sprites: five distinct gem crowns, each with separate male/female assets. The stored year does not identify a crown.
- **Pikachu (GO Fest 2024)** (4 current candidate files): Four unchanged labelled sprites: Moon and Sun crowns, each with separate male/female assets. The stored year does not identify a crown.
- **Pikachu (Jeju)** (4 current candidate files): Four unchanged candidate sprites: blue shirt and orange balloons, each with separate male/female assets. The old official page returned HTTP 404; the recorded secondary URL returned HTTP 403 in this capture. Pokémon Korea separately corroborates Citrus, not the meaning of the legacy Jeju label or its Shiny/trade eligibility.
- **Pikachu (Victor)** (0 current candidate files): No Victor-labelled GO record in the accepted gallery; a bounded official-announcement search did not substantiate the legacy identity. Not evidence of nonexistence.
- **Slakoth (Night Cap)** (1 current candidate files): One unchanged candidate, slakoth-visor.png. The official Slumbering Sands announcement specifies a visor for Slakoth and a nightcap for Snorlax.
- **Pumpkaboo (Spooky)** (4 current candidate files): Four unchanged exact Spooky Festival size variants; official Halloween and Harvest Festival evidence confirms costume and size distinctions, but the stored label does not distinguish a size.

The [Pokémon Korea announcement](https://www.youtube.com/watch?v=9nfwBHEIWMA) independently corroborates the Citrus shirt. Neither this nor the two legacy response receipts can resolve the generic Jeju mapping. No negative HTTP response was accepted as identity evidence.

The official release-discovery review, independent cached inventories, and expired gap acknowledgement are not renewed by this patch. No artwork, any runtime mapping, supported identity, or release eligibility changed.

| Source | HTTP | Response SHA-256 |
| --- | --- | --- |
| https://pokemondb.net/sprites/pikachu | 200 | `4e01af12dbe60dadc2f68fe02c5ca43f69f303ebf0832278d4f25fd4c6bc0348` |
| https://pokemondb.net/sprites/slakoth | 200 | `235041b9d1727303c7efce0a6db76b63630491eb77c965618506451647bbee30` |
| https://pokemondb.net/sprites/pumpkaboo | 200 | `f1cea0b57691bf79d2cf323ef078ba7e81e068086fde36244789888d2b0dbd8c` |
| https://pokemongo.com/news/go-fest-2023-ultra-unlock?hl=en | 200 | `502bd9c286662f74d276e4880f6a901030d8a56e14449baec86b99cd06fbeb53` |
| https://pokemongo.com/news/go-fest-2024-ultra-unlock-challenges | 200 | `ee631f7166dc10bd32425b668af23bab43e0645a4511af89f434045ec0e5f67c` |
| https://pokemongo.com/news/slumbering-sands-2024 | 200 | `6fb13bbd5b68ff94e12b124d5c1a3b212a74529b41037eb46d84075c75f73868` |
| https://pokemongo.com/news/halloween-2022-event-details-part-2 | 200 | `4b1fb6623af506045b1bdad45dd3ebb2e5085a6f25b1afc2c6e88e7c687c3927` |
| https://pokemongo.com/news/harvest-festival-2024 | 200 | `a0ef5fcf4c1ee593c56854fc4a2901e693bd8e283c4160c4f378b29cf26f4e36` |
| https://pokemongo.com/en/events/airadventures-jejuisland?hl=en | 404 | `6ea43e67321d5ce4c9e53523f947391c3218a7aa61d7c0a53d517a82fa6afa9d` |
| https://pokemongohub.net/post/event/pokemon-air-adventures-jeju-island-south-korea/ | 403 | `1f500aebffb264acd7998a654311a8628157cf1e5fc1aebe94db2113aa7e9a5e` |
