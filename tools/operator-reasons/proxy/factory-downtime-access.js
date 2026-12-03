'use strict';
const { parseViewerWorkspace } = require('./viewer-workspace-model.cjs');
function tenantWrite(p) {
  return [p?.genericPermissions?.ALL, p?.genericPermissions?.TENANT]
    .some(ops => Array.isArray(ops) && ops.some(op => op === 'WRITE' || op === 'ALL'));
}
async function reasonAccess({ax,base,auth,user,assetId,getAdminToken}) {
  const headers = {'X-Authorization': 'Bearer ' + auth.userToken};
  const permissions = (await ax.get(base + '/api/permissions/allowedPermissions', {headers,timeout:15000})).data;
  if (tenantWrite(permissions.userPermissions)) return {canPrepare:true,canAnnotate:true,delegated:false};
  if (!getAdminToken || !auth.userId || !auth.tenantId || user.id?.id !== auth.userId)
    return {canPrepare:false,canAnnotate:false,delegated:false};
  const serviceToken = await getAdminToken();
  const serviceHeaders = {'X-Authorization':'Bearer ' + serviceToken};
  const nativeUser = (await ax.get(base + '/api/user/' + auth.userId,{headers:serviceHeaders,timeout:15000})).data;
  if (nativeUser.id?.id !== auth.userId || nativeUser.tenantId?.id !== auth.tenantId)
    throw Object.assign(new Error('Account scope could not be verified.'), {status:403});
  const rows = (await ax.get(base + '/api/plugins/telemetry/USER/' + auth.userId + '/values/attributes/SERVER_SCOPE?keys=viewerWorkspace',
    {headers:serviceHeaders,timeout:15000})).data;
  const profile = parseViewerWorkspace(rows.find(r => r.key === 'viewerWorkspace')?.value);
  return {canPrepare:false,canAnnotate:profile?.assets.some(a => a.assetId === assetId && a.canAnnotateDowntime === true) === true,delegated:true};
}
module.exports = {reasonAccess,tenantWrite};
