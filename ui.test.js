'use strict';
// Logic smoke tests with minimal test doubles. CSS and browser behaviour need
// a separate manual check. Execute bundled client files as classic scripts.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
function ui() {
  const nodes=new Map();
  const ctx=new Proxy({}, {get:()=> (...args)=>{
    for(const arg of args) if(typeof arg==='number')assert.ok(Number.isFinite(arg));
  }});
  function el(){
    return {style:{},children:[],value:'',clientWidth:360,clientHeight:230,
      append(...a){this.children.push(...a);},replaceChildren(...a){this.children=a;},
      getContext(){return ctx;},getBoundingClientRect(){return {left:0};},scrollIntoView(){}};
  }
  const html=fs.readFileSync('index.html','utf8');
  for(const m of html.matchAll(/\bid="([^"]+)"/g)){
    assert.ok(!nodes.has(m[1]));nodes.set(m[1],el());
  }
  const world={document:{getElementById:id=>nodes.get(id),createElement:el},
    innerWidth:1200,addEventListener(){}};
  world.window=world;vm.createContext(world);
  for(const m of html.matchAll(/<script src="([^"]+)"/g))
    vm.runInContext(fs.readFileSync(m[1],'utf8'),world,{filename:m[1]});
  return {get:id=>nodes.get(id),model:world.LabModel};
}
test('render every scenario and plot and inspect sample values',()=>{
  const {get,model}=ui();
  for(const scenario of Object.keys(model.presets)) {
    get('preset').value=scenario;get('preset').onchange();
    assert.equal(get('error').hidden,true,get('error').textContent);
    const r=model.run(model.presets[scenario]);
    assert.equal(get('metrics').children.length,3);
    assert.equal(get('rows').children.length,Math.min(8,r.rows.length));
    for(let i=0;i<r.figures.length;i++) {
      get('plot').value=i;get('plot').onchange();
      assert.equal(get('plotTitle').textContent,r.figures[i][0]);
      get('point').value=r.rows.length-1;get('point').oninput();
      assert.equal(get('cursor').children.length,1+r.figures[i][1].length);
    }
  }
});
test('editing disables stale outputs and resetting restores them',()=>{
  const {get}=ui();
  const field=get('controls').children[0].children[1];
  field.value='';field.oninput();
  assert.equal(get('results').hidden,true);
  get('form').onsubmit({preventDefault(){}});
  assert.equal(get('error').hidden,false);
  get('reset').onclick();assert.equal(get('results').hidden,false);
});
