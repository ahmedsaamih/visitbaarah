// Plain JavaScript on purpose: the site's build type-checks every .ts file, and these paths exist only on the mini PC.
import {World} from "/home/ubuntu/projects/visitbaarah/components/island/world";
import {SPOTS} from "/home/ubuntu/projects/visitbaarah/components/island/spots";
window.start=async(phone)=>{const c=document.querySelector("canvas");const w=new World(c,Object.keys(SPOTS),phone);w.resize(innerWidth,innerHeight,1);await w.load();await w.loadReef();window.w=w};
