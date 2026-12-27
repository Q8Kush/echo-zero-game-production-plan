# Deployment

`npm run build` writes a static site to `dist/`. Any static host with HTTPS can serve it, from any folder. It has no server, keys or environment variables.

Not deployed to any host. Not yet a PWA: the manifest and offline cache arrive in Phase 3.

Costs so far: none. No accounts or services were created.

## Rebuilding the Godot comparison
Install Godot 4.8 and its web export templates, then:
```
npm run fixtures
GODOT=/path/to/godot scripts/godot-poc.sh
npm run build && node scripts/compare-engines.mjs
```
