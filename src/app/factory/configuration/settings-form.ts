import { FormControl, FormGroup } from '@angular/forms';
import type { ApplicationSettings } from '../../core/config/application-settings.model';

/** One form instance shared by the settings views and their save/leave coordinator. */
export function createSettingsForm(baseline: ApplicationSettings) {
  return new FormGroup({
    mode: new FormControl(baseline.connection.mode, { nonNullable: true }),
    endpoint: new FormControl(baseline.connection.endpoint, { nonNullable: true }),
    organizationName: new FormControl(baseline.brand.organizationName, { nonNullable: true }),
    productName: new FormControl(baseline.brand.productName, { nonNullable: true }),
    monogram: new FormControl(baseline.brand.monogram, { nonNullable: true }),
    showOrganizationName: new FormControl(baseline.brand.showOrganizationName ?? true, {
      nonNullable: true,
    }),
    showProductName: new FormControl(baseline.brand.showProductName ?? true, {
      nonNullable: true,
    }),
    topbarLogoScale: new FormControl(baseline.brand.logoScale?.topbar ?? 100, {
      nonNullable: true,
    }),
    loginLogoScale: new FormControl(baseline.brand.logoScale?.login ?? 100, {
      nonNullable: true,
    }),
    primary: new FormControl(baseline.brand.theme.primary, { nonNullable: true }),
    primaryStrong: new FormControl(baseline.brand.theme.primaryStrong, { nonNullable: true }),
    headerSurface: new FormControl(baseline.brand.theme.headerSurface, { nonNullable: true }),
  });
}
export type SettingsForm = ReturnType<typeof createSettingsForm>;
