// How evenly the text moves while auto scroll is slow: bash eng.sh even.mjs webkit
// 3D drawing is off, so only the scrolling is measured. "uneven" is how far each step is from its neighbours' average, in pixels.
import {createRequire} from 'module';const pw=createRequire('/w/')('playwright');const [,,engine]=process.argv;
const b=await pw[engine].launch(),c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:3}),p=await c.newPage();await p.goto('http://localhost:3111/');await p.waitForSelector('.flight.ready',{timeout:90000});
const r=await p.evaluate(async()=>{island.world.renderer.render=()=>{};document.querySelector('.flight canvas').style.display='none';const s=document.querySelector('#harbour .stop-card'),out=[];
 await new Promise(done=>{const t0=performance.now();const f=now=>{const y=s.getBoundingClientRect().top;if(now-t0>4000)out.push([now,y]);if(now-t0<13000)setTimeout(()=>requestAnimationFrame(f),0);else done()};requestAnimationFrame(f)});return out});
const v=[];for(let i=1;i<r.length;i++){const dt=r[i][0]-r[i-1][0];if(dt>0)v.push([(r[i-1][1]-r[i][1])/dt*16.7,dt])}
let n=0,sum=0,stops=0;for(let i=3;i<v.length-3;i++){const near=v.slice(i-3,i+4).reduce((a,x)=>a+x[0],0)/7;if(near>.3&&near<4){n++;sum+=(v[i][0]-near)**2;if(v[i][0]<.05)stops++}}
console.log(engine,'slow frames',n,'uneven',Math.sqrt(sum/n).toFixed(3),'px, frames that stood still',(stops/n*100).toFixed(0)+'%','longest frame',Math.max(...v.map(x=>x[1])).toFixed(0)+'ms');await b.close();
