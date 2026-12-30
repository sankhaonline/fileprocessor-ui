import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { RuntimeConfigService } from '../services/runtime-config.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const runtimeConfig = {
    value: {
      apiBaseUrl: '',
      auth: {
        enabled: true,
        issuer: 'http://localhost:8081/realms/fileprocessor',
        clientId: 'fileprocessor-ui',
        redirectUri: 'http://localhost:4200/',
        scope: 'openid profile email',
      },
    },
  };

  beforeEach(() => {
    sessionStorage.clear();
    vi.unstubAllGlobals();
    TestBed.configureTestingModule({
      providers: [
        { provide: RuntimeConfigService, useValue: runtimeConfig },
      ],
    });
  });

  afterEach(() => {
    sessionStorage.clear();
    vi.unstubAllGlobals();
  });

  it('restores an unexpired access token from the browser session', async () => {
    sessionStorage.setItem('fileflow.tokens', JSON.stringify({
      accessToken: 'stored-token',
      expiresAt: Date.now() + 60_000,
    }));
    const service = TestBed.inject(AuthService);

    expect(await service.getAccessToken()).toBe('stored-token');
    expect(service.authenticated()).toBe(true);
  });

  it('refreshes an expiring token and retains the previous refresh token', async () => {
    sessionStorage.setItem('fileflow.tokens', JSON.stringify({
      accessToken: 'expired-token',
      refreshToken: 'refresh-token',
      expiresAt: Date.now() - 1,
    }));
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({
        authorization_endpoint: 'http://localhost/authorize',
        token_endpoint: 'http://localhost/token',
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        access_token: 'new-access-token',
        expires_in: 300,
      }), { status: 200 })));
    const service = TestBed.inject(AuthService);

    expect(await service.getAccessToken()).toBe('new-access-token');
    const stored = JSON.parse(sessionStorage.getItem('fileflow.tokens') || '{}');
    expect(stored.accessToken).toBe('new-access-token');
    expect(stored.refreshToken).toBe('refresh-token');
  });

  it('clears an expired session that cannot be refreshed', async () => {
    sessionStorage.setItem('fileflow.tokens', JSON.stringify({
      accessToken: 'expired-token',
      expiresAt: Date.now() - 1,
    }));
    const service = TestBed.inject(AuthService);

    expect(await service.getAccessToken()).toBeUndefined();
    expect(service.authenticated()).toBe(false);
    expect(sessionStorage.getItem('fileflow.tokens')).toBeNull();
  });
});
