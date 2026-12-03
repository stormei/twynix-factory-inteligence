import { inject } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { AuthSession } from './auth-session.js';
import { ApplicationSettingsStore } from '../config/application-settings.js';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  // Only the app's explicit API namespaces are routed and authenticated.
  if (!/^\/(api|twynix|telemetry)(?:\/|$)/.test(request.url)) return next(request);
  const url = inject(ApplicationSettingsStore).apiUrl(request.url);
  const token = inject(AuthSession).accessToken;
  const publicLogin = request.url === '/api/auth/login';
  return next(
    request.clone({
      url,
      ...(token && !publicLogin ? { setHeaders: { 'X-Authorization': `Bearer ${token}` } } : {}),
    }),
  );
};
