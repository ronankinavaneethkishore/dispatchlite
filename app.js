'use strict';
(() => {
  const get=id=>document.getElementById(id);
  const M=window.LabModel;
  const colors=['#62e5c5','#ffbc6b','#bcc1ff'];
  const inputs=new Map();
  const size=8;
  let result,page=0,index=0,left=0,width=0,request=0;
  function el(tag,value) {
    const node=document.createElement(tag);
    if(value!==undefined) node.textContent=String(value);
    return node;
  }
  function option(label,value) {
    const o=el('option',label);o.value=value;return o;
  }
  function fmt(v) {
    if(typeof v!=='number') return v;
    if(v===0)return '0';
    if(Math.abs(v)<1e-4 || Math.abs(v)>=1e6)return v.toExponential(3);
    return String(+v.toPrecision(6));
  }
  function metric(v) {
    if(typeof v!=='number'||Math.abs(v)<0.01 || Math.abs(v)>9999)return fmt(v);
    return Number(v.toFixed(3)).toString();
  }
  function text(node,value,color) {
    const span=el('span',value);
    span.style.color=color;node.append(span);
  }
  for(const key of Object.keys(M.presets)) get('preset').append(option(key,key));
  get('preset').append(option('Custom settings',''));
  for(const f of M.fields) {
    const box=el('div');
    const label=el('label',f.label), isText=typeof f.value==='string';
    const input=el(isText && f.name!=='probe'?'textarea':'input');
    input.id='setting-'+f.name;
    label.htmlFor=input.id;
    input.required=true;
    if(isText) {
      box.className='wide';
      input.rows=Math.min(10,Math.max(3,f.value.split('\n').length));
      input.spellcheck=false;
      input.maxLength=30000;
    } else {
      input.type='number';input.min=f.min;input.max=f.max;input.step=f.step;
    }
    input.oninput=()=>{
      request++;
      get('preset').value='';
      get('status').textContent='Settings changed. Run again to refresh results and exports.';
      get('error').hidden=true;
      get('results').hidden=true;
    };
    inputs.set(f.name,input);
    box.append(label,input);get('controls').append(box);
  }
  function fail(err) {
    get('error').hidden=false;
    get('error').textContent=err.message;
    get('results').hidden=true;
    get('status').textContent=err.message;
  }
  function apply(settings,fill=false) {
    try {
      result=M.run(settings);
      if(fill) for(const [name,node] of inputs)node.value=String(result.settings[name]);
      get('error').hidden=true;
      get('results').hidden=false;
      get('status').textContent=result.rows.length.toLocaleString('en-US')+' rows calculated locally.';
      get('metrics').replaceChildren(...result.metrics.map(([title,v,u])=>{
        const card=el('div');card.className='metric';
        card.append(el('span',title),el('strong',metric(v)),el('small',u?' '+u:''));
        return card;
      }));
      get('plot').replaceChildren(...result.figures.map(([name],i)=>option(name,String(i))));
      get('plot').value='0';
      get('plot').hidden=result.figures.length<2;
      const headers=el('tr');
      for(const column of result.columns)headers.append(el('th',column));
      get('header').replaceChildren(headers);
      get('insight').textContent=result.insight;
      index=0;page=0;get('point').max=result.rows.length-1;
      renderTable();draw();
    }catch(error){fail(error);}
  }
  function renderTable() {
    const r=result.rows, start=page*size;
    get('rows').replaceChildren(...r.slice(start,start+size).map((row,i)=>{
      const tr=el('tr');if(index===start+i)tr.className='pick';
      for(const n of row)tr.append(el('td',fmt(n)));
      tr.onclick=()=>inspect(start+i);
      return tr;
    }));
    get('prev').disabled=page===0;get('next').disabled=start+size>=r.length;
    get('range').textContent=(start+1)+'–'+Math.min(r.length,start+size)+' of '+r.length;
  }
  function draw(){
    if(!result || get('results').hidden)return;
    const [heading,ids,unit,mode]=result.figures[Number(get('plot').value)];
    const rows=result.rows, col=result.columns, n=rows.length;
    get('plotTitle').textContent=heading;
    get('point').value=index;
    const canvas=get('canvas'),w=canvas.clientWidth,h=canvas.clientHeight;
    if(w<90||h<80)return;
    const dpi=Math.min(window.devicePixelRatio||1,3);
    canvas.width=Math.round(w*dpi);canvas.height=Math.round(h*dpi);
    const ctx=canvas.getContext('2d');
    ctx.scale(dpi,dpi);
    ctx.font='11px Arial, sans-serif';
    ctx.textBaseline='middle';
    let lo=Infinity,hi=-Infinity;
    for(const row of rows)for(const i of ids){lo=Math.min(lo,row[i]);hi=Math.max(hi,row[i]);}
    if(lo===hi){const pad=Math.max(Math.abs(lo)*0.1,0.1);lo-=pad;hi+=pad;}
    const span=hi-lo;lo-=0.06*span;hi+=0.06*span;
    const top=22,bot=h-26,right=w-8;
    left=w<370?55:64;width=right-left;
    const X=j=>left+width*(n===1?0.5:j/(n-1));
    const Y=y=>bot-(bot-top)*(y-lo)/(hi-lo);
    const line=(x,y,x2,y2,stroke)=>{
      ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();
    };
    const label=(label,x,y,align)=>{
      ctx.textAlign=align;ctx.fillStyle='#b7cddc';ctx.fillText(String(label),x,y,Math.max(48,left-5));
    };
    const short=x=>Math.abs(x)<1e-12?'0':Number(x.toPrecision(3)).toString();
    label(unit,left-6,8,'right');label(col[0],right,8,'right');
    for(let j=0;j<=4;j++){
      const v=lo+j*(hi-lo)/4;
      line(left,Y(v),right,Y(v),'#304d63');label(short(v),left-7,Y(v),'right');
    }
    const ticks=Math.min(w<420?3:5,n-1);
    for(let j=0;j<=ticks;j++) {
      const k=ticks?Math.round((n-1)*j/ticks):0;
      line(X(k),top,X(k),bot,'#304d63');label(short(rows[k][0]),X(k),bot+15,j===ticks?'right':'center');
    }
    line(X(index),top,X(index),bot,'#9bb7c5');
    get('legend').replaceChildren();get('cursor').replaceChildren();
    text(get('cursor'),col[0]+' '+fmt(rows[index][0]),'#e4eff5');
    ids.forEach((key,i)=>{
      const color=colors[i], item=el('span'), mark=el('i');
      mark.style.backgroundColor=color;
      item.append(mark,el('span',col[key]));get('legend').append(item);
      ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=2;
      ctx.setLineDash(i===1?[7,4]:i===2?[3,3]:[]);
      rows.forEach((row,k)=>{
        if(k===0)ctx.moveTo(X(k),Y(row[key]));
        else {
          if(mode==='step')ctx.lineTo(X(k),Y(rows[k-1][key]));
          ctx.lineTo(X(k),Y(row[key]));
        }
      });
      ctx.stroke();ctx.setLineDash([]);
      ctx.beginPath();ctx.arc(X(index),Y(rows[index][key]),4,0,Math.PI*2);
      ctx.fillStyle=color;ctx.fill();
      text(get('cursor'),col[key]+' '+fmt(rows[index][key]),color);
    });
  }
  function inspect(j) {
    index=Math.min(result.rows.length-1,Math.max(0,j));
    page=Math.floor(index/size);
    renderTable();draw();
  }
  function choose() {
    request++;
    const key=get('preset').value;
    if(key)apply(M.presets[key],true);
  }
  function settings(){
    return Object.fromEntries(M.fields.map(f=>{
      const raw=inputs.get(f.name).value;
      return [f.name,typeof f.value==='string'?raw:raw.trim()===''?NaN:Number(raw)];
    }));
  }
  function save(file,type,data) {
    const link=el('a'),url=URL.createObjectURL(new Blob([data],{type}));
    link.download=M.name+'-'+file;
    link.href=url;document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
  }
  get('save').onclick=()=>save('data.csv','text/csv',M.csv(result));
  get('json').onclick=()=>save('result.json','application/json',JSON.stringify(result,null,2));
  get('config').onclick=()=>{
    try{
      const r=M.run(settings());
      save('settings.json','application/json',JSON.stringify(r.settings,null,2));
    }catch(e){fail(e);}
  };
  get('open').onclick=()=>get('file').click();
  get('file').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    const id=++request;
    e.target.value='';
    try {
      if(file.size>524288)throw Error('Settings file must be under 512 KiB.');
      const data=await file.text();
      if(id!==request)return;
      const saved=JSON.parse(data);
      get('preset').value='';apply(saved,true);
    } catch(err){if(id===request)fail(err);}
  };
  get('form').onsubmit=e=>{
    e.preventDefault();request++;apply(settings());
    if(!get('results').hidden && window.innerWidth<740)get('metrics').scrollIntoView({block:'start'});
  };
  get('point').oninput=()=>inspect(Number(get('point').value));
  get('canvas').onpointerdown=e=>{
    if(width>0)inspect(Math.round((e.clientX-get('canvas').getBoundingClientRect().left-left)*(result.rows.length-1)/width));
  };
  get('canvas').onkeydown=e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();inspect(index+(e.key==='ArrowLeft'?-1:1));}
  };
  get('plot').onchange=draw;
  get('next').onclick=()=>inspect((page+1)*size);
  get('prev').onclick=()=>inspect((page-1)*size);
  get('reset').onclick=()=>{get('preset').value=Object.keys(M.presets)[0];choose();};
  get('preset').onchange=choose;
  window.addEventListener('resize',draw);
  get('reset').onclick();
})();
