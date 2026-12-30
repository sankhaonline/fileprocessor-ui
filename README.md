# Fileflow UI

Static Angular client for uploading CSV, JSON Lines, and text files and tracking asynchronous processing jobs. The backend's architecture, processing rules, retry behavior, and deployment tradeoffs are documented in the backend repository README.

## Run locally

Start the backend API on `http://localhost:8080`, then run from the UI repository. The Angular development server proxies `/files` and `/jobs` to that API:

```powershell
npm install
npm start
```

The UI runs on `http://localhost:4200`. The development-server proxy forwards `/files` and `/jobs` to `http://localhost:8080`; in production CloudFront forwards those same-origin paths to the API ALB.

Production builds prerender the Angular app to static files; no Node.js runtime is needed to serve the UI:

```powershell
npm run build
```

The deployment uses same-origin API paths: CloudFront serves the static UI from a private S3 bucket and forwards `/files` and `/jobs` requests to the API ALB. Angular's browser output is under `dist/fileprocessor-ui/browser`. The backend Terraform guide documents uploading the build and configuring cache headers.

The GitHub Actions security workflow audits the full npm dependency tree, including build-time development dependencies, runs Angular ESLint, and builds the static site.

## Browser/API contract

- `POST /files` uses multipart field `file` and returns `jobId`, `status`, and `correlationId`.
- `GET /jobs/{jobId}` returns `PENDING`, `PROCESSING`, `DONE`, or `FAILED`, along with nullable `result` and `errorMessage`.
- The UI accepts `.csv`, `.jsonl`, and `.txt` files up to 9 MiB. The browser checks extension and size; the backend remains authoritative for validation and processing.
- The upload component starts tracking the returned job immediately. It polls every three seconds and stops at `DONE` or `FAILED`. A GET error also stops polling; the user can check the job again manually.
- Pending responses can contain `result: null` and `errorMessage: null`; the UI treats null and omitted values as not yet available. Structured API error responses display their `message` where provided.
- The UI sends `X-Idempotency-Key` for each logical upload and reuses it when retrying the same selected file after a request error. Selecting another file or a successful upload starts a new logical upload. The key is held in memory and does not survive a page reload. See the backend README for API idempotency semantics.

## Validate

```powershell
npm run build
npm test -- --watch=false
npm run lint
```
