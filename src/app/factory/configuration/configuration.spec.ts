import { ApplicationRef, Component, forwardRef, input, signal } from '@angular/core';
import { By } from '@angular/platform-browser';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfigurationPage } from './configuration';
import { ReportTemplateEditor } from './report-template-editor';
import { ApplicationSettingsStore } from '../../core/config/application-settings';
import {
  DEFAULT_SETTINGS,
  THEME_PRESETS,
  validateSettings,
} from '../../core/config/application-settings.model';
import { AuthSession } from '../../core/auth/auth-session';
import { requireConfiguration } from '../../core/auth/auth.guard';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';

// PDF rendering is an unchanged feature boundary. Keep its mounting, active input,
// draft guard and ViewChild contract real while testing the settings coordinator.
@Component({
  selector: 'factory-report-template-editor',
  template: 'PDF template boundary',
  providers: [{ provide: ReportTemplateEditor, useExisting: forwardRef(() => ReportStub) }],
})
class ReportStub {
  readonly active = input(false);
  readonly dirty = signal(false);
  hasUnsavedChanges() {
    return this.dirty();
  }
}
const key = 'factory.application-settings.v1';
const logo =
  'data:image/svg+xml;base64,' +
  btoa(
    '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="20"><rect width="80" height="20"/></svg>',
  );

