# Release Checklist

- `npm ci`
- `npm run validate:json`
- `npm run validate:links`
- `npm run lint`
- `npm run test:unit`
- `npm run test:e2e`
- `npm run test:accessibility`
- `npm run test:offline`
- `npm run build`
- `npm run lighthouse`
- `npm audit --audit-level=moderate`
- `git diff --check`
- Deploy to Cloudflare Pages.
- Smoke test production URL and a recipe deep link.
- Smoke test planner sample plan, complete meal bundle rendering, kitchen timeline and 4-serving default.
