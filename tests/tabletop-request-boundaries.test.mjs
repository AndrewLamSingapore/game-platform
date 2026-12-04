import test from 'node:test';
import assert from 'node:assert/strict';
import {createTabletopHttpHandler, validateTabletopRequest} from '../supabase/functions/_shared/tabletop-service.js';
const id='12345678-1234-1234-1234-123456789abc';
const payload={operation:'ACTION',session_id:id,client_request_id:id,expected_revision:0,action:{type:'END_TURN'}};
for(const type of ['constructor','__proto__','toString',null,[]]){
  test('invalid action '+JSON.stringify(type),()=>assert.throws(()=>validateTabletopRequest({...payload,action:{type}}),{code:'invalid_action',status:400}));
}
let calls=0;
const handler=createTabletopHttpHandler({authenticate:async()=>id,rpc:async()=>{calls++;throw Error('RPC must not run');}});
const request=body=>new Request('https://example.invalid/tabletop',{method:'POST',headers:{Authorization:'Bearer fixture'},body,duplex:'half'});
test('oversized streaming body rejected before consuming entire stream',async()=>{
  let produced=0,cancelled=false;
  const body=new ReadableStream({pull(controller){produced++;controller.enqueue(new Uint8Array(4096));if(produced>=10)controller.close();},cancel(){cancelled=true;}});
  const response=await handler(request(body));
  assert.equal(response.status,413);
  assert.equal((await response.json()).error,'payload_too_large');
  assert.ok(produced<10);
  assert.equal(cancelled,true);
  assert.equal(calls,0);
});
test('UTF-8 byte limit cannot be bypassed by multibyte characters',async()=>{
  const response=await handler(request(JSON.stringify({text:'水'.repeat(3000)})));
  assert.equal(response.status,413);assert.equal(calls,0);
});
test('malformed UTF-8 fails closed',async()=>{
  const response=await handler(request(new Uint8Array([0xff])));
  assert.equal(response.status,400);assert.equal((await response.json()).error,'invalid_json');assert.equal(calls,0);
});
test('complete valid-size malformed request is rejected without RPC',async()=>{
  const response=await handler(request(JSON.stringify({...payload,action:{type:'constructor'}})));
  assert.equal(response.status,400);assert.equal((await response.json()).error,'invalid_action');assert.equal(calls,0);
});
