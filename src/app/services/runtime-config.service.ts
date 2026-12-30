import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { RuntimeConfig } from '../models/runtime-config';

const DEFAULT_CONFIG: RuntimeConfig = {
  apiBaseUrl: '',
  backend: 'java',
  auth: {
    enabled: false,
    issuer: '',
    clientId: '',
    scope: 'openid profile email',
  },
};

@Injectable({ providedIn: 'root' })
export class RuntimeConfigService {
  private readonly http = inject(HttpClient);
  private readonly platformId = inject(PLATFORM_ID);

  value: RuntimeConfig = structuredClone(DEFAULT_CONFIG);

  async load(): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const loaded = await firstValueFrom(
      this.http.get<Partial<RuntimeConfig>>('/runtime-config.json'),
    );
    this.value = {
      ...DEFAULT_CONFIG,
      ...loaded,
      auth: {
        ...DEFAULT_CONFIG.auth,
        ...loaded.auth,
      },
    };
  }
}