describe('Configuration settings workflow', () => {
  let route: {
    snapshot: {
      data: Record<string, boolean>;
      queryParamMap: ReturnType<typeof convertToParamMap>;
    };
  };
  let notices: { success: ReturnType<typeof vi.fn>; failure: ReturnType<typeof vi.fn> };
  let decode: ReturnType<typeof vi.fn>;
  let logout: ReturnType<typeof vi.fn>, canConfigure: ReturnType<typeof signal<boolean>>;
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(key, JSON.stringify(validateSettings(structuredClone(DEFAULT_SETTINGS))));
    route = { snapshot: { data: {}, queryParamMap: convertToParamMap({}) } };
    notices = { success: vi.fn(), failure: vi.fn() };
    logout = vi.fn();
    canConfigure = signal(true);
    decode = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal(
      'Image',
      class {
        src = '';
        naturalWidth = 80;
        naturalHeight = 20;
        decode = decode;
      },
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(
          withInterceptors([
            (req, next) =>
              next(req.clone({ setHeaders: { Authorization: 'Bearer fixture-token' } })),
          ]),
        ),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: route },
        { provide: AuthSession, useValue: { logout, canConfigure } },
        { provide: OperationNotifications, useValue: notices },
      ],
    });
    TestBed.overrideComponent(ConfigurationPage, {
      remove: { imports: [ReportTemplateEditor] },
      add: { imports: [ReportStub] },
    });
  });
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    localStorage.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  async function settle(f: { detectChanges(): void }) {
    await TestBed.inject(ApplicationRef).whenStable();
    f.detectChanges();
  }
  async function open() {
    const fixture = TestBed.createComponent(ConfigurationPage);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      page: fixture.componentInstance,
      root: fixture.nativeElement as HTMLElement,
      store: TestBed.inject(ApplicationSettingsStore),
    };
  }
  const button = (root: ParentNode, name: string) =>
    Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === name || b.getAttribute('aria-label') === name,
    )!;
  async function section(root: HTMLElement, name: string, f: { detectChanges(): void }) {
    button(root, name).click();
    await settle(f);
  }
  async function type(
    root: HTMLElement,
    control: string,
    value: string,
    f: { detectChanges(): void },
  ) {
    const field = root.querySelector<HTMLInputElement>(`[formControlName="${control}"]`)!;
    field.value = value;
    field.dispatchEvent(new Event(field.tagName === 'SELECT' ? 'change' : 'input'));
    await settle(f);
  }
  function upload(file?: File): Event {
    return { target: { files: file ? [file] : [], value: 'selected' } } as unknown as Event;
  }

  it('renders original navigation, clean section actions and native engineering links', async () => {
    const { root, page } = await open();
    expect(root.querySelector('h1')?.textContent).toBe('App settings');
    expect(page.hasUnsavedChanges()).toBe(false);
    expect(button(root, 'Save connection').disabled).toBe(true);
    for (const path of [
      '/engineering/diagnostics',
      '/engineering/recovery',
      '/engineering/delivery',
      '/organization',
      '/configuration/viewers',
    ])
      expect(root.querySelector(`a[href="${path}"]`)).toBeTruthy();
    expect(root.querySelector('nav button[aria-current="page"]')?.textContent).toContain(
      'Connection',
    );
  });
  it('keeps public connection recovery limited to Connection even with a reports query', async () => {
    route.snapshot.data = { connectionOnly: true };
    route.snapshot.queryParamMap = convertToParamMap({ section: 'reports' });
    const { root } = await open();
    expect(root.querySelector('h1')?.textContent).toBe('Connection settings');
    expect(root.querySelector('nav')).toBeNull();
    expect(root.querySelector('a[href="/login"]')).toBeTruthy();
    expect(root.querySelector('factory-report-template-editor')).toBeNull();
  });
  it('keeps the PDF editor mounted and includes its draft in navigation protection across sections', async () => {
    route.snapshot.queryParamMap = convertToParamMap({ section: 'reports' });
    const { fixture, root, page } = await open();
    const report = fixture.debugElement.query(By.directive(ReportStub))
      .componentInstance as ReportStub;
    expect(report.active()).toBe(true);
    expect(root.querySelector('form')?.hidden).toBe(true);
    report.dirty.set(true);
    await section(root, 'Branding', fixture);
    expect(fixture.debugElement.query(By.directive(ReportStub)).componentInstance).toBe(report);
    expect(report.active()).toBe(false);
    expect(page.hasUnsavedChanges()).toBe(true);
  });
  it('previews a palette only in Appearance and restores saved theme on section exit, Discard and destruction', async () => {
    const { root, fixture, store, page } = await open();
    const original = localStorage.getItem(key);
    await section(root, 'Appearance', fixture);
    button(root, 'Copper').click();
    await settle(fixture);
    expect(store.effectiveTheme()).toEqual(
      expect.objectContaining({ primary: THEME_PRESETS.find((p) => p.id === 'copper')!.primary }),
    );
    expect(localStorage.getItem(key)).toBe(original);
    await section(root, 'Branding', fixture);
    expect(store.effectiveTheme()).toEqual(store.settings().brand.theme);
    await section(root, 'Appearance', fixture);
    expect(page['sectionDirty']()).toBe(true);
    button(root, 'Discard').click();
    await settle(fixture);
    expect(store.effectiveTheme()).toEqual(store.settings().brand.theme);
    button(root, 'Rose').click();
    await settle(fixture);
    fixture.destroy();
    expect(store.effectiveTheme()).toEqual(store.settings().brand.theme);
  });
  it('persists light/dark immediately and reports storage failures without altering palette settings', async () => {
    const { root, fixture, store } = await open();
    const original = localStorage.getItem(key);
    await section(root, 'Appearance', fixture);
    button(root, 'Dark').click();
    await settle(fixture);
    expect(store.colorScheme()).toBe('dark');
    expect(localStorage.getItem('factory.color-scheme.v1')).toBe('dark');
    expect(localStorage.getItem(key)).toBe(original);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    button(root, 'Light').click();
    await settle(fixture);
    expect(store.colorScheme()).toBe('dark');
    expect(notices.failure).toHaveBeenCalledWith('Theme could not be saved in this browser.');
  });
  it('saves only Appearance while retaining unrelated Branding and Connection drafts', async () => {
    const { root, fixture, store, page } = await open();
    page['form'].patchValue({
      organizationName: 'Unsaved company',
      endpoint: 'https://other.example',
      mode: 'custom',
    });
    await section(root, 'Appearance', fixture);
    button(root, 'Ocean').click();
    await settle(fixture);
    button(root, 'Save theme').click();
    await settle(fixture);
    expect(store.settings().brand.organizationName).toBe(DEFAULT_SETTINGS.brand.organizationName);
    expect(store.settings().connection).toEqual(DEFAULT_SETTINGS.connection);
    expect(page['form'].controls.organizationName.value).toBe('Unsaved company');
    expect(page['form'].controls.endpoint.value).toBe('https://other.example');
    expect(store.settings().brand.theme.primary).toBe(
      THEME_PRESETS.find((p) => p.id === 'ocean')!.primary,
    );
    expect(notices.success).toHaveBeenCalledWith('Theme saved.');
    expect(logout).not.toHaveBeenCalled();
    expect(page.hasUnsavedChanges()).toBe(true);
  });
  it('binds name visibility, monogram removal and independent logo sizes to draft previews without changing saved branding', async () => {
    const { root, fixture, page, store } = await open();
    await section(root, 'Branding', fixture);
    button(root, 'Remove monogram').click();
    await settle(fixture);
    expect(root.querySelector('.preview-monogram')).toBeNull();
    (root.querySelector('[formControlName="showOrganizationName"]') as HTMLInputElement).click();
    await settle(fixture);
    expect(root.querySelector('[aria-label="Brand preview"] strong')).toBeNull();
    page['logo'].set(logo);
    await settle(fixture);
    await type(root, 'topbarLogoScale', '130', fixture);
    await type(root, 'loginLogoScale', '200', fixture);
    const previews = root.querySelectorAll('factory-brand-logo');
    expect(previews).toHaveLength(2);
    expect(root.querySelector('svg')).toBeNull();
    expect(store.settings().brand.logoUrl).toBeUndefined();
    expect(root.textContent).toContain('130%');
    expect(root.textContent).toContain('200%');
    button(root, 'Reset sizes').click();
    await settle(fixture);
    expect(page['form'].controls.topbarLogoScale.value).toBe(100);
    button(root, 'Remove logo').click();
    await settle(fixture);
    expect(root.querySelector('factory-brand-logo')).toBeNull();
  });
  it('saves normalized Branding only and retains Appearance draft and independent stored Connection', async () => {
    const { root, fixture, page, store } = await open();
    page['form'].patchValue({ primary: '#123456' });
    await section(root, 'Branding', fixture);
    await type(root, 'organizationName', ' New company ', fixture);
    page['logo'].set(logo);
    page['form'].patchValue({
      monogram: '',
      showProductName: false,
      topbarLogoScale: 120,
      loginLogoScale: 180,
    });
    await page['save']();
    await settle(fixture);
    expect(store.settings().brand.organizationName).toBe('New company');
    expect(store.settings().brand.monogram).toBe('');
    expect(store.settings().brand.logoUrl).toBe(logo);
    expect(store.settings().brand.logoScale).toEqual({ topbar: 120, login: 180 });
    expect(store.settings().brand.showProductName).toBe(false);
    expect(store.settings().brand.theme).toEqual(DEFAULT_SETTINGS.brand.theme);
    expect(page['form'].controls.primary.value).toBe('#123456');
    expect(notices.success).toHaveBeenCalledWith('Branding saved.');
    expect(logout).not.toHaveBeenCalled();
  });
  it('discards only the selected section and keeps other drafts and saved values untouched', async () => {
    const { page, root, fixture, store } = await open();
    const saved = structuredClone(store.settings());
    page['form'].patchValue({
      organizationName: 'draft',
      primary: '#123456',
      endpoint: 'https://draft.example',
    });
    page['logo'].set(logo);
    await section(root, 'Branding', fixture);
    button(root, 'Discard').click();
    await settle(fixture);
    expect(page['logo']()).toBe('');
    expect(page['form'].controls.organizationName.value).toBe(saved.brand.organizationName);
    expect(page['form'].controls.primary.value).toBe('#123456');
    expect(page['form'].controls.endpoint.value).toBe('https://draft.example');
    expect(store.settings()).toEqual(saved);
  });
  it('restores section defaults as an unsaved draft through the real actions menu', async () => {
    const custom = structuredClone(DEFAULT_SETTINGS);
    custom.brand.organizationName = 'Custom';
    localStorage.setItem(key, JSON.stringify(validateSettings(custom)));
    const { page, root, fixture, store } = await open();
    await section(root, 'Branding', fixture);
    button(root, 'More configuration actions').click();
    await settle(fixture);
    button(document.body, 'Restore section defaults').click();
    await settle(fixture);
    expect(page['form'].controls.organizationName.value).toBe(
      DEFAULT_SETTINGS.brand.organizationName,
    );
    expect(page['sectionDirty']()).toBe(true);
    expect(store.settings().brand.organizationName).toBe('Custom');
    button(root, 'Discard').click();
    await settle(fixture);
    expect(page['form'].controls.organizationName.value).toBe('Custom');
  });
  it('retains invalid and failed-save drafts with visible errors and no logout', async () => {
    const { page, root, fixture, store } = await open();
    await section(root, 'Branding', fixture);
    const saved = structuredClone(store.settings());
    await type(root, 'organizationName', ' ', fixture);
    await page['save']();
    await settle(fixture);
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('Enter the brand names');
    expect(store.settings()).toEqual(saved);
    await type(root, 'organizationName', 'Valid', fixture);
    vi.spyOn(store, 'save').mockImplementation(() => {
      throw new Error('Storage unavailable');
    });
    await page['save']();
    await settle(fixture);
    expect(root.querySelector('[role="alert"]')?.textContent).toBe('Storage unavailable');
    expect(page['form'].controls.organizationName.value).toBe('Valid');
    expect(notices.failure).toHaveBeenCalledWith('Storage unavailable');
    expect(logout).not.toHaveBeenCalled();
  });
  it('blocks connection changes with unrelated drafts, then normalizes/saves and requires fresh sign-in', async () => {
    const { page, store, root, fixture } = await open();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    page['form'].patchValue({
      mode: 'custom',
      endpoint: ' https://proxy.example/ ',
      productName: 'Uncommitted',
    });
    await page['save']();
    await settle(fixture);
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'Save or discard appearance and branding',
    );
    expect(logout).not.toHaveBeenCalled();
    page['form'].controls.productName.setValue(store.settings().brand.productName);
    await page['save']();
    await settle(fixture);
    expect(store.settings().connection).toEqual({
      mode: 'custom',
      endpoint: 'https://proxy.example',
    });
    expect(logout).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(['/login']);
    expect(notices.success).toHaveBeenCalledWith('Connection saved. Sign in to connect.');
    expect(localStorage.getItem(key)).not.toContain('fixture-token');
  });
  it.each(['app-proxy', 'custom'] as const)(
    'checks a %s draft endpoint without interceptors, tokens or credentials',
    async (mode) => {
      const { page, fixture, root } = await open();
      page['form'].patchValue({ mode, endpoint: 'https://new-proxy.example' });
      await settle(fixture);
      button(root, 'Test connection').click();
      fixture.detectChanges();
      expect(button(root, 'Checking…').disabled).toBe(true);
      const req = TestBed.inject(HttpTestingController).expectOne(
        mode === 'custom' ? 'https://new-proxy.example/api/auth/user' : '/api/auth/user',
      );
      expect(req.request.headers.has('Authorization')).toBe(false);
      expect(req.request.withCredentials).toBe(false);
      req.flush({}, { status: 401, statusText: 'Unauthorized' });
      await settle(fixture);
      expect(root.querySelector('[role="status"]')?.textContent).toContain(
        'Endpoint responded. Sign in to verify access.',
      );
      expect(logout).not.toHaveBeenCalled();
    },
  );
  it('ignores a superseded connection response and keeps malformed endpoints out of HTTP', async () => {
    const { page, fixture } = await open();
    const pending = page['checkConnection']();
    const req = TestBed.inject(HttpTestingController).expectOne('/api/auth/user');
    page['clearCheck']();
    req.flush({}, { status: 401, statusText: 'Unauthorized' });
    await pending;
    await settle(fixture);
    expect(page['checkMessage']()).toBe('');
    expect(page['checking']()).toBe(false);
    page['form'].patchValue({ mode: 'custom', endpoint: 'https://user:secret@proxy.example' });
    await page['checkConnection']();
    expect(page['checkFailed']()).toBe(true);
    expect(page['checkMessage']()).toContain('without a path or credentials');
    TestBed.inject(HttpTestingController).expectNone(
      'https://user:secret@proxy.example/api/auth/user',
    );
  });
  it.each([200, 403])(
    'reports an unexpected unauthenticated HTTP %s response honestly',
    async (status) => {
      const { page } = await open();
      const pending = page['checkConnection']();
      const req = TestBed.inject(HttpTestingController).expectOne('/api/auth/user');
      req.flush({}, { status, statusText: 'Test response' });
      await pending;
      expect(page['checkFailed']()).toBe(true);
      expect(page['checkMessage']()).toContain(
        status === 200 ? 'Unexpected unauthenticated response' : 'HTTP 403',
      );
    },
  );
  it('accepts a valid logo as a draft and retains it on invalid, failed and cancelled uploads', async () => {
    const { page, fixture, store } = await open();
    await page['uploadLogo'](
      upload(
        new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], 'logo.svg', {
          type: 'image/svg+xml',
        }),
      ),
    );
    expect(page['logo']()).toMatch(/^data:image\/svg\+xml;base64,/);
    expect(decode).toHaveBeenCalled();
    const previous = page['logo']();
    await page['uploadLogo'](upload(new File(['bad'], 'logo.txt', { type: 'text/plain' })));
    expect(page['logo']()).toBe(previous);
    expect(page['error']()).toContain('up to 256 KB');
    decode.mockRejectedValueOnce(new Error('decode failed'));
    await page['uploadLogo'](upload(new File(['bad'], 'logo.png', { type: 'image/png' })));
    expect(page['logo']()).toBe(previous);
    expect(page['error']()).toContain('Choose another logo');
    await page['uploadLogo'](upload());
    await settle(fixture);
    expect(page['logo']()).toBe(previous);
    expect(page['uploading']()).toBe(false);
    expect(store.settings().brand.logoUrl).toBeUndefined();
  });
  it('protects drafts with the existing Stay/Leave dialog and blocks departure while uploading', async () => {
    const { page, root, fixture } = await open();
    await section(root, 'Branding', fixture);
    await type(root, 'organizationName', 'Draft only', fixture);
    const stay = page.canLeave();
    await settle(fixture);
    button(document.querySelector('[role="dialog"]')!, 'Stay').click();
    expect(await stay).toBe(false);
    await settle(fixture);
    const leave = page.canLeave();
    await settle(fixture);
    button(document.querySelector('[role="dialog"]')!, 'Leave without saving').click();
    expect(await leave).toBe(true);
    await settle(fixture);
    page['uploading'].set(true);
    expect(await page.canLeave()).toBe(false);
    page['uploading'].set(false);
    const event = { preventDefault: vi.fn(), returnValue: undefined };
    page['protectReload'](event as unknown as BeforeUnloadEvent);
    expect(event.preventDefault).toHaveBeenCalled();
    expect(page['form'].controls.organizationName.value).toBe('Draft only');
  });
  it('keeps Configuration protected by the native configuration grant, not engineer capability', async () => {
    await open();
    const run = () =>
      TestBed.runInInjectionContext(() => requireConfiguration({} as never, {} as never));
    expect(run()).toBe(true);
    canConfigure.set(false);
    const result = run();
    expect(TestBed.inject(Router).serializeUrl(result as never)).toBe('/overview');
  });
});
