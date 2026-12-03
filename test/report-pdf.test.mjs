import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_REPORT_TEMPLATE,validateReportTemplate} from '../dist/app/factory/model/report-template.js';
import {availabilityPdfDefinition} from '../dist/app/factory/model/availability-pdf.js';
const end=Date.parse('2026-10-01T00:00:00+02:00');
const report={schemaVersion:1,periodId:'2026-09-30',timezone:'Europe/Oslo',periodStart:end-86400000,periodEnd:end,calculatedAt:end+300000,finalizedAt:end+300000,finalizerVersion:1,finalized:true,reportRevision:1,calendarRevision:'r1',scheduledSeconds:3600,uptimeSeconds:2700,downtimeSeconds:900,unknownSeconds:0,pendingSeconds:0,status:'COMPLETE',availabilityValid:true,availabilityPercent:75,coveragePercent:100,stateSeconds:{RUNNING:2700,IDLE:0,STOPPED:900,SETUP:0,FAULT:0}};
const context={machine:'Machine Ø1',organization:'Factory',product:'Monitoring',generatedAt:end+300000};
const build=(rows=[report],template=DEFAULT_REPORT_TEMPLATE)=>availabilityPdfDefinition(rows,template,context);
test('PDF contains exact authoritative percentage, duration and coverage without period aggregation',()=>{
 const pdf=build();const text=JSON.stringify(pdf.content);assert.ok(text.includes('75.0%'));assert.ok(text.includes('0h 45m'));assert.ok(text.includes('100.0%'));assert.ok(text.includes('Machine Ø1'));
});
test('Incomplete coverage cannot leak a retained percentage into PDF',()=>{
 const r={...report,uptimeSeconds:0,downtimeSeconds:0,unknownSeconds:3600,availabilityValid:false,status:'INCOMPLETE',stateSeconds:{RUNNING:0,IDLE:0,STOPPED:0,SETUP:0,FAULT:0}};
 const text=JSON.stringify(build([r]).content);assert.ok(text.includes('Incomplete data'));assert.ok(!text.includes('75.0%'));assert.ok(text.includes('No data'));
});
test('Optional sections work while coverage and validity remain mandatory',()=>{
 const text=JSON.stringify(build([report],{...DEFAULT_REPORT_TEMPLATE,showStates:false,showEvidence:false}).content);assert.ok(!text.includes('State durations'));assert.ok(text.includes('Coverage'));
 assert.ok(JSON.stringify(build([report],{...DEFAULT_REPORT_TEMPLATE,showEvidence:true}).content).includes('Calendar revision: r1'));
});
test('Malformed and provisional rows fail closed before generating PDF',()=>{
 assert.throws(()=>build([]));assert.throws(()=>build([{...report,finalized:false}]));assert.throws(()=>build([{...report,pendingSeconds:10}]));
});
test('Template validation bounds content, normalizes text and rejects invalid colors and versions',()=>{
 assert.equal(validateReportTemplate({...DEFAULT_REPORT_TEMPLATE,title:' Report '}).title,'Report');
 for(const delta of [{title:''},{title:'x'.repeat(81)},{footer:'x'.repeat(161)},{accent:'javascript:1'},{orientation:'wide'},{version:2},{showLogo:'yes'}])assert.throws(()=>validateReportTemplate({...DEFAULT_REPORT_TEMPLATE,...delta}));
});
