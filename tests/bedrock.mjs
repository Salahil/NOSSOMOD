import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const scripts = fileURLToPath(new URL('../EB_behavior_pack/scripts/', import.meta.url));
export const pos = {x:0,y:64,z:0};
export const core = 'enormousbedrock:hell_core';

const pt = new Map(readFileSync(new URL('../EB_resource_pack/texts/pt_BR.lang',import.meta.url),'utf8')
  .trim().split(/\r?\n/).map(line=>line.split('=')));
function render(msg) {
  if(typeof msg==='string') return msg;
  if(msg.translate) return pt.get(msg.translate) ?? msg;
  if(msg.rawtext && msg.rawtext.every(part=>typeof render(part)==='string')) return msg.rawtext.map(render).join('');
  return msg.text ?? msg;
}
export function fixture() {
  const cells = new Map(), drops = [], entities = [], gear = {}, props = new Map();
  const items = [], effects = [], errors = [], forms = [], screens = [], particles = [], messages = [];
  const dim = {
    id: 'minecraft:overworld',
    getBlock({x,y,z}) { return cells.get([x,y,z].join()); },
    getBlockFromRay:()=>undefined, getPlayers: () => [player], getEntities: () => [],
    spawnItem(item) {
      drops.push(item);
      return {remove(){const i=drops.indexOf(item); if(i>=0)drops.splice(i,1);}};
    },
    spawnEntity: id => entities.push(id),
    playSound(){}, spawnParticle(id,loc,vars){particles.push({id,loc,vars});}, createExplosion(){}
  };
  function put(typeId,x=0,y=64,z=0) {
    const block = { isValid:true, typeId, dimension: dim, location:{x,y,z},
      center(){return {x:x+0.5,y:y+0.5,z:z+0.5};},
      setType(id){ this.typeId=id; }, setPermutation(perm){this.setType(perm.type.id);},
      getComponent(){}, getItemStack(){return new ItemStack(this.typeId);},
      getRedstonePower:()=>0, permutation:{type:{id:typeId},getState:k=>k==="enormousbedrock:power"?0:4} };
    cells.set([x,y,z].join(),block);
    return block;
  }
  const container = { size: 36, getItem:i=>items[i], setItem:(i,v)=>items[i]=v,
    addItem(item){items.push(item);} };
  const components = {inventory:{container}, equippable:{
    getEquipment:k=>gear[k], setEquipment(k,v){gear[k]=v; return true;}
  }};
  const player = {getGameMode:()=>"Survival",
    isValid:true, selectedSlotIndex:0, typeId:'minecraft:player', id:'p', dimension:dim, location:pos,
    getComponent:k=>components[k.replace('minecraft:','')],
    getDynamicProperty:k=>props.get(k), setDynamicProperty:(k,v)=>props.set(k,v),
    getEffects:()=>[], getEntitiesFromViewDirection:()=>[],
    getEffect:()=>undefined, addEffect:(...args)=>effects.push(args), level:30, addLevels(n){this.level+=n;},
    onScreenDisplay:{setActionBar(text){messages.push(render(text));}}, playSound(){}
  };
  class ItemStack {
    constructor(typeId,amount=1){this.typeId=typeId; this.amount=amount;}
    getCanDestroy(){return [];} setCanDestroy(){}
    getCanPlaceOn(){return [];} setCanPlaceOn(){}
    getDynamicPropertyIds(){return Object.keys(this).filter(k=>k.startsWith('enormousbedrock:'));}
    getComponent(id){return this.parts?.[id];}
    getDynamicProperty(key){return this[key];}
    setDynamicProperty(key,value){this[key]=value;}
    get maxAmount(){return 64;}
    isStackableWith(other){return this.typeId===other.typeId && this.nameTag===other.nameTag;}
    clone(){return Object.assign(new ItemStack(this.typeId,this.amount),this);}
    hasComponent(name){return name==="minecraft:durability" && /_(sword|helmet|pickaxe|boots|chestplate|leggings)$|:elytra$/.test(this.typeId);}
    getRawLore(){return this.lore ?? [];}
    getLore(){return this.getRawLore().map(render);}
    setLore(lines){this.lore=lines;}
  }
  class ActionFormData {
    headers=[];
    labels=[];
    header(h){this.headers.push(render(h));return this;}
    label(l){this.labels.push(render(l));return this;}
    buttons=[];
    icons=[];
    title(t){this.heading=t;return this;} body(b){this.description=b;return this;}
    button(s,icon){this.buttons.push(s);this.icons.push(icon);return this;}
    async show(){forms.push(this.buttons.map(render));screens.push(this);return player.answers?.shift() ?? player.answer ?? {selection:9};}
  }
  class ModalFormData extends ActionFormData {
    fields=[];
    textField(...args){this.fields.push(args);return this;}
    slider(...args){this.fields.push(args);return this;}
    dropdown(...args){this.fields.push(args);return this;}
    toggle(...args){this.fields.push(args);return this;}
    submitButton(text){this.submit=render(text);return this;}
  }
  return {ModalFormData,particles,messages,dim,put,drops,entities,player,gear,props,items,effects,components,forms,screens,errors,ItemStack,ActionFormData};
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
  const worldProps=new Map();
  const world={gameRules:{doTileDrops:true},
    getDynamicPropertyIds:()=>[...worldProps.keys()], getDynamicProperty:k=>worldProps.get(k), setDynamicProperty:(k,v)=>worldProps.set(k,v),
    beforeEvents:signals('before.', 'itemUse playerInteractWithBlock playerInteractWithEntity playerBreakBlock entityHurt'),
    afterEvents:signals('', 'itemUse weatherChange worldLoad blockContainerOpened blockContainerClosed entityHealthChanged entityDie entityHitEntity entityHurt playerPlaceBlock playerBreakBlock pistonActivate playerInteractWithBlock blockExplode playerSpawn playerButtonInput playerLeave playerDimensionChange playerInventoryItemChange entityLoad itemStartUse itemCompleteUse entitySpawn projectileHitBlock projectileHitEntity'),
    getPlayers:()=>[f.player], getDimension:()=>f.dim
  };
  const system={beforeEvents:signals("system.","startup"),currentTick:0,run:fn=>queue.push([fn,1]),runTimeout:(fn,t)=>queue.push([fn,t]),
    runInterval:(fn,t)=>timers.push([fn,t])};
  const context=vm.createContext({console:{log(){},warn(){},error:(...e)=>f.errors.push(e)},
    Math:Object.assign(Object.create(Math),{random:()=>f.roll??0.01})});
  function inject(name,values){
    modules.set(name,new vm.SyntheticModule(Object.keys(values),function(){
      for(const [k,v] of Object.entries(values)) this.setExport(k,v);
    },{context,identifier:name}));
  }
  f.weather=[];
  f.dim.setWeather=v=>f.weather.push(v);
  inject('@minecraft/server',{system,world,WeatherType:{Clear:'Clear',Rain:'Rain',Thunder:'Thunder'},BlockTypes:{getAll:()=>[]},StructureSaveMode:{Memory:'Memory',World:'World'},LiquidType:{Water:'Water'},CommandPermissionLevel:{Any:0,GameDirectors:1},CustomCommandStatus:{Success:0,Failure:1},CustomCommandParamType:{Float:"Float",Integer:"Integer"},BlockVolume:class {constructor(from,to){this.from=from;this.to=to;}},BlockPermutation:{resolve:(id,states={})=>({type:{id},getAllStates:()=>({...states})})},MolangVariableMap:class {setColorRGB(k,v){this.color=v;}setVector3(k,v){this[k]=v;}setFloat(k,v){this[k]=v;}},EntityDamageCause:{sonicBoom:"sonicBoom",lava:"lava",fire:"fire",override:"override",entityAttack:"entityAttack",entityExplosion:"entityExplosion"},EnchantmentTypes:{get:id=>({id,maxLevel:id==="protection"?4:5})},ItemStack:f.ItemStack,ItemLockMode:{slot:"slot"},InputButton:{Jump:"Jump",Sneak:"Sneak"},ButtonState:{Pressed:"Pressed"},GameMode:{Spectator:"Spectator",Adventure:"Adventure",Survival:"Survival",Creative:"Creative"},EquipmentSlot:Object.fromEntries(['Mainhand','Offhand','Feet','Head','Chest','Legs'].map(k=>[k,k]))});
  f.dim.getBiome=()=>({id:'minecraft:plains'});
  f.colors=[];
  const graphics=new Proxy({},{get:(_,k)=>value=>f.colors.push([k,value])});
  inject('@minecraft/server-graphics',{getPlayerLighting:()=>graphics,getPlayerAtmospherics:()=>graphics});
  inject('@minecraft/server-ui',{ActionFormData:f.ActionFormData,ModalFormData:f.ModalFormData,FormCancelationReason:{UserClosed:"UserClosed",UserBusy:"UserBusy"}});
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
