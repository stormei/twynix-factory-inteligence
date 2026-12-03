import '@angular/compiler';
import assert from 'node:assert/strict';
import test from 'node:test';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom, of, throwError } from 'rxjs';
import { loadMachineCalculatedFields } from '../dist/app/core/api/calculated-field-query.js';

test('4.4 calculated-field reads use the Studio endpoint and every page', async () => {
  const calls = [];
  const http = {get(path, {params}) {
    calls.push([path, params.get('page'), params.get('type')]);
    return of(params.get('page') === '0' ? {data:[{name:'Unrelated'}],hasNext:true} : {data:[{name:'Factory machine state'}],hasNext:false});
  }};
  const result = await firstValueFrom(loadMachineCalculatedFields(http, 'machine-id'));
  assert.deepEqual(result.data.map(field => field.name), ['Unrelated','Factory machine state']);
  assert.deepEqual(calls, [['/api/calculatedField/ASSET/machine-id','0','SCRIPT'],['/api/calculatedField/ASSET/machine-id','1','SCRIPT']]);
});
test('older server missing the modern read endpoint uses its legacy route', async () => {
  const calls = [];
  const http = {get(path) {
    calls.push(path);
    return calls.length === 1 ? throwError(() => new HttpErrorResponse({status:404})) : of({data:[],hasNext:false});
  }};
  await firstValueFrom(loadMachineCalculatedFields(http, 'id'));
  assert.deepEqual(calls, ['/api/calculatedField/ASSET/id','/api/ASSET/id/calculatedFields']);
});
test('permission and transport errors never use another route or token', async () => {
  for (const status of [401,403,500,0]) {
    let calls = 0;
    const http = {get() { calls++; return throwError(() => new HttpErrorResponse({status})); }};
    await assert.rejects(firstValueFrom(loadMachineCalculatedFields(http, 'id')));
    assert.equal(calls,1);
  }
});
test('malformed and non-progressing pages fail instead of reporting no mapping', async () => {
  for (const result of [{data:[]}, {data:null,hasNext:false}, {data:[],hasNext:true}]) {
    await assert.rejects(firstValueFrom(loadMachineCalculatedFields({get:() => of(result)}, 'id')), /Invalid ThingsBoard/);
  }
});

test('a missing asset is not mistaken for an unavailable endpoint', async () => {
  let calls = 0;
  const http = {get() { calls++; return throwError(() => new HttpErrorResponse({status:404,error:{message:'Asset with id [id] is not found'}})); }};
  await assert.rejects(firstValueFrom(loadMachineCalculatedFields(http,'id')));
  assert.equal(calls,1);
});
