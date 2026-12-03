import { ConfigureNavigation } from './configure-navigation';
import { BrandLogo } from '../../shared/ui/brand-logo';
import { TaskNavigation } from './task-navigation';
import { WorkflowReturn } from './workflow-return';
import {
  configurationDestination,
  operationsRoute,
  primaryDestinations,
  destinationActive,
  assetAlarmContext,
} from './navigation-model.js';
import { AssetNavigationContext } from './asset-navigation-context.js';
import { Component, DOCUMENT, HostListener, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { AuthSession } from '../auth/auth-session.js';
import { ApplicationSettingsStore } from '../config/application-settings.js';
import { OperationNotifications } from '../../shared/ui/operation-snackbar.js';

@Component({
  selector: 'factory-app-shell',
  imports: [
    ConfigureNavigation,
    BrandLogo,
    MatButtonModule,
    MatMenuModule,
    RouterLink,
    RouterOutlet,
  ],
  templateUrl: './app-shell.html',
  styleUrl: '../../app.scss',
})
export class AppShell {
  readonly workflow = inject(WorkflowReturn);
  readonly tasks = inject(TaskNavigation);
  protected operationsWorkspace(): boolean {
    return operationsRoute(this.router.url) && !this.workflow.focusedEditor();
  }
  private readonly assetContext = inject(AssetNavigationContext);
  private readonly settings = inject(ApplicationSettingsStore);
  private readonly notifications = inject(OperationNotifications);
  protected readonly colorScheme = this.settings.colorScheme;
  protected toggleColorScheme(): void {
    try {
      this.settings.setColorScheme(this.colorScheme() === 'dark' ? 'light' : 'dark');
    } catch (error) {
      this.notifications.failure(
        error instanceof Error ? error.message : 'Theme could not be saved.',
      );
    }
  }
  protected get brand() {
    return this.settings.settings().brand;
  }
  protected readonly session = inject(AuthSession);
  private readonly router = inject(Router);
  private readonly dialogs = inject(MatDialog);
  private readonly document = inject(DOCUMENT);
  @HostListener('document:keydown', ['$event'])
  protected findAssetShortcut(event: KeyboardEvent): void {
    if (
      (!event.ctrlKey && !event.metaKey) ||
      event.altKey ||
      event.key.toLowerCase() !== 'k' ||
      this.dialogs.openDialogs.length ||
      this.document.querySelector('.asset-display')
    )
      return;
    event.preventDefault();
    void this.findAsset();
  }
  protected async findAsset(): Promise<void> {
    if (!this.session.isAuthenticated() || this.dialogs.openDialogs.length) return;
    const { AssetSwitcherDialog } = await import('../../factory/machines/asset-switcher-dialog.js');
    const currentId = /^\/machines\/([^/?#]+)/.exec(this.router.url)?.[1] ?? '';
    const id = await firstValueFrom(
      this.dialogs
        .open(AssetSwitcherDialog, {
          data: { currentId: currentId === 'new' ? '' : currentId, title: 'Find asset' },
          width: '480px',
          maxWidth: 'calc(100vw - 32px)',
          autoFocus: 'input',
          restoreFocus: true,
        })
        .afterClosed(),
    );
    if (id && this.router.url !== `/machines/${id}`) await this.router.navigate(['/machines', id]);
  }
  protected get homePath(): string {
    return this.session.viewerMode() ? '/my-assets' : '/overview';
  }
  protected get configuration() {
    return configurationDestination(
      this.session.canConfigure() ||
        this.session.canEngineerAssets() ||
        this.session.canCreateAssets(),
    );
  }
  protected get navigation() {
    return primaryDestinations(this.session.viewerMode());
  }
  protected alarmContext() {
    return assetAlarmContext(this.router.url);
  }

  protected showBreadcrumb(): boolean {
    const path = this.router.url.split(/[?#]/, 1)[0]!;
    return path === '/organization';
  }

  protected navigationActive(path: string): boolean {
    return destinationActive(path, this.router.url);
  }

  protected contentHref(): string {
    return this.router.url.split('#', 1)[0] + '#main-content';
  }

  protected breadcrumbItems(): Array<{ label: string; href?: string }> {
    const path = this.router.url.split(/[?#]/, 1)[0];
    if (path === '/overview' || path === '/') return [{ label: 'Overview' }];

    const root = { label: this.brand.productName, href: '/overview' };
    if (path.startsWith('/dashboards')) {
      const workspace = /^\/dashboards\/assets\/([^/]+)(.*)$/.exec(path);
      const base: Array<{ label: string; href?: string }> = [
        root,
        { label: 'Dashboards', href: '/dashboards' },
      ];
      if (workspace) {
        base.push({
          label: this.assetContext.name(workspace[1]!),
          href: '/dashboards/assets/' + workspace[1],
        });
        if (workspace[2]) base.push({ label: 'Edit dashboard' });
      }
      return base;
    }
    if (path === '/machines') return [root, { label: 'Assets' }];
    if (path === '/organization')
      return [root, { label: 'Configure', href: '/configure' }, { label: 'Sites & areas' }];
    if (path === '/machines/new') {
      return [root, { label: 'Assets', href: '/machines' }, { label: 'New asset' }];
    }
    const assetMatch = /^\/machines\/([^/]+)(.*)$/.exec(path);
    if (assetMatch) {
      const id = assetMatch[1]!;
      const suffix = assetMatch[2]!;
      const asset = { label: this.assetContext.name(id), href: '/machines/' + id };
      const base = [{ label: 'Assets', href: '/machines' }, asset];
      const query = this.router.parseUrl(this.router.url).queryParams;
      if (suffix === '/edit') {
        const sections: Record<string, string> = {
          details: 'Details',
          nameplate: 'Nameplate & QR',
          measurements: 'Measurements',
          attributes: 'Attributes',
          state: 'State monitoring',
          calendar: 'Calendar',
          dashboards: 'Dashboards',
          cameras: 'Cameras',
        };
        return [
          ...base,
          { label: 'Configuration', href: asset.href + '/edit' },
          { label: sections[query['tab']] || 'Details' },
        ];
      }
      if (/^\/dashboards\/[^/]+\/edit$/.test(suffix))
        return [...base, { label: 'Dashboards', href: asset.href }, { label: 'Edit dashboard' }];
      const views: Record<string, string> = {
        timeline: 'Timeline',
        alarms: 'Alarms',
        notes: 'Notes',
        downtime: 'Downtime reasons',
        shift: 'Shift summary',
      };
      return [...base, { label: views[query['view']] || 'Dashboards' }];
    }
    if (path.startsWith('/alarms')) return [root, { label: 'Alarms' }];
    if (path.startsWith('/reports')) return [root, { label: 'Reports' }];
    if (path.startsWith('/insights')) return [root, { label: 'Insights' }];
    if (path.startsWith('/configuration')) return [root, { label: 'App settings' }];
    if (path.startsWith('/telemetry-browser')) return [root, { label: 'Telemetry browser' }];
    if (path.startsWith('/analytics')) return [root, { label: 'Analytics' }];
    return [{ label: this.brand.productName, href: '/overview' }];
  }

  protected async signOut(): Promise<void> {
    if (await this.router.navigateByUrl('/login')) this.session.logout();
  }
}
