import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const scripts = fileURLToPath(new URL('../EB_behavior_pack/scripts/', import.meta.url));
export const pos = {x:0,y:64,z:0};
export const core = 'enormousbedrock:hell_core';

export function fixture() {
  const cells = new Map(), drops = [], entities = [], gear = {}, props = new Map();
  const items = [], effects = [], errors = [], forms = [];
  const dim = {
    id: 'minecraft:overworld',
    getBlock({x,y,z}) { return cells.get([x,y,z].join()); },
    getPlayers: () => [player], getEntities: () => [],
    spawnItem(item) {
      drops.push(item);
      return {remove(){const i=drops.indexOf(item); if(i>=0)drops.splice(i,1);}};
    },
    spawnEntity: id => entities.push(id),
    playSound(){}, spawnParticle(){}, createExplosion(){}
  };
  function put(typeId,x=0,y=64,z=0) {
    const block = { isValid:true, typeId, dimension: dim, location:{x,y,z},
      setType(id){ this.typeId=id; }, setPermutation(id){ this.setType(id); },
      getRedstonePower:()=>0, permutation:{getState:()=>4} };
    cells.set([x,y,z].join(),block);
    return block;
  }
  const container = { size: 36, getItem:i=>items[i], setItem:(i,v)=>items[i]=v,
    addItem(item){items.push(item);} };
  const components = {inventory:{container}, equippable:{
    getEquipment:k=>gear[k], setEquipment(k,v){gear[k]=v; return true;}
  }};
  const player = {
    isValid:true, selectedSlotIndex:0, typeId:'minecraft:player', id:'p', dimension:dim, location:pos,
    getComponent:k=>components[k.replace('minecraft:','')],
    getDynamicProperty:k=>props.get(k), setDynamicProperty:(k,v)=>props.set(k,v),
    addEffect:(...args)=>effects.push(args), level:30, addLevels(n){this.level+=n;},
    onScreenDisplay:{setActionBar(){}}, playSound(){}
  };
  class ItemStack {
    constructor(typeId,amount=1){this.typeId=typeId; this.amount=amount;}
    clone(){return Object.assign(new ItemStack(this.typeId,this.amount),this);}
    getLore(){return this.lore ?? [];}
    setLore(lines){this.lore=lines;}
  }
  class ActionFormData {
    buttons=[];
    title(){return this;} body(){return this;}
    button(s){this.buttons.push(s);return this;}
    async show(){forms.push(this.buttons);return player.answer;}
  }
  return {dim,put,drops,entities,player,gear,props,items,effects,components,forms,errors,ItemStack,ActionFormData};
}

// Cada execução liga os módulos ESM reais num contexto novo, sem gravar nos packs.
export async function load(entry, {linkOnly=false}={}) {
  const f=fixture(), handlers=new Map(), timers=[], queue=[], modules=new Map();
  function signals(prefix,names){
    return Object.fromEntries(names.split(' ').map(name=>[name,{subscribe(fn){
      const key=prefix+name;
      if(!handlers.has(key)) handlers.set(key,[]);
      handlers.get(key).push(fn);
    }}]));
  }
  const world={
    beforeEvents:signals('before.', 'playerInteractWithBlock'),
    afterEvents:signals('', 'entityDie entityHitEntity entityHurt playerPlaceBlock playerBreakBlock pistonActivate playerInteractWithBlock playerInteractWithEntity playerSpawn'),
    getPlayers:()=>[f.player], getDimension:()=>f.dim
  };
  const system={currentTick:0,run:fn=>queue.push([fn,1]),runTimeout:(fn,t)=>queue.push([fn,t]),
    runInterval:(fn,t)=>timers.push([fn,t])};
  const context=vm.createContext({console:{log(){},warn(){},error:(...e)=>f.errors.push(e)},
    Math:Object.assign(Object.create(Math),{random:()=>f.roll??0.01})});
  function inject(name,values){
    modules.set(name,new vm.SyntheticModule(Object.keys(values),function(){
      for(const [k,v] of Object.entries(values)) this.setExport(k,v);
    },{context,identifier:name}));
  }
  inject('@minecraft/server',{system,world,ItemStack:f.ItemStack,GameMode:{},EquipmentSlot:Object.fromEntries(['Mainhand','Offhand','Feet','Head','Chest','Legs'].map(k=>[k,k]))});
  inject('@minecraft/server-ui',{ActionFormData:f.ActionFormData});
  function source(id){
    if(!modules.has(id)) modules.set(id,new vm.SourceTextModule(readFileSync(id,'utf8'),{context,identifier:id}));
    return modules.get(id);
  }
  const root=source(resolve(scripts,entry));
  await root.link((spec,ref)=>source(spec.startsWith('.')?resolve(dirname(ref.identifier),spec):spec));
  if(!linkOnly) await root.evaluate();
  return Object.assign(f,{system,world,queue,handlers,timers,modules,
    api:linkOnly?null:root.namespace,
    emit(name,event){
      if(!handlers.has(name)) throw Error('Evento sem inscrição: '+name);
      for(const fn of handlers.get(name)) fn(event);
    },
    async flush(){for(const [fn] of queue.splice(0)) fn(); await new Promise(r=>setImmediate(r));}
  });
}
