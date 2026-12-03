import { inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, Router } from '@angular/router';
import { AuthSession } from './auth-session.js';

export const requireAuthentication: CanActivateChildFn = (_childRoute, state) => {
  const session = inject(AuthSession);
  const router = inject(Router);
  if (
    session.isAuthenticated() &&
    session.viewerMode() &&
    ['overview', 'machines', 'organization'].includes(_childRoute.routeConfig?.path ?? '')
  )
    return router.createUrlTree(['/my-assets']);
  return session.isAuthenticated()
    ? true
    : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

export const requireConfiguration: CanActivateFn = () =>
  inject(AuthSession).canConfigure() || inject(Router).createUrlTree(['/overview']);
export const requireAssetCreation: CanActivateFn = () =>
  inject(AuthSession).canCreateAssets() || inject(Router).createUrlTree(['/machines']);
export const requireAssetEditing: CanActivateFn = async (route) => {
  const session = inject(AuthSession);
  const router = inject(Router);
  const id = route.paramMap.get('assetId');
  return (!!id && (await session.canEditAsset(id))) || router.createUrlTree(['/machines']);
};
export const requireEngineering: CanActivateFn = () =>
  inject(AuthSession).canEngineerAssets() || inject(Router).createUrlTree(['/overview']);

export const requireConnectionSettings: CanActivateFn = () => {
  const session = inject(AuthSession);
  return (
    !session.isAuthenticated() ||
    session.canConfigure() ||
    inject(Router).createUrlTree(['/overview'])
  );
};

/** Old engineering bookmarks remain useful without mounting a dashboard inside the asset editor. */
export const redirectLegacyDashboardSection: CanActivateFn = (route) =>
  route.queryParamMap.get('tab') === 'dashboards'
    ? inject(Router).createUrlTree(['/dashboards/assets', route.paramMap.get('assetId')], {
        queryParams: route.queryParamMap.get('action') === 'create' ? { action: 'create' } : {},
      })
    : true;

export const requireSetup: CanActivateFn = () => {
  const s = inject(AuthSession);
  return (
    s.canConfigure() ||
    s.canEngineerAssets() ||
    s.canCreateAssets() ||
    inject(Router).createUrlTree(['/overview'])
  );
};

/** Preserve old Setup bookmarks while exposing direct task destinations. */
export const redirectSetup: CanActivateFn = (route) => {
  const { section, ...queryParams } = route.queryParams;
  return inject(Router).createUrlTree([section === 'views' ? '/dashboards' : '/configure'], {
    queryParams,
    fragment: route.fragment ?? undefined,
  });
};
