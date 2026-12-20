# Mixitup

Pick a song, choose what blends into it next, and end up with a set that flows.
Each suggestion is scored on key (Camelot wheel), tempo (including half/double-time)
and energy, with a short note on why it fits.

## Run it

```
npm test        # unit tests for the matching engine
npm start       # serves the app at http://localhost:8080
npm run data    # regenerate the placeholder dataset
```

## Layout

- `src/camelot.js` - key compatibility on the Camelot wheel
- `src/matcher.js` - tempo/energy scoring and ranking
- `data/tracks.json` - **fictional placeholder tracks**, not real songs
- `app.js`, `index.html`, `style.css` - the web UI (no build step)

## Next

- Swap the placeholder data for a real key/BPM source (Spotify's audio features are closed to new apps)
- Transition recipes (where to start the next track, bass swap points)
- Optional playlist export
