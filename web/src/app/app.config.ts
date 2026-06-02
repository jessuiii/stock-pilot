import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZoneChangeDetection,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideHttpClient, withInterceptors, withFetch } from '@angular/common/http';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { firstValueFrom } from 'rxjs';

import { routes } from './app.routes';
import { authInterceptor } from './core/http/auth.interceptor';
import { loadingInterceptor } from './core/http/loading.interceptor';
import { errorInterceptor } from './core/http/error.interceptor';
import { refreshInterceptor } from './core/http/refresh.interceptor';
import { AuthStore } from './core/auth/auth.store';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(
      withFetch(),
      // Order: loading (outer) → auth (adds token) → refresh (retries 401) → error (toasts).
      withInterceptors([loadingInterceptor, authInterceptor, refreshInterceptor, errorInterceptor]),
    ),
    provideAnimationsAsync(),
    // Attempt a silent re-auth (via the refresh cookie) before the app renders,
    // so guards see a restored session on reload. Resolves either way.
    provideAppInitializer(() => firstValueFrom(inject(AuthStore).bootstrap())),
  ],
};
