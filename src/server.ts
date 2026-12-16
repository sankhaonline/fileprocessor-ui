import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import helmet from 'helmet';
import type { NextFunction, Request, Response } from 'express';
import { join } from 'node:path';
import { resolveApiUrl } from './server-config';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

app.use(
  helmet({
    contentSecurityPolicy: false,
    strictTransportSecurity: false,
    xFrameOptions: { action: 'deny' },
  }),
);
app.use((_request: Request, response: Response, next: NextFunction) => {
  response.setHeader('Content-Security-Policy', "frame-ancestors 'none'");
  if (process.env['NODE_ENV'] === 'production') {
    response.setHeader('Strict-Transport-Security', 'max-age=31536000');
  }
  next();
});

app.get('/healthz', (_request, response) => {
  response.status(200).send('ok');
});

app.get('/runtime-config.json', (_request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.json({
    apiUrl: resolveApiUrl(
      process.env['API_URL'],
      process.env['NODE_ENV'],
    ),
  });
});

/**
 * Example Express Rest API endpoints can be defined here.
 * Uncomment and define endpoints as necessary.
 *
 * Example:
 * ```ts
 * app.get('/api/{*splat}', (req, res) => {
 *   // Handle API request
 * });
 * ```
 */

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  let canStart = true;
  try {
    resolveApiUrl(process.env['API_URL'], process.env['NODE_ENV']);
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
    canStart = false;
  }

  if (canStart) {
    const port = process.env['PORT'] || 4000;
    app.listen(port, (error) => {
      if (error) {
        throw error;
      }

      console.log(`Node Express server listening on http://localhost:${port}`);
    });
  }
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
