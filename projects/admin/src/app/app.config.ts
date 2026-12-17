import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';

import { routes, vendorRoutes } from './app.routes';
import { PORTAL } from './portal';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(PORTAL === 'vendor' ? vendorRoutes : routes, withComponentInputBinding()),
  ],
};
