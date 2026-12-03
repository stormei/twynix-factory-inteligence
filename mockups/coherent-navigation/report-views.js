import { inventory, reportLink, investigationLink } from './model.mjs';
import { sampleReport } from './report-data.mjs';
import { escape as e, heading, button, link } from './ui.js';
export function reports(s, r) {
  const assets = inventory(s.role, s.data).assets.filter((a) => a.state),
    id = r.query.asset || assets[0]?.id,
    a = assets.find((a) => a.id === id);
  const type = r.query.type === 'downtime' ? 'downtime' : 'availability',
    period = r.query.period === '31' ? '31' : '7';
  const report = sampleReport(a, type, period);
  return `${heading('Reports', report ? button('export', 'Export', 'quiet') : '')}
 <div class="report-controls"><label>Report<select id="report-type">${[
   ['availability', 'Availability'],
   ['downtime', 'Downtime'],
 ]
   .map(([v, l]) => `<option value="${v}" ${v === type ? 'selected' : ''}>${l}</option>`)
   .join(
     '',
   )}</select></label><label>Asset<select id="report-asset">${!a ? '<option value="" disabled selected>Choose an asset</option>' : ''}${assets.map((a) => `<option value="${a.id}" ${a.id === id ? 'selected' : ''}>${e(a.name)}</option>`).join('')}</select></label><label>Period<select id="report-period"><option value="7" ${period === '7' ? 'selected' : ''}>Last 7 completed days</option><option value="31" ${period === '31' ? 'selected' : ''}>Last 31 completed days</option></select></label></div>
 ${report ? reportResults(report, id) : '<section class="empty"><h2>No availability report for this asset</h2><p>Select an asset with configured state monitoring and a production calendar.</p></section>'}`;
}
function reportResults(report, id) {
  return `<section class="surface"><header class="content-heading"><div><h2>${report.type === 'downtime' ? 'Downtime' : 'Availability'}</h2><span class="muted">${e(report.asset)} · Europe/Oslo</span><span class="print-scope">Last ${report.period} completed days · Sample data</span></div></header>
 ${report.type === 'downtime' ? '<div class="report-summary"><strong>42m</strong><span>Recorded downtime</span><span class="muted">2 sample stops</span></div>' : ''}
 <div class="report-table" tabindex="0" role="region" aria-label="Report results"><table><thead><tr>${(report.type === 'downtime' ? ['Day / stop', 'Duration', 'Reason', ''] : ['Completed day', 'Scheduled', 'Running', 'Availability']).map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${report.rows.map((row) => (report.type === 'downtime' ? `<tr><td>${row.day}<small>${row.start}–${row.end}</small></td><td>${row.duration}</td><td>${row.reason}</td><td>${link(investigationLink(reportLink(id, report.type, report.period), row.start + '–' + row.end), 'Investigate →')}</td></tr>` : `<tr><td>${row.day}</td><td>${row.scheduled}</td><td>${row.running}</td><td><strong>${row.availability}</strong></td></tr>`)).join('')}</tbody></table></div><div class="quiet-footer"><span>${report.rows.length} sample ${report.type === 'downtime' ? 'stops' : 'completed days'}</span></div></section>`;
}
