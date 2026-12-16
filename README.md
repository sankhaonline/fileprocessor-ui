# Fileflow UI

Angular SSR client for uploading CSV, JSON Lines, and text files and tracking asynchronous processing jobs. The backend's architecture, processing rules, retry behavior, and deployment tradeoffs are documented in the backend repository README.

## Run locally

Start the backend API on `http://localhost:8080`, then run from the UI repository:

```powershell
npm install
npm start
```

The UI runs on `http://localhost:4200`. Its API base URL is configured in `public/runtime-config.json`. The Spring API must allow this exact origin through `APP_CORS_ALLOWED_ORIGIN`.

Production deployments run the Angular SSR server as an ECS Fargate service. Build the image from this repository root:

```powershell
docker build -t fileprocessor-ui:local .
```

The backend Terraform API root creates the UI ECR repository and ECS service. The Angular service listens on port 4000 and exposes `/healthz` for the ALB health check. Set `API_URL` in the ECS task definition; for the shared ALB deployment use `/`. Set `NG_ALLOWED_HOSTS` to the comma-separated production hostnames accepted by Angular's SSR server. The backend Terraform `ui_allowed_hosts` variable supplies this setting. The ALB serves the UI by default and routes `/files` and `/jobs` paths to the backend. The UI is not deployed to S3, CloudFront, or another static hosting service.

The SSR server returns `/runtime-config.json` with `Cache-Control: no-store`, using `API_URL` from its environment. This lets the same container image be promoted across environments without rebuilding it. `API_URL` is required when `NODE_ENV=production`; the `http://localhost:8080` fallback is for local development only, and the production server exits if the value is missing or blank.

The Dockerfile pins Node.js base images by OCI digest for reproducible builds. Dependabot monitors Docker, npm, and GitHub Actions dependencies so digest and workflow updates can be reviewed and applied.

The GitHub Actions security workflow audits the full npm dependency tree, including build-time development dependencies, runs Angular ESLint, and scans the production container image. Fixable HIGH/CRITICAL image findings fail CI; a second non-blocking scan logs all HIGH/CRITICAL findings, including unfixed ones, for review.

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
