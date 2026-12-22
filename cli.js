#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const model = require('./model');
const [file, option, ...extra] = process.argv.slice(2);
const usage='Usage: node cli.js [scenario.json] [--csv]';
try {
  if(file==='--help') {console.log(usage);process.exit(0);}
  if(extra.length || (option && option!=='--csv')) throw Error(usage);
  let settings={};
  if(file && file!=='--csv') {
    const stat=fs.statSync(file);
    if(!stat.isFile()||stat.size>512*1024) throw Error('Use a JSON file up to 512 KiB.');
    settings=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
  }
  const result=model.run(settings);
  if(option==='--csv'||file==='--csv')process.stdout.write(model.csv(result));
  else console.log(JSON.stringify(result,null,2));
} catch(error) {
  console.error(model.name+': '+error.message);
  process.exitCode=1;
}
