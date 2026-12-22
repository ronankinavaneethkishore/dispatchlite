'use strict';
// Same code runs in Node and in a browser. No network or third-party runtime.
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LabModel = factory();
})(globalThis, function() {
  const field = (name,label,value,min,max,step='any') => ({name,label,value,min,max,step});
  function check(condition,message) {
    if (!condition) throw new Error(message);
  }
  function run(input={}) {
    check(input && typeof input==='object' && !Array.isArray(input),'Provide a settings object.');
    const values = {};
    for (const key of Object.keys(input))
      check(fields.some(f=>f.name===key),'Unknown setting: '+key);
    for (const f of fields) {
      const value = Object.hasOwn(input,f.name) ? input[f.name] : f.value;
      if (typeof f.value==='string') {
        check(typeof value==='string' && value.trim() && value.length<=30000,'Check '+f.label+'.');
      } else {
        check(Number.isFinite(value) && value>=f.min && value<=f.max &&
          (f.step!==1 || Number.isInteger(value)),
          f.label+' must be '+(f.step===1?'an integer ':'')+'from '+f.min+' to '+f.max+'.');
      }
      values[f.name]=value;
    }
    const result=compute(values);
    check(result.rows.every(r=>r.length===result.columns.length && r.every(Number.isFinite)),
      'Non-finite result. Check the parameter ranges.');
    return {name,settings:values,...result};
  }

function table(text,columns,limit=1440) {
    const lines=text.trim().split(/\r?\n/);
    check(lines.length<=limit,'Provide at most '+limit+' input rows.');
    return lines.map((line,i)=>{
      const parts=line.trim().split(/[\t,;]/).map(v=>v.trim());
      check(parts.length===columns && parts.every(v=>/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v)
        && Number.isFinite(Number(v)) && Math.abs(Number(v))<=1e6),
        'Line '+(i+1)+' needs '+columns+' finite numeric values separated by commas.');
      return parts.map(Number);
    });
  }

const name='DispatchLite', category='Energy scheduling';
  const question='Which hours should a simulated battery serve?';
  const intro='Plan a storage schedule with the same initial and final charge. Compare it with the cost of importing the load directly.';
  const example='2,0,3\n2,0,3\n3,0,4\n3,2,5\n3,6,5\n4,6,6\n5,2,9\n6,0,12\n3,0,10\n2,0,4';
  const fields=[
    field('capacity','Capacity (kWh)',4,1,30,1),field('initial','Initial and final energy (kWh)',1,0,30),
    field('rate','Storage change limit (kWh/h)',2,0.25,30),
    field('eta','One-way efficiency (%)',95,50,100),
    field('wear','Discharge cost (units/kWh stored)',0.1,0,1000),
    field('profile','Hourly rows · load kWh, solar kWh, cost per grid kWh',example)
  ];
  const presets={'Solar shift':{},'Flat tariff':{profile:'2,0,4\n2,0,4\n2,0,4'},
    'Two hours':{profile:'0,0,2\n2,0,10',initial:0,capacity:2,eta:100,wear:0}};
  const step=0.25;

  function compute(s) {
    const data=table(s.profile,3,168), n=data.length, eta=s.eta/100;
    check(data.every(r=>r.every(v=>v>=0)),'Hourly inputs must be non-negative.');
    check(s.initial<=s.capacity && Number.isInteger(s.initial/step),'Initial energy must fit the battery in 0.25 kWh steps.');
    const levels=s.capacity/step+1, start=s.initial/step;
    const next=Array.from({length:n},()=>new Int16Array(levels).fill(-1));
    let tail=Array(levels).fill(Infinity);
    tail[start]=0;
    const limit=Math.floor(s.rate/step);
    // AC energy imported over one hour. A negative transition discharges.
    function transition(t,from,to) {
      const [load,pv,price]=data[t], delta=step*(to-from);
      const demand=load-pv+(delta>0?delta/eta:delta*eta);
      if (delta<0 && demand < -1e-10) return null; // no dumping battery energy
      const grid=Math.max(0,demand), spill=Math.max(0,-demand);
      return {grid,spill,cost:grid*price+Math.max(0,-delta)*s.wear};
    }
    for(let t=n-1;t>=0;t--) {
      const now=Array(levels).fill(Infinity);
      for(let from=0;from<levels;from++) {
        for(let to=Math.max(0,from-limit);to<=Math.min(levels-1,from+limit);to++) {
          if(!Number.isFinite(tail[to])) continue;
          const action=transition(t,from,to);
          if(!action)continue;
          const cost=action.cost+tail[to];
          if(cost<now[from]-1e-10 || (Math.abs(cost-now[from])<=1e-10 && to===from)) {
            now[from]=cost; next[t][from]=to;
          }
        }
      }
      tail=now;
    }
    let state=start,base=0;
    const rows=data.map(([load,pv,price],t)=>{
      const target=next[t][state];
      check(target>=0,'No feasible schedule.');
      const {grid,spill,cost}=transition(t,state,target);
      base+=Math.max(load-pv,0)*price;
      const row=[t,load,pv,price,grid,state*step,target*step,spill,cost];
      state=target;
      return row;
    });
    return {
      columns:['hour','load','solar','price','grid','start_kWh','end_kWh','spill','cost'],rows,
      metrics:[['Direct cost',base,'units'],['Scheduled cost',tail[start],'units'],['Difference',base-tail[start],'units']],
      figures:[['Hourly energy',[1,2,4],'kWh','step'],['End of hour charge',[6],'kWh','step'],['Grid price',[3],'units/kWh','step']],
      insight:'Dynamic programming searches 0.25 kWh storage increments. Surplus solar may be curtailed. The model allows grid charging and no exports. Costs are illustrative.',
      direct:base,optimized:tail[start],step
    };
  }

function csv(result) {
    return [result.columns.join(','),...result.rows.map(row=>row.join(','))].join('\n')+'\n';
  }
  return {name,category,question,intro,fields,presets,run,csv};
});
