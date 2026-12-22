'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {run,csv}=require('./model');
const near=(a,b,tol=1e-8)=>assert.ok(Number.isFinite(a) && Math.abs(a-b)<tol,a+' vs '+b);
test('each shipped example gives finite data with valid plot and CSV dimensions',()=>{
  for(const file of fs.readdirSync('.').filter(f=>f.endsWith('.json') && f!=='package.json')) {
    const r=run(JSON.parse(fs.readFileSync(file,'utf8')));
    assert.ok(r.rows.length);
    assert.ok(r.figures.every(f=>f[1].every(i=>i>0&&i<r.columns.length)));
    const output=csv(r).trim().split('\n');
    assert.equal(output.length,r.rows.length+1);
    assert.ok(output.every(line=>line.split(',').length===r.columns.length));
    assert.deepEqual(output[1].split(',').map(Number),r.rows[0]);
  }
});
test('reject invalid or unknown settings',()=>{
  assert.throws(()=>run({unknown:2}),/Unknown/);
  assert.throws(()=>run(null),/object/);
  assert.throws(()=>run([]),/object/);
});
test('calling twice does not leak simulation state',()=>assert.deepEqual(run().rows,run().rows));
test('CLI produces clean CSV with header',()=>{
  const out=require('node:child_process').execFileSync(process.execPath,['cli.js','default.json','--csv'],{encoding:'utf8'});
  assert.equal(out,csv(run()));
});
test('two-hour ideal arbitrage has known optimum',()=>{
  const r=run({capacity:2,initial:0,eta:100,wear:0,profile:'0,0,2\n2,0,10'});
  near(r.optimized,4);near(r.direct,20);near(r.rows[0][6],2);near(r.rows[1][6],0);
});
test('flat tariff and losses favour idle storage',()=>{
  const r=run({profile:'2,0,2\n4,0,2\n3,0,2'});near(r.optimized,r.direct);
});
test('storage, grid balance, terminal charge and total cost',()=>{
  const r=run(),{rate,capacity,initial,eta}=r.settings;
  let state=initial, cost=0;
  for(const [,load,pv,,grid,a,b,spill,c] of r.rows){
    near(a,state);assert.ok(grid>=0&&spill>=0&&b>=0&&b<=capacity&&Math.abs(a-b)<=rate);
    near(grid+pv-spill,load+(b>a?(b-a)*100/eta:(b-a)*eta/100));
    state=b;cost+=c;
  }
  near(state,initial);near(cost,r.optimized);
});
test('brute force agrees with the discrete optimizer for a three-hour day',()=>{
  const r=run({capacity:1,initial:0,eta:100,wear:0,profile:'1,0,3\n1,2,4\n1,0,9'});
  let best=Infinity;
  for(let a=0;a<=1;a+=0.25) for(let b=a;b<=1;b+=0.25)
    best=Math.min(best,3*(1+a)+4*Math.max(b-a-1,0)+9*(1-b));
  near(r.optimized,best);
});
test('prohibit dumping stored energy to simulate an export',()=>{
  const r=run({profile:'0,10,5\n0,4,8'});assert.ok(r.rows.every(x=>x[6]===1));
});
test('reject impossible initial energy and negative input',()=>{
  assert.throws(()=>run({initial:5}));assert.throws(()=>run({initial:0.3}));
  assert.throws(()=>run({profile:'1,2,-1'}));
});
