# Deployment

`npm run build` writes a static site to `dist/`. Any static host with HTTPS can serve it, from any folder. It has no server, keys or environment variables.

Not deployed to any host. Not yet a PWA: the manifest and offline cache arrive in Phase 3.

Costs so far: none. No accounts or services were created.

## Rebuilding the Godot comparison
The Godot version is frozen at the Phase 0 rules; for a like-for-like comparison check out commit `0e6a331`. Install Godot 4.8 and its web export templates, then:
```
GODOT=/path/to/godot scripts/godot-poc.sh
npm run build && node scripts/compare-engines.mjs
```
