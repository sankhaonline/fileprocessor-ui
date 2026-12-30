export interface RuntimeAuthConfig {
  enabled: boolean;
  issuer: string;
  clientId: string;
  redirectUri?: string;
  scope: string;
}

export interface RuntimeConfig {
  apiBaseUrl: string;
  backend: 'java' | 'node';
  auth: RuntimeAuthConfig;
}
