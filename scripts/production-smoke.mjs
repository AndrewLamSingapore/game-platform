import assert from 'node:assert/strict';
const base=(process.env.LIVING_WORLDS_URL||process.env.GAME_PLATFORM_URL||'https://living-worlds-andrew-lam-singapore.vercel.app').replace(/\/$/,'');
const response=await fetch(`${base}/api/health`,{signal:AbortSignal.timeout(Number(process.env.SMOKE_TIMEOUT_MS||15000))});
assert.equal(response.status,200);const health=await response.json();assert.equal(health.ok,true);assert.equal(health.product,'living-worlds');assert.equal(health.simulation,'bounded-v1');
if(process.env.EXPECTED_REVISION)assert.equal(health.revision,process.env.EXPECTED_REVISION);
console.log(`Living Worlds production smoke passed: ${health.revision||'revision unavailable'}`);
