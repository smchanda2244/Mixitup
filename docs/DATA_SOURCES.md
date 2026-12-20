# Key / BPM data sources

Mixitup needs **key** and **BPM** (ideally energy) for real songs. Spotify's Audio Features
endpoint is closed to new apps (since Nov 27, 2024), so these are the alternatives.

Status: **coverage not yet measured.** The dev sandbox could not reach any of these hosts.
Run `npm run coverage` locally to measure it (see below).

| Source | Gives | Cost / limits | Caveats |
|---|---|---|---|
| **GetSongBPM** API | BPM (`tempo`), key (`key_of`), `open_key`, danceability, acousticness (0-100). **No energy.** | Free. API key required. 3,000 requests/hour; exceeding it blocks the key for an hour. | **Mandatory backlink** to GetSongBPM.com on your site. The API page says nothing about caching or storing data, so check their terms or ask before building a local database. `open_key` is Traktor notation, not Camelot, so convert from `key_of` (see `keyNameToCamelot`). |
| **ReccoBeats** | Spotify-style features (tempo, key, mode, energy, danceability...). Can also analyze an uploaded audio file. | Free, reportedly no key needed. Limits not documented in what I read. | Looks tracks up by **Spotify track ID**, so you need IDs from somewhere. Reports of inconsistent coverage. Test on your own catalog. |
| **Deezer** API | `bpm` on track objects (0 when unknown). | Free, no key. | No key or energy. Many tracks report 0 BPM. |
| **Essentia** (self-hosted) | Tempo, key, beats, and more, computed from audio. | Free, open source. | Needs audio files you are allowed to analyze, plus engineering time. License terms differ by component, check before commercial use. |
| **AcousticBrainz** | Frozen archive of tempo/key for older MusicBrainz-linked tracks. | Free. | Collection stopped in 2022, so recent songs are missing. |
| **Cyanite** | Mood and tagging. | Paid, B2B. | Overkill for a hobby project. |

Facts above come from the providers' pages and third-party write-ups (one of which sells a competing
product), summarized in May-Dec 2026 stored copies. Verify current terms before relying on them.

## Measure coverage

```
node scripts/coverage-test.js                          # Deezer only
GETSONGBPM_KEY=yourkey node scripts/coverage-test.js   # Deezer + GetSongBPM
```

It checks the 40 songs in `data/coverage-songs.json` and prints how many return BPM, key, and both.
The script was written from docs and has not been run against the live APIs, so endpoint or field
names may need small fixes.

## Decision rule

- **Both BPM and key for 80%+ of your songs:** use that source, convert keys to Camelot, cache results.
- **Mixed coverage:** combine sources (e.g. GetSongBPM for key+BPM, ReccoBeats for energy).
- **Poor coverage:** ship a curated catalog of a few hundred songs in one or two genres, with values you verify.
