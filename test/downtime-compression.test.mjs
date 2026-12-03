import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {gzipSync} from 'node:zlib';
import {decodeDowntimeStorage} from '../dist/app/factory/model/downtime-journal-storage.js';
const require=createRequire(import.meta.url);
const {encodeJournal,decodeJournal}=require('../tools/downtime-storage/proxy/downtime-journal-storage.js');
const fixture=()=>({schemaVersion:1,revision:7,periods:[{periodId:'2026-10-01',status:'READY',events:Array.from({length:1800},(_,i)=>({id:String(i).padStart(64,'0'),start:1000+i*2000,end:2000+i*2000,state:'STOPPED',seconds:1})),history:[{eventId:'0'.repeat(64),revision:1,note:'Ø厂',actorId:'native-caller',at:1000}]}]});
test('Legacy JSON stays readable; large journals compress losslessly without losing events or annotations',async()=>{
 const small={schemaVersion:1,revision:0,periods:[]};
 assert.deepEqual(encodeJournal(small),small);
 assert.deepEqual(await decodeDowntimeStorage(JSON.stringify(small)),small);
 const journal=fixture();const original=structuredClone(journal);
 assert.ok(Buffer.byteLength(JSON.stringify(journal))>180000);
 const encoded=encodeJournal(journal);
 assert.equal(encoded.schemaVersion,2);
 assert.ok(Buffer.byteLength(JSON.stringify(encoded))<180000);
 assert.deepEqual(decodeJournal(JSON.stringify(encoded)),journal);
 assert.deepEqual(await decodeDowntimeStorage(encoded),journal);
 assert.deepEqual(journal,original);
});
test('Corrupt encodings and decompression bombs fail without returning partial journal data',async()=>{
 for(const value of [{schemaVersion:2,encoding:'other',data:'AA=='},{schemaVersion:2,encoding:'gzip-base64',data:'bad!'}, {schemaVersion:2,encoding:'gzip-base64',data:'AA=='}]) {
  assert.throws(()=>decodeJournal(value));await assert.rejects(decodeDowntimeStorage(value));
 }
 const bomb={schemaVersion:2,encoding:'gzip-base64',data:gzipSync('x'.repeat(2*1024*1024+1)).toString('base64')};
 assert.throws(()=>decodeJournal(bomb));await assert.rejects(decodeDowntimeStorage(bomb));
 assert.throws(()=>encodeJournal({schemaVersion:1,extra:'x'.repeat(2*1024*1024)}),/storage is full/);
});
