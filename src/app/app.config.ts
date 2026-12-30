import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { provideAppInitializer, inject } from '@angular/core';
import { RuntimeConfigService } from './services/runtime-config.service';
import { AuthService } from './auth/auth.service';
import { authInterceptor } from './auth/auth.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideRouter(routes),
    provideAppInitializer(async () => {
      const runtimeConfig = inject(RuntimeConfigService);
      const auth = inject(AuthService);
      await runtimeConfig.load();
      await auth.initialize();
    })
  ]
};
