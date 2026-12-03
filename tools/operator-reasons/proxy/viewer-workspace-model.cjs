"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseViewerWorkspace = parseViewerWorkspace;
exports.viewerAllowsAsset = viewerAllowsAsset;
exports.viewerAllowsDashboard = viewerAllowsDashboard;
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
function parseViewerWorkspace(value) {
    if (value == null)
        return null;
    const p = value;
    if (p.schemaVersion !== 1 || !Array.isArray(p.assets) || p.assets.length > 50)
        throw new Error('Invalid viewer assignments.');
    const ids = new Set();
    for (const a of p.assets) {
        if (!UUID.test(a.assetId) ||
            (a.canAnnotateDowntime !== undefined && typeof a.canAnnotateDowntime !== 'boolean') ||
            ids.has(a.assetId) ||
            !Array.isArray(a.dashboardIds) ||
            a.dashboardIds.length < 1 ||
            a.dashboardIds.length > 20 ||
            new Set(a.dashboardIds).size !== a.dashboardIds.length ||
            a.dashboardIds.some((id) => typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)))
            throw new Error('Choose unique assets and at least one dashboard for each asset.');
        ids.add(a.assetId);
    }
    if (p.landing !== null &&
        (!p.landing ||
            !p.assets.some((a) => a.assetId === p.landing?.assetId && a.dashboardIds.includes(p.landing.dashboardId))))
        throw new Error('Landing dashboard must be assigned.');
    if (!p.display ||
        typeof p.display.rotate !== 'boolean' ||
        !Number.isInteger(p.display.intervalSeconds) ||
        p.display.intervalSeconds < 30 ||
        p.display.intervalSeconds > 3600)
        throw new Error('Display rotation must be between 30 and 3600 seconds.');
    return {
        schemaVersion: 1,
        assets: p.assets.map((a) => ({
            assetId: a.assetId,
            dashboardIds: [...a.dashboardIds],
            ...(a.canAnnotateDowntime === true ? { canAnnotateDowntime: true } : {}),
        })),
        landing: p.landing ? { assetId: p.landing.assetId, dashboardId: p.landing.dashboardId } : null,
        display: { rotate: p.display.rotate, intervalSeconds: p.display.intervalSeconds },
    };
}
function viewerAllowsAsset(profile, assetId) {
    return profile === null || profile.assets.some((a) => a.assetId === assetId);
}
function viewerAllowsDashboard(profile, assetId, dashboardId) {
    return (profile === null ||
        !!profile.assets.find((a) => a.assetId === assetId)?.dashboardIds.includes(dashboardId));
}
