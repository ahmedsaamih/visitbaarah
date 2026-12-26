import {World} from "/home/ubuntu/projects/visitbaarah/components/island/world";
import {SPOTS} from "/home/ubuntu/projects/visitbaarah/components/island/spots";
(window as any).start=async(phone:boolean)=>{const c=document.querySelector("canvas")!;const w=new World(c,Object.keys(SPOTS) as any,phone);w.resize(innerWidth,innerHeight,1);await w.load();await w.loadReef();(window as any).w=w};
