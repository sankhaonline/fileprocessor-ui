# Fileflow UI

Static Angular client for uploading CSV, JSON, JSON Lines, and text files and tracking asynchronous processing jobs. The backend's architecture, processing rules, retry behavior, and deployment tradeoffs are documented in the backend repository README.

## Run locally

Start the backend API on `http://localhost:8080`, prepare the local Keycloak
realm with the Java repository's `local/setup-keycloak.ps1`, then run from the
UI repository. The Angular development server proxies `/files` and `/jobs` to
that API:

```powershell
npm install
npm start
```

The UI runs on `http://localhost:4200`. The development-server proxy forwards `/files` and `/jobs` to `http://localhost:8080`; in production CloudFront forwards those same-origin paths to the API ALB.

The browser uses OpenID Connect authorization-code flow with PKCE. It discovers
the provider endpoints from the issuer, stores access/refresh tokens only in
the browser session, refreshes expiring access tokens, and sends them as bearer
tokens to the API. Local development is configured for Keycloak in
`public/runtime-config.json`. Production values must be replaced while
deploying; do not put client secrets in this public file because browser
clients are public clients.

Production builds prerender the Angular app to static files; no Node.js runtime is needed to serve the UI:

```powershell
npm run build
```

The deployment uses same-origin API paths: CloudFront serves the static UI from a private S3 bucket and forwards `/files` and `/jobs` requests to the API ALB. Angular's browser output is under `dist/fileprocessor-ui/browser`. The backend Terraform guide documents uploading the build and configuring cache headers.

Runtime configuration:

```json
{
  "apiBaseUrl": "",
  "backend": "java",
  "auth": {
    "enabled": true,
    "issuer": "https://identity.example/realms/fileprocessor",
    "clientId": "fileprocessor-ui",
    "redirectUri": "https://files.example/",
    "scope": "openid profile email"
  }
}
```

For Cognito, set `issuer` to the user-pool issuer URL and use an app client with
authorization-code flow, PKCE, and the matching callback/sign-out URL. The
token must contain the audience/scope required by the selected backend.
Set `backend` to `java` or `node` so the UI uses that implementation's
multipart signing contract.

The GitHub Actions security workflow audits the full npm dependency tree, including build-time development dependencies, runs Angular ESLint, and builds the static site.

## Browser/API contract

- `POST /files` uses multipart field `file` and returns `jobId`, `status`, and `correlationId`.
- `GET /jobs/{jobId}` returns `PENDING`, `PROCESSING`, `DONE`, or `FAILED`, along with nullable `result` and `errorMessage`.
- Files up to 9 MiB use the direct upload endpoint. Larger files up to 1 GiB
  use authenticated presigned S3 multipart uploads. The UI aborts a session
  after a browser-side failure; backend reservation recovery handles processes
  that terminate before abort.
- API calls carry `Authorization: Bearer <access-token>` when authentication is enabled.
- The UI accepts `.csv`, `.json`, `.jsonl`, and `.txt` files up to 1 GiB. Files
  up to 9 MiB use the direct upload endpoint; larger files use multipart
  upload. The browser checks extension and size; the backend remains
  authoritative for validation and processing.
- The upload component starts tracking the returned job immediately. It polls every three seconds and stops at `DONE` or `FAILED`. A GET error also stops polling; the user can check the job again manually. Submitting a blank job ID stops the previous poll and clears its result.
- Pending responses can contain `result: null` and `errorMessage: null`; the UI treats null and omitted values as not yet available. Structured API error responses display their `message` where provided.
- The UI sends `X-Idempotency-Key` for each logical upload and reuses it when retrying the same selected file after a request error, including a retryable `503` while a pending upload reservation is active. A `409` for a failed attempt clears the key so the next attempt starts a new job. Selecting another file or a successful upload starts a new logical upload. The key is held in memory and does not survive a page reload. See the backend README for API idempotency semantics.

## Validate

```powershell
npm run build
npm test -- --watch=false
npm run lint
```
