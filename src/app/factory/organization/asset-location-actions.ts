import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { AuthSession } from '../../core/auth/auth-session';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import { LocationNavigationState } from './location-navigation-state';
import { MoveAssetDialog } from './move-asset-dialog';

/** One native placement flow reused by the directory, editor and organization manager. */
@Injectable({ providedIn: 'root' })
export class AssetLocationActions {
  private readonly auth = inject(AuthSession);
  private readonly dialogs = inject(MatDialog);
  private readonly locations = inject(LocationNavigationState);
  private readonly notices = inject(OperationNotifications);
  async move(assetId: string): Promise<boolean> {
    if (!this.auth.canConfigure() || !assetId || this.dialogs.openDialogs.length) return false;
    const saved = await firstValueFrom(
      this.dialogs
        .open(MoveAssetDialog, {
          data: { assetId },
          width: '560px',
          maxWidth: 'calc(100vw - 24px)',
          maxHeight: 'calc(100dvh - 32px)',
          autoFocus: 'dialog',
          restoreFocus: true,
          closeOnNavigation: false,
        })
        .afterClosed(),
    );
    if (saved) this.notices.success(`Asset moved to ${saved.path}.`);
    // Also reconcile the tree when a partial native write was followed by Cancel.
    await this.locations.refresh();
    return !!saved;
  }
}
