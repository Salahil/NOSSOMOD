import { safeGetBlock } from "../../lib/blocks.js";

const steps=[[1,0],[-1,0],[0,1],[0,-1]];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const clear=b=>b && (b.isAir || /:(short_grass|tall_grass|snow_layer|fern)$/.test(b.typeId));
function floorAt(dim,x,y,z){
    const b=safeGetBlock(dim,x,y,z);
    if(!b || clear(b) || b.isLiquid || /fire|magma|cactus|powder_snow|fence|wall$/.test(b.typeId)) return false;
    // Ignora blocos atravessáveis, inclusive flores, placas e fios.
    return !!dim.getBlockFromRay({x,y:y+1.01,z},{x:0,y:-1,z:0},{maxDistance:1.01})?.block;
}
export function catchUp(e,s,guide,now){
    const {x,y,z}=guide.location;
    if(Math.hypot(x-e.location.x,y-e.location.y,z-e.location.z)<16 || now<s.retryTeleport) return false;
    s.retryTeleport=now+20;
    for(const dy of [0,1,-1,2,-2]){
        for(const [dx,dz] of [...steps,[1,1],[-1,-1],[1,-1],[-1,1]]){
            const p={x:Math.floor(x)+dx*2+.5,y:Math.floor(y)+dy,z:Math.floor(z)+dz*2+.5};
            const dim=e.dimension;
            if(!safeGetBlock(dim,p.x,p.y,p.z)?.isAir || !safeGetBlock(dim,p.x,p.y+1,p.z)?.isAir ||
                !floorAt(dim,p.x,p.y-1,p.z) || dim.getEntities({location:p,maxDistance:4,families:["monster"],closest:1}).length) continue;
            if(e.tryTeleport(p,{checkForBlocks:true,keepVelocity:false,facingLocation:guide.location})){
                s.path=undefined;
                s.follow=false;
                return true;
            }
        }
    }
    return false;
}
function step(dim,p,x,z){
    for(const y of [p.y,p.y+1,p.y-1]){
        if(!clear(safeGetBlock(dim,x,y,z)) || !floorAt(dim,x,y-1,z)) continue;
        if(y>p.y && !clear(safeGetBlock(dim,p.x,y,p.z))) continue;
        if(y<p.y && !clear(safeGetBlock(dim,x,p.y,z))) continue;
        return {x,y,z};
    }
}

// Busca local limitada. Guarda os próximos passos para não recalcular a cada impulso.
function route(e,goal,range,threat){
    const {x,y,z}=e.location;
    const start={x:Math.floor(x)+.5,y:Math.floor(y+.1),z:Math.floor(z)+.5};
    const score=p=>distance(p,goal)+Math.abs(p.y-goal.y)*.4;
    const open=[{...start,cost:0,rank:0,prev:null}],seen=new Set();
    let best=open[0];
    for(let i=0;i<64 && open.length;i++){
        open.sort((a,b)=>b.rank-a.rank);
        const p=open.pop();
        if(score(p)<score(best)) best=p;
        if(distance(p,goal)<=range && Math.abs(p.y-goal.y)<2){best=p;break;}
        for(const [dx,dz] of steps){
            const x=p.x+dx,z=p.z+dz,key=x+","+p.y+","+z;
            if(seen.has(key)) continue;
            seen.add(key);
            const q=step(e.dimension,p,x,z);
            if(!q || (threat && distance(q,threat)<Math.min(5,distance(start,threat))-.1)) continue;
            const cost=p.cost+1;
            open.push({...q,cost,rank:cost+score(q)*1.3,prev:p});
        }
    }
    const path=[];
    for(let p=best;p.prev;p=p.prev) path.push(p);
    return path;
}
export function walk(e,s,goal,range,now,threat=undefined){
    if(e.isOnGround===false) return false;
    if(!s.path || now>=s.until || distance(goal,s.goal)>1 || !!threat!==s.escape){
        s.path=route(e,goal,range,threat);
        s.goal=goal;
        s.escape=!!threat;
        s.until=now+25;
    }
    const here=e.location;
    while(s.path.length && distance(here,s.path.at(-1))<.36) s.path.pop();
    const p=s.path.at(-1);
    if(!p) return false;
    if(distance(here,p)>1.85 || !floorAt(e.dimension,p.x,p.y-1,p.z)){
        s.path=undefined;
        return false;
    }
    const dx=p.x-here.x,dz=p.z-here.z,d=Math.hypot(dx,dz);
    const speed=Math.min(threat ? .32 : .26,d*.36);
    // Desconta o impulso lateral anterior ao virar junto a uma borda.
    const v=e.getVelocity();
    e.setRotation({x:0,y:Math.atan2(-dx,dz)*180/Math.PI});
    e.applyImpulse({x:dx/d*speed-v.x,y:0,z:dz/d*speed-v.z});
    return true;
}
