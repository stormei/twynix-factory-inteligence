"use strict";
const {gzipSync,gunzipSync}=require('node:zlib');
const {createHash}=require('node:crypto');
const STORED_LIMIT=180000,EXPANDED_LIMIT=2*1024*1024;
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
function storageError(message){throw Object.assign(new Error(message),{status:409});}
function tupleEvent(period,tuple){
 if(!Array.isArray(tuple)||![3,4].includes(tuple.length)||!Number.isSafeInteger(tuple[0])||!Number.isSafeInteger(tuple[1])||tuple[0]<0||tuple[1]<=tuple[0]||!['IDLE','STOPPED','SETUP','FAULT'].includes(tuple[2])||typeof period.periodId!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(period.periodId)||!Number.isSafeInteger(period.reportRevision)||period.reportRevision<1)throw new Error('Invalid packed interval.');
 const [start,end,state]=tuple;
 const event={start,end,state,id:hash([period.periodId,period.reportRevision,start,end,state]),seconds:(end-start)/1000};
 if(tuple.length===4){const order=tuple[3];if(typeof order!=='string'||order.split(',').sort().join(',')!=='end,id,seconds,start,state')throw new Error('Invalid packed key order.');return Object.fromEntries(order.split(',').map(k=>[k,event[k]]));}return event;
}
function pack(journal){const result=JSON.parse(JSON.stringify(journal));let count=0;
 for(const p of result.periods||[]){p.events=(p.events||[]).map(e=>{
  // Only the exact native-generated event shape is reversible. Preserve extensions/legacy IDs.
  if(!e||Object.keys(e).sort().join(',')!=='end,id,seconds,start,state')return e;
  const tuple=[e.start,e.end,e.state];if(Object.keys(e).join(',')!=='start,end,state,id,seconds')tuple.push(Object.keys(e).join(','));let restored;try{restored=tupleEvent(p,tuple);}catch{return e;}
  if(JSON.stringify(restored)!==JSON.stringify(e))return e;count++;return tuple;
 });}return {value:result,count};}
function unpack(journal){
 if(journal?.schemaVersion!==1||!Array.isArray(journal.periods)||journal.periods.length>62)throw new Error('Invalid packed journal.');
 let size=Buffer.byteLength(JSON.stringify(journal));
 for(const p of journal.periods){if(!Array.isArray(p.events)||p.events.length>10000)throw new Error('Invalid packed day.');p.events=p.events.map(e=>{
  if(!Array.isArray(e))return e;const restored=tupleEvent(p,e);size+=Buffer.byteLength(JSON.stringify(restored))-Buffer.byteLength(JSON.stringify(e));if(size>EXPANDED_LIMIT)throw new Error('Expanded journal limit.');return restored;
 });}return journal;
}
function decodeJournal(value){const raw=typeof value==='string'?JSON.parse(value):value;if(![2,3].includes(raw?.schemaVersion))return raw;
 if(raw.encoding!==(raw.schemaVersion===3?'gzip-base64-event-tuples-v1':'gzip-base64')||typeof raw.data!=='string'||Buffer.byteLength(JSON.stringify(raw))>STORED_LIMIT||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(raw.data))storageError('Downtime review storage is invalid. Saved records were retained.');
 try{const bytes=gunzipSync(Buffer.from(raw.data,'base64'),{maxOutputLength:EXPANDED_LIMIT});let j=JSON.parse(bytes.toString('utf8'));if(j?.schemaVersion!==1)throw new Error('Invalid journal version.');if(raw.schemaVersion===3)j=unpack(j);return j;}catch{storageError('Downtime review storage could not be decoded. Saved records were retained.');}}
function encodeJournal(journal){const json=JSON.stringify(journal);if(Buffer.byteLength(json)>EXPANDED_LIMIT)storageError('Downtime review storage is full (expanded journal limit). Saved records were retained.');if(Buffer.byteLength(json)<=STORED_LIMIT)return journal;
 let encoded={schemaVersion:2,encoding:'gzip-base64',data:gzipSync(json).toString('base64')};
 if(Buffer.byteLength(JSON.stringify(encoded))<=STORED_LIMIT)return encoded;
 const packed=pack(journal);
 if(packed.count)encoded={schemaVersion:3,encoding:'gzip-base64-event-tuples-v1',data:gzipSync(JSON.stringify(packed.value)).toString('base64')};
 if(Buffer.byteLength(JSON.stringify(encoded))>STORED_LIMIT)storageError('Downtime review storage is full (compressed journal limit). Saved records were retained.');
 if(JSON.stringify(decodeJournal(encoded))!==json)storageError('Packed journal readback did not match. Saved records were retained.');return encoded;
}
module.exports={decodeJournal,encodeJournal,STORED_LIMIT,EXPANDED_LIMIT};
