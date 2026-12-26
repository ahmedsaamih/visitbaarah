// The way to the last view and the last view itself: bash eng.sh end.mjs webkit 390x844
import {createRequire} from 'module';const pw=createRequire('/w/')('playwright');const [,,engine,size]=process.argv,[width,height]=size.split('x').map(Number);
const b=await pw[engine].launch(engine==='chromium'?{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}:{}),p=await b.newPage({viewport:{width,height}});p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>m.type()==='error'&&console.log(m.text().slice(0,400)));
await p.goto('http://localhost:3111/');await p.waitForSelector('.flight.ready',{timeout:90000});await p.locator('.motion').click();
for(const back of [1.0,0.55,0]){await p.evaluate(([back])=>{const c=document.querySelector('#leaving .stop-card').getBoundingClientRect();scrollTo({top:c.top+scrollY-innerHeight*(.42+back),behavior:'instant'})},[back]);await p.waitForTimeout(12000);await p.screenshot({path:`out/end-${width}-${back}.png`})}
await b.close();
