import {fork} from 'node:child_process';import fs from 'node:fs';
const L=JSON.parse(fs.readFileSync('lines.json'));const w=fork('/home/claude/vs/desktop/voice/worker.mjs',[],{serialization:'advanced'});
let n=0;const P={};w.on('message',m=>{if(m.ready)return go();if(m.event)return;const p=P[m.id];if(p){delete P[m.id];m.ok?p[0](m.value):p[1](new Error(m.error))}});
const call=(method,params)=>new Promise((a,b)=>{const id=++n;P[id]=[a,b];w.send({id,method,params:{...params,dataDir:'/home/claude/vo/data'}})});
async function go(){await call('install',{});console.log('ready');
for(const take of [1,2,3])for(const f of ['fp','nl'])for(const [k,text,mood] of L[f].lines){const o=`raw/${f}${k}_${take}.f32`;if(fs.existsSync(o))continue;
const t=Date.now();try{const r=await call('say',{key:L[f].bank,bank:L[f].bank,text,mood,take,moodAmount:.8,lang:'en'});const a=r.pcm;fs.writeFileSync(o,Buffer.from(a.buffer,a.byteOffset,a.byteLength));console.log(o,(a.length/24000).toFixed(2)+'s audio',((Date.now()-t)/1000|0)+'s')}catch(e){console.log('ERR',o,e.message)}}
console.log('DONE');process.exit(0)}
