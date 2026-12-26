// Imitates iPhone Safari reporting the scroll position late: bash eng.sh late.mjs webkit [milliseconds]
import {createRequire} from 'module';const pw=createRequire('/w/')('playwright');const [,,engine,late='90']=process.argv;
const b=await pw[engine].launch(),c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),p=await c.newPage();
await p.addInitScript(late=>{const real=Object.getOwnPropertyDescriptor(window,'scrollY').get,log=[];const get=()=>{const now=performance.now(),v=real.call(window);log.push([now,v]);while(log.length>1&&log[1][0]<now-late)log.shift();return log[0][1]};Object.defineProperty(window,'scrollY',{get,configurable:true});window.realY=()=>real.call(window)},+late);
await p.goto('http://localhost:3111/');await p.waitForSelector('.flight.ready',{timeout:90000});const ys=[];let stuck=0,run=0;
for(let i=0;i<50;i++){await p.waitForTimeout(1000);const y=Math.round(await p.evaluate(()=>realY()));if(i>5&&y-ys.at(-1)<3){run++;stuck=Math.max(stuck,run)}else run=0;ys.push(y)}
await p.evaluate(()=>scrollTo({top:6000,behavior:'instant'}));await p.waitForTimeout(7000);await p.touchscreen.tap(200,300);await p.waitForTimeout(600);const t1=await p.evaluate(()=>realY());await p.waitForTimeout(2000);const t2=await p.evaluate(()=>realY());await p.waitForTimeout(4500);const t3=await p.evaluate(()=>realY());console.log(t2-t1<3&&t3>t2+20?'ok   a finger stops it, then it goes on':'FAIL finger',t1,t2,t3);
console.log(ys.join(' '));console.log(stuck>=2?`STUCK for ${stuck} s`:'ALL OK, never stuck');await b.close();
