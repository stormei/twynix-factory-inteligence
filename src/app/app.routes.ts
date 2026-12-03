import { protectUnsavedChanges } from './shared/ui/unsaved-changes-dialog';
import { Routes } from '@angular/router';
import { LoginPage } from './core/auth/login-page';
import {
  requireAuthentication,
  requireConfiguration,
  requireAssetCreation,
  requireAssetEditing,
  requireEngineering,
  requireSetup,
  redirectSetup,
  requireConnectionSettings,
  redirectLegacyDashboardSection,
} from './core/auth/auth.guard';
import { AppShell } from './core/layout/app-shell';

export const routes: Routes = [
  {
    path: 'connection',
    canActivate: [requireConnectionSettings],
    canDeactivate: [protectUnsavedChanges],
    data: { connectionOnly: true },
    loadComponent: () =>
      import('./factory/configuration/configuration').then((m) => m.ConfigurationPage),
  },
  { path: 'login', component: LoginPage },
  {
    path: '',
    component: AppShell,
    canActivateChild: [requireAuthentication],
    children: [
      {
        path: 'configure',
        canActivate: [requireSetup],
        loadComponent: () =>
          import('./factory/machines/machine-list').then((m) => m.MachineListPage),
        data: { configuration: true },
      },
      {
        path: 'setup',
        canActivate: [requireSetup, redirectSetup],
        loadComponent: () => import('./factory/setup/setup').then((m) => m.SetupPage),
      },
      {
        path: 'dashboards/assets/:assetId/:dashboardId/edit',
        canActivate: [requireAssetEditing],
        canDeactivate: [protectUnsavedChanges],
        loadComponent: () =>
          import('./factory/machines/dashboard-builder').then((m) => m.DashboardBuilderPage),
      },
      {
        path: 'dashboards/assets/:assetId',
        canActivate: [requireAssetEditing],
        canDeactivate: [protectUnsavedChanges],
        loadComponent: () =>
          import('./factory/dashboards/asset-dashboard-management').then(
            (m) => m.AssetDashboardManagement,
          ),
      },
      {
        path: 'dashboards/assets/:assetId/:dashboardId',
        canDeactivate: [protectUnsavedChanges],
        data: { catalogue: true },
        loadComponent: () =>
          import('./factory/machines/machine-detail').then((m) => m.MachineDetailPage),
      },
      ...['dashboards/:siteId/:dashboardId', 'dashboards/:siteId'].map((path) => ({
        path,
        canDeactivate: [protectUnsavedChanges],
        loadComponent: () =>
          import('./factory/site-dashboards/site-dashboards').then((m) => m.SiteDashboardsPage),
      })),
      {
        path: 'dashboards',
        loadComponent: () =>
          import('./factory/dashboards/dashboard-library').then((m) => m.DashboardLibrary),
      },
      {
        path: 'my-assets',
        loadComponent: () =>
          import('./factory/machines/viewer-assets').then((m) => m.ViewerAssetsPage),
      },
      {
        path: 'organization',
        loadComponent: () =>
          import('./factory/organization/organization').then((m) => m.OrganizationPage),
      },
      { path: '', pathMatch: 'full', redirectTo: 'overview' },
      {
        path: 'overview',
        canDeactivate: [protectUnsavedChanges],
        loadComponent: () => import('./factory/overview/overview').then((m) => m.OverviewPage),
      },
      {
        path: 'machines/new',
        canActivate: [requireAssetCreation],
        canDeactivate: [protectUnsavedChanges],
        loadComponent: () =>
          import('./factory/machines/machine-editor').then((module) => module.MachineEditorPage),
      },
      {
        path: 'machines/:assetId/edit',
        canActivate: [requireAssetEditing, redirectLegacyDashboardSection],
        canDeactivate: [protectUnsavedChanges],
        loadComponent: () =>
          import('./factory/machines/machine-editor').then((module) => module.MachineEditorPage),
      },
      {
        path: 'machines/:assetId/dashboard/edit',
        redirectTo: '/dashboards/assets/:assetId',
      },
      {
        path: 'machines/:assetId/dashboards/:dashboardId/edit',
        redirectTo: '/dashboards/assets/:assetId/:dashboardId/edit',
      },
      {
        path: 'machines/:assetId/dashboard/:dashboardId',
        canDeactivate: [protectUnsavedChanges],
        loadComponent: () =>
          import('./factory/machines/machine-detail').then((module) => module.MachineDetailPage),
      },
      {
        path: 'machines/:assetId',
        canDeactivate: [protectUnsavedChanges],
        loadComponent: () =>
          import('./factory/machines/machine-detail').then((module) => module.MachineDetailPage),
      },
      {
        path: 'telemetry-browser',
        canActivate: [requireEngineering],
        loadComponent: () =>
          import('./factory/telemetry/telemetry-browser').then((m) => m.TelemetryBrowserPage),
      },
      {
        path: 'machines',
        loadComponent: () =>
          import('./factory/machines/machine-list').then((m) => m.MachineListPage),
        data: {
          title: 'Assets',
          glyph: 'fa-industry',
          emptyTitle: 'No assets found',
          emptyMessage: 'Connect ThingsBoard to load assets.',
          showSetupLink: true,
        },
      },
      {
        path: 'analytics',
        loadComponent: () =>
          import('./shared/section-page/section-page').then((m) => m.SectionPage),
        data: {
          title: 'Analytics',
          glyph: 'fa-chart-line',
          emptyTitle: 'No history available',
          emptyMessage: 'Connect the historian to view asset trends.',
          showSetupLink: true,
        },
      },
      {
        path: 'alarms',
        loadComponent: () =>
          import('./factory/operations/machine-alarms').then((m) => m.MachineAlarms),
      },
      {
        path: 'reports',
        loadComponent: () => import('./factory/reports/reports').then((m) => m.ReportsPage),
      },
      {
        path: 'insights',
        data: { insights: true },
        loadComponent: () => import('./factory/reports/reports').then((m) => m.ReportsPage),
      },
      {
        path: 'engineering/recovery',
        canActivate: [requireConfiguration],
        loadComponent: () =>
          import('./factory/engineering/asset-recovery').then((m) => m.AssetRecovery),
      },
      {
        path: 'engineering/delivery',
        canActivate: [requireConfiguration],
        loadComponent: () =>
          import('./factory/engineering/native-delivery').then((m) => m.NativeDelivery),
      },
      {
        path: 'engineering/diagnostics',
        canActivate: [requireEngineering],
        loadComponent: () =>
          import('./factory/engineering/engineering-diagnostics').then(
            (m) => m.EngineeringDiagnostics,
          ),
      },
      {
        path: 'configuration/viewers',
        canActivate: [requireConfiguration],
        canDeactivate: [protectUnsavedChanges],
        loadComponent: () =>
          import('./factory/configuration/viewer-assignments').then((m) => m.ViewerAssignmentsPage),
      },
      {
        path: 'configuration',
        canActivate: [requireConfiguration],
        canDeactivate: [protectUnsavedChanges],
        loadComponent: () =>
          import('./factory/configuration/configuration').then((m) => m.ConfigurationPage),
      },
      { path: '**', redirectTo: 'overview' },
    ],
  },
];
