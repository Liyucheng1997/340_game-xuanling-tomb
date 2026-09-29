import { blocked } from './state.js';
// A small breadth-first grid is sufficient for this room and prevents corner cutting.
export function findPath(start, end, obstacles) {
  const sx=Math.round(start.x),sz=Math.round(start.z),tx=Math.round(end.x),tz=Math.round(end.z);
  const key=(x,z)=>`${x},${z}`, queue=[[sx,sz]],prev=new Map([[key(sx,sz),null]]);
  let found=null;
  for(let i=0;i<queue.length;i++){
    const [x,z]=queue[i];if(Math.hypot(x-tx,z-tz)<1.1){found=[x,z];break;}
    for(const [dx,dz] of [[0,1],[1,0],[-1,0],[0,-1]]){
      const nx=x+dx,nz=z+dz,k=key(nx,nz);if(prev.has(k)||blocked(nx,nz,obstacles,.58))continue;
      prev.set(k,[x,z]);queue.push([nx,nz]);
    }
  }
  if(!found)return [];
  const path=[];let p=found;while(p){path.push({x:p[0],z:p[1]});p=prev.get(key(...p));}path.reverse();return path.slice(1);
}
