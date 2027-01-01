# Breakaway source

The game's code and artwork, before they are combined into the files the website serves.

- `src/`: the game. `shell.html` is the page, `main.js` pulls the other parts together, `changelog.js` holds the version number.
- `art/`: textures, rider and crowd models, skins, the sign-in picture and the icon.
- `server/index.ts`: the Supabase edge function. Its passwords and keys are set as secrets in Supabase and are never stored here.
- `tools/`: the scripts that made the rider models and `stormglass.pack`. They need the original MakeHuman and Poly Haven downloads, which are not included.

## Build

`python3 source/build.py` (Python 3 and Node) writes `index.html`, `riders.pack` and `world.pack` to the top folder.
Publish all the files that changed together: `index.html` checks that each pack is the one it was built with.

## Credits

Scanned materials and skies from Poly Haven (CC0). Rider shapes, skins and hair from the MakeHuman project (CC0).
