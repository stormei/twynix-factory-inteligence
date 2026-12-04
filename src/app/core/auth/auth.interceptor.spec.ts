import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthSession } from './auth-session';
import { authInterceptor } from './auth.interceptor';
import { ApplicationSettingsStore } from '../config/application-settings';

describe('Authentication request routing', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let session: { accessToken: string | null };
  let apiUrl: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    session = { accessToken: 'test-session-token' };
    apiUrl = vi.fn((path: string) => `https://configured-proxy.example${path}`);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthSession, useValue: session },
        { provide: ApplicationSettingsStore, useValue: { apiUrl } },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it.each(['/api', '/api/assets', '/twynix', '/twynix/cameras', '/telemetry', '/telemetry/latest'])(
    'routes and authenticates the explicit namespace %s',
    (path) => {
      http.get(path).subscribe();
      const request = backend.expectOne(`https://configured-proxy.example${path}`);
      expect(apiUrl).toHaveBeenCalledExactlyOnceWith(path);
      expect(request.request.headers.get('X-Authorization')).toBe('Bearer test-session-token');
      request.flush({});
    },
  );

  it('never sends the existing token with the public sign-in request', () => {
    http.post('/api/auth/login', { username: 'operator', password: 'fixture-only' }).subscribe();
    const request = backend.expectOne('https://configured-proxy.example/api/auth/login');
    expect(request.request.method).toBe('POST');
    expect(request.request.headers.has('X-Authorization')).toBe(false);
    request.flush({ token: 'replacement-token' });
  });

  it.each([
    'https://other.example/api/assets',
    '//other.example/api/assets',
    '/assets/logo.png',
    '/access-level-labels.json',
    '/apiculture',
    '/api-other/assets',
    '/twynix-other',
    '/telemetry-other',
  ])('does not retarget or authenticate unrelated URL %s', (url) => {
    http.get(url).subscribe();
    const request = backend.expectOne(url);
    expect(apiUrl).not.toHaveBeenCalled();
    expect(request.request.headers.has('X-Authorization')).toBe(false);
    request.flush({});
  });

  it('routes API reads without inventing credentials after sign-out', () => {
    session.accessToken = null;
    http.get('/api/assets').subscribe();
    const request = backend.expectOne('https://configured-proxy.example/api/assets');
    expect(request.request.headers.has('X-Authorization')).toBe(false);
    request.flush({});
  });

  it('uses the current endpoint and token for each new request', () => {
    http.get('/api/assets').subscribe();
    const original = backend.expectOne('https://configured-proxy.example/api/assets');
    expect(original.request.headers.get('X-Authorization')).toBe('Bearer test-session-token');
    original.flush({});
    session.accessToken = 'new-session-token';
    apiUrl.mockImplementation((path: string) => `https://replacement-proxy.example${path}`);
    http.get('/api/assets').subscribe();
    const replacement = backend.expectOne('https://replacement-proxy.example/api/assets');
    expect(replacement.request.headers.get('X-Authorization')).toBe('Bearer new-session-token');
    replacement.flush({});
  });
});
