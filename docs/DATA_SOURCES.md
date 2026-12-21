# Key / BPM data sources

Mixitup needs **key** and **BPM** (ideally energy) for real songs. Spotify's Audio Features
endpoint is closed to new apps (since Nov 27, 2024), so these are the alternatives.

Status: **coverage measured Dec 20, 2026** on the 40 songs in `data/coverage-songs.json`:

| Source | BPM | Key | BPM + key |
|---|---|---|---|
| **ReccoBeats** | 40/40 | 40/40 | **40/40** |
| AcousticBrainz | 38/40 | 38/40 | 38/40 |
| Deezer | 30/40 | 0/40 | 0/40 |
| GetSongBPM | not tested (needs an API key) | | |

AcousticBrainz combines two runs, because MusicBrainz lookups fail now and then with HTTP 503.

**Coverage is not accuracy.** ReccoBeats and AcousticBrainz gave the same key for only 9 of 37 songs, and a
relative or adjacent key for 13 more. BPM mostly agrees apart from half/double time. The test songs are
also mostly big hits, so expect lower coverage on niche tracks.

| Source | Gives | Cost / limits | Caveats |
|---|---|---|---|
| **GetSongBPM** API | BPM (`tempo`), key (`key_of`), `open_key`, danceability, acousticness (0-100). **No energy.** | Free. API key required. 3,000 requests/hour; exceeding it blocks the key for an hour. | **Mandatory backlink** to GetSongBPM.com on your site. The API page says nothing about caching or storing data, so check their terms or ask before building a local database. `open_key` is Traktor notation, not Camelot, so convert from `key_of` (see `keyNameToCamelot`). |
| **ReccoBeats** | Spotify-style features (tempo, key, mode, energy, danceability...). Can also analyze an uploaded audio file. | Free, reportedly no key needed. Limits not documented in what I read. | Looks tracks up by Spotify track ID **or ISRC**. Deezer search returns ISRCs, so Spotify isn't needed. Key accuracy is unverified (see above). |
| **Deezer** API | `bpm` on track objects (0 when unknown). | Free, no key. | No key or energy. Many tracks report 0 BPM. |
| **Essentia** (self-hosted) | Tempo, key, beats, and more, computed from audio. | Free, open source. | Needs audio files you are allowed to analyze, plus engineering time. License terms differ by component, check before commercial use. |
| **AcousticBrainz** | Frozen archive of tempo/key for older MusicBrainz-linked tracks. | Free. | Collection stopped in 2022, so recent songs are missing. Needs MusicBrainz recording IDs (1 request/second, often busy). |
| **Cyanite** | Mood and tagging. | Paid, B2B. | Overkill for a hobby project. |

Facts above come from the providers' pages and third-party write-ups (one of which sells a competing
product), summarized in May-Dec 2026 stored copies. Verify current terms before relying on them.

## Measure coverage

```
npm run coverage                          # Deezer, ReccoBeats, AcousticBrainz (about a minute)
npm run coverage -- --details             # also print each song's values
GETSONGBPM_KEY=yourkey npm run coverage   # also GetSongBPM
```

It checks the 40 songs in `data/coverage-songs.json` and prints how many return BPM, key, and both.
The GetSongBPM lookup uses their current host (`api.getsong.co`) but has not been run with a real key, so
its field names may need small fixes.

## Decision rule

- **Both BPM and key for 80%+ of your songs:** use that source, convert keys to Camelot, cache results.
- **Mixed coverage:** combine sources (e.g. GetSongBPM for key+BPM, ReccoBeats for energy).
- **Poor coverage:** ship a curated catalog of a few hundred songs in one or two genres, with values you verify.
