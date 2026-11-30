# Background image export incident

On .183, an image started while saved background declarations were still restoring could download successfully without those cards. A synthetic account reproduced the missing Dynamax Latias while a regular Pikachu was present in the same downloaded image. The export now waits for the in-flight load, refreshes its list snapshot when needed, and drops the attempt if the user changes owner, format, or scope or closes the dialog during restoration. No account data or Firebase rules change.

| Reported card | Runtime choice | Evidence |
| --- | --- | --- |
| Mewtwo / DNA | GO Fest 2026 Mewtwo | [Official GO Fest event](https://pokemongo.com/en/news/go-fest-2026-global-final-details); existing reviewed DNA artwork, with the separate Mega-evolved animation not a second DNA card. |
| Mewtwo and Starmie / Mega | GO Tour 2026 Mega | [Official Mega Finale](https://pokemongo.com/gofest/megafinale) names the event and raids; [Serebii's event record](https://www.serebii.net/pokemongo/events/gofest2026megafinale.shtml) associates both with the existing art, corroborated by a [shiny Starmie screenshot](https://i.ebayimg.com/images/g/1xUAAeSwvKVqoePs/s-l500.jpg). The art is reused in Mega Ascension/Finale; it is not the July DNA card. |
| Origin Dialga / 2024 Global | GO Wild Area 2024 Global | [Official GO Wild Area 2024](https://pokemongo.com/news/get-ready-for-go-wild-area-2024?hl=en) and [exact pair index](https://www.dittobase.com/pokemon-go/backgrounds/sb-gowildarea-2024-global). |
| Tapu Fini / 2025 Global | GO Wild Area 2025 Global | [Official Into the Wild 2025](https://pokemongo.com/news/into-the-wild-2025); already reviewed art. |
| Kyurem / 2026 Global | Wild Area Global 2026 | [Official GO Wild Area event](https://pokemongo.com/gowildarea/global?hl=eng) and [clean original artwork](https://assets.dittobase.com/go/backgrounds/sb-wild-area-global-2026.jpg). |
| Lugia / Silver, Ho-Oh / Gold | GO Tour 2026 Silver/Gold (Purified only) | [Official Road to Kalos](https://pokemongo.com/news/road-to-kalos-event) confirms the Shadow catch route. [Independent shiny purified trade list](https://pokemongotrading.com/profile/Kei), [purification report](https://www.reddit.com/r/pokemongo/comments/1rd5hoq/if_youre_not_a_fan_of_the_shadow_on_the/), and [post-trade retention report](https://www.reddit.com/r/pokemongo/comments/1rdjrm7/the_best_i_could_get_today_should_i_purify_for/) confirm that the card is retained. The catalog does not add trade listings for the Shadow versions. |

No exact identities were supplied for “other Megas”; the report is not evidence of full catalog coverage.

Regression coverage exercises adding the eight reported cards, restoring them from saved entries, and downloading the actual Full list image through the Share modal. It checks all card labels, the exact background assets drawn, and no writes during export. A separate test exercises closing Share while restoration is still pending.
