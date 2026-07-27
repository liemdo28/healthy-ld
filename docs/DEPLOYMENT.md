# Deployment

## Cloudflare Pages

Recommended settings:

- Build command: `npm run build`
- Output directory: `dist-pages`
- Node version: `24`
- Production branch: `master`

Direct deploy:

```bash
npm run deploy:cloudflare
```

After deployment verify:

- `manifest.webmanifest` loads.
- `sw.js` registers.
- `/data/recipes.json` returns JSON.
- Recipe images load.
- Deep links such as `/recipe.html?id=bo-ham-bi-do-ca-rot` work.
- Headers from `_headers` are present.
