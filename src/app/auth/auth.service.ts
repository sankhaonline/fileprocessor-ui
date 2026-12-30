import { Injectable, inject, signal } from '@angular/core';
import { RuntimeConfigService } from '../services/runtime-config.service';

interface DiscoveryDocument {
  authorization_endpoint: string;
  token_endpoint: string;
  end_session_endpoint?: string;
}

interface StoredTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  idToken?: string;
}

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  id_token?: string;
  expires_in: number;
}

const TOKEN_KEY = 'fileflow.tokens';
const VERIFIER_KEY = 'fileflow.pkce.verifier';
const STATE_KEY = 'fileflow.pkce.state';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly runtimeConfig = inject(RuntimeConfigService);
  private tokens?: StoredTokens;
  private refreshPromise?: Promise<string | undefined>;

  readonly authenticated = signal(false);
  readonly displayName = signal('');
  readonly errorMessage = signal('');

  async initialize(): Promise<void> {
    if (!this.authEnabled || typeof window === 'undefined') {
      return;
    }

    this.restoreTokens();
    const parameters = new URLSearchParams(window.location.search);
    const code = parameters.get('code');
    const state = parameters.get('state');
    if (!code && !parameters.get('error')) {
      return;
    }

    try {
      if (!state || state !== sessionStorage.getItem(STATE_KEY)) {
        throw new Error('The sign-in response could not be verified.');
      }
      if (parameters.get('error')) {
        throw new Error(
          parameters.get('error_description') || 'Sign-in was cancelled.',
        );
      }
      const verifier = sessionStorage.getItem(VERIFIER_KEY);
      if (!code || !verifier) {
        throw new Error('The sign-in session is incomplete.');
      }
      await this.exchangeCode(code, verifier);
      sessionStorage.removeItem(VERIFIER_KEY);
      sessionStorage.removeItem(STATE_KEY);
      window.history.replaceState({}, document.title, this.redirectUri);
    } catch (error) {
      this.errorMessage.set(
        error instanceof Error ? error.message : 'Sign-in failed.',
      );
      sessionStorage.removeItem(VERIFIER_KEY);
      sessionStorage.removeItem(STATE_KEY);
    }
  }

  async login(): Promise<void> {
    if (!this.authEnabled || typeof window === 'undefined') {
      throw new Error('Authentication is not configured.');
    }

    const discovery = await this.discoveryDocument();
    const verifier = this.randomUrlSafeString(64);
    const state = this.randomUrlSafeString(32);
    sessionStorage.setItem(VERIFIER_KEY, verifier);
    sessionStorage.setItem(STATE_KEY, state);

    const url = new URL(discovery.authorization_endpoint);
    url.searchParams.set('client_id', this.runtimeConfig.value.auth.clientId);
    url.searchParams.set('redirect_uri', this.redirectUri);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', this.runtimeConfig.value.auth.scope);
    url.searchParams.set('state', state);
    url.searchParams.set('code_challenge_method', 'S256');
    url.searchParams.set('code_challenge', await this.challenge(verifier));
    window.location.assign(url.toString());
  }

  async getAccessToken(): Promise<string | undefined> {
    if (!this.authEnabled) {
      return undefined;
    }
    if (!this.tokens) {
      this.restoreTokens();
    }
    if (!this.tokens) {
      return undefined;
    }
    if (this.tokens.expiresAt > Date.now() + 30_000) {
      return this.tokens.accessToken;
    }
    if (!this.tokens.refreshToken) {
      this.clearTokens();
      return undefined;
    }

    this.refreshPromise ??= this.refreshTokens().finally(() => {
      this.refreshPromise = undefined;
    });
    return this.refreshPromise;
  }

  async logout(): Promise<void> {
    const idToken = this.tokens?.idToken;
    this.clearTokens();
    if (!this.authEnabled || typeof window === 'undefined') {
      return;
    }
    const discovery = await this.discoveryDocument();
    if (!discovery.end_session_endpoint) {
      window.location.assign(this.redirectUri);
      return;
    }
    const url = new URL(discovery.end_session_endpoint);
    url.searchParams.set(
      'post_logout_redirect_uri',
      this.redirectUri,
    );
    url.searchParams.set(
      'client_id',
      this.runtimeConfig.value.auth.clientId,
    );
    if (idToken) {
      url.searchParams.set('id_token_hint', idToken);
    }
    window.location.assign(url.toString());
  }

  private async exchangeCode(code: string, verifier: string): Promise<void> {
    const discovery = await this.discoveryDocument();
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: this.runtimeConfig.value.auth.clientId,
      code,
      code_verifier: verifier,
      redirect_uri: this.redirectUri,
    });
    this.storeTokenResponse(await this.requestToken(discovery.token_endpoint, body));
  }

  private async refreshTokens(): Promise<string | undefined> {
    if (!this.tokens?.refreshToken) {
      return undefined;
    }
    try {
      const discovery = await this.discoveryDocument();
      const body = new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: this.runtimeConfig.value.auth.clientId,
        refresh_token: this.tokens.refreshToken,
      });
      this.storeTokenResponse(
        await this.requestToken(discovery.token_endpoint, body),
      );
      return this.tokens.accessToken;
    } catch (error) {
      this.clearTokens();
      this.errorMessage.set(
        error instanceof Error ? error.message : 'Your session expired.',
      );
      return undefined;
    }
  }

  private async requestToken(
    endpoint: string,
    body: URLSearchParams,
  ): Promise<TokenResponse> {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!response.ok) {
      throw new Error('The identity provider rejected the request.');
    }
    return (await response.json()) as TokenResponse;
  }

  private storeTokenResponse(response: TokenResponse): void {
    const existing = this.tokens;
    this.tokens = {
      accessToken: response.access_token,
      refreshToken: response.refresh_token ?? existing?.refreshToken,
      idToken: response.id_token ?? existing?.idToken,
      expiresAt: Date.now() + response.expires_in * 1000,
    };
    sessionStorage.setItem(TOKEN_KEY, JSON.stringify(this.tokens));
    this.authenticated.set(true);
    this.displayName.set(this.extractDisplayName(response.id_token));
  }

  private restoreTokens(): void {
    const stored = sessionStorage.getItem(TOKEN_KEY);
    if (!stored) {
      return;
    }
    try {
      this.tokens = JSON.parse(stored) as StoredTokens;
      if (
        this.tokens.expiresAt <= Date.now() &&
        !this.tokens.refreshToken
      ) {
        this.clearTokens();
        return;
      }
      this.authenticated.set(true);
      this.displayName.set(this.extractDisplayName(this.tokens.idToken));
    } catch {
      this.clearTokens();
    }
  }

  private clearTokens(): void {
    this.tokens = undefined;
    sessionStorage.removeItem(TOKEN_KEY);
    this.authenticated.set(false);
    this.displayName.set('');
  }

  private async discoveryDocument(): Promise<DiscoveryDocument> {
    const response = await fetch(
      `${this.runtimeConfig.value.auth.issuer}/.well-known/openid-configuration`,
    );
    if (!response.ok) {
      throw new Error('Authentication provider discovery failed.');
    }
    return (await response.json()) as DiscoveryDocument;
  }

  private extractDisplayName(token?: string): string {
    if (!token) {
      return 'Signed in';
    }
    try {
      const payload = JSON.parse(
        atob(token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/')),
      ) as { name?: string; preferred_username?: string };
      return payload.name || payload.preferred_username || 'Signed in';
    } catch {
      return 'Signed in';
    }
  }

  private randomUrlSafeString(length: number): string {
    const alphabet =
      'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
    const bytes = crypto.getRandomValues(new Uint8Array(length));
    return Array.from(bytes, (value) => alphabet[value % alphabet.length]).join(
      '',
    );
  }

  private async challenge(verifier: string): Promise<string> {
    const digest = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(verifier),
    );
    return btoa(String.fromCharCode(...new Uint8Array(digest)))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '');
  }

  private get authEnabled(): boolean {
    return this.runtimeConfig.value.auth.enabled;
  }

  private get redirectUri(): string {
    return (
      this.runtimeConfig.value.auth.redirectUri ||
      `${window.location.origin}/`
    );
  }
}
