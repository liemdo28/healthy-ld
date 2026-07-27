# Security

Report security issues privately to the repository owner.

Security principles:

- Treat JSON, query strings, localStorage and import files as untrusted.
- Escape user-facing text before template rendering.
- Validate import payloads before writing localStorage.
- Do not commit secrets or `.env` files.
- Keep CSP in `_headers` compatible with the app without `unsafe-eval` or `unsafe-inline`.
