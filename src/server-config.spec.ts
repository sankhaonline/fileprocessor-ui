import { describe, expect, it } from 'vitest';
import { resolveApiUrl } from './server-config';

describe('resolveApiUrl', () => {
  it('uses the configured API URL', () => {
    expect(resolveApiUrl(' / ', 'production')).toBe('/');
  });

  it('keeps localhost as the non-production default', () => {
    expect(resolveApiUrl(undefined, 'development')).toBe(
      'http://localhost:8080',
    );
  });

  it('requires an API URL in production', () => {
    expect(() => resolveApiUrl(undefined, 'production')).toThrow(
      'API_URL is required in production',
    );
    expect(() => resolveApiUrl('  ', 'production')).toThrow(
      'API_URL is required in production',
    );
  });
});
