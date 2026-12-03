import { createSettingsForm } from './settings-form';
import { ConnectionSettings } from './connection-settings';
import { AppearanceSettings } from './appearance-settings';
import { BrandingSettings } from './branding-settings';
import {
  Component,
  DestroyRef,
  HostListener,
  ViewChild,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { HttpBackend, HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom, timeout } from 'rxjs';
import { ApplicationSettingsStore } from '../../core/config/application-settings.js';
import {
  DEFAULT_SETTINGS,
  THEME_PRESETS,
  normalizeEndpoint,
  requestEndpoint,
  validateSettings,
  type ApplicationSettings,
} from '../../core/config/application-settings.model.js';
import {
  BRAND_LOGO_MAX_BYTES,
  BRAND_LOGO_TYPES,
  loadBrandLogoImage,
} from '../../core/config/brand-logo';
import { AuthSession } from '../../core/auth/auth-session.js';
import { OperationNotifications } from '../../shared/ui/operation-snackbar.js';
import { UnsavedChangesDialog } from '../../shared/ui/unsaved-changes-dialog.js';

import { ReportTemplateEditor } from './report-template-editor';
type SettingsSection = 'connection' | 'appearance' | 'branding' | 'reports';
@Component({
  selector: 'factory-configuration',
  imports: [
    ConnectionSettings,
    AppearanceSettings,
    BrandingSettings,
    ReactiveFormsModule,
    MatButtonModule,
    MatMenuModule,
    RouterLink,
    ReportTemplateEditor,
  ],
  templateUrl: './configuration.html',
  styleUrl: './configuration.scss',
})
export class ConfigurationPage {
  private readonly settings = inject(ApplicationSettingsStore);
  private readonly session = inject(AuthSession);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(OperationNotifications);
  // Draft endpoint checks never send the current server's access token.
  private readonly publicHttp = new HttpClient(inject(HttpBackend));
  protected readonly connectionOnly =
    inject(ActivatedRoute).snapshot.data['connectionOnly'] === true;
  @ViewChild(ReportTemplateEditor) private reportEditor?: ReportTemplateEditor;
  protected readonly section = signal<SettingsSection>(
    !this.connectionOnly &&
      inject(ActivatedRoute).snapshot.queryParamMap.get('section') === 'reports'
      ? 'reports'
      : 'connection',
  );
  protected readonly presets = THEME_PRESETS;
  protected readonly colorScheme = this.settings.colorScheme;
  protected setColorScheme(value: 'light' | 'dark'): void {
    try {
      this.settings.setColorScheme(value);
    } catch (error) {
      this.notifications.failure(
        error instanceof Error ? error.message : 'Theme could not be saved.',
      );
    }
  }
  protected readonly error = signal('');
  protected readonly checking = signal(false);
  protected readonly checkMessage = signal('');
  protected readonly checkFailed = signal(false);
  protected readonly uploading = signal(false);
  protected readonly logo = signal(this.settings.settings().brand.logoUrl ?? '');
  private baseline = this.settings.settings();
  private checkRevision = 0;
  protected readonly form = createSettingsForm(this.baseline);
  private readonly formChanges = toSignal(this.form.valueChanges);

  constructor() {
    effect(() => {
      this.formChanges();
      if (this.section() !== 'appearance') {
        this.settings.previewTheme(null);
        return;
      }
      const { primary, primaryStrong, headerSurface } = this.form.getRawValue();
      try {
        this.settings.previewTheme({ primary, primaryStrong, headerSurface });
      } catch {
        // Keep invalid custom colors out of the global UI; Save explains validation.
        this.settings.previewTheme(null);
      }
    });
    inject(DestroyRef).onDestroy(() => this.settings.previewTheme(null));
  }

  protected changeSection(section: SettingsSection): void {
    this.section.set(section);
    this.error.set('');
  }
  private draft(): ApplicationSettings {
    const v = this.form.getRawValue();
    return {
      version: 1,
      connection: { mode: v.mode, endpoint: v.endpoint },
      brand: {
        organizationName: v.organizationName,
        productName: v.productName,
        monogram: v.monogram,
        ...(this.logo() ? { logoUrl: this.logo() } : {}),
        logoScale: { topbar: v.topbarLogoScale, login: v.loginLogoScale },
        showOrganizationName: v.showOrganizationName,
        showProductName: v.showProductName,
        theme: {
          primary: v.primary,
          primaryStrong: v.primaryStrong,
          headerSurface: v.headerSurface,
        },
      },
    };
  }
  protected sectionDirty(): boolean {
    const draft = this.draft();
    const area = this.section();
    return (
      JSON.stringify(
        area === 'connection'
          ? draft.connection
          : area === 'appearance'
            ? draft.brand.theme
            : [
                draft.brand.organizationName,
                draft.brand.productName,
                draft.brand.monogram,
                draft.brand.logoUrl ?? '',
                draft.brand.logoScale,
                draft.brand.showOrganizationName,
                draft.brand.showProductName,
              ],
      ) !==
      JSON.stringify(
        area === 'connection'
          ? this.baseline.connection
          : area === 'appearance'
            ? this.baseline.brand.theme
            : [
                this.baseline.brand.organizationName,
                this.baseline.brand.productName,
                this.baseline.brand.monogram,
                this.baseline.brand.logoUrl ?? '',
                this.baseline.brand.logoScale ?? { topbar: 100, login: 100 },
                this.baseline.brand.showOrganizationName ?? true,
                this.baseline.brand.showProductName ?? true,
              ],
      )
    );
  }
  hasUnsavedChanges(): boolean {
    return (
      JSON.stringify(this.draft()) !== JSON.stringify(this.baseline) ||
      (this.reportEditor?.hasUnsavedChanges() ?? false)
    );
  }
  async canLeave(): Promise<boolean> {
    if (this.uploading()) return false;
    if (!this.hasUnsavedChanges()) return true;
    return (
      (await firstValueFrom(
        this.dialog.open(UnsavedChangesDialog, { width: '420px' }).afterClosed(),
      )) === true
    );
  }
  @HostListener('window:beforeunload', ['$event'])
  protected protectReload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) {
      event.preventDefault();
      event.returnValue = '';
    }
  }
  protected choosePreset(id: string): void {
    const preset = this.presets.find((item) => item.id === id);
    if (preset)
      this.form.patchValue({
        primary: preset.primary,
        primaryStrong: preset.primaryStrong,
        headerSurface: preset.headerSurface,
      });
    this.error.set('');
  }
  protected discard(): void {
    const b = this.baseline;
    if (this.section() === 'connection')
      this.form.patchValue({ mode: b.connection.mode, endpoint: b.connection.endpoint });
    else if (this.section() === 'appearance') this.form.patchValue(b.brand.theme);
    else {
      this.form.patchValue({
        organizationName: b.brand.organizationName,
        productName: b.brand.productName,
        monogram: b.brand.monogram,
        showOrganizationName: b.brand.showOrganizationName ?? true,
        showProductName: b.brand.showProductName ?? true,
        topbarLogoScale: b.brand.logoScale?.topbar ?? 100,
        loginLogoScale: b.brand.logoScale?.login ?? 100,
      });
      this.logo.set(b.brand.logoUrl ?? '');
    }
    this.error.set('');
    this.clearCheck();
  }
  protected resetSection(): void {
    if (this.section() === 'connection') this.form.patchValue(DEFAULT_SETTINGS.connection);
    else if (this.section() === 'appearance') this.form.patchValue(DEFAULT_SETTINGS.brand.theme);
    else {
      this.form.patchValue({
        organizationName: DEFAULT_SETTINGS.brand.organizationName,
        productName: DEFAULT_SETTINGS.brand.productName,
        monogram: DEFAULT_SETTINGS.brand.monogram,
        showOrganizationName: true,
        showProductName: true,
        topbarLogoScale: 100,
        loginLogoScale: 100,
      });
      this.logo.set('');
    }
    this.error.set('');
    this.clearCheck();
  }
  protected clearCheck(): void {
    this.checkRevision++;
    this.checkMessage.set('');
  }
  protected async save(): Promise<void> {
    this.error.set('');
    const draft = this.draft();
    const stored = this.settings.settings();
    const selected = this.section();
    const value: ApplicationSettings = {
      ...stored,
      connection: selected === 'connection' ? draft.connection : stored.connection,
      brand:
        selected === 'branding'
          ? { ...draft.brand, theme: stored.brand.theme }
          : selected === 'appearance'
            ? { ...stored.brand, theme: draft.brand.theme }
            : stored.brand,
    };
    try {
      const normalized = validateSettings(value);
      const connectionChanged =
        JSON.stringify(normalized.connection) !== JSON.stringify(stored.connection);
      if (connectionChanged && JSON.stringify(draft.brand) !== JSON.stringify(stored.brand)) {
        this.error.set(
          'Save or discard appearance and branding changes before changing the connection.',
        );
        return;
      }
      this.settings.save(normalized);
      this.baseline = normalized;
      // Update only saved fields; keep other sections' drafts intact.
      if (selected === 'connection') this.form.patchValue(normalized.connection);
      if (selected === 'branding')
        this.form.patchValue({
          organizationName: normalized.brand.organizationName,
          productName: normalized.brand.productName,
          monogram: normalized.brand.monogram,
          showOrganizationName: normalized.brand.showOrganizationName ?? true,
          showProductName: normalized.brand.showProductName ?? true,
          topbarLogoScale: normalized.brand.logoScale?.topbar ?? 100,
          loginLogoScale: normalized.brand.logoScale?.login ?? 100,
        });
      this.notifications.success(
        selected === 'connection'
          ? 'Connection saved. Sign in to connect.'
          : selected === 'branding'
            ? 'Branding saved.'
            : 'Theme saved.',
      );
      if (connectionChanged) {
        this.session.logout();
        await this.router.navigate(['/login']);
      }
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Could not save settings.');
      this.notifications.failure(this.error());
    }
  }
  protected async checkConnection(): Promise<void> {
    if (this.checking()) return;
    this.checkMessage.set('');
    this.checkFailed.set(false);
    const { mode, endpoint } = this.form.getRawValue();
    let url: string;
    try {
      url = requestEndpoint('/api/auth/user', { mode, endpoint: normalizeEndpoint(endpoint) });
    } catch (e) {
      this.checkFailed.set(true);
      this.checkMessage.set(e instanceof Error ? e.message : 'Invalid endpoint.');
      return;
    }
    this.checking.set(true);
    const revision = this.checkRevision;
    try {
      const response = await firstValueFrom(this.publicHttp.get<unknown>(url).pipe(timeout(8000)));
      if (revision !== this.checkRevision) return;
      this.checkFailed.set(true);
      this.checkMessage.set('Unexpected unauthenticated response. Verify the TwynIX endpoint.');
      void response;
    } catch (e) {
      if (revision !== this.checkRevision) return;
      if (e instanceof HttpErrorResponse && e.status === 401)
        this.checkMessage.set('Endpoint responded. Sign in to verify access.');
      else {
        this.checkFailed.set(true);
        this.checkMessage.set(
          e instanceof HttpErrorResponse && e.status > 0
            ? `Endpoint returned HTTP ${e.status}.`
            : 'Could not reach the endpoint. Check its address and allowed browser origins.',
        );
      }
    } finally {
      this.checking.set(false);
    }
  }
  protected async uploadLogo(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.error.set('');
    if (
      (!BRAND_LOGO_TYPES.includes(file.type) && !(file.type === '' && /\.svg$/i.test(file.name))) ||
      file.size > BRAND_LOGO_MAX_BYTES
    ) {
      this.error.set('Use an SVG, PNG, JPEG or WebP logo up to 256 KB.');
      return;
    }
    this.uploading.set(true);
    try {
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Could not read the logo.'));
        reader.readAsDataURL(file);
      });
      // Some file pickers omit the SVG MIME type. Normalize only that known file extension.
      const imageUrl =
        file.type === '' && /\.svg$/i.test(file.name)
          ? data.replace(/^data:application\/octet-stream;base64,/, 'data:image/svg+xml;base64,')
          : data;
      await loadBrandLogoImage(imageUrl);
      this.logo.set(imageUrl);
    } catch {
      this.error.set('Could not read this image. Choose another logo.');
    } finally {
      this.uploading.set(false);
    }
  }
}
