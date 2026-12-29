import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {load,core,pos} from './bedrock.mjs';

const bp=new URL('../EB_behavior_pack/',import.meta.url);
const manifest=url=>JSON.parse(readFileSync(url,'utf8'));
const egg='enormousbedrock:golden_egg';
const golden=()=>load('systems/world/golden_egg.js');
async function interact(f,target){
  target.dimension=f.dim;
  const event={player:f.player,target,itemStack:f.gear.Mainhand};
  f.emit('before.playerInteractWithEntity',event);
  assert.ok(event.cancel);
  await f.flush();
}
function configure(f,block,species){
  f.emit('playerInteractWithBlock',{block,beforeItemStack:new f.ItemStack('minecraft:'+species+'_spawn_egg')});
}
async function machines(){
  const f=await load('systems/world/hell_core_tick.js');
  const registry=new Map();
  f.emit('system.startup',{blockComponentRegistry:{registerCustomComponent(id,comp){
    assert.ok(!registry.has(id)); registry.set(id,comp);
  }}});
  f.tick=(block)=>{
    const name=block.typeId===core?'core_tick':'anvil_tick';
    registry.get('enormousbedrock:'+name).onTick({block,dimension:f.dim});
  };
  return f;
}
const piston=()=>load('systems/world/hell_core_piston.js');
const altar=()=>load('systems/crafting/rune_altar.js');
const {CONFIG,getRuneById,getRuneByIngredient}=(await load('config.js')).api;
const lore=key=>({getLore:()=>[CONFIG.runes[key].name]});

test('BP e RP pareados por UUID e versão',()=>{
  const b=manifest(new URL('manifest.json',bp)), r=manifest(new URL('../EB_resource_pack/manifest.json',bp));
  assert.deepEqual(b.header.version,r.header.version);
  assert.equal(r.header.pack_scope,'world');
  for(const [label,pack] of [['BP',b],['RP',r]]){
    assert.equal(pack.header.name,`Enormous Bedrock ${label} v${pack.header.version.join('.')}`);
    assert.equal(pack.header.version.length,3);
    assert.ok(pack.header.version.every(n=>Number.isSafeInteger(n)&&n>=0));
    for(const mod of pack.modules) assert.deepEqual(mod.version,pack.header.version);
  }
  assert.deepEqual(r.dependencies.find(d=>d.uuid===b.header.uuid)?.version,b.header.version);
  assert.deepEqual(b.dependencies.find(d=>d.uuid===r.header.uuid)?.version,r.header.version);
});
test('ESM sem imports repetidos, inclusive scripts isolados',async()=>{
  for(const path of readdirSync(new URL('scripts/',bp),{recursive:true}).filter(x=>x.endsWith('.js'))){
    const f=await load(path,{linkOnly:true});
    for(const mod of f.modules.values()){
      if(!mod.dependencySpecifiers) continue;
      const deps=mod.dependencySpecifiers;
      assert.equal(new Set(deps).size,deps.length,path);
    }
    const src=readFileSync(new URL('scripts/'+path.replaceAll('\\','/'),bp),'utf8');
    const imports=[...src.matchAll(/^import\s+(?:[^;]*?\s+from\s+)?["']([^"']+)["']/gm)].map(m=>m[1]);
    assert.equal(new Set(imports).size,imports.length,path);
  }
});
test('main alcança todos os sistemas',async()=>{
  const f=await load('main.js',{linkOnly:true});
  const all=readdirSync(new URL('scripts/systems/',bp),{recursive:true});
  assert.deepEqual(all.filter(x=>x.endsWith('.js')&&!f.modules.has(fileURLToPath(new URL('scripts/systems/'+x,bp)))),[]);
});
test('main inicializa com eventos da API 2.0.0',async()=>{await load('main.js');});
test('config: IDs e ingredientes únicos, tiers completos e pesos positivos',()=>{
  const ids=Object.values(CONFIG.runes).map(r=>r.id);
  for(const id of ids) assert.equal(getRuneByIngredient(getRuneById(id).trigger).id,id);
  const options=Object.values(CONFIG.runeForge.tiers).flat();
  assert.ok(options.every(o=>o.weight>0));
  assert.deepEqual([...options].map(o=>o.id).sort(),ids.sort());
  assert.equal(new Set(ids).size,ids.length);
});
test('captura com isValid booleano consome um ovo',async()=>{
  const f=await golden();
  f.gear.Mainhand=new f.ItemStack(egg,2);
  const target={typeId:'minecraft:cow',isValid:true,remove(){this.isValid=false;}};
  await interact(f,target);
  assert.equal(target.isValid,false);
  assert.equal(f.gear.Mainhand.amount,1);
  assert.equal(f.items[0].typeId,'minecraft:cow_spawn_egg');
});
test('spawner: sem dados preserva ovo, com configuração registrada troca uma vez',async()=>{
  const f=await golden(), b=f.put('minecraft:mob_spawner');
  f.gear.Mainhand=new f.ItemStack(egg);
  b.permutation.getState=()=>undefined;
  const click=async()=>{f.emit('before.playerInteractWithBlock',{player:f.player,block:b});await f.flush();};
  await click();
  assert.equal(f.gear.Mainhand.typeId,egg);
  assert.equal(b.typeId,'minecraft:mob_spawner');
  configure(f,b,'zombie');
  await click();
  assert.equal(f.gear.Mainhand,undefined);
  assert.equal(b.typeId,'minecraft:mob_spawner');
  assert.equal(f.items[0].typeId,'minecraft:zombie_spawn_egg');
});
test('galinha: fronteira de 0,1% e filtro de espécie',async()=>{
  const f=await golden();
  for(const [roll,typeId] of [[0.001,'minecraft:chicken'],[0,'minecraft:cow'],[0.0009,'minecraft:chicken']]){
    f.roll=roll; f.emit('entityDie',{deadEntity:{dimension:f.dim,location:pos,typeId}});
    await f.flush();
  }
  assert.deepEqual(f.drops.map(i=>i.typeId),[egg]);
});
test('britadeira: só expansão com núcleo, um drop e nenhum loop',async()=>{
  const f=await piston(), block=f.put('minecraft:piston'), target=f.put('minecraft:obsidian',1);
  const activate=isExpanding=>f.emit('pistonActivate',{dimension:f.dim,piston:{block},isExpanding});
  activate(true); f.put(core,0,63); activate(false);
  assert.equal(f.drops.length,0);
  activate(true);activate(true);
  assert.equal(target.typeId,'minecraft:air');
  assert.deepEqual(f.drops.map(i=>i.typeId),['minecraft:obsidian']);
  assert.equal(f.timers.length,0);
});
test('núcleo é fonte direta e tritura bedrock sem pulso externo',async()=>{
  const f=await machines(); f.put('minecraft:piston'); f.put('minecraft:bedrock',1);
  const source=f.put(core,0,63);
  f.tick(source);f.tick(source);
  assert.deepEqual(f.drops.map(d=>d.typeId),['minecraft:bedrock']);
  assert.equal(f.particles[0].id,'enormousbedrock:soul');
});
test('britadeira não duplica drop se a remoção falhar',async()=>{
  const f=await piston(), block=f.put('minecraft:piston');
  f.put(core,0,63);
  f.put('minecraft:obsidian',1).setType=()=>{throw Error('bloco indisponível');};
  f.emit('pistonActivate',{dimension:f.dim,piston:{block},isExpanding:true});
  assert.equal(f.drops.length,0);
});
test('cálice isolado: Nether, 5 almas, raio, exaustão e drop após o raio',async()=>{
  const f=await load('systems/crafting/hell_core_press.js');
  const lava=f.put('minecraft:lava');
  const walls=[[1,64,0],[-1,64,0],[0,63,0],[0,64,1],[0,64,-1]].map(v=>f.put('minecraft:crying_obsidian',...v));
  const sand=Array.from({length:6},(_,i)=>f.put('minecraft:soul_sand',i-3,62,2));
  const die=()=>f.emit('entityDie',{deadEntity:{isValid:true,hasComponent:id=>id==='minecraft:health',typeId:'minecraft:piglin',location:pos,dimension:f.dim}});
  die(); f.dim.id='minecraft:nether';
  f.system.currentTick=3;
  for(let i=0;i<4;i++)die();
  f.particles.length=0;
  f.dim.playSound=id=>{if(id==='mob.warden.heartbeat')throw Error('som indisponível');};
  f.system.currentTick=14;
  f.timers[0][0]();
  assert.equal(f.particles.length,5);
  assert.ok(f.particles.every(p=>p.loc.y>65 && p.id==='enormousbedrock:soul'));
  assert.equal(new Set(f.particles.map(p=>[p.loc.x,p.loc.z].join())).size,5);
  assert.equal(lava.typeId,'minecraft:lava');
  die();
  assert.equal(lava.typeId,'minecraft:air');
  assert.ok(walls.every(b=>b.typeId==='minecraft:obsidian'));
  assert.ok(sand.every(b=>b.typeId==='minecraft:soul_soil'));
  assert.deepEqual(f.entities,['minecraft:lightning_bolt']);
  assert.equal(f.queue[0][1],40);
  assert.equal(f.drops.length,0);
  lava.setType('minecraft:fire');
  const flame=f.put('minecraft:soul_fire',0,65);
  await f.flush();
  assert.equal(lava.typeId,'minecraft:fire');
  assert.equal(flame.typeId,'minecraft:soul_fire');
  assert.deepEqual(f.drops.map(i=>i.typeId),[core]);
});
for(const [choice,level,cost] of [[0,5,5],[1,15,15],[2,15,15],[3,30,30],[4,30,30],[3,29,0],[undefined,30,0]]){
  test('altar: seleção '+choice+', nível '+level+', custo '+cost,async()=>{
    const f=await altar();
    assert.equal(f.timers.length,1);
    assert.equal(f.timers[0][1],10);
    let queries=0;
    f.dim.getBlock=()=>{queries++;};
    f.timers[0][0]();
    assert.equal(queries,0);
    const b=f.put('minecraft:enchanting_table'), below=f.put(core,0,63);
    f.dim.getBlock=p=>p.y===63?below:b;
    f.items.push(new f.ItemStack(CONFIG.runeForge.emptyRune),new f.ItemStack('minecraft:soul_sand'));
    f.player.level=level; f.player.answers=[{selection:choice,canceled:choice===undefined},{selection:5}];
    const ev={player:f.player,block:b,isFirstEvent:true};
    f.emit('before.playerInteractWithBlock',ev);
    await f.flush();
    assert.ok(ev.cancel);
    assert.equal(f.forms[0].length,10);
    assert.deepEqual(f.screens[0].icons.slice(6,8),['textures/items/empty_rune','textures/blocks/soul_sand']);
    assert.equal(f.player.level,level-cost);
    assert.equal(f.items.filter(Boolean).length,cost?1:2);
    if(cost)assert.ok(CONFIG.runeForge.tiers[[1,2,2,3,3][choice]].some(o=>o.id===f.items[2].typeId));
  });
}
test('morganita: usa permutação quebrada e chance configurada',async()=>{
  const f=await load('systems/world/morganite.js');
  for(const [id,r] of [['minecraft:stone',0],['minecraft:sculk',0.9],['minecraft:sculk',0.1]]){
    f.roll=r; f.emit('playerBreakBlock',{player:f.player,dimension:f.dim,block:f.put('minecraft:air'),brokenBlockPermutation:{type:{id}}});
  }
  assert.deepEqual(f.drops.map(i=>i.typeId),[CONFIG.morganite.item]);
});
function dropped(f,id,amount=1){
  return {location:{x:0.5,y:65,z:0.5},stack:new f.ItemStack(id,amount),
    getComponent(){return {itemStack:this.stack};},remove(){this.removed=true;}};
}
for(const id of ['minecraft:iron_sword','minecraft:elytra','minecraft:iron_helmet','minecraft:iron_pickaxe']){
  test('bigorna rúnica preserva equipamento e consome uma runa em '+id,async()=>{
    const f=await machines(), anvil=f.put('minecraft:damaged_anvil'), source=f.put(core,0,63);
    f.tick(source);
    assert.equal(anvil.typeId,'enormousbedrock:runic_anvil');
    const def=/sword|pickaxe/.test(id)?CONFIG.runes.warrior:CONFIG.runes.sorcerer;
    const rune=dropped(f,def.id,3),gear=dropped(f,id);
    gear.stack.setLore(['anterior']);
    f.dim.getEntities=()=>[gear,rune].filter(e=>!e.removed);
    f.tick(anvil);f.tick(anvil);
    assert.ok(gear.removed && rune.removed);
    assert.deepEqual([...f.drops[0].getLore()],['anterior',def.name]);
    assert.equal(f.drops[1].amount,2);
    assert.equal(f.drops.length,2);
    assert.equal(anvil.typeId,'enormousbedrock:runic_anvil');
    source.setType('minecraft:air');f.tick(anvil);
    assert.equal(anvil.typeId,'minecraft:anvil');
  });
}
test('bigorna rejeita bloco comum, lore repetida e falta de núcleo',async()=>{
  const f=await machines(),anvil=f.put('enormousbedrock:runic_anvil'),source=f.put(core,0,63);
  const rune=dropped(f,CONFIG.runes.warrior.id),gear=dropped(f,'minecraft:stone');
  f.dim.getEntities=()=>[gear,rune];
  f.tick(anvil);
  gear.stack=new f.ItemStack('minecraft:iron_sword');
  gear.stack.setLore([CONFIG.runes.warrior.name]);
  f.tick(anvil);
  gear.stack.setLore([]);source.setType('minecraft:air');f.tick(anvil);
  assert.equal(f.drops.length,0);
  assert.ok(!rune.removed && !gear.removed);
});
function inscribed(f,id,...names){
  const item=new f.ItemStack('minecraft:'+id);
  item.setLore(names.map(n=>CONFIG.runes[n].name));
  return item;
}
test('maça combina cura do Guerreiro e fraqueza do Nobre',async()=>{
  const f=await load('systems/combat.js');
  f.gear.Mainhand=inscribed(f,'mace','warrior','noble');
  f.props.set('mana_current',1);
  f.components.health={currentValue:19,effectiveMax:20,setCurrentValue(v){this.currentValue=v;}};
  const mob={...f.player,id:'z',typeId:'minecraft:zombie'};
  f.emit('entityHitEntity',{damagingEntity:f.player,hitEntity:mob});
  assert.equal(f.components.health.currentValue,20);
  assert.equal(f.props.get('mana_current'),0);
  const hit=()=>({damage:8,damageSource:{damagingEntity:mob},hurtEntity:f.player});
  let e=hit();f.emit('before.entityHurt',e);assert.ok(e.cancel);
  f.system.currentTick=31;e=hit();f.emit('before.entityHurt',e);assert.ok(!e.cancel);
});
test('voo mantém as inscrições sem resistência',async()=>{
  const f=await load('systems/passive.js');
  f.gear.Head=f.gear.Legs=lore('warrior');
  f.system.currentTick=20; f.timers.filter(([,ticks])=>ticks===20).forEach(([tick])=>tick());
  assert.equal(f.effects.length,0);
  assert.equal(f.gear.Head.getLore()[0],CONFIG.runes.warrior.name);
});
test('mana: regeneração sem bônus do capacete, gasto, recusa e limite',async()=>{
  const f=await load('systems/mana.js');
  const value=()=>f.props.get('mana_current');
  f.timers[0][0]();assert.equal(value(),1);
  f.gear.Head=lore('sorcerer');f.timers[0][0]();assert.equal(value(),2);
  assert.ok(!f.api.consumeMana(f.player,4));assert.ok(f.api.consumeMana(f.player,2));
  f.emit('entityDie',{damageSource:{damagingEntity:f.player}});
  assert.equal(value(),5); f.api.addMana(f.player,99);assert.equal(value(),20);
});

test('captura inválida ou remoção negada preserva a pilha e desfaz a recompensa',async()=>{
  const f=await golden();
  const original=f.gear.Mainhand=new f.ItemStack(egg,2);
  const target={typeId:'minecraft:cow',isValid:false,remove(){throw Error('negado');}};
  for(const valid of [false,true]){
    target.isValid=valid;
    await interact(f,target);
    assert.equal(f.gear.Mainhand,original);
    assert.equal(original.amount,2);
    assert.equal(f.items.filter(Boolean).length,0);
    assert.equal(f.drops.length,0);
  }
});
test('inventário cheio: falha de captura recolhe o drop provisório',async()=>{
  const f=await golden();
  f.gear.Mainhand=new f.ItemStack(egg,2);
  f.items.push(...Array(36).fill(new f.ItemStack('minecraft:stone')));
  const target={typeId:'minecraft:cow',isValid:true,remove(){throw Error('negado');}};
  await interact(f,target);
  assert.equal(f.gear.Mainhand.amount,2);
  assert.equal(f.drops.length,0);
  target.remove=()=>{target.isValid=false;};
  await interact(f,target);
  assert.equal(f.gear.Mainhand.amount,1);
  assert.deepEqual(f.drops.map(i=>i.typeId),['minecraft:cow_spawn_egg']);
});
for(const failure of ['troca de slot','bloco substituído','débito negado','escrita recusada','entrega negada']){
  test('gerador preservado em falha de troca: '+failure,async()=>{
    const f=await golden(), block=f.put('minecraft:mob_spawner');
    f.gear.Mainhand=new f.ItemStack(egg);
    configure(f,block,'zombie');
    f.emit('before.playerInteractWithBlock',{player:f.player,block});
    if(failure==='troca de slot') f.player.selectedSlotIndex++;
    if(failure==='bloco substituído') block.setType('minecraft:stone');
    if(failure==='débito negado') f.components.equippable.setEquipment=()=>false;
    if(failure==='escrita recusada') block.setType=()=>{};
    if(failure==='entrega negada') f.components.inventory.container.setItem=()=>{throw Error('negado');};
    const before=block.typeId;
    await f.flush();
    assert.equal(block.typeId,before);
    assert.equal(f.gear.Mainhand.typeId,egg);
    assert.equal(f.items.filter(Boolean).length,0);
  });
}
test('colocação nativa converte somente o bloco colocado, sem outro débito',async()=>{
  const f=await golden(), block=f.put(CONFIG.goldenEgg.emptySpawner);
  f.gear.Mainhand=new f.ItemStack(CONFIG.goldenEgg.emptySpawner,2);
  f.emit('playerPlaceBlock',{block,player:f.player});
  assert.equal(block.typeId,'minecraft:mob_spawner');
  assert.equal(f.gear.Mainhand.amount,2);
  const refused=f.put(CONFIG.goldenEgg.emptySpawner);
  refused.setType=()=>{throw Error('negado');};
  f.emit('playerPlaceBlock',{block:refused,player:f.player});
  assert.equal(refused.typeId,CONFIG.goldenEgg.emptySpawner);
  assert.equal(f.gear.Mainhand.amount,2);
});
test('britadeira só funciona em contato direto e alcança a frente do braço',async()=>{
  const f=await machines(),machine=f.put('minecraft:sticky_piston'),base=f.put(core,1,63);
  f.put('minecraft:stone',1);
  f.tick(base);assert.equal(f.drops.length,0);
  const source=f.put(core,0,63);
  f.tick(source);
  f.put('minecraft:piston_arm_collision',1);f.put('minecraft:obsidian',2);
  f.tick(source);
  source.setType('minecraft:air'); f.put('minecraft:stone',2);
  f.emit('pistonActivate',{dimension:f.dim,piston:{block:machine},isExpanding:true});
  assert.deepEqual(f.drops.map(i=>i.typeId),['minecraft:stone','minecraft:obsidian']);
});
test('remoção sem efeito não gera drop nem atinge o segundo bloco',async()=>{
  const f=await piston(), block=f.put('minecraft:piston');
  f.put(core,0,63);f.put('minecraft:obsidian',1).setType=()=>{};
  const far=f.put('minecraft:bedrock',2);
  f.emit('pistonActivate',{dimension:f.dim,piston:{block},isExpanding:true});
  assert.equal(f.drops.length,0);
  assert.equal(far.typeId,'minecraft:bedrock');
});
test('durabilidade usa os ticks restantes de fogo e respeita imunidade',async()=>{
  const f=await load('systems/survival/durability.js');
  const durability={damage:0,maxDurability:100};
  const piece=f.gear.Head={hasComponent:()=>true,getComponent:()=>durability,hasTag:()=>false};
  const tick=f.timers.find(([,n])=>n===10)[0];
  f.components.onfire={onFireTicksRemaining:0};
  tick();assert.equal(durability.damage,0);
  f.components.onfire.onFireTicksRemaining=20;
  tick();assert.equal(durability.damage,CONFIG.durability.armor.fireDamagePerTick);
  piece.hasTag=()=>true;
  tick();assert.equal(durability.damage,CONFIG.durability.armor.fireDamagePerTick);
});
test('Guerreiro paga por peça antes do dano, sem reutilizar saldo no mesmo tick',async()=>{
  for(const [balance,expected,left] of [[20,1,0],[12,4,2],[4,16,4]]){
    const f=await load('systems/combat.js');
    for(const [k,id] of Object.entries({Head:'helmet',Chest:'chestplate',Legs:'leggings',Feet:'boots'}))
      f.gear[k]=inscribed(f,'iron_'+id,'warrior');
    f.props.set('mana_current',balance);
    const hit=()=>{const e={damage:16,damageSource:{},hurtEntity:f.player};f.emit('before.entityHurt',e);return e.damage;};
    assert.equal(hit(),expected);assert.equal(hit(),16);
    await f.flush();assert.equal(f.props.get('mana_current'),left);
  }
});
test('Nobre nas botas concede velocidade II',async()=>{
  const f=await load('systems/combat.js');
  f.gear.Feet=inscribed(f,'iron_boots','noble');
  f.emit('entityHurt',{hurtEntity:f.player,damageSource:{}});
  assert.equal(f.effects[0][0],'speed');assert.equal(f.effects[0][2].amplifier,1);
});
test('flechas ignoram contador não numérico e registram o próximo acerto',async()=>{
  const f=await load('systems/survival/arrow_recovery.js');
  const mob={...f.player,typeId:'minecraft:zombie'};
  f.props.set('eb_arrow_hits','3');
  f.emit('entityHurt',{hurtEntity:mob,damageSource:{damagingProjectile:{typeId:'minecraft:arrow'}}});
  assert.equal(f.props.get('eb_arrow_hits'),1);
  f.emit('entityDie',{deadEntity:mob});
  assert.equal(f.drops[0].amount,1);
});

const rp=new URL('../EB_resource_pack/',import.meta.url);
const jsonAt=(root,path)=>manifest(new URL(path,root));

test('núcleo: bloco, colocador, ícone, atlas e texture set concordam',()=>{
  const block=jsonAt(bp,'blocks/hell_core.json')['minecraft:block'];
  const item=jsonAt(bp,'items/hell_core.json')['minecraft:item'];
  for(const entry of [item,block]){
    assert.equal(entry.description.identifier,core);
    assert.equal(entry.description.menu_category.group,undefined);
  }
  assert.equal(item.components['minecraft:block_placer'].block,core);
  assert.equal(item.components['minecraft:block_placer'].replace_block_item,true);
  assert.ok(jsonAt(rp,'blocks.json')[core]);
  const key=block.components['minecraft:material_instances']['*'].texture;
  const path=jsonAt(rp,'textures/terrain_texture.json').texture_data[key].textures;
  assert.equal(item.components['minecraft:icon'],undefined);
  const set=jsonAt(rp,path+'.texture_set.json')['minecraft:texture_set'];
  assert.equal(set.point_light,undefined);
  assert.equal('textures/blocks/'+set.color,path);
  assert.ok(readFileSync(new URL(path+'.png',rp)).length>0);
  assert.ok(readFileSync(new URL('textures/blocks/'+set.metalness_emissive_roughness_subsurface+'.tga',rp)).length>0);
});

test('ovo: PNG de 32 pixels e tradução nos dois idiomas',()=>{
  const components=jsonAt(bp,'items/golden_egg.json')['minecraft:item'].components;
  const path=jsonAt(rp,'textures/item_texture.json').texture_data[components['minecraft:icon']].textures;
  const png=readFileSync(new URL(path+'.png',rp));
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[32,32]);
  const key=components['minecraft:display_name'].value;
  for(const [locale,label] of [['pt_BR','Ovo Dourado'],['en_US','Golden Egg']]){
    assert.ok(jsonAt(rp,'texts/languages.json').includes(locale));
    assert.ok(readFileSync(new URL('texts/'+locale+'.lang',rp),'utf8').split(/\r?\n/).includes(key+'='+label));
  }
});

for(const species of ['chicken','fox']){
  test(species+' por toque, mira e gerador reconfigurado',async()=>{
    const f=await golden();
    f.gear.Mainhand=new f.ItemStack(egg,3);
    const mob=()=>({typeId:'minecraft:'+species,isValid:true,remove(){this.isValid=false;}});
    await interact(f,mob());
    let component;
    f.emit('system.startup',{blockComponentRegistry:{registerCustomComponent(){}},itemComponentRegistry:{registerCustomComponent(id,handler){
      assert.ok(jsonAt(bp,'items/golden_egg.json')['minecraft:item'].components[id]);
      component=handler;
    }}});
    f.player.getEntitiesFromViewDirection=opts=>{
      assert.equal(opts.ignoreBlockCollision,false);
      return [{entity:mob(),distance:2}];
    };
    component.onUse({source:f.player});
    const b=f.put('minecraft:mob_spawner');
    configure(f,b,'zombie');configure(f,b,species);
    f.emit('before.playerInteractWithBlock',{block:b,player:f.player});
    await f.flush();
    assert.equal(b.typeId,'minecraft:mob_spawner');
    assert.equal(f.gear.Mainhand,undefined);
    assert.deepEqual(f.items.map(i=>i.typeId),Array(3).fill('minecraft:'+species+'_spawn_egg'));
  });
}

test('gerador quebrado perde o registro da posição',async()=>{
  const f=await golden(),block=f.put('minecraft:mob_spawner');
  configure(f,block,'fox');
  f.emit('playerBreakBlock',{block,brokenBlockPermutation:{type:{id:block.typeId}}});
  f.gear.Mainhand=new f.ItemStack(egg);
  f.emit('before.playerInteractWithBlock',{block,player:f.player});
  await f.flush();
  assert.equal(f.gear.Mainhand.amount,1);
  assert.equal(block.typeId,'minecraft:mob_spawner');
});

test('almas do ritual e altar usam efeito próprio com direção definida',()=>{
  const fx=jsonAt(rp,'particles/soul.json').particle_effect;
  assert.equal(fx.components['minecraft:emitter_shape_point'].direction.length,3);
  assert.ok(!JSON.stringify(fx).includes('variable.direction'));
  for(const file of ['hell_core_press','rune_altar']){
    const src=readFileSync(new URL('scripts/systems/crafting/'+file+'.js',bp),'utf8');
    assert.ok(src.includes(fx.description.identifier));
    assert.ok(!src.includes('minecraft:soul_particle'));
  }
});

test('mana só escreve quando o saldo muda',async()=>{
  const f=await load('systems/mana.js');
  const tick=f.timers[0][0];
  f.props.set('mana_current',20); tick();tick();
  f.api.addMana(f.player,5);
  f.api.consumeMana(f.player,21);
  assert.equal(f.messages.length,0);
  f.api.consumeMana(f.player,0.2);
  assert.match(f.messages[0],/19[.]8\/20/);
  tick();tick();
  assert.equal(f.messages.length,2);
});
test('estrelas apenas em capturas concluídas, inclusive gerador',async()=>{
  const f=await golden();
  f.gear.Mainhand=new f.ItemStack(egg,2);
  await interact(f,{typeId:'minecraft:fox',isValid:false});
  assert.equal(f.particles.length,0);
  await interact(f,{typeId:'minecraft:fox',isValid:true,remove(){}});
  const block=f.put('minecraft:mob_spawner');
  configure(f,block,'chicken');
  f.emit('before.playerInteractWithBlock',{player:f.player,block});await f.flush();
  assert.deepEqual(f.particles.map(p=>p.id),Array(2).fill('enormousbedrock:capture_stars'));
});
test('núcleo emite 15 de luz, força 1 e usa mapas quadrados compatíveis',()=>{
  const c=jsonAt(bp,'blocks/hell_core.json')['minecraft:block'].components;
  assert.equal(c['minecraft:light_emission'],15);
  assert.deepEqual(c['minecraft:redstone_producer'],{power:1});
  const lights=jsonAt(rp,'local_lighting/local_lighting.json')['minecraft:local_light_settings'];
  assert.equal(lights[core].light_color,'#329AFF');
  const png=readFileSync(new URL('textures/blocks/hell_core.png',rp));
  const mers=readFileSync(new URL('textures/blocks/hell_core_mers.tga',rp));
  assert.equal(png.subarray(-8,-4).toString(),'IEND');
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20),mers.readUInt16LE(12),mers.readUInt16LE(14)],[32,32,32,32]);
});
test('funil adjacente recebe item mesmo sob sinal do núcleo',async()=>{
  const f=await machines(),source=f.put(core,0,63),hopper=f.put('minecraft:hopper');
  const entity=dropped(f,'minecraft:stone');
  entity.teleport=()=>{};
  let queries=0;
  f.dim.getEntities=()=>{queries++;return [entity];};
  hopper.getComponent=()=>f.components.inventory;
  f.tick(source);
  assert.equal(f.items[0].typeId,'minecraft:stone');
  assert.ok(entity.removed);
  hopper.setType('minecraft:air');f.tick(source);
  assert.equal(queries,1);
});

test('bigorna abre uma vez, infunde a elytra e recusa repetição',async()=>{
  const f=await machines(), block=f.put('enormousbedrock:runic_anvil');
  f.put(core,0,63);
  const rune=CONFIG.runes.sorcerer;
  f.items.push(new f.ItemStack('minecraft:elytra'),new f.ItemStack(rune.id,2));
  f.items[0].setLore(['original']);
  f.player.answers=[{selection:5},{selection:5}];
  const click=()=>{
    const event={player:f.player,block,isFirstEvent:true};
    f.emit('before.playerInteractWithBlock',event);
    assert.equal(event.cancel,true);
  };
  click();click();await f.flush();
  assert.equal(f.forms.length,3);
  assert.match(f.forms[0][2],/Voo livre/);
  assert.match(f.forms[1][1],/Sem combinação/);
  assert.deepEqual([...f.items[0].getLore()],['original',rune.name]);
  click();await f.flush();
  assert.equal(f.items[1].amount,1);
});

test('trocar de equipamento durante a escolha preserva a runa',async()=>{
  const f=await machines(), block=f.put('enormousbedrock:runic_anvil');
  f.put(core,0,63);
  f.items.push(new f.ItemStack('minecraft:elytra'),new f.ItemStack(CONFIG.runes.sorcerer.id));
  f.player.answers=[{get selection(){f.player.selectedSlotIndex=2;return 5;}},{selection:9}];
  f.emit('before.playerInteractWithBlock',{player:f.player,block,isFirstEvent:true});
  await f.flush();
  assert.equal(f.player.selectedSlotIndex,2);
  assert.equal(f.forms.length,2);
  assert.equal(f.items[0].getLore().length,0);
  assert.equal(f.items[1].amount,1);
});

test('partículas respeitam bordas negativas e toleram descarga do chunk',async()=>{
  const f=await machines(), b=f.put(core,-16,67,-32);
  for(const roll of [0,0.25,0.5,0.75]){
    f.roll=roll;f.tick(b);
    const {x,z}=f.particles.at(-1).loc;
    assert.equal(Math.floor(x/16),-1);assert.equal(Math.floor(z/16),-2);
  }
  f.dim.spawnParticle=()=>{throw Object.assign(new Error(),{name:'LocationInUnloadedChunkError'});};
  f.tick(b);
  f.dim.spawnParticle=()=>{throw new Error('outro');};
  assert.throws(()=>f.tick(b),/outro/);
});

test('cálice ignora frascos e entidades removidas durante o evento',async()=>{
  const f=await load('systems/crafting/hell_core_press.js');
  for(const deadEntity of [
    {isValid:false,get dimension(){throw Error('inválida');}},
    {isValid:true,typeId:'minecraft:xp_bottle',get dimension(){throw Error('frasco');}},
    {isValid:true,hasComponent:id=>id==='minecraft:health',get dimension(){throw {name:'InvalidEntityError'};}}
  ]) f.emit('entityDie',{deadEntity});
  assert.equal(f.drops.length,0);
});

test('gerador vanilla cai vazio somente com Toque Suave em sobrevivência',async()=>{
  const f=await golden(), block=f.put('minecraft:air');
  const brokenBlockPermutation={type:{id:'minecraft:mob_spawner'}};
  const mine=silk=>f.emit('playerBreakBlock',{block,brokenBlockPermutation,player:f.player,
    itemStackBeforeBreak:{typeId:'minecraft:iron_pickaxe',getComponent:()=>({hasEnchantment:id=>silk&&id==='silk_touch'})}});
  mine(false);mine(true);f.player.getGameMode=()=>'Creative';mine(true);
  assert.deepEqual(f.drops.map(d=>[d.typeId,d.amount]),[['minecraft:mob_spawner',1]]);
});

test('gerador vazio antigo migra no tick sem drop extra',async()=>{
  const f=await golden(),block=f.put(CONFIG.goldenEgg.emptySpawner);
  f.emit('system.startup',{itemComponentRegistry:{registerCustomComponent(){}},
    blockComponentRegistry:{registerCustomComponent(id,c){c.onTick({block});}}});
  assert.equal(block.typeId,'minecraft:mob_spawner');
  assert.equal(f.drops.length,0);
});

test('núcleo e altar usam o modelo 3D do bloco no inventário',()=>{
  for(const name of ['hell_core','rune_altar']){
    const c=jsonAt(bp,'items/'+name+'.json')['minecraft:item'].components;
    assert.equal(c['minecraft:icon'],undefined);
    assert.equal(c['minecraft:block_placer'].block,'enormousbedrock:'+name);
    assert.equal(c['minecraft:block_placer'].replace_block_item,true);
    assert.ok(jsonAt(bp,'blocks/'+name+'.json')['minecraft:block'].components['minecraft:geometry']);
  }
  assert.ok(jsonAt(bp,'items/hell_core.json')['minecraft:item'].components['minecraft:fire_resistant']);
});

async function flight(){
  const f=await load('systems/passive.js');
  f.gear.Chest={typeId:'minecraft:elytra',...lore('sorcerer')};
  f.props.set('mana_current',2);
  f.moves=[];
  f.player.inputInfo={getMovementVector:()=>f.vector??{x:0,y:0},
    getButtonState:b=>b===f.button?'Pressed':'Released'};
  f.player.getRotation=()=>({x:90,y:f.yaw??0});
  let velocity={x:0,y:0,z:0};
  f.player.getVelocity=()=>velocity;
  f.player.tryTeleport=()=>assert.fail('teleporte durante voo');
  // Física simplificada. Parede em x=1, teto em y=65 e piso em y=63.
  f.player.applyKnockback=({x,z},lift)=>{
    const p=f.player.location;
    const next={x:Math.min(1,p.x+velocity.x+x),
      y:Math.max(63,Math.min(65,p.y+velocity.y+lift-0.08)),z:p.z+velocity.z+z};
    f.player.isOnGround=next.y===63;
    velocity={x:next.x-p.x,y:next.y-p.y,z:next.z-p.z};
    f.moves.push({x,z,lift});
    f.player.location=next;
  };
  f.jump=()=>f.emit('playerButtonInput',{button:'Jump',newButtonState:'Pressed',player:f.player});
  f.tick=(n=1)=>{for(let i=0;i<n;i++){
    f.system.currentTick++;
    for(const [fn,period] of f.timers)if(f.system.currentTick%period===0)fn();
  }};
  f.toggle=()=>{f.jump();f.tick(2);f.jump();};
  return f;
}

test('voo alterna com pulo duplo, paira e permite subir, descer e avançar olhando para baixo',async()=>{
  const f=await flight();
  f.toggle();f.tick();
  assert.equal(f.moves.length,1);
  assert.ok(Math.abs(f.player.location.y-64)<1e-8);
  f.button='Jump';f.tick();assert.ok(f.player.location.y>64);
  const high=f.player.location.y;
  f.button='Sneak';f.tick();assert.ok(f.player.location.y<high);
  f.vector={x:0,y:1};f.button=null;f.tick();
  assert.ok(f.player.location.z>0);assert.ok(Math.abs(f.player.location.y-high)<0.05);
  f.toggle();const count=f.moves.length;f.tick(10);
  assert.equal(f.moves.length,count);
});

test('voo estacionário esgota 2 de mana em 40 ticks mesmo com capacete e volta a regenerar',async()=>{
  const f=await flight();f.gear.Head=lore('sorcerer');
  f.toggle();f.tick(41);
  assert.equal(f.props.get('mana_current'),0);assert.equal(f.moves.length,40);
  f.tick(20);assert.equal(f.props.get('mana_current'),1);assert.equal(f.moves.length,40);
});

test('voo respeita colisão e para ao remover a elytra',async()=>{
  const f=await flight();f.vector={x:1,y:0};f.toggle();f.tick(8);
  assert.ok(f.player.location.x<=1 && f.player.location.x>0);
  assert.ok(f.moves.every(m=>Math.hypot(m.x,m.z)<=0.401 && Math.abs(m.lift)<=0.4));
  f.gear.Chest=undefined;const count=f.moves.length;f.tick(10);
  assert.equal(f.moves.length,count);
});

test('sem saldo, com peitoral, sem runa, no criativo ou com pulos espaçados não inicia',async()=>{
  for(const condition of ['saldo','peitoral','runa','criativo','tempo']){
    const f=await flight();
    if(condition==='saldo')f.props.set('mana_current',0);
    if(condition==='peitoral')f.gear.Chest.typeId='minecraft:iron_chestplate';
    if(condition==='runa')f.gear.Chest.getLore=()=>[];
    if(condition==='criativo')f.player.getGameMode=()=>'Creative';
    f.jump();f.tick(condition==='tempo'?9:2);f.jump();f.tick();
    assert.equal(f.moves.length,0);
  }
});

test('troca de dimensão e saída encerram o voo',async()=>{
  for(const event of ['playerDimensionChange','playerLeave','playerSpawn']){
    const f=await flight();f.toggle();f.tick();
    f.emit(event,{player:f.player,playerId:f.player.id});f.tick();
    assert.equal(f.moves.length,1);
  }
});

test('girar a câmera muda o curso, teto limita subida e aterrissagem encerra voo',async()=>{
  const f=await flight();f.vector={x:0,y:1};f.toggle();f.tick();
  f.yaw=90;f.tick(5);
  assert.ok(f.player.location.x<0 && f.player.location.z>0);
  f.vector=null;f.button='Jump';f.tick(10);assert.equal(f.player.location.y,65);
  f.button='Sneak';f.tick(16);assert.equal(f.player.location.y,63);
  const count=f.moves.length;f.tick(4);assert.equal(f.moves.length,count);
});

test('altar recusa terra das almas, runa preenchida e remoção do núcleo durante a escolha',async()=>{
  for(const fail of ['soil','filled','core']){
    const f=await altar(),block=f.put('minecraft:enchanting_table'),base=f.put(core,0,63);
    f.items.push(new f.ItemStack(fail==='filled'?CONFIG.runes.noble.id:CONFIG.runeForge.emptyRune),
      new f.ItemStack(fail==='soil'?'minecraft:soul_soil':'minecraft:soul_sand'));
    f.player.answers=[{selection:0},{get selection(){if(fail==='core')base.setType('minecraft:air');return 5;}}];
    f.emit('before.playerInteractWithBlock',{player:f.player,block,isFirstEvent:true});await f.flush();
    assert.equal(f.forms.length,fail==="core"?2:3);assert.equal(f.player.level,30);assert.equal(f.items.filter(Boolean).length,2);
    assert.equal(f.items.length,2);
  }
});

test('lamento ocorre uma vez por transformação, altar se desfaz sem núcleo inclusive após recarga',async()=>{
  const f=await altar(),block=f.put('minecraft:enchanting_table'),base=f.put(core,0,63),sounds=[];
  f.dim.playSound=id=>sounds.push(id);
  const place=()=>f.emit('playerPlaceBlock',{dimension:f.dim,block});
  place();place();
  assert.equal(block.typeId,f.api.RUNE_ALTAR_BLOCK_ID);
  assert.deepEqual(sounds,['enormousbedrock.altar_lament']);
  base.setType('minecraft:air');f.timers[0][0]();
  assert.equal(block.typeId,'minecraft:air');
  assert.equal(f.drops.length,0);
  block.setType(f.api.RUNE_ALTAR_BLOCK_ID);
  f.emit('system.startup',{blockComponentRegistry:{registerCustomComponent(id,c){
    assert.ok(jsonAt(bp,'blocks/rune_altar.json')['minecraft:block'].components[id]);
    c.onTick({block});
  }}});
  assert.equal(block.typeId,'minecraft:air');
  assert.equal(f.drops.length,0);
  assert.deepEqual(sounds,['enormousbedrock.altar_lament','enormousbedrock.soul_rend','enormousbedrock.soul_rend']);
});

test('altar sem loot é destruído por pistão e britadeira sem gerar item',async()=>{
  const c=jsonAt(bp,'blocks/rune_altar.json')['minecraft:block'].components;
  assert.equal(c['minecraft:movable'].movement_type,'popped');
  assert.deepEqual(jsonAt(bp,c['minecraft:loot']).pools,[]);
  const f=await piston(),target=f.put('enormousbedrock:rune_altar',1);
  f.api.crush(f.put('minecraft:piston'));
  assert.equal(target.typeId,'minecraft:air');assert.equal(f.drops.length,0);
});

test('bigorna filtra runas na interface e nos itens jogados, sem renomear',async()=>{
  const f=await machines(),block=f.put('enormousbedrock:runic_anvil');
  f.put(core,0,63);
  const gear=dropped(f,'minecraft:elytra'), invalid=dropped(f,CONFIG.runes.warrior.id);
  f.dim.getEntities=()=>[gear,invalid];f.tick(block);
  assert.equal(f.drops.length,0);assert.ok(!invalid.removed);
  gear.stack.nameTag='Véu';
  f.items[1]=gear.stack;f.items[2]=invalid.stack;f.items[3]=new f.ItemStack(CONFIG.runes.sorcerer.id);
  f.player.answers=[{selection:5}];
  f.emit('before.playerInteractWithBlock',{player:f.player,block,isFirstEvent:true});await f.flush();
  assert.deepEqual(f.forms.map(form=>form.length),[10,10]);
  assert.equal(f.items[1].nameTag,'Véu');assert.equal(f.items[1].getLore()[0],CONFIG.runes.sorcerer.name);
  assert.equal(f.items[2],invalid.stack);assert.equal(f.items[3],undefined);
});

test('bigorna usa a categoria encantável de armaduras externas',async()=>{
  const f=await machines(),block=f.put('enormousbedrock:runic_anvil');
  f.put(core,0,63);
  const gear=new f.ItemStack('example:shadow_mask');
  gear.hasComponent=k=>k==='minecraft:durability';
  gear.getComponent=()=>({slots:['ArmorHead']});
  f.items.push(gear,new f.ItemStack(CONFIG.runes.noble.id),new f.ItemStack(CONFIG.runes.sorcerer.id));
  f.player.answers=[{selection:5}];
  f.emit('before.playerInteractWithBlock',{player:f.player,block,isFirstEvent:true});await f.flush();
  assert.equal(f.items[0].getLore()[0],CONFIG.runes.sorcerer.name);
  assert.equal(f.items[1].amount,1);assert.equal(f.items[2],undefined);
});

test('estações usam telas próprias sem substituir a rolagem compartilhada',()=>{
  const ui=jsonAt(rp,'ui/server_form.json');
  assert.equal(ui.namespace,'server_form');
  const changed=Object.keys(ui).filter(k=>ui[k].modifications);
  assert.deepEqual(changed,['main_screen_content','long_form']);
  assert.equal(ui.long_form_scrolling_content,undefined);
  const hide=ui.long_form.modifications[0].value[1].source_property_name;
  assert.ok(hide.startsWith('(not '));
  const titles=['§0EB:R','§0EB:A','§0EB:E','§0EB:G','§0EB:T','§0EB:F'];
  assert.equal(ui.eb_root.controls.length,titles.length);
  for(const [i,entry] of ui.eb_root.controls.entries()){
    const frame=Object.values(entry)[0],expr=frame.bindings[1].source_property_name;
    assert.equal(expr,"(#title_text = '"+titles[i]+"')");
    assert.ok(hide.includes(expr));
    assert.equal(ui[Object.keys(entry)[0].split('.')[1]].type,'panel');
  }
  for(const key of ['offer','cycle','teal','violet','close']){
    assert.equal(ui['eb_'+key+'@common.button'].$pressed_button_name,'button.form_button_click');
  }
  for(const station of ['eb_altar','eb_anvil']){
    const close=ui[station].controls.find(entry=>entry.close).close;
    assert.deepEqual(close.offset,[-114,-85]);
    assert.equal(Object.values(close.controls[0])[0].collection_index,9);
    const groups=ui[station].controls.map(entry=>Object.values(entry)[0]).filter(c=>c.collection_name);
    assert.ok(groups.every(g=>g.type==='stack_panel' && g.collection_name==='form_buttons'));
    assert.deepEqual(groups.map(g=>Object.values(g.controls[0])[0].collection_index).sort(),[0,1,2,3,4,5,6,7,8,9]);
  }
  assert.equal(ui.eb_bag,undefined);
  for(const [,path] of JSON.stringify(ui).matchAll(/"texture":"(textures[/]ui[/]runes[/][a-z_]+)"/g)){
    assert.equal(readFileSync(new URL(path+'.png',rp)).subarray(1,4).toString(),'PNG');
  }
  const defs=jsonAt(rp,'sounds/sound_definitions.json').sound_definitions;
  const sound=defs['enormousbedrock.altar_lament'].sounds[0];
  assert.equal(readFileSync(new URL(sound+'.ogg',rp)).subarray(0,4).toString(),'OggS');
});

test('voo amortece perturbação com velocidade e altura atrasadas sem alternar queda e subida',async()=>{
  for(const delay of [0,1,2,3]){
    const f=await flight();
    f.props.set('mana_current',20);
    let y=64,v=0;
    const samples=Array.from({length:delay+1},()=>({y,v}));
    f.player.getVelocity=()=>({x:0,y:samples[0].v,z:0});
    const points=[];
    f.player.applyKnockback=(_,lift)=>{
      if(points.length===4)v=0.25;
      v+=lift-0.08;y+=v;
      samples.push({y,v});samples.shift();
      f.player.location={...pos,y:samples[0].y};points.push(y);
    };
    f.toggle();f.tick(100);
    assert.equal(points.length,100);
    // Até a primeira leitura, o impulso externo já deslocou 0,25 por tick de atraso.
    assert.ok(Math.max(...points.map(h=>Math.abs(h-64)))<0.85+0.25*delay);
    const stable=points.slice(-30);
    assert.ok(Math.max(...stable)-Math.min(...stable)<0.05);
    assert.ok(Math.abs(points.at(-1)-64)<0.05);
  }
});

test('mineração do altar cancela loot vanilla com e sem Toque Suave',async()=>{
  for(const silk of [true,false]){
    const f=await altar(),block=f.put(f.api.RUNE_ALTAR_BLOCK_ID);
    f.put(core,0,63);
    const ev={player:f.player,block,itemStack:{getComponent:()=>({hasEnchantment:()=>silk})}};
    f.emit('before.playerBreakBlock',ev);
    assert.equal(ev.cancel,true);assert.equal(block.typeId,f.api.RUNE_ALTAR_BLOCK_ID);
    await f.flush();assert.equal(block.typeId,'minecraft:air');assert.equal(f.drops.length,0);
  }
});

test('destruição adiada preserva bloco substituto e mesa vanilla',async()=>{
  const f=await altar(),block=f.put(f.api.RUNE_ALTAR_BLOCK_ID);
  f.emit('before.playerBreakBlock',{block});
  block.setType('minecraft:enchanting_table');await f.flush();
  const ev={block};f.emit('before.playerBreakBlock',ev);
  assert.ok(!ev.cancel);assert.equal(block.typeId,'minecraft:enchanting_table');
});

test('altar deslocado pelo pistão não vira mesa na posição final',async()=>{
  const f=await altar(),block=f.put(f.api.RUNE_ALTAR_BLOCK_ID,1);
  f.put('minecraft:air',1,63);
  f.emit('system.startup',{blockComponentRegistry:{registerCustomComponent(id,c){c.onTick({block});}}});
  assert.equal(block.typeId,'minecraft:air');assert.equal(f.drops.length,0);
});

test('pistão que desloca altar até outro núcleo não preserva a estação',async()=>{
  const f=await altar(),block=f.put('minecraft:enchanting_table');
  f.put(core,0,63);f.put(core,1,63);
  f.emit('playerPlaceBlock',{block,dimension:f.dim});
  const piston={block:f.put('minecraft:piston',-1),getAttachedBlocksLocations:()=>[block.location]};
  f.emit('pistonActivate',{piston,dimension:f.dim,isExpanding:true});
  const moved=f.put(block.typeId,1);
  block.setType('minecraft:piston_arm_collision');await f.flush();
  assert.equal(moved.typeId,'minecraft:air');assert.equal(f.drops.length,0);
});

test('agachar corta a sustentação mesmo quando o botão de toque já foi solto',async()=>{
  const f=await flight();f.toggle();f.tick(4);
  f.player.isSneaking=true;f.tick();
  assert.equal(f.moves.at(-1).lift,0);
  assert.ok(f.player.location.y<64);
  f.tick(6);assert.equal(f.player.location.y,63);
  const count=f.moves.length;f.tick(4);assert.equal(f.moves.length,count);
});

test('o comando de descida prevalece sobre pular e freia antes da queda livre',async()=>{
  const f=await flight();f.toggle();f.tick(1);
  f.button='Jump';f.player.isSneaking=true;f.tick(4);
  assert.equal(f.moves[1].lift,0);assert.ok(f.moves.at(-1).lift>0);
  assert.ok(f.player.location.y<63.5 && f.player.location.y>63);
});

test('picareta de netherita tem ícone e tradução próprios. A prévia não consome runa',async()=>{
  const f=await machines(),block=f.put('enormousbedrock:runic_anvil');
  f.put(core,0,63);
  f.items[2]=new f.ItemStack('minecraft:netherite_pickaxe');
  f.items[3]=new f.ItemStack(CONFIG.runes.emperor.id);
  f.player.answers=[{canceled:true}];
  f.emit('before.playerInteractWithBlock',{player:f.player,block,isFirstEvent:true});await f.flush();
  assert.equal(f.forms[0][0].rawtext[0].translate,'item.netherite_pickaxe.name');
  assert.equal(f.screens[0].icons[3],'textures/items/netherite_pickaxe');
  assert.equal(f.screens[0].icons[4],'textures/items/emperor_rune');
  assert.match(f.forms[0][2],/segundo saque/);
  assert.equal(f.items[3].amount,1);assert.equal(f.items[2].getLore().length,0);
});

test('pairar filtra leituras alternadas de velocidade sem deslocar a câmera por teleporte',async()=>{
  const f=await flight(),lifts=[];
  f.player.getVelocity=()=>({x:0,y:lifts.length%2?0.06:-0.06,z:0});
  f.player.applyKnockback=(_,lift)=>lifts.push(lift);
  f.toggle();f.tick(24);
  const steady=lifts.slice(-12);
  assert.equal(steady.length,12);
  assert.ok(Math.max(...steady)-Math.min(...steady)<0.017);
  assert.ok(Math.abs(steady.reduce((a,b)=>a+b,0)/12-0.08)<0.0001);
});

test('todas as referências locais da UI têm definição e as duas estações rúnicas têm scripts',()=>{
  const ui=jsonAt(rp,'ui/server_form.json');
  const ids=new Set(Object.keys(ui).map(id=>id.split('@')[0]));
  const references=[...JSON.stringify(ui).matchAll(/server_form[.]([a-z_]+)/g)].map(m=>m[1]);
  assert.ok(references.length>=10);
  for(const id of references)assert.ok(ids.has(id),id);
  const sources=['runes','rune_altar','forge'].map(name=>readFileSync(new URL('scripts/systems/crafting/'+name+'.js',bp),'utf8')).join(' ');
  const status=readFileSync(new URL('scripts/lib/status_effects.js',bp),'utf8');
  for(const entry of ui.eb_root.controls){
    const title=Object.values(entry)[0].bindings[1].source_property_name.split("'")[1];
    assert.ok((sources+status+readFileSync(new URL("scripts/systems/world/soul_bridge.js",bp),"utf8")).includes('.title("'+title+'")'));
  }
});

test('fim da mana no ar mantém Queda Lenta até tocar o chão e encerra a renovação',async()=>{
  const f=await flight();f.props.set('mana_current',0.25);
  f.toggle();f.tick(6);
  assert.equal(f.moves.length,5);
  assert.equal(f.effects.at(-1)[0],'slow_falling');
  assert.equal(f.effects.at(-1)[2].showParticles,false);
  f.tick(20);
  assert.ok(f.effects.length>=3);
  f.player.isOnGround=true;f.tick();
  const count=f.effects.length;
  f.player.isOnGround=false;f.tick(20);
  assert.equal(f.effects.length,count);
  assert.equal(f.moves.length,5);
});

test('aproximação final entrega o pouso à gravidade antes de esgotar a mana',async()=>{
  const f=await flight();
  f.dim.getBlockFromRay=()=>({block:{location:{y:62}},faceLocation:{y:1}});
  f.toggle();f.button='Sneak';f.tick();
  assert.equal(f.effects[0][0],'slow_falling');
  assert.equal(f.moves.at(-1).lift,0);
  f.player.location={...pos,y:63.6};
  f.tick(5);assert.equal(f.moves.length,1);
  assert.ok(f.props.get('mana_current')>0);
});

test('saída manual e retirada da elytra protegem somente a descida do voo',async()=>{
  for(const action of ['manual','retirar']){
    const f=await flight();f.tick(4);assert.equal(f.effects.length,0);
    f.toggle();f.tick();
    if(action==='manual')f.toggle();
    else {f.gear.Chest=undefined;f.tick();}
    assert.equal(f.effects.at(-1)[0],'slow_falling');
  }
});

test('pouso não substitui poção ativa de Queda Lenta',async()=>{
  const f=await flight();f.player.getEffect=()=>({duration:700,amplifier:0});
  f.toggle();f.tick();f.toggle();f.tick(6);
  assert.equal(f.effects.length,0);
});

test('Rasgo da Alma é reutilizável e toca uma vez na britadeira',async()=>{
  const f=await piston(),sounds=[];
  f.dim.playSound=id=>sounds.push(id);
  f.put('enormousbedrock:rune_altar',1);
  const machine=f.put('minecraft:piston');
  f.api.crush(machine);f.api.crush(machine);
  assert.deepEqual(sounds,['enormousbedrock.soul_rend']);
  const def=jsonAt(rp,'sounds/sound_definitions.json').sound_definitions[sounds[0]];
  assert.equal(def.sounds[0],'sounds/soul_rend');
  assert.equal(readFileSync(new URL(def.sounds[0]+'.ogg',rp)).subarray(0,4).toString(),'OggS');
});

test('runas vazias empilham até quatro e as encantadas ocupam espaços individuais',()=>{
  const files=readdirSync(new URL('items/',bp)).filter(name=>name.endsWith('_rune.json'));
  assert.ok(files.includes('empty_rune.json') && files.includes('sorcerer_rune.json'));
  for(const file of files){
    const item=jsonAt(bp,'items/'+file)['minecraft:item'];
    assert.equal(item.components['minecraft:max_stack_size'],file==='empty_rune.json'?4:1,file);
  }
});


test('altar mostra cinco ofertas distintas e mantém o sorteio ao fechar',async()=>{
  const f=await altar(), block=f.put('enormousbedrock:rune_altar');
  f.put(core,0,63);
  f.items.push(new f.ItemStack(CONFIG.runeForge.emptyRune,4));
  f.player.answers=[{selection:1},{selection:5},{selection:9}];
  const open=async()=>{f.emit('before.playerInteractWithBlock',{player:f.player,block,isFirstEvent:true});await f.flush();};
  await open(); f.roll=.99; await open();
  const icons=f.screens[0].icons.slice(0,5);
  assert.equal(new Set(icons).size,5);
  assert.deepEqual(f.screens[3].icons.slice(0,5),icons);
  assert.match(f.forms[0][7],/0.1/);assert.match(f.forms[1][5],/Faltam/);
  assert.equal(f.items[0].amount,4);assert.equal(f.player.level,30);
});

test('altar revalida materiais ao confirmar e não cobra a prévia',async()=>{
  const f=await altar(),block=f.put('enormousbedrock:rune_altar');
  f.put(core,0,63);
  f.items.push(new f.ItemStack(CONFIG.runeForge.emptyRune,4),new f.ItemStack('minecraft:soul_sand'));
  f.player.answers=[{selection:3},{get selection(){f.items[1]=undefined;return 5;}}];
  f.emit('before.playerInteractWithBlock',{player:f.player,block,isFirstEvent:true});await f.flush();
  assert.match(f.forms[1][8],/30 \/ 30/);
  assert.equal(f.items[0].amount,4);assert.equal(f.player.level,30);
});

test('bigorna alterna peças e runas, mostra o efeito real e mantém o XP',async()=>{
  const f=await machines(),block=f.put('enormousbedrock:runic_anvil');
  f.put(core,0,63);
  f.items.push(...['minecraft:diamond_sword','minecraft:diamond_boots',CONFIG.runes.warrior.id,CONFIG.runes.noble.id]
    .map(id=>new f.ItemStack(id)));
  f.player.answers=[1,0,1,5].map(selection=>({selection}));
  f.emit('before.playerInteractWithBlock',{player:f.player,block,isFirstEvent:true});await f.flush();
  assert.match(f.forms[0][2],/Cura/);assert.match(f.forms[1][2],/Impede/);
  assert.equal(f.forms[0][1],'I Guerreiro');
  assert.equal(f.forms[1][1],'II Nobre');
  assert.equal(f.items[1].getLore()[0],CONFIG.runes.noble.name);
  assert.equal(f.player.level,30);assert.equal(f.items[3],undefined);
});

test('bigorna sem combinação não gera resultado nem gasta runa',async()=>{
  const f=await machines(),block=f.put('enormousbedrock:runic_anvil');
  f.put(core,0,63);
  f.items.push(new f.ItemStack('minecraft:elytra'),new f.ItemStack(CONFIG.runes.warrior.id));
  f.player.answers=[{selection:5}];
  f.emit('before.playerInteractWithBlock',{player:f.player,block,isFirstEvent:true});await f.flush();
  assert.equal(f.screens[0].icons[6],'');assert.equal(f.items[0].getLore().length,0);
  assert.equal(f.items[1].amount,1);
});

test('elytra já infundida mantém a bigorna aberta até o X',async()=>{
  const f=await machines(),block=f.put('enormousbedrock:runic_anvil');
  f.put(core,0,63);
  const rune=CONFIG.runes.sorcerer;
  f.items.push(new f.ItemStack('minecraft:elytra'),new f.ItemStack(rune.id));
  f.items[0].setLore([rune.name]);
  f.player.answers=[{selection:1},{selection:5},{canceled:true,cancelationReason:'UserClosed'},{selection:9},{selection:0}];
  f.emit('before.playerInteractWithBlock',{player:f.player,block,isFirstEvent:true});await f.flush();
  assert.equal(f.forms.length,4);
  assert.ok(f.forms.every(form=>form[1].includes('Sem combinação')));
  assert.equal(f.player.answers.length,1);
  assert.deepEqual([...f.items[0].getLore()],[rune.name]);
  assert.equal(f.items[1].amount,1);
});

test('altar mantém seleção ao voltar e atualiza saldo e ofertas após confirmar',async()=>{
  const f=await altar(),block=f.put('enormousbedrock:rune_altar');
  f.put(core,0,63);
  f.items.push(new f.ItemStack(CONFIG.runeForge.emptyRune,2),new f.ItemStack('minecraft:soul_sand',2));
  f.player.answers=[{selection:0},{canceled:true,cancelationReason:'UserClosed'},{selection:5},
    {selection:5},{selection:9},{selection:0}];
  f.emit('before.playerInteractWithBlock',{player:f.player,block,isFirstEvent:true});await f.flush();
  assert.equal(f.forms.length,5);
  assert.match(f.forms[2][5],/ENCANTAR/);
  assert.match(f.forms[3][5],/Selecione/);
  assert.match(f.forms[3][8],/25/);
  assert.equal(f.player.answers.length,1);
  assert.equal(f.items[0].amount,1);assert.equal(f.items[1].amount,1);
  assert.equal(f.player.level,25);
});

test('bigorna vazia aceita cliques inativos e cede a tela quando o cliente está ocupado',async()=>{
  const f=await machines(),block=f.put('enormousbedrock:runic_anvil');
  f.put(core,0,63);
  f.player.answers=[{selection:0},{selection:1},{selection:5},{canceled:true,cancelationReason:'UserBusy'},{selection:9}];
  f.emit('before.playerInteractWithBlock',{player:f.player,block,isFirstEvent:true});await f.flush();
  assert.equal(f.forms.length,4);assert.equal(f.player.answers.length,1);
});

const copper='enormousbedrock:copper_hopper';
const copperPhases=['','exposed_','tarnished_','weathered_','oxidized_'];
function mockBuffer(f){
  const slots=Array(5),sounds=[];
  const container={size:5,get emptySlotsCount(){return 5-slots.filter(Boolean).length;},
    getItem:i=>slots[i],setItem:(i,v)=>slots[i]=v,
    addItem(v){slots[0]=v;},transferItem(i,to){to.setItem(1,slots[i]);slots[i]=undefined;}};
  const storage={typeId:'enormousbedrock:copper_storage',id:'fixed',isValid:true,dimension:f.dim,
    teleport(pos){this.location=pos;},triggerEvent(id){this.activeEvent=id;},
    location:{x:0.5,y:64.5,z:0.5},getComponent:()=>({container}),remove(){this.isValid=false;}};
  f.dim.spawnEntity=()=>storage;
  f.dim.getEntities=({type})=>type===storage.typeId?[storage]:[];
  f.dim.playSound=id=>sounds.push(id);
  return {slots,sounds,storage};
}
async function farm(id=copper){
  const f=await load('systems/world/copper_hopper.js');
  const hopper=f.put(id),source=f.put('minecraft:chest',0,63),target=f.put('minecraft:barrel',0,65);
  function inventory(block){
    const slots=[undefined,undefined];
    const container={size:2,getItem:i=>slots[i],setItem(i,value){slots[i]=value;}};
    block.getComponent=k=>k==='minecraft:inventory'?{container}:undefined;
    return slots;
  }
  const input=inventory(source),output=inventory(target);
  const data=mockBuffer(f);
  hopper.getComponent=data.storage.getComponent;
  f.dim.spawnEntity=()=>assert.fail("blocos não criam entidade");
  let tick,breakBlock;
  f.emit('system.startup',{blockComponentRegistry:{registerCustomComponent(key,c){
    if(key==='enormousbedrock:copper_idle')return;
    assert.equal(key,'enormousbedrock:copper_flow');tick=()=>c.onTick({block:hopper});breakBlock=c.onBreak;
  }}});
  async function use(itemStack){
    f.items[0]=itemStack;
    const event={block:hopper,player:f.player,itemStack,isFirstEvent:true};
    f.emit('before.playerInteractWithBlock',event);await f.flush();
    return event.cancel;
  }
  return Object.assign(f,data,{hopper,source,target,input,output,tick,use,breakBlock});
}

test('funil de cobre: dez variantes, loot próprio, cinco texturas RGBA ou RGB de 32 e apenas quatro estágios ativos',()=>{
  const atlas=jsonAt(rp,'textures/terrain_texture.json').texture_data;
  for(const wax of ['','waxed_'])for(const phase of copperPhases){
    const name=wax+phase+'copper_hopper';
    const block=jsonAt(bp,'blocks/'+name+'.json')['minecraft:block'];
    const c=block.components;
    assert.equal(c['minecraft:geometry'],'geometry.eb_copper_hopper');
    assert.equal(!!c['minecraft:tick'],phase!=='oxidized_');
    assert.ok(c[phase==='oxidized_'?'enormousbedrock:copper_idle':'enormousbedrock:copper_flow']);assert.equal(c['minecraft:redstone_consumer'].min_power,0);
    assert.equal(jsonAt(bp,c['minecraft:loot']).pools[0].entries[0].name,block.description.identifier);
    const key=c['minecraft:material_instances']['*'].texture;
    const img=readFileSync(new URL(atlas[key].textures+'.png',rp));
    assert.equal(img.readUInt32BE(16),32);assert.equal(img.readUInt32BE(20),32);
    if(wax)assert.equal(jsonAt(bp,'recipes/'+name+'.json')['minecraft:recipe_shapeless'].result.item,block.description.identifier);
  }
  const cubes=jsonAt(rp,'models/blocks/copper_hopper.geo.json')['minecraft:geometry'][0].bones[0].cubes;
  assert.ok(cubes.some(c=>c.origin[1]===12&&c.size.join()==='4,4,4'));
  assert.equal(cubes.filter(c=>c.origin[1]===0).length,4);
});

test('funil de cobre: uma unidade por ciclo para cima, nunca para os lados',async()=>{
  const f=await farm();
  f.input[0]=new f.ItemStack('minecraft:carrot',3);
  f.output[1]=new f.ItemStack('minecraft:carrot',63);
  f.tick();assert.equal(f.output[1].amount,64);assert.equal(f.input[0].amount,2);
  f.tick();assert.equal(f.output[0].amount,1);
  f.put('minecraft:chest',1,64).getComponent=()=>assert.fail('saída lateral');
  f.target.getComponent=()=>undefined;f.tick();assert.equal(f.input[0],undefined);assert.equal(f.slots[0].amount,1);
});

test('funil de cobre: saída cheia ou falha na retirada não perde nem duplica',async()=>{
  const f=await farm();
  f.output.fill(new f.ItemStack('minecraft:dirt',64));
  f.input[0]=new f.ItemStack('minecraft:gold_ingot',5);f.tick();
  assert.equal(f.input[0].amount,4);assert.equal(f.slots[0].amount,1);
  f.output[1]=undefined;
  f.source.getComponent('minecraft:inventory').container.setItem=()=>{throw Error('negado');};
  assert.throws(f.tick,/negado/);
  assert.equal(f.output[1],undefined);assert.equal(f.input[0].amount,4);assert.equal(f.slots[0].amount,1);
});

test('funil de cobre: itens soltos apenas na célula inferior, mantendo metadados e sobra',async()=>{
  const f=await farm();
  f.source.getComponent=()=>undefined;
  const stack=new f.ItemStack('minecraft:apple',7);stack.nameTag='Colheita';
  const near={dimension:f.dim,isValid:true,location:{x:.5,y:63.1,z:.5},getComponent:()=>({itemStack:stack}),remove(){this.isValid=false;}};
  const side={...near,location:{x:1.01,y:63.5,z:.5}};
  const low={...near,location:{x:.5,y:62.99,z:.5}};
  f.dim.getEntities=()=>[side,low,near];
  f.output[0]=stack.clone();f.output[0].amount=62;
  f.output[1]=new f.ItemStack('minecraft:dirt',64);
  f.tick();assert.ok(!near.isValid&&side.isValid&&low.isValid);
  assert.equal(f.output[0].amount,63);assert.equal(f.slots[0].amount,6);assert.equal(f.slots[0].nameTag,'Colheita');
});

test('funil de cobre: recusa de remoção da entidade desfaz a inserção',async()=>{
  const f=await farm();f.source.getComponent=()=>undefined;
  const stack=new f.ItemStack('minecraft:apple',7);
  f.output[0]=stack.clone();f.output[0].amount=63;f.output[1]=new f.ItemStack('minecraft:dirt',64);
  f.slots.fill(new f.ItemStack('minecraft:dirt',64));f.slots[0]=f.output[0];
  f.dim.getEntities=()=>[{dimension:f.dim,isValid:true,location:{x:.5,y:63.2,z:.5},getComponent:()=>({itemStack:stack}),remove(){throw Error('negado');}}];
  assert.throws(f.tick,/negado/);assert.equal(f.drops.length,0);assert.equal(f.output[0].amount,63);
});

test('funil de cobre: avanço de fase, cera e raspagem com machado',async()=>{
  const f=await farm();f.player.isSneaking=true;f.roll=0;
  for(const phase of copperPhases.slice(1)){
    f.tick();assert.equal(f.hopper.typeId,'enormousbedrock:'+phase+'copper_hopper');
  }
  f.input[0]=new f.ItemStack('minecraft:bone',4);
  assert.ok(await f.use(new f.ItemStack('minecraft:honeycomb',2)));
  assert.equal(f.items[0].amount,1);f.tick();assert.equal(f.output[0],undefined);
  const axe=new f.ItemStack('minecraft:iron_axe');
  const wear={damage:0,maxDurability:100};axe.getComponent=()=>wear;
  await f.use(axe);assert.equal(f.hopper.typeId,'enormousbedrock:oxidized_copper_hopper');
  await f.use(axe);assert.equal(f.hopper.typeId,'enormousbedrock:weathered_copper_hopper');
  assert.equal(wear.damage,2);
  assert.deepEqual(f.sounds,['copper.wax.on','copper.wax.off','scrape']);
  assert.equal(f.particles.filter(p=>p.id==='minecraft:wax_particle').length,54);
  await f.use(new f.ItemStack('minecraft:honeycomb'));f.tick();
  assert.equal(f.hopper.typeId,'enormousbedrock:waxed_weathered_copper_hopper');
  assert.equal(f.items[0],undefined);assert.equal(f.input[0].amount,3);
});

test('funil de cobre: versões oxidadas não consultam origem ou destino',async()=>{
  for(const prefix of ['','waxed_']){
    const f=await farm('enormousbedrock:'+prefix+'oxidized_copper_hopper');
    f.dim.getBlock=()=>assert.fail('funil oxidado consultou blocos');
    f.dim.getEntities=()=>assert.fail('funil oxidado consultou itens');f.tick();
  }
});

test('funil de cobre: consulta o destino cheio uma vez por ciclo e ignora bloco descarregado',async()=>{
  const f=await farm();
  f.input.fill(new f.ItemStack('minecraft:bone',32));
  f.output.fill(new f.ItemStack('minecraft:stone',64));
  const bag=f.target.getComponent('minecraft:inventory').container;
  let queries=0;
  bag.getItem=i=>{queries++;return f.output[i];};
  f.tick();assert.equal(queries,2);
  f.dim.getBlock=()=>{throw new Error('chunk descarregado');};
  f.tick();assert.equal(queries,2);assert.equal(f.input[0].amount,31);assert.equal(f.slots[0].amount,1);
});

test('tiers I, II e III coexistem. Mesmo tier é bloqueado nos dois caminhos',async()=>{
  const f=await machines(),anvil=f.put('enormousbedrock:runic_anvil');
  f.put(core,0,63);
  f.items.push(inscribed(f,'mace','guardian'),...['warrior','noble','emperor'].map(n=>new f.ItemStack(CONFIG.runes[n].id)));
  f.player.answers=[{selection:5},{selection:5},{selection:5},{selection:9}];
  f.emit('before.playerInteractWithBlock',{player:f.player,block:anvil,isFirstEvent:true});await f.flush();
  assert.deepEqual([...f.items[0].getLore()],['guardian','noble','emperor'].map(n=>CONFIG.runes[n].name));
  assert.equal(f.items[1].amount,1);
  const gear=dropped(f,'minecraft:mace'),rune=dropped(f,CONFIG.runes.warrior.id);
  gear.stack=f.items[0];f.dim.getEntities=()=>[gear,rune];f.tick(anvil);
  assert.equal(f.drops.length,0);assert.ok(!gear.removed&&!rune.removed);
});
test('Feiticeiro soma 15 por peça e limita o saldo ao retirar',async()=>{
  const f=await load('systems/mana.js');
  f.gear.Head=inscribed(f,'iron_helmet','sorcerer');
  f.gear.Chest=inscribed(f,'elytra','sorcerer');
  f.timers[0][0]();assert.equal(f.props.get('mana_max'),CONFIG.mana.max_base+15);
  f.props.set('mana_current',CONFIG.mana.max_base+15);delete f.gear.Head;
  f.timers[0][0]();assert.equal(f.props.get('mana_current'),CONFIG.mana.max_base);
});
test('escudo combina os três tiers e repara sem ultrapassar o máximo',async()=>{
  const f=await load('systems/rune_armor.js');
  f.player.isSneaking=true;
  const shield=f.gear.Offhand=inscribed(f,'shield','guardian','tinker','immortal');
  const part={damage:1,maxDurability:200};shield.getComponent=()=>part;
  for(let i=0;i<40;i++) f.timers[0][0]();
  assert.equal(part.damage,0);
  assert.deepEqual(f.effects.slice(0,2).map(a=>a[0]),['speed','regeneration']);
});
test('Diabo recupera o mesmo peitoral uma vez, no local da morte',async()=>{
  const f=await load('systems/rune_armor.js');
  const chest=f.gear.Chest=inscribed(f,'iron_chestplate','devil');
  const part={damage:10,maxDurability:100};chest.getComponent=()=>part;
  chest.setDynamicProperty('eb_chest_id','x');
  f.emit('before.entityHurt',{hurtEntity:f.player});
  f.emit('entityDie',{deadEntity:f.player});delete f.gear.Chest;
  f.items[3]=chest;let count=0;
  f.player.teleport=(where,options)=>{count++;assert.equal(where.y,64);assert.equal(options.dimension,f.dim);};
  f.emit('playerSpawn',{player:f.player});f.emit('playerSpawn',{player:f.player});
  assert.equal(count,1);assert.equal(f.gear.Chest,chest);assert.equal(part.damage,99);assert.equal(f.items[3],undefined);
});
test('flecha Artífice + Imortal paga 1 e 10 uma vez e arco Imperador acelera',async()=>{
  const f=await load('systems/rune_projectiles.js');
  const bow=f.gear.Mainhand=inscribed(f,'bow','emperor');
  const arrow=f.items[1]=inscribed(f,'arrow','tinker','immortal');
  f.props.set('mana_current',11);f.player.getViewDirection=()=>({x:1,y:0,z:0});
  f.emit('itemStartUse',{source:f.player,itemStack:bow});delete f.items[1];
  let speed;const projectile={typeId:'minecraft:arrow',isValid:true,id:'a',getComponent:()=>({owner:f.player,shoot:v=>speed=v.x})};
  f.emit('entitySpawn',{entity:projectile});await f.flush();
  assert.equal(speed,3);assert.equal(f.items[1],arrow);assert.equal(f.props.get('mana_current'),10);
  const mob={isValid:true,getComponent:()=>({hasTypeFamily:t=>t==='undead'}),kill(){}};
  f.api.markImpact(projectile,mob);f.api.markImpact(projectile,mob);
  assert.equal(f.props.get('mana_current'),0);
});
test('Imperador repete o saque somente com ferramenta adequada',async()=>{
  const f=await load('systems/combat.js');
  f.world.getLootTableManager=()=>({generateLootFromBlockPermutation:()=>[new f.ItemStack('minecraft:cobblestone')]});
  for(const name of ['iron_hoe','iron_pickaxe']){
    const block=f.put('minecraft:stone');
    f.emit('playerBreakBlock',{player:f.player,block,brokenBlockPermutation:block.permutation,
      itemStackBeforeBreak:inscribed(f,name,'emperor')});
  }
  assert.equal(f.drops.length,1);
});

test('Guardião e Imortal somam três corações úteis e Feiticeiro concede XP',async()=>{
  const f=await load('systems/rune_armor.js');
  f.gear.Head=inscribed(f,'iron_helmet','guardian','immortal');
  f.components.health={currentValue:28,effectiveMax:28,setCurrentValue(v){this.currentValue=v;}};
  f.timers[0][0]();
  assert.equal(f.effects[0][0],'health_boost');assert.equal(f.effects[0][1],200);assert.equal(f.effects[0][2].amplifier,1);
  assert.equal(f.components.health.currentValue,26);
  f.player.getEffect=()=>({amplifier:1,duration:101});
  f.timers[0][0]();
  assert.equal(f.effects.length,1);
  f.player.getEffect=()=>({amplifier:1,duration:100});
  f.timers[0][0]();
  assert.equal(f.effects.length,2);
  assert.equal(f.effects[1][1],200);
  const g=await load('systems/combat.js');
  g.gear.Mainhand=inscribed(g,'mace','sorcerer');
  let xp=0;g.player.addExperience=n=>xp+=n;
  g.emit('entityDie',{deadEntity:{id:'z',typeId:'minecraft:zombie'},damageSource:{damagingEntity:g.player,cause:'entityAttack'}});
  assert.equal(xp,5);
});
test('Coragem expira e o capacete de Imperador cancela ataque de morto-vivo',async()=>{
  const f=await load('systems/combat.js');
  f.gear.Head=inscribed(f,'golden_helmet','emperor');
  const attacker={isValid:true,getComponent:()=>({hasTypeFamily:n=>n==='undead'})};
  const e={hurtEntity:f.player,damage:5,damageSource:{damagingEntity:attacker}};
  f.emit('before.entityHurt',e);assert.ok(e.cancel);
  f.gear.Mainhand=inscribed(f,'mace','emperor');
  const tags=new Set();f.components.health={};
  const target={...f.player,id:'q',addTag:t=>tags.add(t),removeTag:t=>tags.delete(t)};
  f.emit('before.playerInteractWithEntity',{player:f.player,target,itemStack:f.gear.Mainhand});
  await f.flush();assert.equal(tags.size,1);assert.equal(f.effects[0][0],'strength');
  f.system.currentTick=200;
  for (const [fn,n] of f.timers) if (n===10) fn();
  assert.equal(tags.size,0);
});
test('Artífice explode sem alterar blocos e não cobra nem duplica uma flecha comum',async()=>{
  const f=await load('systems/rune_projectiles.js');
  f.gear.Mainhand=inscribed(f,'crossbow','tinker');
  const projectile={typeId:'minecraft:arrow',isValid:true,id:'a',getComponent:()=>({owner:f.player})};
  f.emit('entitySpawn',{entity:projectile});
  let damage=0;const mob={id:'z',isValid:true,dimension:f.dim,location:pos,getComponent:()=>({}),applyDamage:n=>damage+=n};
  f.dim.getEntities=()=>[mob];f.dim.createExplosion=()=>assert.fail();
  f.api.markImpact(projectile,mob);f.api.markImpact(projectile,mob);
  await f.flush();assert.equal(damage,6);assert.equal(f.items.length,0);
});

test('funil de cobre: interação nativa livre, inclusive oxidado',async()=>{
  for(const id of [copper,'enormousbedrock:oxidized_copper_hopper']){
    const f=await farm(id);
    assert.ok(!f.handlers.has("before.playerInteractWithEntity"));assert.equal(f.forms.length,0);
    assert.ok(!await f.use(undefined));
  }
});
test('troca de bloco preserva o slot e metadados sem derrubar o estoque',async()=>{
  const f=await farm();f.player.isSneaking=true;
  const piece=inscribed(f,'mace','guardian','sorcerer');piece.nameTag='Relíquia';
  f.slots[3]=piece;
  f.hopper.setType=id=>{
    assert.ok(f.slots.every(stack=>!stack));
    f.hopper.typeId=id;
  };
  f.roll=0;f.tick();
  await f.use(new f.ItemStack('minecraft:honeycomb'));
  assert.equal(f.hopper.typeId,'enormousbedrock:waxed_exposed_copper_hopper');
  const axe=new f.ItemStack('minecraft:iron_axe');axe.getComponent=()=>({damage:0,maxDurability:30});
  await f.use(axe);await f.use(axe);assert.equal(f.hopper.typeId,copper);
  assert.equal(f.slots[3],piece);assert.equal(f.drops.length,0);
});
test('funil de cobre: bloqueio externo, retomada e exceção de nível 1 só para núcleo',async()=>{
  const f=await farm();
  f.input[0]=new f.ItemStack('minecraft:stone',4);
  f.slots[0]=new f.ItemStack('minecraft:stone',3);
  let power=1;f.hopper.getRedstonePower=()=>power;
  f.tick();assert.equal(f.output[0],undefined);assert.equal(f.input[0].amount,4);
  f.put(core,1,64);power=15;f.tick();assert.equal(f.output[0],undefined);
  power=1;f.tick();assert.equal(f.output[0].amount,1);
  f.put('minecraft:redstone_wire',-1,64).getRedstonePower=()=>1;
  f.tick();assert.equal(f.output[0].amount,1);
  power=0;f.tick();assert.equal(f.output[0].amount,2);
});
test('funil de cobre: cinco posições, cera, quebra e conteúdo sem duplicar',async()=>{
  const f=await farm();
  f.slots.fill(new f.ItemStack('minecraft:stone',64));
  f.target.getComponent=()=>undefined;
  f.input[0]=new f.ItemStack('minecraft:apple',2);
  f.tick();assert.equal(f.input[0].amount,2);
  f.player.isSneaking=true;await f.use(new f.ItemStack('minecraft:honeycomb'));
  assert.equal(f.slots[4].amount,64);
  assert.equal(f.breakBlock,undefined); // o bloco nativo já derruba o inventário
  assert.equal(f.drops.length,0);
});
test('núcleo atrai para baixo do funil de cobre, coleta e respeita o bloqueio',async()=>{
  const f=await machines(),origin=f.put(core,1,64),hopper=f.put(copper);
  const {slots,storage}=mockBuffer(f);
  hopper.getComponent=storage.getComponent;
  const stack=new f.ItemStack('minecraft:apple',4);
  const item={isValid:true,location:{x:.5,y:67,z:.5},teleport(p){this.location=p;},
    getComponent:()=>({itemStack:stack}),remove(){this.isValid=false;}};
  f.dim.getEntities=({type})=>type===storage.typeId?[storage]:[item];
  hopper.getRedstonePower=()=>15;f.tick(origin);assert.equal(item.location.y,67);
  hopper.getRedstonePower=()=>1;
  for(let i=0;i<10&&item.isValid;i++)f.tick(origin);
  assert.ok(item.location.y<64);assert.deepEqual(slots[0],stack);assert.equal(item.isValid,false);
});
test('funil usa inventário de cinco slots sem formulário no RP ou BP',()=>{
  const props=jsonAt(bp,'entities/copper_storage.json')['minecraft:entity'].components;
  assert.equal(props['minecraft:inventory'].inventory_size,5);
  assert.equal(props['minecraft:inventory'].container_type,'hopper');
  assert.ok(props['minecraft:persistent']);assert.equal(props['minecraft:collision_box'].width,0);
  assert.doesNotMatch(JSON.stringify(jsonAt(rp,'ui/server_form.json')),/eb_hopper|Funil de Cobre/);
  assert.doesNotMatch(readFileSync(new URL('scripts/systems/world/copper_hopper.js',bp),'utf8'),/ActionFormData/);
});
const cartId='enormousbedrock:copper_hopper_minecart';
test('carrinho de cobre: receita, trilhos e inventário nativo, sem sucção de cima',()=>{
  const parts=jsonAt(bp,'entities/copper_hopper_minecart.json')['minecraft:entity'].components;
  assert.equal(parts['minecraft:inventory'].inventory_size,5);
  assert.equal(parts['minecraft:inventory'].container_type,'minecart_hopper');
  assert.ok(parts['minecraft:rail_movement']);assert.ok(!parts['minecraft:item_hopper']);
  const recipe=jsonAt(bp,'recipes/copper_hopper_minecart.json')['minecraft:recipe_shaped'];
  assert.equal(recipe.key.F.item,copper);assert.equal(recipe.result.item,cartId);
  const placer=jsonAt(bp,'items/copper_hopper_minecart.json')['minecraft:item'].components['minecraft:entity_placer'];
  assert.equal(placer.entity,cartId);assert.equal(placer.use_on.length,4);
});
test('carrinho de cobre: saída superior, pausa, retomada, recarga e intervalo entre unidades',async()=>{
  const f=await load('systems/world/copper_cart.js');
  const {storage,slots}=mockBuffer(f);storage.typeId=cartId;storage.id='cart';
  const rail=f.put('minecraft:activator_rail');
  let active=true;rail.permutation.getState=()=>active;
  const chest=f.put('minecraft:chest',0,63),out=f.put('minecraft:barrel',0,65);
  const source=[new f.ItemStack('minecraft:carrot',4)],dest=[];
  for(const [block,items] of [[chest,source],[out,dest]]){
    block.getComponent=()=>({container:{size:1,getItem:i=>items[i],setItem:(i,v)=>items[i]=v}});
  }
  f.emit('entitySpawn',{entity:storage});f.emit('entityLoad',{entity:storage});
  const tick=n=>{f.system.currentTick=n;f.timers[0][0]();};
  tick(2);assert.equal(source[0].amount,4);
  active=false;tick(4);tick(6);assert.equal(dest[0].amount,1);
  tick(12);assert.equal(dest[0].amount,2);assert.equal(source[0].amount,2);
  out.getComponent=()=>undefined;tick(20);assert.equal(slots[0].amount,1);
  storage.isValid=false;tick(28);assert.equal(source[0].amount,1);
});

test('migração do inventário legado preserva slots, libera conflitos e remove entidade',async()=>{
  const f=await farm();
  const old=mockBuffer(f);
  old.slots[2]=new f.ItemStack('minecraft:iron_ingot',13);
  old.slots[4]=new f.ItemStack('minecraft:torch',3);
  f.slots[4]=new f.ItemStack('minecraft:stone');
  old.storage.getComponent().container.swapItems=(a,b,other)=>{
    const item=other.getItem(b);
    other.setItem(b,old.slots[a]);old.slots[a]=item;
  };
  f.emit('entityLoad',{entity:old.storage});await f.flush();
  assert.equal(old.storage.isValid,false);
  assert.equal(f.slots[2].amount,13);assert.equal(f.slots[4].typeId,'minecraft:stone');
  assert.equal(f.drops[0].typeId,'minecraft:torch');assert.equal(f.drops.length,1);
});
test('carrinho: somente oito entradas de cobre e uma saída sem oxidação',()=>{
  const files=readdirSync(new URL('recipes/',bp)).filter(n=>n.endsWith('copper_hopper_minecart.json'));
  const allowed=new Set();
  for(const wax of ['','waxed_'])for(const phase of copperPhases.slice(0,4))
    allowed.add('enormousbedrock:'+wax+phase+'copper_hopper');
  assert.equal(files.length,8);
  for(const file of files){
    const r=jsonAt(bp,'recipes/'+file)['minecraft:recipe_shaped'];
    assert.ok(allowed.delete(r.key.F.item));
    assert.equal(r.unlock[0].item,r.key.F.item);
    assert.equal(r.key.C.item,'minecraft:minecart');assert.equal(r.result.item,cartId);
    assert.equal(r.description.identifier,r.key.F.item+'_minecart');
  }
  assert.equal(allowed.size,0);
});
test('carrinho: ícone próprio 32x32 e animação sem vetores de trilho vanilla',()=>{
  const icon=jsonAt(bp,'items/copper_hopper_minecart.json')['minecraft:item'].components['minecraft:icon'];
  assert.equal(icon,cartId);
  const path=jsonAt(rp,'textures/item_texture.json').texture_data[icon].textures;
  const pic=readFileSync(new URL(path+'.png',rp));
  assert.equal(pic.readUInt32BE(16),32);assert.equal(pic.readUInt32BE(20),32);
  const client=jsonAt(rp,'entity/copper_hopper_minecart.entity.json');
  const animations=jsonAt(rp,'animations/copper_cart.animation.json');
  assert.doesNotMatch(JSON.stringify([client,animations]),/animation.minecart.move|rail_offset|rail_rotation/);
  const bones=animations.animations['animation.eb.copper_cart'].bones;
  assert.deepEqual(bones.hopper_mount.rotation,bones.bottom.rotation);
  const model=jsonAt(rp,'models/blocks/copper_hopper.geo.json')['minecraft:geometry'][0];
  assert.equal(model.bones.find(b=>b.name==='hopper').parent,'hopper_mount');
  assert.deepEqual(model.bones.find(b=>b.name==='hopper_mount').pivot,[0,6,0]);
});

test('carrinho de cobre: faixa exclusiva com quatro lados e movimento da carroceria',()=>{
  const client=jsonAt(rp,'entity/copper_hopper_minecart.entity.json')['minecraft:client_entity'].description;
  const rc=jsonAt(rp,'render_controllers/copper_cart.render_controllers.json').render_controllers;
  const name='controller.render.eb.copper_band';
  assert.ok(client.render_controllers.includes(name));
  assert.equal(rc[name].geometry,'Geometry.band');
  assert.deepEqual(rc[name].textures,['Texture.copper']);
  const model=jsonAt(rp,'models/entity/copper_band.geo.json')['minecraft:geometry'][0];
  assert.equal(model.description.identifier,client.geometry.band);
  const band=model.bones[0];
  assert.equal(band.cubes.filter(c=>c.size[0]>15||c.size[2]>15).length,4);
  const bones=jsonAt(rp,'animations/copper_cart.animation.json').animations['animation.eb.copper_cart'].bones;
  assert.deepEqual(bones[band.name].rotation,bones.bottom.rotation);
});

test('funil sem entidade deixa interação e mineração a cargo do bloco',async()=>{
  const f=await farm();
  for(const id of ['honeycomb','iron_axe','stone','iron_pickaxe']){
    const item=new f.ItemStack('minecraft:'+id);
    assert.ok(!await f.use(item));assert.equal(f.hopper.typeId,copper);
    assert.equal(f.items[0],item);
  }
  assert.ok(!f.timers.some(([,n])=>n===1));
  assert.ok(!f.handlers.has('before.playerInteractWithEntity'));
});
test('carrinho: dez estados de trilho, subida em outra célula Y e curva sem giro de 180 graus',async()=>{
  const f=await load('systems/world/copper_cart.js');
  const {storage}=mockBuffer(f);
  const values=new Map();let writes=0;
  Object.assign(storage,{typeId:cartId,getProperty:k=>values.get(k),setProperty(k,v){values.set(k,v);writes++;}});
  const rail=f.put('minecraft:rail');f.put('minecraft:air',0,65);
  let state=1;rail.permutation.getState=()=>state;
  f.emit('entitySpawn',{entity:storage});
  const tick=()=>{f.system.currentTick+=2;f.timers[0][0]();};
  const yaw=()=>values.get('enormousbedrock:track_yaw')??0;
  const slope=()=>values.get('enormousbedrock:track_slope');
  for(const [code,angle,grade] of [[1,0,0],[6,-45,0],[0,90,0],[7,45,0],[8,-45,0],[9,45,0],[2,0,-45],[3,0,45],[4,90,45],[5,90,-45]]){
    state=code;storage.location.y=code===3?65.05:64.5;
    const prior=yaw();tick();
    const turns=(yaw()-angle)/180;
    assert.ok(Number.isInteger(turns));
    assert.equal(slope() || 0,(grade*(turns%2?-1:1)) || 0);
    const diff=Math.abs(prior-yaw());assert.ok(Math.min(diff,360-diff)<=90);
    const count=writes;tick();assert.equal(writes,count);
  }
  const props=jsonAt(bp,'entities/copper_hopper_minecart.json')['minecraft:entity'].description.properties;
  const client=jsonAt(rp,'entity/copper_hopper_minecart.entity.json')['minecraft:client_entity'].description;
  for(const key of values.keys()){
    assert.ok(props[key].client_sync);
    assert.ok(client.scripts.pre_animation.some(x=>x.includes(key)));
  }
});

test('carrinho: o modelo aplica os ângulos da via sem compensar a rotação duas vezes',()=>{
  const scripts=jsonAt(rp,'entity/copper_hopper_minecart.entity.json')['minecraft:client_entity'].description.scripts;
  const bones=jsonAt(rp,'animations/copper_cart.animation.json').animations['animation.eb.copper_cart'].bones;
  assert.deepEqual(scripts.pre_animation,[
    "v.eb_yaw = q.property('enormousbedrock:track_yaw');",
    "v.eb_slope = q.property('enormousbedrock:track_slope');"
  ]);
  for(const name of ['bottom','copper_band','hopper_mount'])
    assert.deepEqual(bones[name].rotation.slice(1),['v.eb_yaw','v.eb_slope']);
});
test('carrinho: cada curva mantém 45 graus inclusive em ticks sem transferência',async()=>{
  for(const [into,corner,out] of [[1,6,0],[0,7,1],[1,8,0],[0,9,1]]){
    const f=await load('systems/world/copper_cart.js');
    const {storage}=mockBuffer(f);
    const props=new Map();
    Object.assign(storage,{typeId:cartId,getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v)});
    const rail=f.put('minecraft:rail');
    f.emit('entitySpawn',{entity:storage});
    const angles=[into,corner,corner,out].map(state=>{
      f.system.currentTick++;
      rail.permutation.getState=()=>state;
      f.timers[0][0]();
      return props.get('enormousbedrock:track_yaw')??0;
    });
    const [a,b,c,d]=angles;
    assert.equal(b,c);assert.equal(Math.abs(b-a),45);
    assert.equal(d-c,b-a);
  }
});
test('funil novo não recebe etiqueta flutuante',async()=>{
  const f=await farm();f.dim.getEntities=()=>[];f.storage.nameTag='';
  f.tick();assert.equal(f.storage.nameTag,'');
  for(const lang of ['pt_BR','en_US']){
    const text=readFileSync(new URL('texts/'+lang+'.lang',rp),'utf8');
    assert.match(text,/entity\.enormousbedrock:copper_storage\.name=.+/);
  }
});

const soulSystem = () => load('systems/world/soul_ashes.js');
const kiln = () => load('systems/crafting/devils_furnace.js');
const ashId = 'enormousbedrock:soul_ashes';

test('fornalha aceita somente matérias-primas previstas e gera uma cinza', async()=>{
  const {api} = await kiln();
  const recipes = {sand:'tinted_glass',soul_soil:'basalt',netherrack:'blackstone',
    obsidian:'crying_obsidian',bone_block:'calcite',nether_gold_ore:'gold_ingot'};
  for(const metal of ['iron','copper','gold']){
    for(const input of ['raw_'+metal,metal+'_ore','deepslate_'+metal+'_ore']) recipes[input]=metal+'_ingot';
    recipes['raw_'+metal+'_block']=metal+'_block';
  }
  for (const [input,output] of Object.entries(recipes)) {
    const state={input:'minecraft:'+input,count:1,done:0,ash:0};
    assert.ok(api.smelt(state));
    assert.deepEqual(state,{count:0,done:1,output:'minecraft:'+output,ash:1});
    assert.equal(api.smelt(state),false);
  }
  for(const input of ['minecraft:beef','minecraft:iron_ingot','other:sand',ashId])
    assert.equal(api.smelt({input,count:1,done:0,ash:0}),false);
});

test('cinza cheia e saída incompatível travam. Funil retira apenas produto',async()=>{
  const {api}=await kiln();
  const state={input:'minecraft:sand',count:2,done:0,ash:63};
  assert.ok(api.smelt(state));
  assert.equal(api.smelt(state),false);
  assert.equal(api.extract(state,{addItem:x=>x}),false);
  const drops=[];
  const hopper={addItem:x=>{drops.push(x.typeId);}};
  assert.ok(api.extract(state,hopper));
  assert.equal(api.extract(state,hopper),false);
  assert.deepEqual(drops,['minecraft:tinted_glass']);
  assert.equal(state.ash,64);
  assert.equal(state.count,1);
  Object.assign(state,{ash:0,done:1,output:'minecraft:basalt'});
  assert.equal(api.smelt(state),false);
  Object.assign(state,{done:64,output:'minecraft:tinted_glass'});
  assert.equal(api.smelt(state),false);
});

async function nativeKiln() {
  const f=await kiln();
  let handler;
  f.emit('system.startup',{blockComponentRegistry:{registerCustomComponent(id,h){handler=h;}}});
  const block=f.put('enormousbedrock:devils_furnace');
  const {storage,slots}=mockBuffer(f);
  storage.typeId='enormousbedrock:furnace_storage';
  storage.getComponent().container.size=4;
  block.getComponent=storage.getComponent;
  f.dim.spawnEntity=()=>assert.fail("fornalha não precisa de entidade");
  const interval=jsonAt(bp,'blocks/devils_furnace.json')['minecraft:block'].components['minecraft:tick'].interval_range;
  assert.deepEqual(interval,[5,5]);
  function advance(ticks) {
    for(let i=0;i<ticks;i+=interval[0]){
      f.system.currentTick+=interval[0];
      handler.onTick({block});
    }
  }
  return {...f,handler,block,storage,slots,advance};
}

test('fornalha processa inventário do bloco e evita duplicar drops nativos',async()=>{
  const {block,handler,slots,ItemStack,drops,forms,advance}=await nativeKiln();
  handler.onPlace({block});
  slots[0]=new ItemStack('minecraft:sand',2);
  handler.onTick({block});
  advance(100);
  assert.equal(forms.length,0);
  assert.equal(slots[0].amount,1);
  assert.equal(slots[1].typeId,'minecraft:tinted_glass');
  assert.equal(slots[2].typeId,ashId);
  handler.onBreak({block});handler.onBreak({block});
  assert.equal(drops.length,0);
});

test('migração 4.8.0 ocorre uma vez e entrada inválida permanece intacta sem ejeção',async()=>{
  const {block,handler,slots,world,ItemStack,drops}=await nativeKiln();
  const key='eb_furnace:minecraft:overworld:0,64,0';
  world.setDynamicProperty(key,JSON.stringify({input:'minecraft:raw_gold',count:4,ash:64,done:0}));
  handler.onTick({block});
  assert.equal(slots[0].amount,4);assert.equal(slots[2].amount,64);
  assert.equal(world.getDynamicProperty(key),undefined);
  const invalid=new ItemStack('minecraft:dirt',13);
  slots[0]=invalid;
  handler.onTick({block});
  assert.equal(slots[0],invalid);assert.equal(drops.length,0);
});

test('fornalha isola o painel de quatro espaços sem substituir a grade comum',()=>{
  const patch=jsonAt(rp,'ui/data_driven_container_screen.json');
  const ui=jsonAt(rp,'ui/eb_devils_furnace.json');
  assert.ok(jsonAt(rp,'ui/_ui_defs.json').ui_defs.includes('ui/eb_devils_furnace.json'));
  assert.ok(!patch.screen && !patch.container_grid_item && !patch.item_grid && !patch.panel_top_half);
  assert.doesNotMatch(JSON.stringify(ui),/eb_wood_cutter/);
  assert.doesNotMatch(JSON.stringify(jsonAt(rp,'ui/eb_wood_cutter.json')),/eb_devils_furnace/);
  assert.equal(patch.desktop_panel.$eb_is_kiln,'($container_size = 4)');
  assert.equal(patch.pocket_panel['$eb_is_kiln|default'],false);
  assert.deepEqual(patch.pocket_panel.variables[1],{requires:'($container_size = 4)',$eb_is_kiln:true});
  for(const panel of ['desktop_panel','pocket_panel']){
    const controls=patch[panel].modifications[0].value;
    assert.equal(controls.length,4);
    const ref='eb_kiln@eb_devils_furnace.'+(panel==='desktop_panel'?'desktop':'workspace');
    assert.equal(controls[1][ref].ignored,'(not $eb_is_kiln)');
  }
  const items=ui.smelting.controls.map(row=>Object.values(row)[0]).filter(c=>c.collection_name==='container_items');
  assert.deepEqual(items.map(c=>Object.values(c.controls[0])[0].collection_index),[0,1,2,3]);
  assert.ok(items[3].controls[0]['icon@common.item_renderer']);
  for(const file of readdirSync(new URL('blocks/',bp)).filter(f=>f.endsWith('.json'))){
    const slots=jsonAt(bp,'blocks/'+file)['minecraft:block'].components['minecraft:block_entity']?.container?.slot_count;
    assert.equal(slots===4,file==='devils_furnace.json',file);
    assert.equal(slots===20,file==='wood_cutter.json',file);
  }
});

test('funil usa colisão do modelo e inventário de bloco em todas as variantes',()=>{
  const cubes=jsonAt(rp,'models/blocks/copper_hopper.geo.json')['minecraft:geometry'][0].bones[0].cubes;
  for(const file of readdirSync(new URL('blocks/',bp)).filter(x=>x.endsWith('copper_hopper.json'))){
    const block=jsonAt(bp,'blocks/'+file)['minecraft:block'].components;
    assert.deepEqual(block['minecraft:collision_box'],cubes.map(({origin,size})=>({origin,size})));
    assert.equal(block['minecraft:selection_box'],true);
    assert.equal(block['minecraft:block_entity'].container.slot_count,5);
    assert.equal(block['minecraft:chest_obstruction'].obstruction_rule,'never');
  }
});

test('cinza não é projétil e zumbi recolhe somente uma unidade',async()=>{
  const f=await soulSystem();
  const item=jsonAt(bp,'items/soul_ashes.json')['minecraft:item'].components;
  assert.ok(!item['minecraft:throwable'] && !item['minecraft:projectile']);
  const zombie={...f.player,typeId:'minecraft:zombie',id:'z'};
  f.components.health={currentValue:12};
  f.dim.getEntities=()=>[zombie];
  let removed=false;
  f.api.pickup({dimension:f.dim,location:pos,getComponent:()=>({itemStack:new f.ItemStack(ashId,3)}),remove(){removed=true;}});
  assert.ok(removed);assert.equal(f.gear.Mainhand.typeId,ashId);assert.equal(f.gear.Mainhand.amount,1);
  assert.equal(f.drops[0].amount,2);
});

test('nuvem desenha o perímetro, encolhe sem ocupar a barra de ação',async()=>{
  const f=await soulSystem();
  f.components.health={currentValue:20};
  f.dim.getEntities=()=>[f.player];
  f.world.getAbsoluteTime=()=>0;
  f.emit('projectileHitBlock',{dimension:f.dim,location:pos,projectile:{typeId:'enormousbedrock:ancient_grudge_lingering_shot'}});
  const first=f.particles.splice(0);
  assert.ok(first.length>=12 && first.every(p=>Math.abs(Math.hypot(p.loc.x,p.loc.z)-3)<.001));
  await f.flush();
  assert.ok(f.particles.length && f.particles.every(p=>Math.hypot(p.loc.x,p.loc.z)<3));
  f.timers.find(([,n])=>n===1)[0]();
  for (const [fn,n] of f.timers) if (n===10) fn();
  assert.deepEqual(f.messages,[]);
});

test('cinza derrubada remove o cacto próximo e resiste a contato e lava',async()=>{
  const f=await soulSystem();
  const cactus=f.put('minecraft:cactus',1);
  const far=f.put('minecraft:cactus',3);
  const entity={typeId:'minecraft:item',id:'ash',isValid:true,dimension:f.dim,location:{...pos,x:.9},
    getComponent:()=>({itemStack:new f.ItemStack(ashId)})};
  f.emit('entitySpawn',{entity});
  assert.equal(cactus.typeId,'minecraft:air');
  assert.equal(far.typeId,'minecraft:cactus');
  for(const cause of ['fire','lava','contact']){
    const event={hurtEntity:entity,damageSource:{cause}};
    f.emit('before.entityHurt',event);
    assert.equal(event.cancel,true);
  }
});

test('Jardim Pálido preserva a peça e diferencia flor, horário e dente-de-leão',async()=>{
  const {paleTarget}= (await soulSystem()).api;
  for(const [input,target] of Object.entries({spruce_log:'pale_oak_log',stripped_dark_oak_wood:'stripped_pale_oak_wood',
    grass_block:'pale_moss_block',short_grass:'pale_moss_carpet',fern:'pale_moss_carpet',
    large_fern:'pale_moss_carpet',tall_grass:'pale_moss_carpet',dark_oak_leaves:'pale_oak_leaves',
    cherry_planks:'pale_oak_planks',oak_stairs:'pale_oak_stairs',moss_block:'pale_moss_block',
    golden_dandelion:'wither_rose',dandelion:'closed_eyeblossom',poppy:'closed_eyeblossom'}))
    assert.equal(paleTarget('minecraft:'+input,false),'minecraft:'+target);
  assert.equal(paleTarget('minecraft:poppy',true),'minecraft:open_eyeblossom');
  assert.equal(paleTarget('minecraft:stone',false),undefined);
  assert.equal(paleTarget('other:oak_log',false),undefined);
});

test('Rancor na mão desconta 1 HP a cada 20 ticks e reverte cura até soltar',async()=>{
  const f=await soulSystem();
  const hp=f.components.health={currentValue:10,setCurrentValue(n){this.currentValue=n;}};
  f.gear.Mainhand=new f.ItemStack(ashId);
  const tick=f.timers.find(([,t])=>t===1)[0];
  for(let i=0;i<20;i++){f.system.currentTick=i;tick();}
  assert.equal(hp.currentValue,10);
  f.system.currentTick=20;tick();
  assert.equal(hp.currentValue,9);
  const heal=()=>{
    hp.currentValue=15;
    f.emit('entityHealthChanged',{entity:f.player,oldValue:9,newValue:15});
  };
  heal();assert.equal(hp.currentValue,9);
  f.gear.Mainhand=undefined; f.system.currentTick++;tick();
  heal();assert.equal(hp.currentValue,15);
});

test('Rancor ignora armadura, aceita Guerreiro por mana e não invoca rosa',async()=>{
  const f=await soulSystem();
  const hp=f.components.health={currentValue:10,setCurrentValue(n){this.currentValue=n;}};
  f.gear.Head=new f.ItemStack('minecraft:netherite_helmet');
  f.api.damage(f.player);
  assert.equal(hp.currentValue,9);
  f.props.set('mana_current',5);
  f.gear.Head.setLore([{translate:'eb.lore.warrior_rune'}]);
  f.api.damage(f.player);
  await f.flush();
  assert.equal(hp.currentValue,8.5);
  assert.equal(f.props.get('mana_current'),0);
  const {mob,log}=conversionScene(f,'minecraft:zombie');
  hp.currentValue=1;
  f.api.damage(mob);
  assert.equal(mob.isValid,false);
  assert.equal(hp.currentValue,1);
  assert.equal(log.typeId,'minecraft:creaking_heart');
  assert.deepEqual(f.entities,['minecraft:creaking']);
  assert.equal(f.drops.length,0);
  f.gear.Mainhand=new f.ItemStack(ashId);
  f.emit('entityDie',{deadEntity:{...mob,id:'s',typeId:'minecraft:skeleton'}});
  assert.equal(f.entities.length,1);
});

test('suporte infunde fraqueza, elixir e arremessável em sequência por receitas nativas',()=>{
  let input='minecraft:potion_type:weakness';
  for(const [stage,reagent] of [['potion',ashId],['splash','minecraft:gunpowder'],['lingering','minecraft:dragon_breath']]){
    const id='brew_ancient_grudge_'+stage;
    const recipe=jsonAt(bp,'recipes/'+id+'.json')['minecraft:recipe_brewing_mix'];
    const output='enormousbedrock:ancient_grudge_'+stage;
    assert.deepEqual(recipe,{description:{identifier:'enormousbedrock:'+id},tags:['brewing_stand'],input,reagent,output});
    assert.equal(jsonAt(bp,'items/ancient_grudge_'+stage+'.json')['minecraft:item'].description.identifier,output);
    input=output;
  }
});

test('abrir o suporte não consome ingredientes nem troca frascos na mochila',async()=>{
  const f=await soulSystem();
  const block=f.put('minecraft:brewing_stand');
  for(const [ingredient,base] of [[ashId,'minecraft:potion'],['minecraft:gunpowder','enormousbedrock:ancient_grudge_potion'],['minecraft:dragon_breath','enormousbedrock:ancient_grudge_splash']]){
    const itemStack=f.items[0]=new f.ItemStack(ingredient,2);
    const bottle=f.items[1]={typeId:base,getComponent:()=>({potionEffectType:{id:'weakness'}})};
    const event={block,player:f.player,itemStack,isFirstEvent:true};
    f.emit('before.playerInteractWithBlock',event);
    await f.flush();
    assert.ok(!event.cancel);
    assert.equal(f.items[0].amount,2);
    assert.equal(f.items[1],bottle);
  }
});

test('cinza não equipa na mão secundária nem substitui a arma do zumbi',async()=>{
  const f=await soulSystem();
  const item=jsonAt(bp,'items/soul_ashes.json')['minecraft:item'].components;
  assert.ok(!item['minecraft:allow_off_hand']);
  const weapon=f.gear.Mainhand=new f.ItemStack('minecraft:iron_sword');
  f.dim.getEntities=()=>[{...f.player,typeId:'minecraft:zombie',id:'armed'}];
  f.api.pickup({dimension:f.dim,location:pos,getComponent:()=>({itemStack:new f.ItemStack(ashId)}),remove(){assert.fail();}});
  assert.equal(f.gear.Mainhand,weapon);
  assert.equal(f.gear.Offhand,undefined);
});

test('três idiomas sem duplicatas, valores vazios ou referências ausentes',()=>{
  const locales=jsonAt(rp,'texts/languages.json');
  assert.deepEqual(locales,['pt_BR','en_US','es_ES']);
  let keys;
  for(const lang of locales){
    const lines=readFileSync(new URL('texts/'+lang+'.lang',rp),'utf8').trim().split(/\r?\n/);
    const current=lines.map(line=>{assert.match(line,/^[^=]+=.+$/);return line.split('=')[0];}).sort();
    assert.equal(current.length,new Set(current).size);
    keys??=current;
    assert.deepEqual(current,keys);
  }
  for(const folder of ['items','blocks']) for(const path of readdirSync(new URL(folder+'/',bp),{recursive:true}).filter(name=>name.endsWith('.json'))){
    const obj=jsonAt(bp,folder+'/'+path)['minecraft:'+folder.slice(0,-1)];
    const name=obj.components['minecraft:display_name'];
    assert.ok(keys.includes(name.value??name),path);
  }
  const files=readdirSync(new URL('scripts/',bp),{recursive:true}).filter(x=>x.endsWith('.js'));
  const source=files.map(path=>readFileSync(new URL('scripts/'+path.replaceAll('\\','/'),bp),'utf8')).join('\n')
    +JSON.stringify(jsonAt(rp,'ui/server_form.json'));
  for(const [,key] of source.matchAll(/"(eb\.[a-z_.]+)"/g)) if(!key.endsWith('.')) assert.ok(keys.includes(key),key);
  for(let rank=1;rank<=5;rank++) assert.ok(keys.includes('eb.forge.rank'+rank));
  for(const id of ['damage1','damage3','damage5','wear50','wear100','resist5','resist20','physical','ranged','push1','push2'])
    assert.ok(keys.includes('eb.forge.bonus.'+id));
  for(const rune of Object.values(CONFIG.runes)) for(const prefix of ['eb.rune.','eb.lore.'])
    assert.ok(keys.includes(prefix+rune.id.split(':')[1]));
});

test('Rancor combina fontes e emite dano nativo e almas enquanto o zumbi segura cinza',async()=>{
  const f=await soulSystem();
  f.world.getAbsoluteTime=()=>0;
  const hp=f.components.health={currentValue:10,setCurrentValue(v){this.currentValue=v;}};
  const tags=new Set(),hits=[];
  const z={...f.player,typeId:'minecraft:zombie',id:'zombie',addTag:id=>tags.add(id),removeTag:id=>tags.delete(id),
    applyDamage(n,{cause}){hits.push([n,cause]);hp.currentValue-=n;}};
  f.player.getEntitiesFromViewDirection=()=>[{entity:z}];
  f.world.getPlayers=()=>[f.player];
  f.gear.Mainhand=new f.ItemStack(ashId);
  f.api.apply(z);
  f.api.apply(z,40);
  assert.ok(tags.has('enormousbedrock:ancient_grudge'));
  const tick=f.timers.find(([,n])=>n===1)[0];
  f.system.currentTick=20;tick();
  assert.equal(hp.currentValue,9);
  assert.deepEqual(hits,[[1,'override']]);
  for (const [fn,n] of f.timers) if (n===10) fn();
  assert.deepEqual(f.messages,[]);
  assert.ok(f.particles.some(p=>p.id==='minecraft:soul_particle' && p.vars['variable.direction'].y===1));
  f.gear.Mainhand=undefined;f.system.currentTick=30;tick();
  assert.ok(tags.size);assert.deepEqual(f.messages,[]);
  f.system.currentTick=40;tick();
  assert.equal(tags.size,0);assert.equal(hp.currentValue,8);
});

test('fornalha emite luz azul-ciano nos Visuais Vibrantes e mantém nível 12',()=>{
  const settings=jsonAt(rp,'local_lighting/local_lighting.json')['minecraft:local_light_settings'];
  assert.deepEqual(settings['enormousbedrock:devils_furnace'],{light_type:'static_light',light_color:'#29CFFF'});
  assert.ok(jsonAt(rp,'manifest.json').capabilities.includes('pbr'));
  assert.equal(jsonAt(bp,'blocks/devils_furnace.json')['minecraft:block'].components['minecraft:light_emission'],12);
});

test('receita sempre desbloqueada e chama com todas as variáveis Molang',async()=>{
  const recipe=jsonAt(bp,'recipes/devils_furnace.json')['minecraft:recipe_shaped'];
  assert.deepEqual(recipe.unlock,{context:'AlwaysUnlocked'});
  assert.deepEqual(recipe.tags,['crafting_table']);
  assert.deepEqual(recipe.pattern,['BBB','CSC','BBB']);
  assert.deepEqual(recipe.key,{
    B:{item:'minecraft:red_nether_brick'},
    C:{item:'minecraft:chiseled_copper'},S:{item:'minecraft:soul_sand'}
  });
  assert.equal(recipe.result.item,'enormousbedrock:devils_furnace');
  const f=await nativeKiln();
  f.slots[0]=new f.ItemStack('minecraft:raw_iron_block');
  f.handler.onTick({block:f.block});
  f.advance(100);
  assert.equal(f.slots[1].typeId,'minecraft:iron_block');
  const vars=f.particles[0].vars;
  assert.equal(vars['variable.direction'].y,1);
  assert.ok(vars['variable.particle_initial_speed']>0);
});

test('funil acima não suga nem cinza nem entrada da fornalha',async()=>{
  const f=await farm();
  f.source.typeId='enormousbedrock:devils_furnace';
  f.input[0]=new f.ItemStack(ashId,5);
  f.tick();assert.equal(f.input[0].amount,5);
  assert.ok(f.slots.every(v=>!v));
});

test('dimensões de cada atlas e número de quadros por animação',()=>{
  const frames=new Map([['textures/blocks/distillery_boil',16],['textures/blocks/devils_furnace_flame',16],['textures/blocks/wood_cutter_spin',32]]);
  for(const face of ['front','side','pit'])frames.set('textures/blocks/forge_'+face+'_fire',16);
  const animations=jsonAt(rp,'textures/flipbook_textures.json');
  for(const name of ['grinder','powerful_grinder']){
    const anim=animations.find(a=>a.atlas_tile===name+'_active');
    assert.equal(anim.flipbook_texture,'textures/blocks/'+name+'_motion');
    assert.equal(anim.blend_frames,false);
    frames.set(anim.flipbook_texture,4);
    for(const face of ['side','top','front']){
      const idle=animations.find(a=>a.atlas_tile===name+'_'+face);
      assert.equal(idle.blend_frames,false);
      frames.set(idle.flipbook_texture,face==='top'?8:4);
    }
  }
  const atlas=jsonAt(rp,'textures/terrain_texture.json').texture_data;
  const lights=jsonAt(rp,'local_lighting/local_lighting.json')['minecraft:local_light_settings'];
  for(const name of ['traveler_anchor','return_anchor','soul_bridge_cap','soul_bridge_extender']){
    assert.equal(lights['enormousbedrock:'+name].light_color,'#28FF91');
    const block=jsonAt(bp,'blocks/'+name+'.json')['minecraft:block'];
    assert.equal(block.components['minecraft:light_emission'],name==='soul_bridge_extender'?5:8);
    for(const suffix of ['.png','_pulse.png']){
      const texture=part=>readFileSync(new URL('textures/blocks/'+part+suffix,rp));
      assert.equal(texture(name).equals(texture(name+'_alt')),name.startsWith('soul_bridge_'));
    }
    for(const side of [name,name+'_alt']){
      const id='enormousbedrock:'+side;
      const animation=animations.find(a=>a.atlas_tile===id);
      assert.equal(animation.flipbook_texture,atlas[id].textures+'_pulse');
      assert.equal(animation.ticks_per_frame,5);
      assert.equal(animation.blend_frames,false);
      frames.set(animation.flipbook_texture,8);
    }
  }
  for(const dir of ['blocks','items','entity']){
    const folder=new URL('textures/'+dir+'/',rp);
    for(const file of readdirSync(folder).filter(f=>f.endsWith('.png'))){
      const pic=readFileSync(new URL(file,folder));
      if(dir==='entity' && /^(gravestone|mausoleum|scrap)_golem(_vazio)?[.]png$/.test(file)){
        const model=jsonAt(rp,'models/entity/'+file.replace(/(_vazio)?[.]png$/,'.geo.json'))['minecraft:geometry'][0];
        assert.deepEqual([pic.readUInt32BE(16),pic.readUInt32BE(20)],[model.description.texture_width,model.description.texture_height]);
        continue;
      }
      const size=dir==='entity' && file==='ancient_copper_soldier.png' ? 256 :
        dir==='entity' && file==='jackhammer.png' ? 128 :
        dir!=='blocks' ? 32 : file.startsWith('redstone_engine_') ? 128 :
        /^(wood_cutter_|forge_|distillery_)/.test(file) ? 64 : 32;
      assert.equal(pic.readUInt32BE(16),size,file);
      const key='textures/'+dir+'/'+file.slice(0,-4);
      assert.equal(pic.readUInt32BE(20),size*(frames.get(key)??1),file);
      frames.delete(key);
    }
  }
  assert.equal(frames.size,0);
});

test('gesto abre efeitos com Rancor mesmo se o registro dos comandos falhar',async()=>{
  const f=await soulSystem();
  f.emit('system.startup',{customCommandRegistry:{registerCommand(){throw Error('unavailable');}}});
  assert.equal(f.errors.length,2);
  f.components.health={currentValue:20};
  f.gear.Mainhand=new f.ItemStack(ashId);
  f.timers.find(([,n])=>n===1)[0]();
  f.player.getViewDirection=()=>({x:0,y:-1,z:0});
  f.player.answer={selection:15};
  const press=newButtonState=>f.emit('playerButtonInput',{player:f.player,button:'Sneak',newButtonState});
  press('Pressed');press('Released');await f.flush();
  assert.equal(f.forms.length,0);
  f.system.currentTick=10;press('Pressed');await f.flush();
  assert.equal(f.screens[0].heading,'§0EB:E');
  assert.match(f.forms[0][0],/Rancor Antigo.*∞/);
  assert.deepEqual(f.messages,[]);
});

test('gesto exige dois toques para baixo em meio segundo pelo mesmo jogador',async()=>{
  const f=await soulSystem();
  const press=(tick,y=-1,player=f.player)=>{
    f.system.currentTick=tick;
    player.getViewDirection=()=>({y});
    f.emit('playerButtonInput',{player,button:'Sneak',newButtonState:'Pressed'});
  };
  press(-10,1);press(-9,1);press(-8,-0.95);press(-7,-0.95);
  press(0);press(1,0);press(2);press(13);
  press(14,-1,{...f.player,id:'outra'});
  f.emit('playerLeave',{playerId:f.player.id});
  press(15);await f.flush();
  assert.equal(f.forms.length,0);
});

test('registro dos comandos da tela de efeitos usa um único namespace',async()=>{
  const f=await soulSystem();
  const commands=new Map();
  f.emit('system.startup',{customCommandRegistry:{registerCommand({name},fn){
    if(!name.startsWith('enormousbedrock:')) throw Error('Custom Command Enum namespaces must match');
    commands.set(name,fn);
  }}});
  assert.deepEqual([...commands.keys()],['enormousbedrock:efeitos','enormousbedrock:status']);
  assert.equal(commands.get('enormousbedrock:efeitos'),commands.get('enormousbedrock:status'));
});

test('comando status funciona se o nome efeitos já estiver ocupado',async()=>{
  const f=await soulSystem();
  let invoke;
  f.emit('system.startup',{customCommandRegistry:{registerCommand(def,fn){
    if(def.name==='enormousbedrock:efeitos')throw Error('duplicate');
    if(def.name==='enormousbedrock:status')invoke=fn;
  }}});
  assert.equal(invoke({}).status,1);
  f.player.answer={selection:15};
  invoke({sourceEntity:f.player});await f.flush();
  assert.equal(f.screens[0].heading,'§0EB:E');
});

test('interface ocupada informa o Rancor e o prazo no privado sem repetir indefinidamente',async()=>{
  const f=await soulSystem();
  const received=[];
  f.player.sendMessage=m=>received.push(m);
  f.player.answer={canceled:true,cancelationReason:'UserBusy'};
  f.player.getViewDirection=()=>({y:-1});
  f.components.health={currentValue:20};
  f.world.getAbsoluteTime=()=>0;
  f.api.apply(f.player,600);
  for(const t of [0,4]){
    f.system.currentTick=t;
    f.emit('playerButtonInput',{player:f.player,button:'Sneak',newButtonState:'Pressed'});
  }
  for(let t=0;t<8;t++)await f.flush();
  assert.equal(f.forms.length,6);
  assert.equal(received.length,2);
  assert.match(received[1].rawtext.map(t=>t.translate ?? t.text).join(''),/eb.ancient_grudge.*eb.tip.ancient_grudge.*eb.source.elixir.*0:30/s);
  assert.deepEqual(f.messages,[]);
});

test('consulta de efeitos sem cheats mostra a fonte e o prazo do elixir',async()=>{
  const f=await soulSystem();
  f.components.health={currentValue:15};
  f.world.getAbsoluteTime=()=>0;
  let invoke;
  f.emit('system.startup',{customCommandRegistry:{registerCommand(def,fn){
    assert.equal(def.cheatsRequired,false);
    assert.equal(def.permissionLevel,0);
    if(def.name==='enormousbedrock:efeitos') invoke=fn;
  }}});
  f.player.answers=[{canceled:true,cancelationReason:'UserBusy'},{selection:0},{selection:0},{selection:15}];
  f.emit('itemCompleteUse',{source:f.player,itemStack:{typeId:'enormousbedrock:ancient_grudge_potion'}});
  invoke({sourceEntity:f.player});await f.flush();await f.flush();
  const screen=f.screens[1];
  assert.equal(screen.heading,'§0EB:E');
  assert.match(f.forms[1][16],/Você 1/);
  assert.deepEqual(f.forms[1].slice(12,16),['◀','Atualizar','▶','Fechar']);
  assert.equal(screen.icons[0],'textures/items/soul_ashes');
  assert.match(f.forms[1][0],/Rancor Antigo.*0:30\n.*impede cura/);
  await f.flush();
  assert.deepEqual(f.forms[2],['Voltar']);
  assert.match(f.screens[2].description.rawtext.map(p=>p.translate ?? p.text).join(''),/eb.source.elixir.*0:30/);
  f.system.currentTick=40;
  const target={...f.player,id:'target',nameTag:'Zumbi'};
  f.player.getEntitiesFromViewDirection=()=>[{entity:target}];
  f.gear.Mainhand=new f.ItemStack(ashId);
  f.api.apply(target);
  await f.flush();await f.flush();
  assert.equal(f.screens.length,4);
  assert.match(f.forms[3][16],/Você 1.*⊕ Alvo Zumbi 1/);
  assert.match(f.forms[3][0],/0:28/);
  assert.match(f.forms[3][1],/∞/);
  assert.deepEqual(f.messages,[]);
});

test('lista reúne Rancor e efeitos nativos com nível, ícone, tempo e atualização',async()=>{
  const f=await soulSystem();
  let invoke;
  f.emit('system.startup',{customCommandRegistry:{registerCommand(_,fn){invoke=fn;}}});
  f.components.health={currentValue:20};
  f.gear.Mainhand=new f.ItemStack(ashId);
  f.api.apply(f.player);
  f.player.getEffects=()=>[{typeId:'minecraft:jump_boost',amplifier:1,duration:61},
    {typeId:'poison',amplifier:0,duration:-1}];
  f.player.answers=[{selection:13},{selection:15}];
  invoke({sourceEntity:f.player});await f.flush();
  const screen=f.screens[0];
  assert.deepEqual(screen.icons.slice(0,3),['textures/items/soul_ashes','textures/ui/jump_boost_effect','textures/ui/poison_effect']);
  assert.deepEqual(Array.from(screen.buttons[1].rawtext,t=>t.translate).filter(Boolean),['potion.jump','eb.tip.jump_boost']);
  assert.match(screen.buttons[1].rawtext.map(t=>t.text).join(''),/II.*0:04/);
  assert.match(screen.buttons[2].rawtext.map(t=>t.text).join(''),/∞/);
  f.player.getEffects=()=>[];
  await f.flush();await f.flush();
  assert.equal(f.screens.length,2);
  assert.equal(f.forms[1].length,17);
  assert.match(f.forms[1][16],/Você 1/);
});

test('moldura, colunas e área de texto dos efeitos têm largura independente da fábrica',()=>{
  const ui=jsonAt(rp,'ui/server_form.json');
  const [width,height]=ui.eb_status.size;
  assert.deepEqual([width,height],[320,200]);
  assert.deepEqual(ui.eb_status.controls[0].frame.size,[width,height]);
  const card=ui['eb_status_card@common.button'];
  for (const entry of ui.eb_status.controls.slice(2,14)){
    const cell=Object.values(entry)[0];
    assert.deepEqual(cell.size,card.size);
    for (let i=0;i<2;i++) assert.ok(2*Math.abs(cell.offset[i])+cell.size[i]<=ui.eb_status.size[i]);
  }
  assert.ok(card.controls.find(c=>c.caption).caption.size[0]>100);
});

test('painel de efeitos tem duas colunas, fonte menor e páginas de 12',async()=>{
  const ui=jsonAt(rp,'ui/server_form.json');
  const cells=ui.eb_status.controls.slice(2).map(c=>Object.values(c)[0]);
  assert.deepEqual(cells.map(c=>Object.values(c.controls[0])[0].collection_index),Array.from({length:17},(_,i)=>i));
  assert.equal(new Set(cells.slice(0,12).map(c=>c.offset[0])).size,2);
  assert.ok(ui['eb_status_card@common.button'].controls.find(c=>c.caption).caption.font_scale_factor<1);
  const f=await soulSystem();
  let invoke;
  f.emit('system.startup',{customCommandRegistry:{registerCommand(_,fn){invoke=fn;}}});
  f.player.getEffects=()=>Array.from({length:14},(_,i)=>({typeId:'strength',duration:20*(1+i),amplifier:0}));
  f.player.answers=[{selection:14},{selection:12},{selection:15}];
  invoke({sourceEntity:f.player});await f.flush();await f.flush();await f.flush();await f.flush();
  assert.equal(f.forms.length,3);
  assert.match(f.forms[0][16],/1 \/ 2/);
  assert.match(f.forms[1][16],/2 \/ 2/);
  assert.equal(f.forms[1][2],' ');
  assert.match(f.forms[2][16],/1 \/ 2/);
});

test('cinza e elixir aparecem no Criativo sem dano nem bloqueio de cura',async()=>{
  const f=await soulSystem();
  f.player.getGameMode=()=>'Creative';
  f.world.getAbsoluteTime=()=>0;
  const hp=f.components.health={currentValue:12,setCurrentValue(v){this.currentValue=v;}};
  f.gear.Mainhand=new f.ItemStack(ashId);
  let invoke;
  f.emit('system.startup',{customCommandRegistry:{registerCommand(_,fn){invoke=fn;}}});
  const tick=f.timers.find(([,n])=>n===1)[0];
  tick();
  f.player.answer={selection:15};
  invoke({sourceEntity:f.player});await f.flush();
  assert.match(f.forms[0][0],/Rancor Antigo.*∞/);
  f.emit('itemCompleteUse',{source:f.player,itemStack:{typeId:'enormousbedrock:ancient_grudge_potion'}});
  f.gear.Mainhand=undefined;
  f.system.currentTick=20;tick();
  assert.equal(hp.currentValue,12);
  f.emit('entityHealthChanged',{entity:f.player,oldValue:11,newValue:12});
  assert.equal(hp.currentValue,12);
  invoke({sourceEntity:f.player});await f.flush();
  assert.match(f.forms[1][0],/Rancor Antigo.*0:29/);
  f.system.currentTick=600;tick();
  invoke({sourceEntity:f.player});await f.flush();
  assert.match(f.forms[2][16],/Nenhum efeito ativo/);
});

test('tela sem efeitos mostra estado vazio e respeita fechamento pelo X',async()=>{
  const f=await soulSystem();
  let invoke;
  f.emit('system.startup',{customCommandRegistry:{registerCommand(_,fn){invoke=fn;}}});
  f.player.answer={canceled:true,cancelationReason:'UserClosed'};
  invoke({sourceEntity:f.player});await f.flush();await f.flush();
  assert.equal(f.screens.length,1);
  assert.match(f.forms[0][16],/Nenhum efeito ativo/);
});

test('grama e madeira usam o mesmo emissor acima do bloco transformado',async()=>{
  const f=await soulSystem();
  f.world.getTimeOfDay=()=>1000;
  f.items[0]=new f.ItemStack(ashId,2);
  for(const id of ['grass_block','oak_log']){
    const block=f.put('minecraft:'+id);
    block.permutation.getAllStates=()=>({});
    const ev={player:f.player,block,itemStack:f.items[0],isFirstEvent:true};
    f.emit('before.playerInteractWithBlock',ev);assert.ok(ev.cancel);
    await f.flush();
    assert.equal(block.typeId,id==='grass_block'?'minecraft:pale_moss_block':'minecraft:pale_oak_log');
    const particle=f.particles.at(-1);
    assert.equal(particle.id,'minecraft:crop_growth_emitter');
    assert.ok(particle.loc.y>65);
  }
  assert.equal(f.items[0],undefined);
  assert.equal(f.particles.length,2);
});

test('fornalha reserva uma posição técnica e funis preservam cinco espaços',()=>{
  for(const file of readdirSync(new URL('blocks/',bp)).filter(f=>/devils_furnace|copper_hopper/.test(f))){
    const container=jsonAt(bp,'blocks/'+file)['minecraft:block'].components['minecraft:block_entity'].container;
    const expected=file==='devils_furnace.json';
    assert.equal(container.slot_count,expected?4:5);
    for(const lang of ['pt_BR','en_US','es_ES']){
      const name=readFileSync(new URL('texts/'+lang+'.lang',rp),'utf8').split(/\r?\n/).find(l=>l.startsWith(container.title+'='));
      assert.ok(name?.slice(container.title.length+1).trim(),file+' '+lang);
    }
  }
});

test('fornalha exige 100 ticks para o primeiro item e mais 100 por unidade',async()=>{
  const f=await nativeKiln();
  f.advance(395);
  f.slots[0]=new f.ItemStack('minecraft:sand',3);
  f.advance(100);
  assert.equal(f.slots[1],undefined);
  f.advance(5);
  assert.equal(f.slots[1].amount,1);
  f.advance(95);
  assert.equal(f.slots[1].amount,1);
  f.advance(5);
  assert.equal(f.slots[1].amount,2);
  assert.equal(f.slots[2].amount,2);
});

test('trava pausa o relógio e troca de matéria-prima inicia nova contagem',async()=>{
  const f=await nativeKiln();
  f.slots[0]=new f.ItemStack('minecraft:sand');
  f.advance(55);
  f.slots[2]=new f.ItemStack(ashId,64);
  f.advance(200);
  assert.equal(f.slots[1],undefined);
  f.slots[2]=undefined;
  f.advance(50);
  assert.equal(f.slots[1],undefined);
  f.advance(5);
  assert.equal(f.slots[1].typeId,'minecraft:tinted_glass');
  f.slots[1]=undefined;
  f.slots[0]=new f.ItemStack('minecraft:raw_gold');
  f.advance(95);
  f.slots[0]=new f.ItemStack('minecraft:raw_iron');
  f.advance(100);
  assert.equal(f.slots[1],undefined);
  f.advance(5);
  assert.equal(f.slots[1].typeId,'minecraft:iron_ingot');
});

function conversionScene(f,typeId){
  const log=f.put('minecraft:pale_oak_log',2,64,0);
  const far=f.put('minecraft:pale_oak_wood',4,64,0);
  f.dim.getBlocks=(_,filter)=>({
    getBlockLocationIterator:()=>[far,log].filter(b=>filter.includeTypes.includes(b.typeId)).map(b=>b.location)
  });
  const props=new Map();
  const guardian={...f.player,id:'guardian',typeId:'minecraft:creaking',
    setDynamicProperty(k,v){props.set(k,v);},getDynamicProperty:k=>props.get(k),
    setRotation(v){this.rotation=v;},triggerEvent(e){this.event=e;},
    remove(){this.isValid=false;}};
  f.dim.spawnEntity=(type,loc)=>{f.entities.push(type);guardian.location=loc;return guardian;};
  const mob={...f.player,id:'source',typeId,nameTag:'Nilo',getRotation:()=>({x:0,y:90}),
    remove(){this.isValid=false;},applyDamage(){assert.fail('não deve receber o golpe fatal');}};
  return {mob,guardian,log,far};
}

test('conversão sem morte liga a tora mais próxima e protege o rangente da nuvem e de golpes',async()=>{
  const f=await soulSystem();
  const {mob,guardian,log,far}=conversionScene(f,'minecraft:skeleton');
  f.components.health={currentValue:1,setCurrentValue(){assert.fail('sem morte');}};
  f.world.getAbsoluteTime=()=>0;
  f.api.apply(mob,600);
  f.system.currentTick=20;
  f.timers.find(([,n])=>n===1)[0]();
  assert.equal(mob.isValid,false);
  assert.equal(guardian.nameTag,'Nilo');
  assert.deepEqual(guardian.rotation,{x:0,y:90});
  assert.equal(log.typeId,'minecraft:creaking_heart');
  assert.equal(far.typeId,'minecraft:pale_oak_wood');
  f.emit('entityLoad',{entity:guardian});
  f.dim.getEntities=()=>[guardian];
  f.emit('projectileHitBlock',{dimension:f.dim,location:pos,projectile:{typeId:'enormousbedrock:ancient_grudge_lingering_shot'}});
  assert.equal(guardian.getDynamicProperty('enormousbedrock:ancient_grudge'),undefined);
  f.particles.length=0;
  const hit={hurtEntity:guardian,damage:5,damageSource:{cause:'entityAttack',damagingEntity:f.player}};
  f.emit('before.entityHurt',hit);
  assert.equal(hit.cancel,true);
  await f.flush();
  assert.ok(f.particles.some(p=>p.id==='minecraft:soul_particle' && p.loc.x>1));
  const tick=()=>{for(const [fn,n] of f.timers)if(n===10)fn();};
  tick();assert.equal(guardian.event,undefined);
  log.setType('minecraft:air');tick();
  assert.equal(guardian.event,'minecraft:crumble');
  assert.equal(f.drops.length,0);
});

test('aldeões zumbis atuais e antigos viram rangentes junto da madeira pálida',async()=>{
  for(const typeId of ['minecraft:zombie_villager','minecraft:zombie_villager_v2']){
    for(const cause of ['rancor','cinza','longe','outra']){
      const f=await soulSystem();
      const {mob,log,far}=conversionScene(f,typeId);
      if(cause==='longe'){log.setType('minecraft:air');far.setType('minecraft:air');}
      f.components.health={currentValue:1,setCurrentValue(v){this.currentValue=v;}};
      if(cause==='rancor') f.api.damage(mob);
      if(cause==='cinza'||cause==='longe'){
        const ash=new f.ItemStack(ashId);
        f.dim.getEntities=()=>[mob];
        let picked=false;
        f.api.pickup({dimension:f.dim,location:pos,getComponent:()=>({itemStack:ash}),remove(){picked=true;}});
        assert.equal(picked,true);
        assert.equal(f.gear.Mainhand.typeId,ashId);
      }
      if(cause!=='rancor'){
        const hit={hurtEntity:mob,damage:2,damageSource:{cause:'entityAttack'}};
        f.emit('before.entityHurt',hit);
        assert.equal(!!hit.cancel,cause==='cinza');
        if(hit.cancel)await f.flush();
        else f.emit('entityDie',{deadEntity:mob});
      }
      assert.deepEqual(f.entities,['rancor','cinza'].includes(cause)?['minecraft:creaking']:[]);
      assert.equal(f.drops.length,0);
    }
  }
});

test('chama e brasas acompanham a fundição e a trava de cinza',async()=>{
  const f=await nativeKiln();
  const check=active=>{
    assert.equal(f.slots[3].typeId,active?'enormousbedrock:kiln_flame':'enormousbedrock:kiln_timer');
    assert.equal(f.slots[3].lockMode,'slot');
    assert.equal(f.slots[3].amount,1);
  };
  f.slots[3]=new f.ItemStack('enormousbedrock:kiln_timer',5);
  f.advance(25);
  check(false);
  assert.equal(f.particles.length,0);
  f.slots[0]=new f.ItemStack('minecraft:raw_iron',2);
  f.advance(45);
  check(true);
  assert.equal(f.particles.length,18);
  assert.ok(f.particles.every(p=>p.id==='minecraft:small_soul_fire_flame'));
  f.slots[2]=new f.ItemStack(ashId,64);
  f.advance(105);
  check(false);
  assert.equal(f.particles.length,18);
  f.slots[2]=new f.ItemStack(ashId,63);
  f.advance(60);
  check(true);
  f.advance(5);
  check(false);
  assert.equal(f.slots[2].amount,64);
  f.slots[2]=undefined;
  f.advance(100);
  check(true);
  f.advance(5);
  check(false);
  assert.equal(f.slots[1].amount,2);
});

test('posição técnica devolve pilha externa e o indicador não fica como saque ou item do jogador',async()=>{
  const f=await nativeKiln();
  const stack=new f.ItemStack('minecraft:diamond',9);
  f.slots[3]=stack;
  f.advance(5);
  assert.deepEqual(f.drops,[stack]);
  for(const marker of [f.slots[3],new f.ItemStack('enormousbedrock:kiln_flame')]){
    for(const event of ['entitySpawn','entityLoad']){
      for(const itemStack of [stack,marker]){
        let removed=false;
        f.emit(event,{entity:{isValid:true,typeId:'minecraft:item',getComponent:()=>({itemStack}),remove(){removed=true;}}});
        assert.equal(removed,itemStack===marker);
      }
    }
    for(const current of [stack,marker]){
      f.items[4]=current;
      f.emit('playerInventoryItemChange',{player:f.player,slot:4,itemStack:marker});
      assert.equal(f.items[4],current===marker?undefined:stack);
    }
    const item=jsonAt(bp,'items/'+marker.typeId.split(':')[1]+'.json')['minecraft:item'];
    assert.equal(item.description.menu_category.category,'none');
    assert.equal(item.components['minecraft:max_stack_size'],1);
  }
});

test('se o rangente não puder nascer, a tora é restaurada e o golpe original prossegue',async()=>{
  const f=await soulSystem();
  const {mob,log}=conversionScene(f,'minecraft:zombie');
  f.components.health={currentValue:1};
  let damage=0;
  mob.applyDamage=n=>{damage+=n;f.components.health.currentValue-=n;};
  f.dim.spawnEntity=()=>{throw Error('spawn failed');};
  f.api.damage(mob);
  assert.equal(log.typeId,'minecraft:pale_oak_log');
  assert.equal(damage,1);
  assert.equal(mob.isValid,true);
});

test('sem madeira pálida o Rancor continua letal e não surge coração',async()=>{
  const f=await soulSystem();
  const {mob,log,far}=conversionScene(f,'minecraft:skeleton');
  log.setType('minecraft:oak_log');far.setType('minecraft:air');
  f.components.health={currentValue:1};
  mob.applyDamage=n=>{f.components.health.currentValue-=n;};
  f.api.damage(mob);
  assert.equal(f.components.health.currentValue,0);
  assert.equal(log.typeId,'minecraft:oak_log');
  assert.deepEqual(f.entities,[]);
});

test('aldeões, mercador, illagers e bruxa se convertem até dez blocos, inclusive na vertical',async()=>{
  for(const type of ['villager','villager_v2','wandering_trader','pillager','vindicator','evocation_illager','witch']){
    const f=await soulSystem();
    const {mob,log}=conversionScene(f,'minecraft:'+type);
    mob.location={x:2,y:54,z:0};
    f.components.health={currentValue:1};
    f.api.damage(mob);
    assert.equal(log.typeId,'minecraft:creaking_heart',type);
  }
});

test('raio esférico exclui cantos e não converte jogadores nem devastadores',async()=>{
  for(const type of ['pillager','player','ravager']){
    const f=await soulSystem();
    const {mob,log}=conversionScene(f,'minecraft:'+type);
    mob.location={x:2,y:64,z:0};
    if(type==='pillager')mob.location={x:-6,y:64,z:7};
    f.components.health={currentValue:1,setCurrentValue(v){this.currentValue=v;}};
    mob.applyDamage=()=>{};
    f.api.damage(mob);
    assert.equal(log.typeId,'minecraft:pale_oak_log');
    assert.deepEqual(f.entities,[]);
  }
});

test('ponte resolve modelos, faces, UVs e ícones 32×32',()=>{
  function checkTexture(atlas,key){
    const path=jsonAt(rp,'textures/'+atlas+'_texture.json').texture_data[key].textures;
    const png=readFileSync(new URL(path+'.png',rp));
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[32,32],path);
  }
  checkTexture('item',jsonAt(bp,'items/soul_stone.json')['minecraft:item'].components['minecraft:icon']);
  for(const name of ['traveler_anchor','return_anchor','soul_bridge_cap','soul_bridge_extender']){
    const c=jsonAt(bp,'blocks/'+name+'.json')['minecraft:block'].components;
    const id=c['minecraft:geometry'];
    const geo=jsonAt(rp,'models/blocks/'+id.split('.').at(-1)+'.geo.json')['minecraft:geometry'][0];
    assert.equal(geo.description.identifier,id);
    assert.equal(geo.description.texture_width,32);
    assert.equal(geo.description.texture_height,32);
    const materials=c['minecraft:material_instances'];
    for(const m of Object.values(materials)) checkTexture('terrain',m.texture);
    for(const cube of geo.bones[0].cubes){
      assert.ok([12,14].includes(cube.size[0]) && cube.size[0]===cube.size[2]);
      assert.equal(Object.keys(cube.uv).length,6);
      for(const face of Object.values(cube.uv)){
        assert.ok(materials[face.material_instance??'*']);
        for(const i of [0,1]){
          const start=face.uv[i], end=start+face.uv_size[i];
          assert.ok(start!==end && Math.min(start,end)>=0 && Math.max(start,end)<=32);
        }
      }
    }
  }
});

const creationRules = (await load('lib/creation_travel.js')).api;
const {gate,foundation,bridge} = creationRules;
const creationPillar = 'enormousbedrock:soul_bridge_extender';
const archiveKey = 'enormousbedrock:destinations';

test('Porta e Totem associam controles visíveis aos índices dos formulários',()=>{
  const ui=jsonAt(rp,'ui/server_form.json');
  for(const [key,count] of [['eb_gate',5],['eb_totem',12]]){
    const frame=ui[key], indices={};
    for(const entry of frame.controls){
      const [name,widget]=Object.entries(entry)[0];
      if(widget.collection_name!=='form_buttons') continue;
      indices[name]=Object.values(widget.controls[0])[0].collection_index;
      for(const axis of [0,1])
        assert.ok(Math.abs(widget.offset[axis])*2+widget.size[axis]<=frame.size[axis]);
    }
    assert.deepEqual(Object.values(indices).sort((a,b)=>a-b),Array.from({length:count},(_,i)=>i));
    assert.equal(indices.close,count-1);
    if(key==='eb_gate') assert.deepEqual([indices.edit,indices.go,indices.destination,indices.cost],[0,1,2,3]);
    else for(let i=0;i<4;i++) assert.deepEqual([indices['place'+i],indices['edit'+i]],[2*i,2*i+1]);
  }
});

async function creationFixture() {
  const f=await load('systems/world/soul_bridge.js');
  const {player,put,items,dim}=f;
  f.xp=1000;
  player.getBlockFromViewDirection=()=>undefined;
  dim.isChunkLoaded=()=>true;
  f.system.waitTicks=async()=>{};
  player.getTotalXp=()=>f.xp;
  player.addExperience=n=>f.xp+=n;
  player.tryTeleport=(p,opts)=>{f.arrival={...p,dimension:opts.dimension.id};return true;};
  items[0]=new f.ItemStack('enormousbedrock:soul_stone');
  let use;
  f.emit('system.startup',{itemComponentRegistry:{registerCustomComponent(id,c){
    assert.equal(id,'enormousbedrock:voyage');
    use=c.onUse;
  }}});
  f.use=async(...answers)=>{
    player.answers=answers;
    use({source:player});
    await f.flush();
  };
  f.click=async(block,...answers)=>{
    player.answers=answers;
    const event={block,player,itemStack:items[0],isFirstEvent:true};
    f.emit('before.playerInteractWithBlock',event);
    assert.ok(event.cancel);
    await f.flush();
  };
  f.tower=(type,x,count=0)=>{
    const base=put(type,x);
    for(let i=1;i<=count;i++) put(creationPillar,x,64+i);
    const cap=put(bridge,x,65+count);
    for(const dy of [1,2]) put('minecraft:air',x,65+count+dy).isAir=true;
    return {base,cap};
  };
  f.record=async(x,name,count=0)=>{
    player.location={...pos,x};
    const {cap}=f.tower(foundation,x,count);
    await f.click(cap,{formValues:[name]});
    player.location=pos;
  };
  f.entries=()=>JSON.parse(items[0].getDynamicProperty(archiveKey)??'[]');
  dim.getTopmostBlock=({x,z})=>dim.getBlock({x,y:64,z});
  dim.getBlockFromRay=({x,z})=>({block:dim.getBlock({x:Math.floor(x),y:64,z:Math.floor(z)})});
  return f;
}

test('Criação escala alcance sem teto de seis pilares, ignora Y e cobra por fração',async()=>{
  const {range,price,distance,column,levels}=creationRules;
  assert.deepEqual([0,1,2,7].map(range),[5000,15000,25000,75000]);
  assert.deepEqual([0,1,10,11,5000].map(n=>price(n)),[1,1,1,2,500]);
  assert.deepEqual([0,100,101,5000].map(n=>price(n,true)),[1,1,2,50]);
  assert.equal(distance({x:-3,y:220,z:4},pos),5);
  for(const [xp,n] of [[0,0],[7,1],[91,7],[352,16],[394,17],[1507,31],[1628,32]]) assert.equal(levels(xp),n);
  const f=await creationFixture();
  f.tower(gate,0,7);
  assert.equal(column(f.dim,pos,gate).count,7);
  f.put('minecraft:stone',0,68);
  assert.equal(column(f.dim,pos,gate),undefined);
});

test('Porta edita e persiste X/Z sem totem, mostra níveis e cobra na superfície da água',async()=>{
  const f=await creationFixture();
  f.items[0]=undefined;
  const {base}=f.tower(gate,0);
  f.put('minecraft:water',5000).isLiquid=true;
  f.put('minecraft:air',5000,65).isAir=true;
  f.put('minecraft:air',5000,66).isAir=true;
  await f.click(base,{selection:0},{formValues:['5000','0']},{selection:4});
  assert.equal(f.screens[0].heading,'§0EB:G');
  assert.match(f.forms.at(-1)[2],/5000/);
  assert.match(f.forms.at(-1)[3],/500 XP.*Nível mínimo 20/);
  await f.click(base,{selection:1});
  assert.deepEqual(f.arrival,{x:5000.5,y:65,z:.5,dimension:f.dim.id});
  assert.equal(f.xp,500);
  f.emit('playerBreakBlock',{block:base,brokenBlockPermutation:base.permutation});
  await f.click(base,{selection:4});
  assert.equal(f.forms.at(-1)[2],'Nenhum destino definido');
});

test('Porta recusa entrada inválida, distância excessiva e coluna incompleta',async()=>{
  const f=await creationFixture();
  const {base}=f.tower(gate,0);
  await f.click(base,{selection:0},{formValues:['','10']});
  assert.match(f.messages.at(-1),/inteiros/);
  await f.click(base,{selection:0},{formValues:['5001','0']},{selection:1});
  assert.match(f.messages.at(-1),/5000/);
  f.put(creationPillar,0,65);
  await f.click(base,{selection:1});
  assert.match(f.messages.at(-1),/Ponte/);
  assert.equal(f.xp,1000);
  f.tower(gate,0,1);
  f.put('minecraft:stone',5001);
  for(const y of [65,66]) f.put('minecraft:air',5001,y).isAir=true;
  await f.click(base,{selection:1});
  assert.equal(f.xp,499);
});

test('Nether escolhe a cavidade mais alta com piso, End permite queda no vazio',async()=>{
  const f=await creationFixture();
  const {surface}=creationRules;
  f.dim.id='minecraft:nether';
  for(let y=127;y>=110;y--) f.put('minecraft:netherrack',0,y);
  for(const y of [126,125,121,120,119,113,112]) f.put('minecraft:air',0,y).isAir=true;
  f.put('minecraft:lava',0,124).isLiquid=true;
  assert.equal(surface(f.dim,pos),119);
  f.dim.id='minecraft:the_end';
  f.dim.getTopmostBlock=()=>undefined;
  for(const y of [64,65]) f.put('minecraft:air',0,y).isAir=true;
  assert.equal(surface(f.dim,pos),64);
});

test('Totem vazio mostra faixas, rejeita Porta, nomeia, pagina, edita e remove',async()=>{
  const f=await creationFixture();
  await f.use({selection:11});
  assert.ok(f.forms[0].slice(0,8).every(t=>t===' '));
  await f.click(f.tower(gate,0).cap);
  assert.equal(f.entries().length,0);
  for(let i=1;i<=5;i++) await f.record(i,'Casa '+i);
  await f.record(1,'Início');
  assert.equal(f.entries().length,5);
  await f.use({selection:9},{selection:1},{formValues:['Templo',false]},{selection:11});
  assert.equal(f.entries()[4].name,'Templo');
  assert.match(f.forms.at(-1)[0],/Templo.*\n.*5, 64, 0/);
  assert.equal(f.screens.at(-1).icons[0],'textures/blocks/grass_side_carried');
  await f.use({selection:1},{formValues:['Início',true]},{selection:11});
  assert.equal(f.entries().length,4);
  assert.equal(f.entries()[0].name,'Casa 2');
});

test('outro jogador recebe os mesmos destinos no item e desconto único com 1 ou mais Pilares',async()=>{
  const owner=await creationFixture();
  owner.dim.getBiome=()=>({id:'minecraft:desert'});
  await owner.record(5000,'Ilha');
  await owner.record(8700,'Farol');
  const f=await creationFixture();
  f.player.id='outro';
  f.items[0]=owner.items[0].clone();
  for(const [n,cost] of [[0,500],[1,50],[3,50]]){
    f.tower(foundation,5000,n);
    const xp=f.xp;
    await f.use({selection:0});
    assert.match(f.forms.at(-1)[2],/Farol/);
    assert.equal(f.screens.at(-1).icons[0],'textures/blocks/sand');
    assert.equal(f.xp,xp-cost);
    assert.equal(f.arrival.y,66+n);
  }
  f.put(gate,5000);
  await f.use({selection:0});
  assert.equal(f.xp,400);
});

test('retorno preserva XP após obstrução, saldo insuficiente, recusa e exceção',async()=>{
  const f=await creationFixture();
  await f.record(5000,'Ilha');
  const roof=f.put('minecraft:stone',5000,67);
  await f.use({selection:0});
  assert.equal(f.xp,1000);
  roof.isAir=true;
  f.xp=499;
  await f.use({selection:0});
  assert.equal(f.xp,499);
  assert.equal(f.arrival,undefined);
  f.xp=500;
  for(const result of [()=>false,()=>{throw Error('teleport');}]){
    f.player.tryTeleport=result;
    await f.use({selection:0});
    assert.equal(f.xp,500);
  }
});

test('retorno entre dimensões libera o chunk mesmo se trocar de item durante a carga',async()=>{
  const f=await creationFixture();
  await f.record(1000,'Base');
  f.player.dimension={...f.dim,id:'minecraft:nether'};
  let loaded=false,removed=0;
  f.dim.isChunkLoaded=()=>loaded;
  const get=f.dim.getBlock;
  f.dim.getBlock=p=>loaded?get(p):undefined;
  f.world.tickingAreaManager={
    async createTickingArea(id,options){
      assert.equal(options.dimension,f.dim);
      loaded=true;
      if(!removed) f.player.selectedSlotIndex=1;
    },
    removeTickingArea(){removed++;loaded=false;}
  };
  await f.use({selection:0});
  assert.equal(f.xp,1000);
  f.player.selectedSlotIndex=0;
  await f.use({selection:0});
  assert.equal(f.arrival.dimension,'minecraft:overworld');
  assert.equal(f.xp,900);
  assert.equal(removed,2);
});

test('Porta descarta destino legado no End, só edita X e Z e não cobra',async()=>{
  const f=await creationFixture();
  const {base}=f.tower(gate,0);
  const key='eb:gate_overworld_0_64_0';
  f.world.setDynamicProperty(key,JSON.stringify({x:100,z:5,dimension:'minecraft:the_end'}));
  f.world.getDimension=()=>assert.fail('acesso a outra dimensão');
  await f.click(base,{selection:1});
  assert.match(f.messages.at(-1),/nesta dimensão/);
  assert.equal(f.xp,1000);
  assert.equal(f.arrival,undefined);
  await f.click(base,{selection:0},{formValues:['100','5']},{selection:4});
  assert.deepEqual(f.screens.at(-2).fields.map(field=>field[0]),['X','Z']);
  assert.equal(JSON.parse(f.world.getDynamicProperty(key)).dimension,'minecraft:overworld');
});

test('Porta aguarda geração a 10 km, lê de novo, cobra uma vez e libera a área',async()=>{
  const f=await creationFixture();
  const {base}=f.tower(gate,0,1);
  let loaded=false,reads=0,wait=0;
  f.dim.isChunkLoaded=()=>loaded;
  f.world.tickingAreaManager={
    async createTickingArea(){loaded=true;},
    removeTickingArea(){loaded=false;}
  };
  const ground=f.put('minecraft:grass_block',10000,93);
  for(const y of [94,95]) f.put('minecraft:air',10000,y).isAir=true;
  f.dim.getBlockFromRay=()=>++reads===1?undefined:{block:ground};
  f.system.waitTicks=async n=>{wait+=n;};
  await f.click(base,{selection:0},{formValues:['10000','0']},{selection:1});
  assert.equal(wait,4);
  assert.equal(reads,2);
  assert.equal(f.arrival.y,94);
  assert.equal(f.xp,0);
  assert.equal(loaded,false);
});

test('nível de referência independe do saldo e XP parcial pode pagar',async()=>{
  const f=await creationFixture();
  const {base}=f.tower(gate,0);
  f.xp=493;
  await f.click(base,{selection:0},{formValues:['5000','0']},{selection:1});
  assert.match(f.forms.at(-1)[3],/500 XP.*mínimo 20/);
  assert.equal(f.xp,493);
  f.xp=500;
  f.put('minecraft:stone',5000);
  for(const y of [65,66]) f.put('minecraft:air',5000,y).isAir=true;
  await f.click(base,{selection:1});
  assert.match(f.forms.at(-1)[3],/500 XP.*mínimo 20/);
  assert.equal(f.xp,0);
});

test('Totem prefere o piso lateral seguro mesmo com a Ponte coberta',async()=>{
  const f=await creationFixture();
  await f.record(2000,'Abrigo',1);
  f.put('minecraft:stone',2000,67);
  for(const [x,id] of [[1999,'magma'],[2000,'campfire'],[2001,'stone']]){
    f.put('minecraft:'+id,x,63,-1).isLiquidBlocking=()=>true;
    for(const y of [64,65]) f.put('minecraft:air',x,y,-1).isAir=true;
  }
  await f.use({selection:0});
  assert.deepEqual(f.arrival,{x:2001.5,y:64,z:-.5,dimension:f.dim.id});
  assert.equal(f.xp,980);
});

test('uso sobre Ponte sem Fundação não abre a lista do Totem',async()=>{
  const f=await creationFixture();
  const {cap}=f.tower(gate,0);
  f.player.getBlockFromViewDirection=()=>({block:cap});
  await f.use();
  await f.click(cap);
  await f.use();
  assert.equal(f.screens.length,0);
  assert.equal(f.entries().length,0);
  assert.match(f.messages.at(-1),/Fundação/);
});

test('Porta em 15000, 0 chega sobre a copa e não no chão indicado pelo mapa de altura',async()=>{
  const f=await creationFixture();
  const {base}=f.tower(gate,0,1);
  f.xp=1500;
  f.put('minecraft:grass_block',15000,64);
  const leaves=f.put('minecraft:oak_leaves',15000,82);
  for(const y of [83,84]) f.put('minecraft:air',15000,y).isAir=true;
  f.dim.getBlockFromRay=(start,direction,options)=>{
    assert.equal(start.x,15000.5);
    assert.equal(start.z,0.5);
    assert.ok(start.y>319 && start.y<320);
    assert.equal(direction.y,-1);
    assert.equal(options.includeLiquidBlocks,true);
    assert.equal(options.includePassableBlocks,false);
    return {block:leaves};
  };
  await f.click(base,{selection:0},{formValues:['15000','0']},{selection:1});
  assert.deepEqual(f.arrival,{x:15000.5,y:83,z:.5,dimension:f.dim.id});
  assert.equal(f.xp,0);
});

test('Superfície considera água, lava e vegetação sobre o solo',async()=>{
  const f=await creationFixture();
  for(const type of ['water','lava','flowing_lava','flowing_water','grass_block']){
    const floor=f.put('minecraft:'+type);
    floor.isLiquid=type!=='grass_block';
    for(const y of [65,66,67]) f.put('minecraft:air',0,y).isAir=true;
    if(!floor.isLiquid) f.put('minecraft:short_grass',0,65);
    assert.equal(creationRules.surface(f.dim,pos),floor.isLiquid?65:66);
  }
});

test('Porta usa leitura vertical final quando o raio falha e nunca presume ar em área ilegível',async()=>{
  const f=await creationFixture();
  const {base}=f.tower(gate,0);
  f.dim.getBlockFromRay=()=>undefined;
  let wait=0;
  f.system.waitTicks=async n=>{wait+=n;};
  await f.click(base,{selection:0},{formValues:['200','0']},{selection:1});
  assert.equal(wait,60);
  assert.equal(f.arrival,undefined);
  assert.equal(f.xp,1000);
  assert.match(f.messages.at(-1),/superfície/);
  for(let y=319;y>101;y--) f.put('minecraft:air',200,y).isAir=true;
  f.put('minecraft:stone',200,101);
  f.dim.getBlockFromRay=()=>{throw Error('ray unavailable');};
  await f.click(base,{selection:1});
  assert.equal(f.arrival.y,102);
  assert.equal(f.xp,980);
});

async function grinder(name='grinder',face='north'){
  const f=await load('systems/crafting/grinder.js');
  const def=jsonAt(bp,'blocks/'+name+'.json')['minecraft:block'];
  let handler;
  f.emit('system.startup',{blockComponentRegistry:{registerCustomComponent(id,h){
    assert.ok(def.components[id]);
    handler=h;
  }}});
  const block=f.put(def.description.identifier);
  const {slots,storage,sounds}=mockBuffer(f);
  const bag=storage.getComponent().container;
  bag.size=def.components['minecraft:block_entity'].container.slot_count;
  assert.equal(bag.size,1);
  f.dim.heightRange={min:-64,max:320};
  f.dim.getEntities=()=>[];
  assert.equal(def.components['minecraft:redstone_consumer'].min_power,0);
  assert.equal(typeof handler.onTick,"function");
  block.getComponent=storage.getComponent;
  const states={'minecraft:block_face':face,'enormousbedrock:grinding':'idle'};
  block.permutation={getState:key=>states[key],withState:(key,value)=>({key,value})};
  block.setPermutation=perm=>{
    if(perm===block.permutation) block.setType(def.description.identifier);
    else states[perm.key]=perm.value;
  };
  const blasts=[],shots=[];
  f.dim.createExplosion=(loc,radius,options)=>{
    assert.equal(shots.length,0);
    blasts.push({loc,radius,...options});
    return true;
  };
  f.dim.spawnItem=(stack,loc)=>{
    const drop={stack,loc,isValid:true,applyImpulse(v){this.v=v;},remove(){shots.splice(shots.indexOf(this),1);}};
    shots.push(drop);
    return drop;
  };
  const pulse=(powerLevel=15,previousPowerLevel=0)=>handler.onRedstoneUpdate({block,powerLevel,previousPowerLevel});
  return {...f,block,bag,slots,blasts,shots,sounds,states,def,pulse,place:handler.beforeOnPlayerPlace,tick:()=>handler.onTick({block})};
}

test('somente a borda de subida ejeta uma unidade da única pilha',async()=>{
  const f=await grinder();
  f.slots[0]=new f.ItemStack('minecraft:stone',3);
  await f.flush();
  f.pulse(0,0); f.pulse(0,15);
  assert.equal(f.slots[0].amount,3);
  f.pulse(1,0); f.pulse(15,1); f.pulse(10,15);
  assert.equal(f.slots[0].amount,2);
  assert.equal(f.shots[0].stack.typeId,'minecraft:cobblestone');
  assert.equal(f.states['enormousbedrock:grinding'],'running');
  f.pulse(0,10); await f.flush();
  assert.equal(f.states['enormousbedrock:grinding'],'idle');
  f.pulse();
  assert.equal(f.sounds.length,2);
  assert.equal(f.shots.length,2);
  assert.equal(f.slots[0].amount,1);
});

test('pulso puxa uma unidade de funil desbloqueado em qualquer face e só com entrada vazia',async()=>{
  for(const name of ['grinder','powerful_grinder']) for(const [x,y,z] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){
    const f=await grinder(name);
    const hopper=f.put('minecraft:hopper',x,64+y,z);
    const {slots,storage}=mockBuffer(f);
    hopper.getComponent=storage.getComponent;
    slots[3]=new f.ItemStack('minecraft:stone',3);
    let locked=true;
    hopper.permutation.getState=k=>k==='toggle_bit' && locked;
    f.pulse();
    assert.equal(slots[3].amount,3);
    assert.equal(f.shots.length,0);
    locked=false;
    f.pulse(0);
    f.pulse();
    f.pulse();
    assert.equal(slots[3].amount,2);
    assert.equal(f.slots[0],undefined);
    assert.ok(f.shots.length);
    f.slots[0]=new f.ItemStack('minecraft:stone');
    f.pulse(0);
    f.pulse();
    assert.equal(slots[3].amount,2);
    hopper.typeId='enormousbedrock:copper_hopper';
    f.pulse(0);
    f.pulse();
    assert.equal(slots[3].amount,1);
  }
});

test('trituradores giram a boca, o modelo e as partículas nas seis faces',async()=>{
  const rotations={north:[0,0,0],east:[0,-90,0],south:[0,180,0],west:[0,90,0],up:[90,0,0],down:[-90,0,0]};
  for(const name of ['grinder','powerful_grinder']) for(const [face,rotation] of Object.entries(rotations)){
    const f=await grinder(name,face);
    const [vx,vy,vz]={north:[0,0,1],south:[0,0,-1],west:[1,0,0],east:[-1,0,0],up:[0,-1,0],down:[0,1,0]}[face];
    const event={player:{getViewDirection:()=>({x:vx,y:vy,z:vz})},permutationToPlace:f.block.permutation};
    f.place(event);
    assert.deepEqual(event.permutationToPlace,{key:'minecraft:block_face',value:face});
    assert.deepEqual(f.def.description.traits['minecraft:placement_position'].enabled_states,['minecraft:block_face']);
    const p=f.def.permutations.find(v=>v.condition==="q.block_state('minecraft:block_face') == '"+face+"'");
    assert.deepEqual(p?.components['minecraft:transformation'].rotation??[0,0,0],rotation);
    f.slots[0]=new f.ItemStack('minecraft:stone');
    f.pulse();
    const {x,y,z}=f.particles[0].loc;
    assert.deepEqual(f.shots[0].loc,f.particles[0].loc);
    assert.deepEqual(f.particles[0].vars["variable.direction"],f.shots[0].v);
    const [rx,ry]=rotation.map(d=>d*Math.PI/180);
    const delta=[x-.5,y-64.5,z-.5];
    [-Math.sin(ry),Math.sin(rx),-Math.cos(rx)*Math.cos(ry)].forEach((v,i)=>assert.ok(Math.abs(delta[i]-v*.8)<1e-6));
  }
});

test('totens vanilla, do pack e externos explodem uma única vez só no comum',async()=>{
  for(const name of ['grinder','powerful_grinder']) for(const id of ['minecraft:totem_of_undying','enormousbedrock:totem_of_greed','enormousbedrock:soul_stone','other:ancient_totem_gold']){
    const f=await grinder(name,'up');
    f.slots[0]=new f.ItemStack(id);
    f.pulse(); f.pulse();
    assert.equal(f.slots[0],undefined);
    assert.equal(f.shots[0].stack.typeId,'enormousbedrock:broken_totem');
    assert.equal(f.blasts.length,name==='grinder'?1:0);
    if(f.blasts.length){
      const hit=f.blasts[0];
      assert.equal(hit.loc.y,64.5);
      assert.equal(hit.radius,CONFIG.grinder.explosionRadius);
      assert.equal(hit.breaksBlocks,CONFIG.grinder.breaksBlocks);
      assert.equal(hit.causesFire,false);
    }
  }
});

test('matriz de moagem preserva proporções e exceções',async()=>{
  const {api}=await load('lib/grinding.js');
  const recipe=(name,food=false)=>Array.from(api.grindRecipe('minecraft:'+name,food),([id,n])=>id+'*'+n);
  for(const [part,n] of Object.entries({helmet:5,chestplate:8,leggings:7,boots:4})){
    assert.deepEqual(recipe('iron_'+part),['minecraft:iron_nugget*'+n]);
    assert.deepEqual(recipe('diamond_'+part),['minecraft:diamond*1']);
  }
  for(const [tool,n] of Object.entries({axe:3,pickaxe:3,sword:2,hoe:2,shovel:1,spear:1})){
    assert.deepEqual(recipe('golden_'+tool),['minecraft:gold_nugget*'+n,'minecraft:stick*1']);
    assert.deepEqual(recipe('copper_'+tool),['minecraft:copper_nugget*'+n,'minecraft:stick*1']);
    for(const base of ['stone','wooden'])assert.deepEqual(recipe(base+'_'+tool),['minecraft:stick*1']);
  }
  for(const [id,out] of Object.entries({stone:'cobblestone',cobblestone:'gravel',gravel:'sand',
    granite:'gravel',diorite:'gravel',andesite:'gravel',sandstone:'sand',cut_red_sandstone_slab:'sand',
    poppy:'red_dye',white_tulip:'light_gray_dye',allium:'magenta_dye',pitcher_plant:'cyan_dye'}))
    assert.deepEqual(recipe(id),['minecraft:'+out+'*1']);
  assert.deepEqual(recipe('stripped_oak_log'),['minecraft:stick*10']);
  assert.deepEqual(recipe('birch_leaves'),['minecraft:leaf_litter*2']);
  assert.deepEqual(recipe('netherite_pickaxe'),['minecraft:netherite_pickaxe*1']);
  assert.deepEqual(recipe('tuff'),['enormousbedrock:junk*1']);
  assert.deepEqual(recipe('bucket'),['minecraft:iron_nugget*3']);
  assert.deepEqual(recipe('cooked_beef',true),[]);
});

test('sementes, vegetais e alimentos são consumidos sem ejeção',async()=>{
  const f=await grinder();
  for(const id of ['pumpkin','wheat_seeds','potato','melon_block']){
    f.slots[0]=new f.ItemStack('minecraft:'+id);
    f.pulse(0); f.pulse();
    assert.equal(f.slots[0],undefined);
  }
  assert.equal(f.sounds.length,4);
  assert.equal(f.shots.length,0);
});

test('falha na segunda ejeção remove a primeira e devolve a ferramenta com dados',async()=>{
  const f=await grinder();
  const item=f.slots[0]=new f.ItemStack('minecraft:iron_axe');
  item.nameTag='A';
  f.pulse();
  assert.deepEqual(f.shots.map(d=>d.stack.amount),[3,1]);
  f.shots.length=0;
  const spawn=f.dim.spawnItem;
  f.dim.spawnItem=(...args)=>{if(f.shots.length)throw Error('blocked');return spawn(...args);};
  f.slots[0]=item;
  f.pulse(0); f.pulse();
  assert.equal(f.slots[0],item);
  assert.equal(f.shots.length,0);
});

test('sucata só altera terra e grama, revalida a mão e não consome no criativo',async()=>{
  const f=await load('systems/world/junk.js');
  const block=f.put('minecraft:dirt');
  f.items[0]=new f.ItemStack('enormousbedrock:junk',3);
  function use(){
    const event={player:f.player,block,itemStack:f.items[0],isFirstEvent:true};
    f.emit('before.playerInteractWithBlock',event);
    return event.cancel;
  }
  assert.ok(use());f.player.selectedSlotIndex=1;await f.flush();
  assert.equal(block.typeId,'minecraft:dirt');
  f.player.selectedSlotIndex=0;
  for(const id of ['dirt','grass_block']){
    block.setType('minecraft:'+id); assert.ok(use()); await f.flush();
    assert.equal(block.typeId,'enormousbedrock:infertile_dirt');
    assert.ok(!use());
  }
  block.setType('minecraft:dirt'); f.player.getGameMode=()=>'Creative';
  use();await f.flush();
  assert.equal(f.items[0].amount,1);
});

test('sucata tem compactação, fundição, tijolos e derivados na bancada',()=>{
  const shaped=id=>jsonAt(bp,'recipes/'+id+'.json')['minecraft:recipe_shaped'];
  const furnace=jsonAt(bp,'recipes/molten_junk.json')['minecraft:recipe_furnace'];
  assert.deepEqual(furnace.tags,['furnace']);
  assert.equal(furnace.input,'enormousbedrock:junk_block');
  assert.equal(furnace.output,'enormousbedrock:molten_junk');
  for(const [out,src,n,count] of [
    ['junk_block','junk',9,1],['molten_junk_bricks','molten_junk',4,4],
    ['chiseled_molten_junk','molten_junk_slab',2,1],
    ['molten_junk_brick_wall','molten_junk_bricks',6,6],
    ['molten_junk_slab','molten_junk',3,6],['molten_junk_stairs','molten_junk',6,4],
    ['molten_junk_brick_slab','molten_junk_bricks',3,6],['molten_junk_brick_stairs','molten_junk_bricks',6,4]]){
    const rule=shaped(out);
    assert.equal(rule.pattern.join('').replaceAll(' ','').length,n);
    assert.equal(rule.key.X.item,'enormousbedrock:'+src);
    assert.deepEqual(rule.result,{item:'enormousbedrock:'+out,count});
  }
});

test('lajes se juntam pela face interna e a parede prevê as quinze conexões',async()=>{
  const f=await load('systems/world/junk.js');
  for(const [base,full] of [['molten_junk','molten_junk'],['molten_junk_brick','molten_junk_bricks']]){
    const id='enormousbedrock:'+base+'_slab';
    const block=f.put(id);
    block.permutation.getState=()=>'bottom';
    f.items[0]=new f.ItemStack(id);
    f.emit('before.playerInteractWithBlock',{player:f.player,block,itemStack:f.items[0],isFirstEvent:true,blockFace:'Up'});
    await f.flush();
    assert.equal(block.typeId,'enormousbedrock:'+full);
    assert.equal(f.items[0],undefined);
  }
  const wall=jsonAt(bp,'blocks/molten_junk_brick_wall.json')['minecraft:block'];
  assert.equal(new Set(wall.permutations.map(p=>p.condition)).size,15);
});

test('explosão cancelada conserva o totem e não libera produto',async()=>{
  const f=await grinder();
  const totem=f.slots[0]=new f.ItemStack('enormousbedrock:soul_stone');
  totem.setDynamicProperty('destinations','ABC');
  f.dim.createExplosion=()=>false;
  f.pulse();
  assert.equal(f.block.typeId,"enormousbedrock:grinder");
  assert.equal(f.slots[0],totem);
  assert.equal(f.slots[0].getDynamicProperty('destinations'),'ABC');
  assert.equal(f.shots.length,0);
  assert.equal(f.sounds.length,0);
});

test('moagem de cana, ossos, magma, minério e óleo respeita quantidades e pilhas',async()=>{
  for(const [id,result,n] of [
    ['sugar_cane','sugar',2],['bone','bone_meal',4],['bone_block','bone_meal',12],
    ['bone_meal',null,0],['magma','fire_charge',1],['iron_block','iron_nugget',80],
    ['gold_block','gold_nugget',80],['copper_block','copper_nugget',80],['diamond_block','diamond',8],
    ['beef','oil',1],['chicken','oil',1],['rotten_flesh','oil',1],['red_mushroom','oil',1],['brown_mushroom','oil',1]
  ]){
    const f=await grinder();
    f.slots[0]=new f.ItemStack('minecraft:'+id,2);
    f.pulse();
    assert.equal(f.slots[0].amount,1,id);
    assert.equal(f.shots.reduce((sum,d)=>sum+d.stack.amount,0),n,id);
    for(const {stack} of f.shots){
      assert.equal(stack.typeId,(result==='oil'?'enormousbedrock:':'minecraft:')+result);
      assert.ok(stack.amount<=stack.maxAmount);
    }
    assert.equal(f.blasts.length,0);
  }
});

test('explosivos, netherita e núcleo pesado respeitam o tipo de máquina',async()=>{
  for(const name of ['grinder','powerful_grinder']){
    for(const id of ['tnt','gunpowder','fire_charge','firework_rocket','firework_star','netherite_ingot','netherite_block','heavy_core','broken_totem']){
      const f=await grinder(name);
      const hard=['netherite_block','netherite_ingot','heavy_core'].includes(id);
      const explodes=hard || (name==='grinder' && id!=='broken_totem');
      const type=(id==='broken_totem'?'enormousbedrock:':'minecraft:')+id;
      f.slots[0]=new f.ItemStack(type);
      f.pulse();
      assert.equal(f.blasts.length,Number(explodes),id);
      if(explodes)assert.ok(f.blasts[0].breaksBlocks);
      assert.equal(f.block.typeId,explodes?'minecraft:air':'enormousbedrock:'+name);
      assert.equal(f.shots[0].stack.typeId,hard?type:'enormousbedrock:junk');
    }
  }
});

test('detonação preserva itens soltos, saldo com dados e ejeta só um totem quebrado',async()=>{
  const f=await grinder();
  const item={isValid:true,location:{x:1,y:64,z:1},teleport(point){this.location=point;}};
  const initial=item.location;
  f.dim.getEntities=()=>[item];
  let safe=false;
  f.dim.createExplosion=(loc,radius)=>{
    safe=item.location.y>loc.y+radius*2 && f.block.typeId==='minecraft:air' && f.shots.length===0;
    return true;
  };
  f.slots[0]=new f.ItemStack('other:totem',5);
  f.slots[0].nameTag='Runa';
  f.pulse();
  assert.ok(safe);
  assert.equal(item.location,initial);
  assert.deepEqual(f.shots.map(d=>[d.stack.typeId,d.stack.amount]),[['enormousbedrock:broken_totem',1],['other:totem',4]]);
  assert.equal(f.shots[1].stack.nameTag,'Runa');
});

test('parede liga os quatro vizinhos e desfaz os dois lados após quebra',async()=>{
  const f=await load('systems/world/junk.js');
  let handler;
  f.emit('system.startup',{blockComponentRegistry:{registerCustomComponent(id,h){handler=h;}}});
  const walls=[[0,0],[0,-1],[0,1],[1,0],[-1,0]].map(([x,z])=>{
    const b=f.put('enormousbedrock:molten_junk_brick_wall',x,64,z);
    b.mask=0;
    b.permutation={getState:()=>b.mask,withState:(k,v)=>v};
    b.setPermutation=v=>b.mask=v;
    return b;
  });
  handler.onPlace({block:walls[0]}); await f.flush();
  assert.deepEqual(walls.map(b=>b.mask),[15,2,1,8,4]);
  walls[0].setType('minecraft:air');
  handler.onBreak({block:walls[0]}); await f.flush();
  assert.ok(walls.slice(1).every(b=>b.mask===0));
});

test('escadas lisas e de tijolos têm quatro cantos nas duas metades',()=>{
  for(const name of ['molten_junk_stairs','molten_junk_brick_stairs']){
    const b=jsonAt(bp,'blocks/'+name+'.json')['minecraft:block'];
    assert.deepEqual(b.description.traits['minecraft:placement_direction'].enabled_states,['minecraft:corner_and_cardinal_direction']);
    const corners=b.permutations.filter(p=>p.condition.includes('minecraft:corner'));
    assert.equal(corners.length,8);
    for(const p of corners) assert.equal(p.components['minecraft:collision_box'].length,p.condition.includes('inner')?3:2);
  }
});

test('primeiro pulso, repetidor e amostragem local não duplicam a moagem',async()=>{
  for(const [id,out,n] of [['sugar_cane','sugar',2],['iron_chestplate','iron_nugget',8],
    ['iron_leggings','iron_nugget',7],['iron_helmet','iron_nugget',5],['iron_boots','iron_nugget',4],
    ['amethyst_block','amethyst_shard',4],['scaffolding','junk',1],['calcite','junk',1]]){
    const f=await grinder();
    f.slots[0]=new f.ItemStack('minecraft:'+id,2);
    let power=15;
    f.block.getRedstonePower=()=>power;
    f.tick();f.pulse(15,0);f.tick();f.pulse(5,15);
    assert.equal(f.shots.length,1,id);
    assert.equal(f.slots[0].amount,1);
    assert.equal(f.shots[0].stack.typeId,(out==='junk'?'enormousbedrock:':'minecraft:')+out);
    assert.equal(f.shots[0].stack.amount,n);
    power=0;f.tick();f.pulse(1,0);
    assert.equal(f.shots.length,2);
    assert.equal(f.slots[0],undefined);
  }
});

test('falhas de impulso, som e partículas não cancelam a entrega de pepitas',async()=>{
  const f=await grinder();
  f.slots[0]=new f.ItemStack('minecraft:iron_chestplate');
  const fail=()=>{throw Error('unavailable');};
  const spawn=f.dim.spawnItem;
  f.dim.spawnItem=(...args)=>Object.assign(spawn(...args),{applyImpulse:fail});
  f.dim.playSound=fail;f.dim.spawnParticle=fail;
  f.pulse();
  assert.equal(f.shots[0].stack.amount,8);
  assert.equal(f.slots[0],undefined);
});

test('equipamentos de netherita detonam ambos e voltam com os dados preservados',async()=>{
  for(const name of ['grinder','powerful_grinder']){
    for(const suffix of ['ingot','axe','hoe','sword','spear','pickaxe','shovel','boots','leggings','chestplate','helmet']){
      const f=await grinder(name);
      const input=f.slots[0]=new f.ItemStack('minecraft:netherite_'+suffix);
      input.nameTag='Teste';
      f.pulse();
      assert.equal(f.blasts.length,1);
      assert.equal(f.shots[0].stack.typeId,input.typeId);
      assert.equal(f.shots[0].stack.nameTag,'Teste');
    }
  }
});

test('pá apaga, pederneira reacende e só fogueiras acesas queimam',async()=>{
  for(const name of ['smokeless_campfire','smokeless_soul_campfire']){
    const f=await load('systems/world/oil.js');
    const id='enormousbedrock:'+name;
    const block=f.put(id);
    const states={'minecraft:cardinal_direction':'west'};
    block.permutation.getAllStates=()=>states;
    block.setPermutation=perm=>{
      assert.equal(perm.getAllStates()['minecraft:cardinal_direction'],'west');
      block.typeId=perm.type.id;
      block.permutation=perm;
    };
    const damage=[];
    f.player.applyDamage=(amount,{cause})=>damage.push([amount,cause]);
    const wear={damage:0,maxDurability:2};
    async function use(tool,first=true){
      const itemStack=f.items[0]=new f.ItemStack('minecraft:'+tool);
      itemStack.getComponent=()=>wear;
      const e={block,itemStack,player:f.player,isFirstEvent:first};
      f.emit('before.playerInteractWithBlock',e);
      assert.equal(!!e.cancel,tool!=='iron_axe');
      await f.flush();
    }
    for(const suffix of ['','_off']){
      await use(suffix?'iron_shovel':'flint_and_steel');
      await use(suffix?'flint_and_steel':'iron_shovel',false);
      await use('iron_axe');
      assert.equal(block.typeId,id+suffix);
      const tick=f.timers[0][0];
      f.player.location={x:0,y:64.8,z:0};
      tick();
      f.player.location={x:0,y:64+7/16,z:0};
      tick();
      assert.deepEqual(damage.splice(0),suffix?[]:[[1,'fire']]);
      await use(suffix?'flint_and_steel':'iron_shovel');
      assert.equal(block.typeId,suffix?id:id+'_off');
      if (!suffix) assert.equal(wear.damage,1);
    }
    assert.equal(f.items[0],undefined);
    f.player.getGameMode=()=>'Creative';
    await use('iron_shovel');
    assert.ok(f.items[0]);
    assert.equal(block.typeId,id+'_off');
    const lights=jsonAt(rp,'local_lighting/local_lighting.json')['minecraft:local_light_settings'];
    assert.equal(lights[id].light_color,name.includes('soul')?'#329AFF':'#FF872D');
    assert.equal(lights[id+'_off'],undefined);
    const loot=jsonAt(bp,'loot_tables/blocks/'+name+'.json').pools[0].entries[0];
    assert.equal(loot.name,'minecraft:charcoal');
    assert.equal(loot.functions[0].count,2);
    for(const suffix of ['','_off']){
      let removed=false,drop;
      f.dim.spawnItem=item=>{drop=item;};
      f.emit('entitySpawn',{entity:{typeId:'minecraft:item',isValid:true,dimension:f.dim,
        getComponent:()=>({itemStack:new f.ItemStack(id+suffix)}),remove(){removed=true;}}});
      assert.ok(removed);
      assert.equal(drop.typeId,'minecraft:'+name.slice('smokeless_'.length));
    }
    const off=jsonAt(bp,'blocks/'+name+'_off.json')['minecraft:block'].components;
    assert.equal(off['minecraft:light_emission'],0);
    assert.deepEqual(off['minecraft:geometry'].bone_visibility,{flame0:'0',flame1:'0'});
  }
});

test('materiais de animais entram no saque adicional das onze espécies com doMobLoot',async()=>{
  const f=await load('systems/world/animal_drops.js');
  const items=[];
  f.dim.spawnItem=stack=>items.push(stack.typeId);
  f.world.getLootTableManager=()=>({
    getLootTable:path=>jsonAt(bp,'loot_tables/'+path+'.json'),
    generateLootFromTable:table=>table.pools.map(pool=>new f.ItemStack(pool.entries[0].name))
  });
  const kill=name=>f.emit('entityDie',{deadEntity:{typeId:'minecraft:'+name,isValid:true,dimension:f.dim}});
  f.world.gameRules.doMobLoot=false;
  kill('panda');
  f.world.gameRules.doMobLoot=true;
  kill('iron_golem');
  kill('cow');
  assert.deepEqual(items,[]);
  const pelt='enormousbedrock:pelt',fat='enormousbedrock:fat';
  for(const [names,expected] of [['polar_bear panda',[pelt,fat]],['camel horse wolf',[pelt]],
      ['pig llama cod salmon pufferfish tropicalfish',[fat]]]){
    for(const name of names.split(' ')){
      kill(name);
      assert.deepEqual(items.splice(0),expected);
    }
  }
});

test('ícones, pilhas, receitas e combustível dos materiais da Criação',()=>{
  const icons=jsonAt(rp,'textures/item_texture.json').texture_data;
  for(const name of ['fat','pelt','golem_core']){
    const item=jsonAt(bp,'items/'+name+'.json')['minecraft:item'];
    assert.equal(item.description.identifier,'enormousbedrock:'+name);
    assert.equal(item.description.menu_category.category,'items');
    assert.equal(item.components['minecraft:max_stack_size'],64);
    assert.equal(icons[item.components['minecraft:icon']].textures,'textures/items/'+name);
    if(name==='fat')assert.equal(item.components['minecraft:fuel'].duration,80);
  }
  const recipe=name=>jsonAt(bp,'recipes/'+name+'.json')['minecraft:recipe_shapeless'];
  assert.deepEqual(recipe('pelt_from_leather').ingredients.map(v=>v.item),Array(3).fill('minecraft:leather'));
  assert.equal(recipe('pelt_from_leather').result.item,'enormousbedrock:pelt');
  assert.deepEqual(recipe('fat_candle').ingredients.map(v=>v.item),['enormousbedrock:fat','minecraft:sugar','minecraft:string']);
  assert.equal(recipe('fat_candle').result.item,'minecraft:candle');
  const furnace=jsonAt(bp,'recipes/fat_to_oil.json')['minecraft:recipe_furnace'];
  assert.equal(furnace.input,'enormousbedrock:fat');
  assert.equal(furnace.output,'enormousbedrock:oil');
});

test('óleo alimenta fornalhas, faz vela e causa efeitos sem frasco',async()=>{
  const item=jsonAt(bp,'items/oil.json')['minecraft:item'].components;
  assert.equal(item['minecraft:fuel'].duration,80);
  assert.equal(item['minecraft:food'].using_converts_to,undefined);
  const recipe=jsonAt(bp,'recipes/oil_candle.json')['minecraft:recipe_shaped'];
  assert.equal(recipe.key.H.item,'enormousbedrock:oil');
  assert.equal(recipe.key.S.item,'minecraft:string');
  assert.equal(recipe.result.item,'minecraft:candle');
  const f=await load('systems/world/oil.js');
  const effects=[];
  f.emit('itemCompleteUse',{source:{addEffect:(...args)=>effects.push(args)},itemStack:new f.ItemStack('enormousbedrock:oil')});
  assert.deepEqual(effects,[['nausea',200],['poison',100]]);
});

test('óleo encera cobre e converte as duas fogueiras acesas, preservando inventários ocupados',async()=>{
  const f=await load('systems/world/oil.js');
  const item=f.items[0]=new f.ItemStack('enormousbedrock:oil',6);
  for(const [src,dest] of [['copper_block','minecraft:waxed_copper'],['weathered_cut_copper_stairs','minecraft:waxed_weathered_cut_copper_stairs'],
     ['campfire','enormousbedrock:smokeless_campfire'],['soul_campfire','enormousbedrock:smokeless_soul_campfire'],['copper_chest','minecraft:copper_chest']]){
    const block=f.put('minecraft:'+src);
    block.permutation.getAllStates=()=>({'minecraft:cardinal_direction':'north',extinguished:false});
    if(src==='copper_chest')block.getComponent=()=>({container:{size:27,emptySlotsCount:26}});
    f.emit('before.playerInteractWithBlock',{block,player:f.player,itemStack:item,isFirstEvent:true});
    await f.flush();assert.equal(block.typeId,dest);
    if(src.includes('campfire')){
      const c=jsonAt(bp,'blocks/'+dest.split(':')[1]+'.json')['minecraft:block'].components;
      assert.ok(c['minecraft:light_emission']>=10);
      assert.equal(c['minecraft:material_instances'].flame.texture,src+'_fire');
    }
  }
  assert.equal(f.items[0].amount,2);
  const hopper=await farm();hopper.player.isSneaking=true;
  assert.ok(await hopper.use(new hopper.ItemStack('enormousbedrock:oil',2)));
  assert.equal(hopper.hopper.typeId,'enormousbedrock:waxed_copper_hopper');
  assert.equal(hopper.items[0].amount,1);
});

test('parede afina em linhas retas nos dois eixos e ignora lajes',async()=>{
  const f=await load('systems/world/junk.js');
  let handler;
  f.emit('system.startup',{blockComponentRegistry:{registerCustomComponent(id,h){handler=h;}}});
  const id='enormousbedrock:molten_junk_brick_wall';
  const wall=jsonAt(bp,'blocks/molten_junk_brick_wall.json')['minecraft:block'];
  const b=f.put(id);
  b.mask=0;
  b.permutation={getState:k=>k==='enormousbedrock:links'?b.mask:true,withState:(k,v)=>v};
  b.setPermutation=v=>b.mask=v;
  for(const [mask,w,d] of [[3,6,16],[12,16,6]]){
    for(const [i,[x,z]] of [[0,-1],[0,1],[1,0],[-1,0]].entries()){
      const other=f.put(mask&(1<<i)?id:'minecraft:stone_slab',x,64,z);
      other.permutation.getState=()=>0; other.permutation.withState=()=>({type:{id}});
    }
    handler.onPlace({block:b});await f.flush();
    assert.equal(b.mask,mask);
    const shape=wall.permutations.find(p=>p.condition.endsWith('== '+mask));
    assert.deepEqual(shape.components['minecraft:selection_box'].size,[w,14,d]);
  }
});

test('carrinho normaliza curva de 225 graus para a faixa válida',async()=>{
  const f=await load('systems/world/copper_cart.js');
  const {storage}=mockBuffer(f);
  const props=new Map([['enormousbedrock:track_yaw',180]]);
  Object.assign(storage,{typeId:cartId,getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v)});
  f.put('minecraft:rail').permutation.getState=()=>7;
  f.emit('entitySpawn',{entity:storage});f.system.currentTick++;f.timers[0][0]();
  assert.equal(props.get('enormousbedrock:track_yaw'),-135);
});

test('minérios preservados devolvem mineral e a rocha hospedeira no mesmo pulso',async()=>{
  for(const [ore,out,n] of [['iron','raw_iron',2],['gold','raw_gold',2],['copper','raw_copper',8],
      ['coal','coal',2],['diamond','diamond',2],['emerald','emerald',2],['lapis','lapis_lazuli',9],['redstone','redstone',6]]){
    for(const prefix of ['','deepslate_']){
      const f=await grinder();
      f.slots[0]=new f.ItemStack('minecraft:'+prefix+ore+'_ore',2);
      f.pulse();
      assert.deepEqual(f.shots.map(({stack})=>[stack.typeId,stack.amount]),[
        ['minecraft:'+out,n],[prefix?'minecraft:cobbled_deepslate':'minecraft:cobblestone',1]]);
      assert.equal(f.slots[0].amount,1);
      assert.equal(f.blasts.length,0);
    }
  }
});

test('recuperação de ligas, grades, ferramentas e peças de construção',async()=>{
  const {api}=await load('lib/grinding.js');
  const cases=[
    ['iron_bars','iron_nugget',3],['copper_bars','copper_nugget',3],['waxed_oxidized_copper_bars','copper_nugget',3],
    ['weathered_cut_copper_slab','copper_nugget',8],['iron_door','iron_nugget',2],['iron_chestplate','iron_nugget',8],
    ['gold_ingot','gold_nugget',8],['prismarine_bricks_stairs','prismarine_shard',4],['dark_prismarine_slab','prismarine_shard',2],
    ['white_wool','string',4],['red_carpet','string',2],['oak_sapling','stick',1],['ladder','stick',2],
    ['wooden_door','stick',2],['trapdoor','stick',2],['fence_gate','stick',2],['oak_fence','stick',2],
    ['birch_planks','stick',2],['crimson_trapdoor','stick',2],['dark_oak_door','stick',2],
    ['nether_gold_ore','gold_nugget',8],['quartz_ore','quartz',2]];
  for(const [id,out,n] of cases) assert.deepEqual([...api.grindRecipe('minecraft:'+id)[0]],['minecraft:'+out,n],id);
});

test('cadeias de ardósia, vidro, concreto, resina, quartzo, gelo e argila',async()=>{
  const {api}=await load('lib/grinding.js');
  const result=id=>Array.from(api.grindRecipe('minecraft:'+id),([item,n])=>item.split(':')[1]+'*'+n);
  for(const [id,out] of Object.entries({
    deepslate:'cobbled_deepslate*1',deepslate_tiles:'cobbled_deepslate*1',cobbled_deepslate:'gravel*1',
    gravel:'sand*1',glass:'sand*1',cyan_stained_glass_pane:'sand*1',end_bricks:'sand*1',end_stone:'sand*1',
    quartz_pillar:'quartz*4',smooth_quartz_slab:'quartz*2',quartz:'sand*1',resin_brick_wall:'resin_clump*4',
    resin_clump:'oil*1',brick_block:'junk*1',mud_bricks:'junk*1',hardened_clay:'junk*1',blue_glazed_terracotta:'junk*1',
    red_terracotta:'clay_ball*4',mud:'clay_ball*4',blue_ice:'ice_ball*4',snow:'snowball*4',snow_layer:'snowball*1',
    honeycomb_block:'honeycomb*4',hay_block:'wheat_seeds*9',shroomlight:'nether_wart*4',warped_wart_block:'nether_wart*4',
    dead_fire_coral_fan:'bone_meal*1',vine:'leaf_litter*1',fern:'leaf_litter*1',hanging_roots:'leaf_litter*1',
    short_grass:'leaf_litter*1'
  })) assert.deepEqual(result(id),[out],id);
  for(const id of ['red_concrete','white_concrete_powder'])assert.deepEqual(result(id),['sand*1','gravel*1']);
  for(const id of ['sand','red_sand','potion','splash_potion','lingering_potion','melon_slice','pumpkin','melon_seeds'])
    assert.deepEqual(result(id),[],id);
  assert.equal(api.grindRecipe('enormousbedrock:infertile_dirt')[0][0],'enormousbedrock:junk');
});

test('geleia, mel e magnetita travam só o comum, materiais resistentes travam ambos',async()=>{
  for(const name of ['grinder','powerful_grinder']){
    const weak=name==='grinder';
    for(const id of ['slime','slime_ball','honey_block','lodestone','obsidian','crying_obsidian','bedrock','reinforced_deepslate','sculk_catalyst','mace']){
      const hard=!['slime','slime_ball','honey_block','lodestone'].includes(id);
      const f=await grinder(name);
      f.slots[0]=new f.ItemStack('minecraft:'+id);
      f.pulse();
      assert.equal(f.blasts.length,Number(weak||hard),id);
      if(hard) assert.equal(f.shots[0].stack.typeId,'minecraft:'+id);
      else if(!weak&&id==='lodestone') assert.deepEqual(f.shots.map(d=>[d.stack.typeId,d.stack.amount]),[['minecraft:iron_nugget',10]]);
      else assert.equal(f.shots.length,0);
    }
  }
});

test('frasco de experiência lança o projétil vanilla sem criar item ou consumir a pilha toda',async()=>{
  const f=await grinder();
  let fired=false;
  f.dim.spawnEntity=id=>{
    assert.equal(id,'minecraft:xp_bottle');
    return {getComponent:key=>({shoot:v=>{fired=key==='minecraft:projectile'&&v.y<0;}})};
  };
  f.slots[0]=new f.ItemStack('minecraft:experience_bottle',2);
  f.pulse();
  assert.ok(fired);
  assert.equal(f.slots[0].amount,1);
  assert.equal(f.shots.length,0);
});

test('parede ignora grama, flores e meias faces mesmo com conexão nativa positiva',async()=>{
  const f=await load('systems/world/junk.js');
  let h;
  f.emit('system.startup',{blockComponentRegistry:{registerCustomComponent(id,v){h=v;}}});
  const b=f.put('enormousbedrock:molten_junk_brick_wall');
  let mask=15;
  b.permutation={getState:key=>key==='enormousbedrock:links'?mask:true,withState:(key,v)=>v};
  b.setPermutation=v=>mask=v;
  f.put('minecraft:poppy',0,64,-1);f.put('minecraft:short_grass',0,64,1);
  f.put('minecraft:oak_slab',1,64,0);f.put('minecraft:fern',-1,64,0);
  h.onPlayerInteract({block:b});await f.flush();assert.equal(mask,0);
  f.put('minecraft:stone',1,64,0);f.put('minecraft:dandelion',-1,64,0);
  h.onPlayerInteract({block:b});await f.flush();assert.equal(mask,4);
  const data=jsonAt(rp,'models/blocks/junk.geo.json')['minecraft:geometry'].find(g=>g.description.identifier==='geometry.eb_junk_wall');
  const def=jsonAt(bp,'blocks/molten_junk_brick_wall.json')['minecraft:block'];
  for(const [i,face] of ['north','south','east','west'].entries()){
    const c=def.permutations.find(p=>p.condition.endsWith('== '+(1<<i))).components;
    assert.equal(c['minecraft:geometry'].bone_visibility[face],'1');
    const cube=data.bones.find(b=>b.name===face).cubes[0];
    const [x,y,z]=cube.origin;
    assert.deepEqual(c['minecraft:collision_box'][1].origin,[-x-cube.size[0],y,z],face);
  }
});

test('uma pele reverte os três couros e a Ponte mantém 16 unidades com acabamento de 4',()=>{
  const back=jsonAt(bp,'recipes/leather_from_pelt.json')['minecraft:recipe_shapeless'];
  assert.deepEqual(back.ingredients,[{item:'enormousbedrock:pelt'}]);
  assert.deepEqual(back.result,{item:'minecraft:leather',count:3});
  const [body,cap]=jsonAt(rp,'models/blocks/soul_crown.geo.json')['minecraft:geometry'][0].bones[0].cubes;
  assert.equal(body.size[1],12);
  assert.equal(cap.origin[1],12);
  assert.equal(cap.size[1],4);
  for(const face of ['east','west','north','south']){
    assert.deepEqual(cap.uv[face].uv_size,[32,8]);
    assert.deepEqual(body.uv[face].uv,[0,8]);
    assert.deepEqual(body.uv[face].uv_size,[32,24]);
  }
});

test('motor mantém o brilho da frente e da grade e troca as quatro luzes em conjunto',()=>{
  const def=jsonAt(bp,'blocks/redstone_engine.json')['minecraft:block'];
  const variants=[def,...def.permutations].filter(v=>v.components['minecraft:material_instances']);
  assert.equal(variants.length,2);
  assert.match(variants[1].condition,/phase'\) != 'idle'/);
  for(const [index,v] of variants.entries()){
    const mat=v.components['minecraft:material_instances'];
    assert.deepEqual(Object.keys(mat).sort(),['*','north','south']);
    assert.equal(mat.north.texture,'enormousbedrock:redstone_engine_front');
    assert.equal(mat.south.texture,'enormousbedrock:redstone_engine_back');
    assert.equal(mat['*'].texture,'enormousbedrock:redstone_engine_'+(index?'on':'off'));
  }
  for(const face of ['front','back','on','off']){
    const stem='redstone_engine_'+face, path='textures/blocks/'+stem;
    const set=jsonAt(rp,path+'.texture_set.json')['minecraft:texture_set'];
    assert.equal(set.color,stem);
    assert.equal(set.metalness_emissive_roughness_subsurface,stem+'_mers');
    const png=readFileSync(new URL(path+'.png',rp));
    const map=readFileSync(new URL(path+'_mers.tga',rp));
    assert.equal(map[16],32);
    assert.equal(map.readUInt16LE(12),png.readUInt32BE(16));
    assert.equal(map.readUInt16LE(14),png.readUInt32BE(20));
    assert.equal(map.length,18+4*128*128);
    const lit=map.subarray(18).filter((b,i)=>i%4===1 && b>0).length;
    assert.equal(lit>0,face!=='off');
    assert.ok(lit<128*128/2);
  }
});

test('motor pulsa só pela grade traseira e conserva o repouso escolhido',async()=>{
  const f=await load('systems/world/redstone_engine.js');
  const name='enormousbedrock:redstone_engine', phase='enormousbedrock:phase', standby='enormousbedrock:standby';
  const def=jsonAt(bp,'blocks/redstone_engine.json')['minecraft:block'];
  const outputs=[def,...def.permutations].map(v=>v.components['minecraft:redstone_producer']).filter(Boolean);
  assert.deepEqual(outputs.map(v=>v.power),[0,15,5]);
  for(const out of outputs){
    assert.deepEqual(out.connected_faces,['north']);
    assert.equal(out.transform_relative,true);
  }
  let tick,interact;
  f.emit('system.startup',{blockComponentRegistry:{registerCustomComponent(id,h){
    assert.equal(id,name);tick=h.onTick;interact=h.onPlayerInteract;
  }}});
  for(const [face,x,z] of [['north',0,1],['south',0,-1],['east',-1,0],['west',1,0]]){
    const block=f.put(name);
    const states={'minecraft:cardinal_direction':face,[phase]:'idle',[standby]:false};
    block.permutation={getState:k=>states[k],withState:(k,v)=>({k,v})};
    block.setPermutation=({k,v})=>states[k]=v;
    f.put('minecraft:redstone_block',z,64,x);
    f.put('minecraft:redstone_block',-z,64,-x);
    const wire=f.put('minecraft:redstone_wire',x,64,z);
    let signal=0;
    wire.permutation.getState=()=>signal;
    f.put('minecraft:redstone_block',-x,64,-z);
    const step=()=>{tick({block});return states[phase];};
    assert.equal(step(),'idle');
    const click=async()=>{f.emit('before.playerInteractWithBlock',{player:f.player,block,isFirstEvent:true});await f.flush();};
    await click();
    assert.equal(states[standby],true);
    signal=15;
    assert.deepEqual(Array.from({length:6},step),['high','low','low2','low3','low4','high']);
    assert.equal(def.components['minecraft:tick'].interval_range[0]*4,8);
    signal=0;
    assert.equal(step(),'idle');
    assert.equal(states[standby],true);
    await click();
    assert.equal(states[standby],false);
    interact({block,player:f.player});
    await f.flush();
    assert.equal(states[standby],true);
    for(const y of [63,65]){
      const lever=f.put('minecraft:lever',0,y,0);
      lever.permutation.getState=()=>true;
      assert.deepEqual([step(),step()],['idle','idle']);
      lever.permutation.getState=()=>false;
      assert.equal(step(),'idle');
    }
  }
});

test('cortador oferece a espécie correta e trata nomes especiais do carvalho e do bambu',async()=>{
  const {api}=await load('systems/crafting/wood_cutter.js');
  assert.equal(api.cuts('other:oak_log').length,0);
  assert.equal(api.cuts('minecraft:oak_planks')[0].amount,2);
  for(const family of ['oak','spruce','dark_oak','jungle','birch','acacia','mangrove','cherry','pale_oak','crimson','warped','bamboo','poplar']){
    const stem=family==='bamboo'?'block':['warped','crimson'].includes(family)?'stem':'log';
    for(const prefix of ['','stripped_']){
      const list=api.cuts('minecraft:'+prefix+family+'_'+stem);
      assert.equal(list[0].typeId,'minecraft:'+family+'_planks');
      assert.equal(list[0].amount,family==='bamboo'?2:4);
      assert.equal(list[1].amount,2*list[0].amount);
      assert.equal(new Set(list.map(v=>v.typeId)).size,list.length);
      assert.ok(list.some(v=>v.typeId==='minecraft:'+(family==='oak'?'wooden':family)+'_door'));
    }
  }
});

test('cortador usa material uniforme, uma única lâmina animada',()=>{
  const rp=new URL('../EB_resource_pack/',import.meta.url);
  const materials=jsonAt(bp,'blocks/wood_cutter.json')['minecraft:block'].components['minecraft:material_instances'];
  assert.ok(Object.values(materials).every(m=>m.render_method==='alpha_test'));
  const blade=jsonAt(rp,'models/blocks/wood_cutter.geo.json')['minecraft:geometry'][0].bones[0].cubes[1];
  assert.equal(blade.size[0],0);
  assert.equal(Object.keys(blade.uv).length,1);
  assert.ok(jsonAt(rp,'textures/flipbook_textures.json').some(f=>f.atlas_tile===materials.saw.texture));
});

test('cortador registra todas as saídas por espécie e nenhum graveto',async()=>{
  const {api}=await load('systems/crafting/wood_cutter.js');
  const atlas=jsonAt(rp,'textures/item_texture.json').texture_data;
  const all=new Set();
  for(const wood of 'oak spruce birch jungle acacia dark_oak mangrove cherry pale_oak crimson warped bamboo poplar'.split(' ')){
    const nether=['warped','crimson'].includes(wood);
    const types=wood==='bamboo'?['block']:nether?['stem','hyphae']:['log','wood'];
    for(const input of ['planks',...types,...types.map(t=>'stripped_'+t)]){
      const id='minecraft:'+(input.startsWith('stripped_')?'stripped_':'')+wood+'_'+input.replace('stripped_','');
      const list=api.cuts(id);
      assert.ok(list.length<=18 && list.length>=11);
      const ids=new Set(list.map(item=>item.typeId));
      assert.equal(ids.size,list.length);
      assert.ok(!ids.has(id) && !ids.has('minecraft:stick'));
      if(!nether){
        const boat=wood==='bamboo'?'raft':'boat';
        for(const part of [boat,'chest_'+boat])assert.ok(ids.has('minecraft:'+wood+'_'+part));
      }else assert.ok(!list.some(item=>/_(boat|raft)$/.test(item.typeId)));
      for(const item of list){
        const name=item.typeId.slice(10);
        if(all.has(name))continue;
        all.add(name);
        const def=jsonAt(bp,'items/cuts/'+name+'.json')['minecraft:item'];
        assert.equal(def.description.identifier,'enormousbedrock:cut_'+name);
        assert.equal(def.description.menu_category.category,'none');
        assert.ok(atlas[def.components['minecraft:icon']].textures);
      }
    }
  }
  assert.equal(all.size,218);
});

test('o cortador usa o inventário do jogo e os 20 índices de uma única coleção',()=>{
  const patch=jsonAt(rp,'ui/data_driven_container_screen.json');
  const ui=jsonAt(rp,'ui/eb_wood_cutter.json');
  assert.ok(jsonAt(rp,'ui/_ui_defs.json').ui_defs.includes('ui/eb_wood_cutter.json'));
  const block=jsonAt(bp,'blocks/wood_cutter.json')['minecraft:block'].components;
  const box=block['minecraft:block_entity'].container;
  assert.equal(box.slot_count,20);
  assert.ok(!patch.screen);
  for(const [panel,hidden] of [['desktop_panel',['root_panel']],['pocket_panel',['header','bg','inventory','container']]]){
    const route=patch[panel];
    const condition=route.$eb_is_cutter ?? route.variables[0].requires;
    if(panel==='pocket_panel'){
      assert.equal(route['$eb_is_cutter|default'],false);
      assert.equal(route.variables[0].$eb_is_cutter,true);
    }
    assert.equal(condition,patch.desktop_panel.$eb_is_cutter);
    assert.equal(condition,'($container_size = '+box.slot_count+')');
    const [change]=route.modifications;
    assert.equal(change.array_name,'controls');
    assert.equal(change.operation,'insert_front');
    const [[ref,control]]=Object.entries(change.value[0]);
    assert.equal(control.ignored,'(not $eb_is_cutter)');
    assert.ok(ref.includes('@'+ui.namespace+'.') && ui[ref.split('.')[1]]);
    for(const name of hidden)assert.equal(patch[panel+'/'+name].ignored,'($eb_is_cutter or $eb_is_kiln or $eb_is_gold or $eb_is_still)');
  }
  const slots=ui.eb_slots.controls.map(row=>Object.values(row)[0]);
  assert.equal(ui.eb_slots.collection_name,'container_items');
  assert.deepEqual(slots.map(s=>s.collection_index),Array.from({length:box.slot_count},(_,i)=>i));
  assert.deepEqual(slots[0].size,[18,18]);
  assert.deepEqual(slots[1].size,[26,26]);
  const code=JSON.stringify(ui);
  for(const name of ['common.inventory_panel_bottom_half_with_label','common.hotbar_grid_template','common.container_item',
    'stonecutter.arrow_icon','stonecutter.toolbar_panel'])assert.ok(code.includes(name));
  assert.doesNotMatch(code,/form_buttons|#form_button_texture|#stone_selector_total_items/);
  assert.doesNotMatch(JSON.stringify(jsonAt(rp,'ui/server_form.json')),/eb_cut|EB:W/);
  assert.doesNotMatch(readFileSync(new URL('scripts/systems/crafting/wood_cutter.js',bp),'utf8'),/ActionFormData|server-ui/);
});

async function cutting(){
  const f=await load('systems/crafting/wood_cutter.js');
  const block=f.put('enormousbedrock:wood_cutter');
  const slots=Array(20).fill(undefined);
  const box={size:20,getItem:i=>slots[i]?.clone(),setItem:(i,item)=>slots[i]=item?.clone(),
    swapItems(i,j,to){assert.equal(to,this);[slots[i],slots[j]]=[slots[j],slots[i]];},
    transferItem(){assert.fail("transferItem não sincroniza a mochila no cliente 26.71");},
    get emptySlotsCount(){return slots.filter(x=>!x).length;}};
  block.getComponent=()=>({container:box});
  const cursor=f.components.cursor_inventory={clear(){this.item=undefined;}};
  f.components.inventory.container.addItem=item=>{
    const i=Array.from({length:36},(_,i)=>i).find(i=>!f.items[i]);
    if(i===undefined)return item;
    f.items[i]=item;
  };
  f.emit('blockContainerOpened',{block,openSource:{entity:f.player}});
  const step=()=>f.timers[0][0]();
  const close=()=>{
    f.emit('blockContainerClosed',{block,closeSource:{entity:f.player}});
    const [finish,delay]=f.queue.shift();
    assert.equal(delay,3);
    finish();
  };
  const choose=name=>{
    const i=slots.findIndex(s=>s?.typeId==='enormousbedrock:cut_'+name);
    assert.ok(i>=2,name);
    cursor.item=slots[i];slots[i]=undefined;step();
    assert.equal(cursor.item,undefined);
  };
  return {...f,block,slots,step,close,choose};
}

test('os 20 espaços conservam madeira e a saída rejeita depósitos',async()=>{
  for(let i=0;i<20;i++){
    const f=await cutting();
    f.slots[i]=new f.ItemStack('minecraft:oak_log',17);
    f.slots[i].nameTag='Pilha '+i;
    f.step();
    if(i===1){
      assert.equal(f.items[0].amount,17);
      assert.equal(f.slots[0],undefined);
      f.close();
      continue;
    }
    assert.equal(f.slots[0]?.amount,17);
    assert.equal(f.slots[1],undefined);
    assert.ok(f.slots[2]?.typeId.startsWith('enormousbedrock:cut_'));
    f.close();
    assert.equal(f.items.length,1);
    assert.equal(f.items[0].nameTag,'Pilha '+i);
    assert.equal(f.items[0].amount,17);
    assert.equal(f.drops.length,0);
    assert.ok(f.slots.every(x=>!x));
  }
});

test('entrada recusa ferro e devolve sem esperar pelo fechamento',async()=>{
  const f=await cutting();
  f.slots[0]=new f.ItemStack('minecraft:iron_ingot',7);
  f.step();
  assert.equal(f.items[0].amount,7);
  assert.ok(f.slots.every(x=>!x));
  f.close();
  assert.equal(f.items.length,1);
});

test('troca por ícone e retorno recusado deixam a madeira recuperável',async()=>{
  const f=await cutting();
  f.slots[0]=new f.ItemStack('minecraft:cherry_log',3);
  f.step();
  f.components.cursor_inventory.item=f.slots[2];
  f.slots[2]=new f.ItemStack('minecraft:oak_log',33);
  const bag=f.components.inventory.container;
  const accept=bag.addItem;
  bag.addItem=()=>{throw new Error('recusado');};
  assert.throws(f.step,/recusado/);
  assert.equal(f.slots[2].amount,33);
  bag.addItem=accept;
  f.step();
  assert.equal(f.slots[1],undefined);
  assert.equal(f.items[0].amount,33);
  assert.equal(f.slots[0].amount,3);
  f.close();
  assert.equal(f.items.length,2);
});

test('retirada parcial de tábuas não recircula o produto na entrada',async()=>{
  const f=await cutting();
  f.slots[0]=new f.ItemStack('minecraft:oak_log');
  f.step();f.choose('oak_planks');
  f.slots[1].amount=2;
  f.step();f.step();
  assert.equal(f.slots[0],undefined);
  assert.equal(f.slots[1].amount,2);
  f.close();
  assert.equal(f.items[0].typeId,'minecraft:oak_planks');
  assert.equal(f.items[0].amount,2);
});

test('cortar, trocar seleção e cancelar conserva a pilha e os metadados',async()=>{
  const f=await cutting();
  f.slots[0]=new f.ItemStack('minecraft:oak_log',3);
  f.slots[0].nameTag='Amostra';
  f.step();
  f.choose('oak_planks');
  assert.equal(f.slots[1].amount,4);
  f.choose('oak_planks');
  assert.equal(f.slots[1],undefined);
  assert.equal(f.slots[0].amount,3);
  f.choose('oak_planks');
  f.choose('oak_slab');
  assert.equal(f.slots[1].amount,8);
  assert.equal(f.slots[0].amount,2);
  f.slots[1]=undefined;f.step();
  assert.equal(f.slots[1].amount,8);
  f.close();
  assert.equal(f.items[0].nameTag,'Amostra');
  assert.equal(f.items[0].amount,2);
  assert.equal(f.items.length,1);
  assert.ok(f.slots.every(v=>!v));
  assert.equal(f.forms.length,0);
});

test('última tora, retirada parcial, troca de espécie e inventário cheio',async()=>{
  const f=await cutting();
  f.slots[0]=new f.ItemStack('minecraft:birch_log');
  f.step();f.choose('birch_door');
  f.slots[1].amount=1;
  f.step();
  f.items.push(...Array(36).fill(new f.ItemStack('minecraft:stone',64)));
  f.close();
  assert.deepEqual(f.drops.map(x=>x.typeId),['minecraft:birch_door']);
  const b=await cutting();
  b.slots[0]=new b.ItemStack('minecraft:oak_log');
  b.step();b.choose('oak_chest_boat');
  b.slots[1].isStackableWith=()=>false;
  b.step();
  b.slots[0]=new b.ItemStack('minecraft:bamboo_block');
  b.step();
  assert.equal(b.items[0].typeId,'minecraft:oak_log');
  assert.equal(b.slots[1],undefined);
  b.choose('bamboo_raft');
  b.close();
  assert.equal(b.items[1].typeId,'minecraft:bamboo_block');
});

test('tábuas exigem quantidade suficiente e Shift seleciona sem guardar o ícone',async()=>{
  const f=await cutting();
  f.slots[0]=new f.ItemStack('minecraft:cherry_planks',3);
  f.step();
  assert.ok(!f.slots.some(x=>x?.typeId.endsWith('_boat')));
  f.slots[0].amount=4;f.step();
  const i=f.slots.findIndex(x=>x?.typeId.endsWith('_cherry_boat'));
  assert.ok(i>=2);
  f.items[3]=f.slots[i];f.slots[i]=undefined;
  f.emit('playerInventoryItemChange',{player:f.player,slot:3,itemStack:f.items[3]});
  f.step();
  assert.equal(f.items[3],undefined);
  assert.equal(f.slots[1].typeId,'minecraft:cherry_boat');
  assert.equal(f.slots[0],undefined);
  f.slots[1]=undefined;f.close();
  assert.ok(!f.items.some(Boolean));
});

test('um segundo jogador não pode retirar a reserva do primeiro',async()=>{
  const f=await cutting();
  const e={block:f.block,player:{...f.player,id:'second'},isFirstEvent:true};
  f.emit('before.playerInteractWithBlock',e);
  assert.equal(e.cancel,true);
  f.slots[0]=new f.ItemStack('minecraft:warped_hyphae');
  f.step();f.choose('warped_shelf');
  f.close();
  assert.equal(f.items[0].typeId,'minecraft:warped_hyphae');
  const next={...e,cancel:false};
  f.emit('before.playerInteractWithBlock',next);
  assert.equal(next.cancel,false);
});

test('funis de cobre não injetam nem extraem itens do Cortador',async()=>{
  const f=await load('lib/copper_storage.js');
  const block=f.put('enormousbedrock:wood_cutter');
  block.getComponent=()=>assert.fail('acesso indevido ao contêiner da estação');
  f.api.pull(f.dim,0,65,0,{});
  f.api.pushUp(f.dim,0,63,0,{});
});

test('um item estranho no painel de cortes volta intacto e o cursor comum permanece livre',async()=>{
  const f=await cutting();
  const item=new f.ItemStack('other:tool');
  item.nameTag='Ferramenta';
  f.components.cursor_inventory.item=item;
  f.slots[5]=item;
  f.step();
  assert.equal(f.items[0].nameTag,'Ferramenta');
  assert.equal(f.slots[5],undefined);
  assert.equal(f.components.cursor_inventory.item,item);
  f.close();
  assert.equal(f.components.cursor_inventory.item,item);
});

const goldId='enormousbedrock:gold_hopper';
async function goldLine(face='up',dx=0,dy=1,dz=0){
  const f=await load('systems/world/gold_hopper.js');
  let tick;
  f.emit('system.startup',{blockComponentRegistry:{registerCustomComponent(id,h){
    assert.equal(id,'enormousbedrock:gold_flow');tick=h.onTick;
  }}});
  function chest(id,n,x,y,z){
    const block=f.put(id,x,64+y,z);
    const slots=Array(n);
    const container={size:n,getItem:i=>slots[i],setItem:(i,v)=>slots[i]=v,
      moveItem(i,j,to){assert.ok(!to.getItem(j));to.setItem(j,slots[i]);slots[i]=undefined;},
      transferItem(i,to){
        const item=slots[i];
        for(let j=0;j<to.size;j++){
          const old=to.getItem(j);
          if(!old)return this.moveItem(i,j,to);
          if(!old.isStackableWith(item))continue;
          const count=Math.min(old.maxAmount-old.amount,item.amount);
          old.amount+=count;
          if(item.amount===count){slots[i]=undefined;return;}
          item.amount-=count;
        }
        return item;
      }};
    block.getComponent=k=>k==='minecraft:inventory'?{container}:undefined;
    block.permutation.getState=()=>face;
    return {block,slots};
  }
  const hopper=chest(goldId,2,0,0,0),src=chest('minecraft:chest',4,dx,dy,dz),dst=chest('minecraft:barrel',2,-dx,-dy,-dz);
  f.dim.getEntities=()=>assert.fail('não buscar itens no chão');
  return {f,hopper,src,dst,tick:()=>tick({block:hopper.block}),iron:(n=1)=>new f.ItemStack('minecraft:iron_ingot',n)};
}

test('ouro gira o corpo inteiro e conduz 64 itens da boca ao bico nas seis faces',async()=>{
  const def=jsonAt(bp,'blocks/gold_hopper.json')['minecraft:block'];
  const c=def.components;
  assert.equal(c['minecraft:block_entity'].container.slot_count,2);
  assert.equal(c['minecraft:geometry'],'geometry.eb_gold_hopper');
  assert.deepEqual(c['minecraft:collision_box'],jsonAt(bp,'blocks/copper_hopper.json')['minecraft:block'].components['minecraft:collision_box']);
  for(const [face,x,y,z] of [['up',0,1,0],['down',0,-1,0],['east',1,0,0],['west',-1,0,0],['north',0,0,-1],['south',0,0,1]]){
    const perm=def.permutations.find(p=>p.condition.endsWith("'"+face+"'"));
    const [rx,ry,rz]=(perm?.components['minecraft:transformation'].rotation??[0,0,0]).map(a=>a*Math.PI/180);
    assert.equal(ry,0);
    assert.deepEqual([-Math.sin(rz),Math.cos(rx)*Math.cos(rz),Math.sin(rx)].map(v=>Math.round(v)||0),[-x||0,-y||0,-z||0]);
    const {f,hopper,src,dst,tick,iron}=await goldLine(face,x,y,z);
    src.slots[0]=new f.ItemStack('minecraft:dirt',32);
    const stack=src.slots[2]=iron(64);stack.nameTag='A';
    tick();assert.equal(src.slots[2],stack);
    const sample=hopper.slots[0]=iron();
    tick();assert.equal(dst.slots[0],stack);assert.equal(stack.amount,64);
    assert.equal(src.slots[2],undefined);assert.equal(src.slots[0].amount,32);
    assert.equal(hopper.slots[0],sample);assert.equal(hopper.slots[1],undefined);
  }
});

test('ouro conserva a sobra, pausa sem amostra ou com outro filtro e ignora itens soltos',async()=>{
  const {f,hopper,src,dst,tick,iron}=await goldLine();
  src.block.getComponent=()=>undefined;
  hopper.slots[0]=iron();tick();
  hopper.slots[1]=iron(64);dst.slots[0]=iron(61);dst.slots[1]=iron(64);
  tick();assert.equal(hopper.slots[1].amount,61);
  tick();assert.equal(hopper.slots[1].amount,61);
  dst.slots[1]=undefined;
  hopper.slots[0]=undefined;tick();
  hopper.slots[0]=new f.ItemStack('minecraft:dirt');tick();
  assert.equal(dst.slots[1],undefined);
  hopper.slots[0]=iron();tick();assert.equal(dst.slots[1].amount,61);
});

test('ouro em série respeita sentido e os dois filtros, sem roubar amostras',async()=>{
  const {hopper,src,dst,tick,iron}=await goldLine();
  src.block.typeId=dst.block.typeId=goldId;
  src.slots[0]=iron();hopper.slots[0]=iron();tick();
  assert.equal(src.slots[0].amount,1);assert.equal(hopper.slots[1],undefined);
  hopper.slots[1]=iron(64);tick();assert.equal(dst.slots[0],undefined);
  dst.slots[0]=iron();dst.block.permutation.getState=()=>'west';tick();
  assert.equal(dst.slots[1],undefined);
  dst.block.permutation.getState=()=>'up';tick();
  assert.equal(dst.slots[0].amount,1);assert.equal(dst.slots[1].amount,64);
});

test('ouro preserva a chama, a entrada da fornalha e os seletores do cortador',async()=>{
  const {hopper,src,dst,tick,iron}=await goldLine();
  hopper.slots[0]=iron();src.block.typeId='enormousbedrock:devils_furnace';
  src.slots[0]=iron();src.slots[3]=iron();tick();
  assert.equal(dst.slots[0],undefined);
  dst.block.typeId='enormousbedrock:wood_cutter';
  src.slots[1]=iron(32);tick();assert.equal(hopper.slots[1].amount,32);
  assert.equal(dst.slots[0],undefined);
  dst.block.typeId='enormousbedrock:devils_furnace';tick();
  assert.equal(dst.slots[0].amount,32);assert.equal(dst.slots[1],undefined);
});

test('funil de cobre não preenche nem extrai o filtro de ouro',async()=>{
  const f=await farm('enormousbedrock:waxed_copper_hopper');
  f.source.typeId=f.target.typeId=goldId;
  f.input[0]=new f.ItemStack('minecraft:iron_ingot');
  f.tick();assert.equal(f.input[0].amount,1);
  f.slots[0]=new f.ItemStack('minecraft:stone',8);
  f.tick();assert.equal(f.slots[0].amount,8);assert.equal(f.output[0],undefined);
});

test('ouro separa os dois controles e reserva outra textura para o interior',()=>{
  const route=jsonAt(rp,'ui/data_driven_container_screen.json');
  assert.equal(route.desktop_panel.$eb_is_gold,'($container_size = 2)');
  assert.equal(route.pocket_panel.variables[2].requires,route.desktop_panel.$eb_is_gold);
  const ui=jsonAt(rp,'ui/eb_gold_hopper.json');
  const [a,b]=ui.transport.controls.map(c=>Object.values(c)[0]);
  assert.ok(b.offset[0]-a.offset[0]>=54);
  assert.deepEqual([a,b].map(s=>s.controls[0]['item@common.container_item'].collection_index),[0,1]);
  const cubes=jsonAt(rp,'models/blocks/gold_hopper.geo.json')['minecraft:geometry'][0].bones[0].cubes;
  for(const [i,side] of ['south','north','east','west','down'].entries())
    assert.equal(cubes[i].uv[side].material_instance,'mouth');
});

async function smithy(){
  const f=await load('systems/crafting/forge.js');
  const block=f.put('enormousbedrock:forge');
  const water=f.put('minecraft:cauldron',0,64,-1);
  const anvil=f.put('minecraft:anvil',1);
  water.states={fill_level:6,cauldron_liquid:'water'};
  water.permutation.getState=k=>water.states[k];
  block.lit=true;
  block.permutation.getState=()=>block.lit;
  block.permutation.withState=(k,v)=>({k,v});
  block.setPermutation=({v})=>block.lit=v;
  f.dim.playSound=()=>{};
  f.items[0]=new f.ItemStack('minecraft:iron_sword');
  f.items[1]=new f.ItemStack('minecraft:iron_ingot',6);
  f.items[4]=new f.ItemStack('enormousbedrock:oil',8);
  f.player.selectedSlotIndex=0;
  let tick;
  f.emit('system.startup',{blockComponentRegistry:{registerCustomComponent(id,h){tick=()=>h.onTick({block});}}});
  async function use(...answers){
    f.player.answers=answers.map(selection=>({selection}));
    const event={block,player:f.player,itemStack:f.items[f.player.selectedSlotIndex],isFirstEvent:true};
    f.emit('before.playerInteractWithBlock',event);assert.ok(event.cancel);await f.flush();
  }
  return {...f,block,water,anvil,tick,use};
}

test('forja grava cinco níveis com receitas distintas preservando nome, runas, água e fogo',async()=>{
  const f=await smithy();
  f.items[0].nameTag='Aço';f.items[0].setLore(['Runa']);
  for(const id of ['minecraft:iron_block','minecraft:resin_clump','minecraft:raw_iron_block',
      'enormousbedrock:ancient_grudge_potion','minecraft:crying_obsidian','minecraft:amethyst_block'])
    f.items.push(new f.ItemStack(id,id.endsWith('iron_block')||id.endsWith('potion') ? 2 : 1));
  await f.use(2,2,2,2,2,2,7);
  assert.equal(f.items[0].getDynamicProperty('enormousbedrock:temper'),5);
  assert.equal(f.items[1].amount,2);
  assert.equal(f.items[4],undefined);
  assert.equal(f.items[0].nameTag,'Aço');
  assert.equal(f.items[0].lore.length,5);
  assert.equal(f.items[0].typeId,'minecraft:iron_sword');
  assert.equal(f.items[0].lore[0],'Runa');
  assert.equal(f.items[0].lore[1].translate,'eb.forge.rank5');
  assert.equal(f.block.lit,true);assert.equal(f.water.states.fill_level,6);
  assert.equal(f.screens[0].heading,'§0EB:F');
  assert.equal(f.screens[0].buttons.length,8);
});

test('forja exige as faces adjacentes, água cheia, lava e bigorna válida ao confirmar',async()=>{
  const f=await smithy();
  f.anvil.typeId='minecraft:damaged_anvil';await f.use(2);
  f.anvil.typeId='minecraft:air';f.put('minecraft:anvil',1,64,1);await f.use(2);
  f.anvil.typeId='minecraft:chipped_anvil';
  f.water.states.fill_level=5;await f.use(2);
  f.water.states.fill_level=6;f.water.states.cauldron_liquid='lava';await f.use(2);
  f.water.states.cauldron_liquid='water';f.block.lit=false;await f.use(2);
  assert.equal(f.items[1].amount,6);
  f.block.lit=true;await f.use(2,7);
  assert.equal(f.items[1].amount,5);
  f.player.answers=[];
  const original=f.ActionFormData.prototype.show;
  f.ActionFormData.prototype.show=function(){f.water.states.fill_level=1;return original.call(this);};
  await f.use(2,7);assert.equal(f.items[1].amount,5);
});

test('forja troca baldes e só queima pés no interior aceso',async()=>{
  const f=await smithy();
  const hits=[];
  const mob={isValid:true,typeId:'minecraft:pig',location:{x:.5,y:64.69,z:.5},
    getComponent:()=>true,applyDamage:(n,c)=>hits.push([n,c.cause]),setOnFire:n=>hits.push(n)};
  f.dim.getEntities=()=>[mob];
  f.items[0]=new f.ItemStack('minecraft:water_bucket');await f.use();
  assert.equal(f.items[0].typeId,'minecraft:bucket');f.tick();assert.equal(hits.length,0);
  f.items[0]=new f.ItemStack('minecraft:lava_bucket');await f.use();
  assert.equal(f.items[0].typeId,'minecraft:bucket');
  mob.location.y=65;f.tick();mob.location.y=64.69;mob.location.x=.05;f.tick();
  assert.equal(hits.length,0);mob.location.x=.5;f.tick();assert.deepEqual(hits,[[4,'lava'],8]);
});

test('forja navega pela mochila e cobra só o material da peça selecionada',async()=>{
  const f=await smithy();
  f.items[2]=new f.ItemStack('minecraft:diamond_chestplate');
  await f.use(1,2);assert.equal(f.items[1].amount,6);
  f.items[3]=new f.ItemStack('minecraft:diamond');await f.use(1,2,7);
  assert.equal(f.items[3],undefined);assert.equal(f.items[2].getDynamicProperty('enormousbedrock:temper'),1);
  assert.equal(f.items[0].getDynamicProperty('enormousbedrock:temper'),undefined);
});

test('forja não fecha por falta de material ou de alternativa e não cobra parcialmente',async()=>{
  const f=await smithy();
  f.items[4].amount=1;
  await f.use(0,1,2,7);
  assert.equal(f.screens.length,4);
  assert.equal(f.screens[0].icons[3],'textures/items/iron_sword');
  assert.equal(f.items[1].amount,6);
  f.items[5]=new f.ItemStack('enormousbedrock:oil');
  await f.use(2,7);
  assert.equal(f.items[4],undefined);assert.equal(f.items[5],undefined);
  f.items[0]=undefined;
  await f.use(0,1,2,7);
  assert.equal(f.screens.length,10);
});

test('receitas de têmpera separam materiais, poções e equipamentos proibidos',async()=>{
  const f=await load('lib/temper.js');
  const {material,recipe,plan}=f.api;
  for(const id of ['wooden_sword','stone_pickaxe','leather_helmet','bow','crossbow','fishing_rod',
      'shears','flint_and_steel','wolf_armor','elytra','leather_horse_armor','brush','turtle_helmet'])
    assert.equal(material(new f.ItemStack('minecraft:'+id)),undefined);
  const cost=(m,r)=>recipe(m,r-1).map(e=>e.amount+' '+e.id).join(',');
  for(const m of ['gold','iron','copper']){
    assert.equal(cost(m,3),'1 '+m+'_block,3 oil,1 resin_clump');
    assert.equal(cost(m,4),'1 '+m+'_block,1 raw_'+m+'_block,1 ancient_grudge_potion');
    assert.equal(cost(m,5),'1 amethyst_block,1 crying_obsidian,1 ancient_grudge_potion');
  }
  assert.equal(cost('diamond',4),'1 diamond_block,3 amethyst_block');
  assert.equal(cost('diamond',5),'1 blue_ice,1 ancient_grudge_lingering');
  assert.equal(cost('netherite',4),'1 netherite_block,1 dragon_breath');
  assert.equal(cost('netherite',5),'1 nether_star,1 golem_core,1 soul_ashes');
  for(const m of ['shield','trident','mace']){
    assert.equal(cost(m,1),'2 raw_iron,3 oil');
    assert.equal(cost(m,2),'3 gold_ingot,3 oil');
    assert.equal(cost(m,3),'1 potion,1 obsidian');
    assert.equal(cost(m,4),'1 ancient_grudge_potion');
  }
  assert.equal(cost('trident',5),'1 nether_star');
  assert.equal(cost('mace',5),'1 heavy_core,1 soul_sand');
  const potion=new f.ItemStack('minecraft:potion');
  const entries=[{slot:1,item:potion},{slot:2,item:new f.ItemStack('minecraft:obsidian')}];
  for(const id of ['minecraft:water','minecraft:strength','minecraft:strong_strength','minecraft:long_strength']){
    potion.parts={'minecraft:potion':{potionEffectType:{id}}};
    assert.equal(plan(entries,recipe('shield',2)).complete,id!=='minecraft:water');
  }
});

test('definições antigas continuam disponíveis para migração',()=>{
  const atlas=jsonAt(rp,'textures/item_texture.json').texture_data;
  for(const mat of ['iron','diamond','golden','copper','netherite']){
    for(const kind of ['pickaxe','shovel','axe','hoe','sword']){
      let speed=0;
      for(const n of [2,4,5]){
        const c=jsonAt(bp,'items/tempered/tempered_'+n+'_'+mat+'_'+kind+'.json')['minecraft:item'].components;
        assert.ok(atlas[c['minecraft:icon']]);
        const rules=c['minecraft:digger'].destroy_speeds;
        const rule=rules.find(r=>r.block.tags);
        assert.ok(rule.block.tags.includes('is_'+kind+'_item_destructible'));
        assert.ok(rule.speed>speed);speed=rule.speed;
        if(kind==='pickaxe' && n===5)assert.ok(rules.find(r=>r.block==='minecraft:stone').speed>=45);
        assert.equal(c['minecraft:durability'].max_durability,Math.round({iron:250,diamond:1561,copper:190,golden:32,netherite:2031}[mat]*1.5));
      }
    }
  }
});

test('têmpera aplica dano, repulsão e defesa física inclusive em cavalos',async()=>{
  const f=await load('systems/tempering.js');
  const equip=(id,n)=>{const item=new f.ItemStack('minecraft:'+id);item.setDynamicProperty('enormousbedrock:temper',n);return item;};
  const impulses=[],pushes=[];
  const target={typeId:'minecraft:horse',isValid:true,location:{x:1,y:64,z:0},getVelocity:()=>({x:0,y:0,z:0}),
    getComponent:()=>undefined,applyImpulse:v=>impulses.push(v),applyKnockback:v=>pushes.push(v)};
  function hit(cause){
    const event={damage:10,hurtEntity:target,damageSource:{damagingEntity:f.player,cause}};
    f.emit('before.entityHurt',event);return event.damage;
  }
  for(const [rank,n] of [[1,1],[2,1],[3,3],[4,3],[5,5]]){
    f.gear.Mainhand=equip('iron_sword',rank);
    assert.equal(hit('entityAttack'),10+n);await f.flush();
  }
  assert.equal(pushes.length,3);assert.ok(pushes[2].x>pushes[1].x);
  target.getComponent=()=>({container:{size:2,getItem:i=>i===1?equip('diamond_horse_armor',5):undefined}});
  assert.equal(hit('projectile'),hit('entityExplosion'));
  assert.ok(hit('projectile')<8.4);
  assert.equal(hit('lava'),10);
});

test('desgaste extra de equipamento nativo não repara danos anteriores',async()=>{
  const f=await load('systems/tempering.js');
  const item=f.gear.Chest=new f.ItemStack('minecraft:iron_chestplate');
  item.setDynamicProperty('enormousbedrock:temper',5);
  item.setDynamicProperty('enormousbedrock:temper_id','id');
  const wear={damage:10};item.parts={'minecraft:durability':wear};
  const tick=f.timers.find(([,n])=>n===1)[0];tick();tick();assert.equal(wear.damage,10);
  wear.damage+=4;tick();assert.equal(wear.damage,12);
});


test('têmpera II mantém o item e descreve somente os bônus atuais',async()=>{
  const f=await smithy();
  f.items[0].parts={'minecraft:enchantable':{level:3}};
  await f.use(2,2,7);
  const sword=f.items[0];
  assert.equal(sword.typeId,'minecraft:iron_sword');
  assert.equal(sword.parts['minecraft:enchantable'].level,3);
  assert.deepEqual(Array.from(sword.lore,l=>l.translate),['eb.forge.rank2','eb.forge.bonus.damage1','eb.forge.bonus.wear50']);
});

test('Forja restaura uma réplica V mesmo sem nova têmpera',async()=>{
  const f=await smithy();
  const old=f.items[0]=new f.ItemStack('enormousbedrock:tempered_5_iron_sword');
  old.setDynamicProperty('enormousbedrock:temper',5);
  old.nameTag='Aço';old.setLore(['Runa',{translate:'eb.forge.rank5'}]);
  const proto=f.ItemStack.prototype,component=proto.getComponent;
  const wear={damage:0,maxDurability:250},enchants=[];
  proto.getComponent=function(id){
    if(id==='minecraft:durability') return this===old ? {damage:150,maxDurability:375} : wear;
    if(id==='minecraft:enchantable') return this===old ? {getEnchantments:()=>['sharpness']} : {addEnchantments:list=>enchants.push(...list)};
    return component.call(this,id);
  };
  try {await f.use(7);} finally {proto.getComponent=component;}
  assert.equal(f.items[0].typeId,'minecraft:iron_sword');
  assert.equal(f.items[0].nameTag,'Aço');
  assert.equal(f.items[0].lore[0],'Runa');
  assert.equal(f.items[0].getDynamicProperty('enormousbedrock:temper'),5);
  assert.equal(wear.damage,100);assert.deepEqual(enchants,['sharpness']);
});

test('têmpera II soma ao golpe já encantado e só conta desgaste efetivo',async()=>{
  const f=await load('systems/tempering.js');
  const item=f.gear.Mainhand=new f.ItemStack('minecraft:iron_sword');
  item.setDynamicProperty('enormousbedrock:temper',2);
  item.setDynamicProperty('enormousbedrock:temper_id','sword');
  for(const damage of [6,7,12]){
    const event={damage,hurtEntity:{getComponent(){}},damageSource:{damagingEntity:f.player,cause:'entityAttack'}};
    f.emit('before.entityHurt',event);assert.equal(event.damage,damage+1);
  }
  const wear={damage:0};item.parts={'minecraft:durability':wear};
  const tick=f.timers.find(([,n])=>n===1)[0];tick();
  for(let i=1;i<=375;i++){
    tick();tick();wear.damage++;
    if(i<375) assert.ok(wear.damage<250);
    tick();
  }
  assert.equal(wear.damage,250);
});

test('reduções da têmpera multiplicam o dano recebido sem substituir outras reduções',async()=>{
  const f=await load('systems/tempering.js');
  const chest=new f.ItemStack('minecraft:iron_chestplate');
  chest.setDynamicProperty('enormousbedrock:temper',4);
  const target={location:{x:0,z:0},getVelocity:()=>({x:0,z:0}),
    getComponent:()=>({getEquipment:slot=>slot==='Chest'?chest:undefined})};
  for(const damage of [10,6]) for(const cause of ['projectile','entityExplosion','entityAttack']){
    const event={damage,hurtEntity:target,damageSource:{cause}};
    f.emit('before.entityHurt',event);
    assert.equal(event.damage,damage*.84*(cause==='entityAttack'?1:.92));
  }
});


// Britadeira
test('britadeira usa dois pistões alternativos, classe própria e empunhadura animada',async()=>{
  const id='enormousbedrock:jackhammer';
  const c=jsonAt(bp,'items/jackhammer.json')['minecraft:item'].components;
  assert.equal(c['minecraft:damage'],9);
  assert.equal(c['minecraft:durability'].max_durability,4096);
  assert.deepEqual(c['minecraft:digger'].destroy_speeds,[{block:{tags:'1.0'},speed:6}]);
  assert.equal(c['minecraft:enchantable'].slot,'pickaxe');
  assert.equal(c['minecraft:digger'].use_efficiency,true);
  const repair=c['minecraft:repairable'].repair_items[0];
  assert.equal(repair.repair_amount,1024);
  for(const [suffix,piston] of [['','piston'],['_sticky','sticky_piston']]){
    const rec=jsonAt(bp,'recipes/jackhammer'+suffix+'.json')['minecraft:recipe_shaped'];
    assert.deepEqual(rec.pattern,['XXX','ABC','XXX']);
    assert.equal(rec.key.A.item,'enormousbedrock:redstone_engine');
    assert.equal(rec.key.B.item,'minecraft:'+piston);
    assert.equal(rec.key.C.item,'minecraft:iron_block');
    assert.equal(rec.key.X.item,'minecraft:copper_ingot');
    assert.ok(repair.items.includes(rec.key.B.item));
    assert.equal(rec.result.item,id);
  }
  const f=await load('lib/rune_rules.js');
  assert.equal(f.api.gearType(new f.ItemStack(id)),'jackhammer');
  const desc=jsonAt(rp,'attachables/jackhammer.json')['minecraft:attachable'].description;
  assert.equal(desc.identifier,id);
  const model=jsonAt(rp,'models/entity/jackhammer.geo.json')['minecraft:geometry'][0];
  assert.equal(model.description.identifier,desc.geometry.default);
  assert.equal(model.description.texture_width,128);
  assert.equal(model.description.texture_height,128);
  const names=new Set(model.bones.map(b=>b.name));
  const clips=jsonAt(rp,'animations/jackhammer.animation.json').animations;
  for(const clip of Object.values(clips)) for(const bone of Object.keys(clip.bones)) assert.ok(names.has(bone));
  assert.ok(clips[desc.animations.drill].bones.piston);
  const handle=model.bones.find(b=>b.name==='tool').cubes[0];
  const grip=model.bones.find(b=>b.name==='grip');
  assert.deepEqual(handle.origin.map((v,i)=>v+handle.size[i]/2),grip.pivot);
  assert.ok(Math.abs(handle.size[0]-19.2*.6048)<.00001);
  for(const angle of [desc.animations.first,desc.animations.third]) assert.ok(clips[angle].bones.grip.rotation[0]<0);
});

async function jackhammerFixture(){
  const f=await load('systems/jackhammer.js');
  const tool=f.gear.Mainhand=new f.ItemStack('enormousbedrock:jackhammer');
  const wear={damage:0,maxDurability:4096};
  tool.parts={'minecraft:durability':wear};
  const mined=[];
  f.world.getLootTableManager=()=>({generateLootFromBlock(block,held){
    assert.equal(held,tool);mined.push(block.location);
    return [new f.ItemStack(block.typeId)];
  }});
  f.player.startItemCooldown=(key,n)=>f.cooldown=[key,n];
  function click(block,blockFace='Up',options={}){
    const e={player:f.player,block,itemStack:tool,isFirstEvent:true,blockFace,...options};
    f.emit('before.playerInteractWithBlock',e);return e;
  }
  return Object.assign(f,{tool,wear,mined,click});
}

test('britadeira abre o cubo centrado nas seis direções e cobra uma vez',async()=>{
  for(const face of ['Up','Down','North','South','East','West']){
    const f=await jackhammerFixture();
    for(let x=-1;x<=1;x++) for(let y=63;y<=65;y++) for(let z=-1;z<=1;z++) f.put('minecraft:stone',x,y,z);
    const outside=f.put('minecraft:stone',0,64,2);
    const sounds=[];
    f.dim.playSound=id=>sounds.push(id);
    const block=f.dim.getBlock({x:0,y:64,z:0});
    assert.equal(f.click(block,face).cancel,true);
    f.click(block,face,{isFirstEvent:false});
    await f.flush();
    await f.flush();
    assert.equal(f.drops.length,27);
    assert.equal(f.wear.damage,1);
    assert.deepEqual(f.cooldown,['eb_jackhammer',14]);
    assert.equal(new Set(f.mined.map(p=>JSON.stringify(p))).size,27);
    assert.equal(outside.typeId,'minecraft:stone');
    assert.deepEqual(sounds,['tile.piston.out','mob.irongolem.hit','tile.piston.in']);
  }
});

test('britadeira mantém fluidos, água de laje, rocha-mãe e blocos sem coleta válida',async()=>{
  const f=await jackhammerFixture();
  const blocks=['stone','water','flowing_lava','bedrock','stone_slab','end_portal_frame','lava','flowing_water','barrier']
    .map((id,i)=>f.put('minecraft:'+id,i%3-1,64,Math.floor(i/3)-1));
  blocks[4].isWaterlogged=true;
  const original=blocks.map(b=>b.typeId);
  f.world.getLootTableManager=()=>({generateLootFromBlock:(b,t)=>b===blocks[0]?undefined:[new f.ItemStack(b.typeId)]});
  f.click(blocks[4]);await f.flush();
  original[4]='minecraft:water';
  assert.deepEqual(blocks.map(b=>b.typeId),original);
  assert.equal(f.drops.length,1);
  assert.equal(f.drops[0].typeId,'minecraft:stone_slab');
});

test('britadeira deixa usar o baú e agachada delega a quebra do recipiente ao jogo',async()=>{
  const f=await jackhammerFixture(),chest=f.put('minecraft:chest');
  chest.getComponent=()=>({container:{size:27}});
  const commands=[];
  f.dim.runCommand=c=>{commands.push(c);return {successCount:1};};
  assert.ok(!f.click(chest).cancel);
  f.click(f.put('minecraft:stone',1));await f.flush();
  assert.deepEqual(commands.splice(0),['setblock 0 64 0 minecraft:air destroy']);
  f.player.isSneaking=true;f.click(chest);await f.flush();
  assert.deepEqual(commands,['setblock 0 64 0 minecraft:air destroy']);
  assert.equal(f.drops.length,1);
});

test('britadeira respeita a troca de slot, aventura, criativo e doTileDrops',async()=>{
  const f=await jackhammerFixture(),stone=f.put('minecraft:stone');
  f.click(stone);f.player.selectedSlotIndex++;await f.flush();
  f.player.getGameMode=()=>'Adventure';assert.ok(!f.click(stone).cancel);
  assert.equal(stone.typeId,'minecraft:stone');
  f.player.getGameMode=()=>'Creative';f.click(stone);await f.flush();
  assert.equal(stone.typeId,'minecraft:air');assert.equal(f.wear.damage,0);
  f.player.getGameMode=()=>'Survival';f.world.gameRules.doTileDrops=false;
  f.click(f.put('minecraft:stone'));await f.flush();
  assert.equal(f.drops.length,0);assert.equal(f.wear.damage,1);
});

test('britadeira repassa a ferramenta encantada ao saque e respeita Inquebrável e o último uso',async()=>{
  const f=await jackhammerFixture();
  f.tool.parts['minecraft:enchantable']={getEnchantment:id=>id==='unbreaking'?{level:3}:undefined};
  f.roll=.9;
  f.click(f.put('minecraft:diamond_ore'));await f.flush();
  assert.equal(f.mined.length,1);assert.equal(f.wear.damage,0);
  f.roll=.1;
  f.emit('playerBreakBlock',{player:f.player,itemStackBeforeBreak:f.tool,itemStackAfterBreak:f.tool});
  assert.equal(f.wear.damage,1);
  f.wear.damage=4095;f.click(f.put('minecraft:stone'));await f.flush();
  assert.equal(f.gear.Mainhand,undefined);
});


const soldier='ancient_copper_soldier';
test('Soldado de Cobre Ancião sem ovo, com nome, investida, cliente e spawn raro',()=>{
  const id='enormousbedrock:'+soldier;
  const mob=jsonAt(bp,'entities/'+soldier+'.json')['minecraft:entity'];
  const desc=jsonAt(rp,'entity/'+soldier+'.entity.json')['minecraft:client_entity'].description;
  const spawn=jsonAt(bp,'spawn_rules/'+soldier+'.json')['minecraft:spawn_rules'];
  for(const d of [mob.description,desc,spawn.description]) assert.equal(d.identifier,id);
  assert.ok(!desc.spawn_egg && !mob.description.is_spawnable && mob.description.is_summonable);
  assert.equal(mob.components['minecraft:boss'].name,'entity.'+id+'.name');
  assert.deepEqual(mob.component_groups.eb_hunt['minecraft:spell_effects'].add_effects.map(x=>x.effect),['strength','speed']);
  assert.equal(readFileSync(new URL('sounds/ancient_roar.ogg',rp)).subarray(0,4).toString(),'OggS');
  const c=mob.components;
  assert.ok(c['minecraft:boss'].hud_range>=28);
  assert.equal(c['minecraft:health'].max,1300);
  assert.ok(c['minecraft:movement'].value<.25);
  const loot=jsonAt(bp,c['minecraft:loot'].table);
  assert.deepEqual(loot.pools.map(p=>p.entries[0].name),['enormousbedrock:golem_core','minecraft:copper_block','minecraft:moss_block','minecraft:deepslate_bricks']);
  for(const p of loot.pools) assert.equal(p.rolls,1);
  const rule=spawn.conditions[0];
  assert.equal(rule['minecraft:density_limit'].surface,1);
  assert.equal(rule['minecraft:weight'].default,1);
  function accepts(tags,f=rule['minecraft:biome_filter']){
    if(f.all_of)return f.all_of.every(t=>accepts(tags,t));
    if(f.any_of)return f.any_of.some(t=>accepts(tags,t));
    return tags.includes(f.value)!==(f.operator==='!=');
  }
  assert.ok(accepts(['overworld','plains']));
  assert.ok(accepts(['overworld','taiga','mega']));
  for(const tags of [['overworld','taiga'],['overworld','plains','mutated'],['overworld','mega','taiga','mutated'],['overworld','forest']])assert.ok(!accepts(tags));
});

test('Soldado tem dois modelos compatíveis, clipes e impacto sincronizado',()=>{
  const d=jsonAt(rp,'entity/'+soldier+'.entity.json')['minecraft:client_entity'].description;
  const clips=jsonAt(rp,'animations/'+soldier+'.animation.json').animations;
  const controllers=jsonAt(rp,'animation_controllers/'+soldier+'.json').animation_controllers;
  const render=jsonAt(rp,'render_controllers/'+soldier+'.json').render_controllers;
  assert.ok(controllers[d.animations.movement] && render[d.render_controllers[0]]);
  for(const [suffix,geo] of [['',d.geometry.default],['.longe',d.geometry.far]]){
    const m=jsonAt(rp,'models/entity/'+soldier+suffix+'.geo.json')['minecraft:geometry'][0];
    assert.equal(m.description.identifier,geo);
    const names=new Set(m.bones.map(b=>b.name));
    for(const key of ['parado','andar','rugido','slam']){
      const clip=clips[d.animations[key]];
      for(const bone of Object.keys(clip.bones))assert.ok(names.has(bone),bone);
      for(const cue of Object.values(clip.sound_effects??{}))assert.ok(d.sound_effects[cue.effect]);
    }
  }
  const attack=jsonAt(bp,'entities/'+soldier+'.json')['minecraft:entity'].components['minecraft:behavior.delayed_attack'];
  const slam=clips[d.animations.slam];
  assert.equal(slam.animation_length,attack.attack_duration);
  assert.equal(slam.sound_effects[attack.attack_duration*attack.hit_delay_pct].effect,'impact');
});

async function cemetery(){
  const f=await load('../../tests/guardians.mjs');
  let t=100;
  f.time=value=>{t=value;};
  f.world.getAbsoluteTime=()=>t;
  f.world.getDimension=name=>name==='overworld'?f.dim:{getEntities:()=>[]};
  f.dim.getEntities=({type})=>f.entities.filter(e=>e.isValid && (type?e.typeId===type:f.api.guardian(e)));
  function spawn(typeId,location){
    const props=new Map(),items=Array(41).fill(undefined);
    const container={size:41,getItem:i=>items[i]?.clone(),setItem:(i,item)=>items[i]=item,
      get emptySlotsCount(){return items.filter(i=>!i).length;}};
    const e={id:'e'+f.entities.length,typeId,location,isValid:true,dimension:f.dim,items,
      getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v),
      setProperty:(k,v)=>props.set(k,v),getProperty:k=>props.get(k),getComponent:()=>({container}),remove(){this.isValid=false;},
      playAnimation(clip){this.clip=clip;},
      triggerEvent(key){this.triggered=key;},
      kill(){this.killed=true;this.isValid=false;return true;}};
    f.entities.push(e);f.emit('entitySpawn',{entity:e});return e;
  }
  f.dim.spawnEntity=spawn;
  f.ground=item=>{
    const e=spawn('minecraft:item',pos);
    e.getComponent=()=>({itemStack:item.clone()});return e;
  };
  f.die=async()=>{
    f.emit('before.entityHurt',{hurtEntity:f.player});
    for(const stack of [...f.items,f.gear.Head].filter(Boolean))f.ground(stack);
    f.items.length=0;delete f.gear.Head;
    f.emit('entityDie',{deadEntity:f.player});await f.flush();
    return f.entities.find(e=>e.isValid && f.api.guardian(e));
  };
  f.touch=async(target,player=f.player)=>{
    f.emit('before.playerInteractWithEntity',{player,target});await f.flush();
  };
  f.commands={};
  f.emit('system.startup',{customCommandRegistry:{registerCommand(def,fn){f.commands[def.name.split(':')[1]]={def,fn};}}});
  f.player.sendMessage=m=>f.messages.push(m);
  f.command=async name=>{f.commands[name].fn({sourceEntity:f.player});await f.flush();};
  return f;
}

test('lápide guarda apenas a morte, protege contra terceiros e devolve armadura, dados e núcleo',async()=>{
  const f=await cemetery();
  const loose=f.ground(new f.ItemStack('minecraft:diamond'));
  f.items[0]=new f.ItemStack(f.api.CORE);
  const gem=f.items[5]=new f.ItemStack('minecraft:diamond');
  gem.setDynamicProperty('enormousbedrock:test',73);
  f.gear.Head=new f.ItemStack('minecraft:iron_helmet');
  const e=await f.die();
  assert.equal(e.typeId,f.api.STONE);assert.ok(loose.isValid);
  assert.equal(e.items.filter(Boolean).length,3);
  const hit={hurtEntity:e};f.emit('before.entityHurt',hit);assert.equal(hit.cancel,true);
  await f.touch(e,{...f.player,id:'another'});
  assert.match(e.clip,/proteger/);assert.equal(f.items.length,0);
  assert.equal(f.api.graveCards(f.player).length,1);
  await f.command('rastrear');assert.ok(f.messages.length);
  await f.touch(e);
  assert.equal(f.items[0].typeId,f.api.CORE);
  assert.equal(f.items[5].getDynamicProperty('enormousbedrock:test'),73);
  assert.equal(f.gear.Head.typeId,'minecraft:iron_helmet');
  assert.equal(f.api.graveCards(f.player).length,0);
  assert.equal(e.getProperty(f.api.PHASE),2);
  await f.flush();assert.ok(e.isValid);assert.equal(e.getProperty(f.api.PHASE),3);
  await f.flush();assert.ok(!e.isValid && !e.killed);
});

test('Totem da Ganância tem prioridade, consome uma unidade e preserva a pilha e o equipamento',async()=>{
  const f=await cemetery();
  f.items[2]=new f.ItemStack(f.api.CORE,3);
  f.items[3]=new f.ItemStack('enormousbedrock:totem_of_greed');
  f.items[7]=new f.ItemStack('minecraft:iron_sword');
  f.items[7].nameTag='Aço';
  f.items[7].setDynamicProperty('enormousbedrock:temper',4);
  assert.equal(await f.die(),undefined);
  f.emit('playerSpawn',{player:f.player});await f.flush();
  assert.equal(f.items[2].amount,3);assert.equal(f.items[3],undefined);
  assert.equal(f.items[7].nameTag,'Aço');assert.equal(f.items[7].getDynamicProperty('enormousbedrock:temper'),4);
  assert.equal(f.entities.filter(e=>e.isValid).length,0);
});

test('evolução no carregamento após 24000 ticks consome um núcleo e permite matar o mausoléu',async()=>{
  const f=await cemetery();
  f.items[0]=new f.ItemStack(f.api.CORE,2);
  f.items[1]=new f.ItemStack('minecraft:emerald',4);
  const e=await f.die();
  e.nameTag='Jardim';f.time(24099);
  f.emit('entityLoad',{entity:e});await f.flush();assert.ok(e.isValid);
  f.time(24100);f.emit('entityLoad',{entity:e});await f.flush();
  const next=f.entities.at(-1);
  assert.equal(next.typeId,f.api.TOMB);assert.ok(!e.isValid);assert.equal(next.nameTag,'Jardim');
  assert.equal(next.items[0].amount,1);assert.equal(next.items[1].amount,4);
  const hit={hurtEntity:next,damageSource:{damagingEntity:f.player}};
  f.emit('before.entityHurt',hit);assert.ok(!hit.cancel);
  f.emit('entityHurt',hit);assert.equal(next.triggered,'enormousbedrock:flee');
  await f.touch(next);assert.equal(f.items[0].amount,1);assert.equal(f.items[1].amount,4);
  assert.ok(next.isValid);assert.ok(!next.getDynamicProperty(f.api.OWNER));
  f.time(29000);f.dim.getPlayers=()=>[];f.emit('entityLoad',{entity:next});await f.flush();
  assert.ok(next.isValid);
  next.nameTag='';f.emit('entityLoad',{entity:next});await f.flush();assert.ok(!next.isValid);
});

test('limpeza sem cheats respeita nomes e solta cada carga apenas uma vez',async()=>{
  const f=await cemetery();
  f.items[0]=new f.ItemStack(f.api.CORE);
  const e=await f.die();e.nameTag='Memória';
  const empty=f.dim.spawnEntity(f.api.STONE,pos);
  for(const k of ['lapides','lapides_sem_nome','mausoleus','rastrear'])assert.equal(f.commands[k].def.cheatsRequired,false);
  await f.command('lapides_sem_nome');assert.ok(e.isValid && !empty.isValid);
  await f.command('lapides');await f.command('lapides');
  assert.ok(!e.isValid);assert.equal(f.drops.length,1);assert.equal(f.drops[0].typeId,f.api.CORE);
});

test('Ovo Dourado recusa Soldado e guardiões ocupados',async()=>{
  const f=await golden();f.gear.Mainhand=new f.ItemStack(egg,2);
  for(const type of ['ancient_copper_soldier','mausoleum_golem','gravestone_golem']){
    const target={typeId:'enormousbedrock:'+type,isValid:true,dimension:f.dim,
      getDynamicProperty:()=>type===soldier?undefined:'owner',remove(){this.isValid=false;}};
    f.emit('before.playerInteractWithEntity',{target,itemStack:f.gear.Mainhand,player:f.player});
    await f.flush();assert.ok(target.isValid);assert.equal(f.gear.Mainhand.amount,2);
  }
});

test('mochila cheia deixa o excesso e o núcleo na lápide para nova coleta',async()=>{
  const f=await cemetery();
  f.items[0]=new f.ItemStack(f.api.CORE);
  f.items[1]=new f.ItemStack('minecraft:emerald',12);
  const e=await f.die();
  f.items[1]=new f.ItemStack('minecraft:stone');
  f.components.inventory.container.addItem=item=>item;
  await f.touch(e);
  assert.equal(e.items[0].typeId,f.api.CORE);assert.equal(e.items[1].amount,12);
  assert.equal(f.items[1].typeId,'minecraft:stone');
  delete f.items[1];await f.touch(e);
  assert.equal(f.items[1].amount,12);assert.equal(f.items[0].amount,1);
});

test('duas mortes mantêm registros separados e limpeza pendente solta itens no carregamento',async()=>{
  const f=await cemetery();
  f.items[0]=new f.ItemStack(f.api.CORE);
  const first=await f.die();
  f.time(200);
  f.items[1]=new f.ItemStack(f.api.CORE);
  const second=await f.die();
  assert.equal(f.api.graveCards(f.player).length,2);
  assert.equal(f.api.graveCards({id:'other'}).length,0);
  first.isValid=false;await f.command('lapides');
  assert.ok(!second.isValid);assert.equal(f.drops.length,1);
  f.time(300);first.isValid=true;f.emit('entityLoad',{entity:first});await f.flush();
  assert.ok(!first.isValid);assert.equal(f.drops.length,2);
  assert.equal(f.api.graveCards(f.player).length,0);
});

test('keepInventory não cria guardião e a carga do Mausoléu fica com drops nativos',async()=>{
  const f=await cemetery();
  f.world.gameRules.keepInventory=true;
  f.items[0]=new f.ItemStack(f.api.CORE);
  assert.equal(await f.die(),undefined);
  for(const mob of ['gravestone_golem','mausoleum_golem']){
    const e=jsonAt(bp,'entities/'+mob+'.json')['minecraft:entity'];
    assert.ok(e.description.is_spawnable);
    const c=e.components['minecraft:inventory'];
    assert.equal(c.private,false);assert.equal(c.can_be_siphoned_from,false);
    assert.equal(c.inventory_size,41);assert.ok(e.components['minecraft:persistent']);
    const clips=jsonAt(rp,'animations/'+mob+'.animation.json').animations;
    for(const suffix of ['', '.longe']){
      const bones=jsonAt(rp,'models/entity/'+mob+suffix+'.geo.json')['minecraft:geometry'][0].bones;
      for(const clip of Object.values(clips))
        for(const key of Object.keys(clip.bones))assert.ok(bones.some(b=>b.name===key),key);
    }
  }
});


test('trituradores aguardam a região da saída sem gastar nem perder o pulso',async()=>{
  for(const name of ['grinder','powerful_grinder']){
    const f=await grinder(name,'north');
    f.slots[0]=new f.ItemStack('minecraft:stone',2);
    f.dim.isChunkLoaded=p=>p.z>=0;
    f.pulse();
    assert.equal(f.states['enormousbedrock:grinding'],'idle');
    assert.equal(f.slots[0].amount,2);
    f.block.getRedstonePower=()=>15;
    f.dim.isChunkLoaded=()=>true;
    const spawn=f.dim.spawnItem;
    f.dim.spawnItem=()=>{throw Object.assign(new Error('not ticking'),{name:'LocationInUnloadedChunkError'});};
    f.tick();
    assert.equal(f.slots[0].amount,2);
    assert.equal(f.states['enormousbedrock:grinding'],'idle');
    f.dim.spawnItem=spawn;f.tick();f.tick();
    assert.equal(f.shots.length,1);
    assert.equal(f.slots[0].amount,1);
  }
});

test('Ovo Dourado avisa sobre o Soldado e captura os dois aldeões v2 logo depois',async()=>{
  const f=await golden();
  f.gear.Mainhand=new f.ItemStack(egg,3);
  const target=typeId=>({typeId,isValid:true,remove(){this.isValid=false;}});
  await interact(f,target('enormousbedrock:ancient_copper_soldier'));
  assert.equal(f.messages.at(-1),'Não é possível capturar esta criatura.');
  assert.equal(f.gear.Mainhand.amount,3);
  for(const kind of ['zombie_villager','villager']){
    await interact(f,target('minecraft:'+kind+'_v2'));
    assert.equal(f.items.at(-1).typeId,'minecraft:'+kind+'_spawn_egg');
  }
  assert.equal(f.gear.Mainhand.amount,1);
});

test('Mausoléu usa rosto desperto em vida e só revela objetos com carga',()=>{
  const render=jsonAt(rp,'render_controllers/mausoleum_golem.json').render_controllers['controller.render.eb_mausoleum_golem'];
  assert.equal(render.textures[0],'Array.skin[q.is_alive]');
  assert.deepEqual(render.part_visibility.map(v=>Object.keys(v)[0]),['item_sword','item_apple']);
  const mob=jsonAt(bp,'entities/mausoleum_golem.json')['minecraft:entity'];
  const group=mob.component_groups.eb_escape;
  assert.equal(group['minecraft:timer'].time,7);
  assert.ok(group['minecraft:behavior.avoid_mob_type'].entity_types[0].sprint_speed_multiplier>2);
});


function graveWater(f,fluid='water'){
  const water=f.put('minecraft:'+fluid);
  water.isLiquid=true;
  const shore=(x,y,z)=>{
    const floor=f.put('minecraft:stone',x,y-1,z);
    floor.isLiquidBlocking=()=>true;
    for(let i=0;i<2;i++)f.put('minecraft:air',x,y+i,z).isAir=true;
    return floor;
  };
  return {water,shore};
}

test('Lápide emerge e permanece protegida até a retirada, inclusive após recarregar',async()=>{
  const f=await cemetery();
  f.items[0]=new f.ItemStack(f.api.CORE);
  const e=await f.die();
  f.time(600);
  f.emit('entityLoad',{entity:e});await f.flush();
  assert.equal(e.getProperty(f.api.PHASE),0);
  assert.ok(e.isValid && !e.killed);
  assert.equal(e.items[0].typeId,f.api.CORE);
  const decorative=f.dim.spawnEntity(f.api.STONE,pos);
  assert.equal(decorative.getProperty(f.api.PHASE),1);
  await f.flush();
  assert.equal(decorative.getProperty(f.api.PHASE),0);
  assert.ok(decorative.isValid);
  const desc=jsonAt(rp,'entity/gravestone_golem.entity.json')['minecraft:client_entity'].description;
  const ctrl=jsonAt(rp,'animation_controllers/gravestone_golem.json').animation_controllers[desc.animations.lifecycle];
  assert.deepEqual(ctrl.states.rise.animations,['emergir']);
  assert.deepEqual(ctrl.states.rest.animations,['descansar']);
  assert.ok(ctrl.states.rise.transitions.some(t=>t.guard==='q.any_animation_finished'));
  assert.ok(!ctrl.states.guard.transitions.some(t=>t.rest==='q.any_animation_finished'));
});

test('afogamento procura a margem seca mais próxima sem tocar na água e atualiza rastreamento',async()=>{
  const f=await cemetery(),{water,shore}=graveWater(f);
  shore(3,65,0);shore(0,65,2);shore(0,65,-1).isWaterlogged=true;
  shore(-1,65,0);f.put('minecraft:stone',-1,66,0).isLiquidBlocking=()=>true;
  f.items[1]=new f.ItemStack(f.api.CORE);
  f.items[4]=new f.ItemStack('minecraft:emerald',8);
  const e=await f.die();
  assert.deepEqual({...e.location},{x:.5,y:65,z:2.5});
  assert.equal(water.typeId,'minecraft:water');
  assert.match(f.api.graveCards(f.player)[0].body.rawtext[1].text,/0 65 2/);
  await f.touch(e);
  assert.equal(f.items[1].typeId,f.api.CORE);assert.equal(f.items[4].amount,8);
});

test('lava recompõe núcleo e ferramenta destruídos sem repetir sobreviventes nem itens retidos',async()=>{
  const f=await cemetery(),{shore}=graveWater(f,'flowing_lava');
  shore(1,65,0);
  f.items[0]=new f.ItemStack(f.api.CORE);
  f.items[1]=new f.ItemStack('minecraft:iron_sword');
  f.items[1].setDynamicProperty('enormousbedrock:temper',4);
  f.items[2]=new f.ItemStack('minecraft:netherite_ingot');
  f.items[3]=new f.ItemStack('minecraft:stick');f.items[3].keepOnDeath=true;
  f.emit('before.entityHurt',{hurtEntity:f.player});
  const surviving=f.ground(f.items[2]);
  f.items.length=0;
  f.emit('entityDie',{deadEntity:f.player});
  await f.flush();await f.flush();
  const e=f.entities.find(f.api.guardian);
  assert.ok(e && !surviving.isValid);
  assert.equal(e.items.filter(Boolean).length,3);
  assert.equal(e.items[1].getDynamicProperty('enormousbedrock:temper'),4);
  assert.equal(e.items[2].amount,1);
  assert.equal(e.location.x,1.5);
});

test('sem margem disponível a Lápide paira em ar sobre a coluna líquida',async()=>{
  const f=await cemetery();graveWater(f);
  f.put('minecraft:water',0,65,0).isLiquid=true;
  for(const y of [66,67])f.put('minecraft:air',0,y,0).isAir=true;
  f.items[0]=new f.ItemStack(f.api.CORE);
  const e=await f.die();
  assert.equal(e.location.y,66);
  assert.equal(e.items[0].typeId,f.api.CORE);
});

test('lava com Totem mantém a prioridade mesmo se só o Núcleo sobreviveu',async()=>{
  const f=await cemetery();graveWater(f,'lava');
  f.items[0]=new f.ItemStack(f.api.CORE);
  f.items[1]=new f.ItemStack('enormousbedrock:totem_of_greed');
  f.items[2]=new f.ItemStack('minecraft:iron_sword');
  f.emit('before.entityHurt',{hurtEntity:f.player});
  const loose=f.ground(f.items[0]);f.items.length=0;
  f.emit('entityDie',{deadEntity:f.player});
  await f.flush();await f.flush();
  f.emit('playerSpawn',{player:f.player});await f.flush();
  assert.equal(f.entities.filter(f.api.guardian).length,0);
  assert.ok(!loose.isValid);assert.equal(f.items[0].amount,1);
  assert.equal(f.items[1],undefined);assert.equal(f.items[2].typeId,'minecraft:iron_sword');
});

test('lava não recria itens ainda na mochila, com maldição ou com pilha fundida no chão',async()=>{
  const f=await cemetery();const {shore}=graveWater(f,'lava');shore(1,65,0);
  f.items[0]=new f.ItemStack(f.api.CORE);
  f.items[1]=new f.ItemStack('minecraft:diamond',3);
  f.items[2]=new f.ItemStack('minecraft:iron_sword');
  f.items[2].parts={'minecraft:enchantable':{hasEnchantment:name=>name==='vanishing'}};
  f.items[3]=new f.ItemStack('minecraft:emerald');
  f.emit('before.entityHurt',{hurtEntity:f.player});
  const merged=f.ground(new f.ItemStack('minecraft:diamond',5));
  delete f.items[0];delete f.items[1];delete f.items[2];
  f.emit('entityDie',{deadEntity:f.player});await f.flush();await f.flush();
  assert.ok(merged.isValid);
  const e=f.entities.find(f.api.guardian);
  assert.equal(e.items.filter(Boolean).length,1);assert.equal(e.items[0].typeId,f.api.CORE);
});

test('uma limpeza anterior não atinge uma nova Lápide nem com o relógio recuado',async()=>{
  const f=await cemetery();
  f.time(9000);
  await f.command('lapides');await f.command('lapides_sem_nome');
  f.time(200);
  f.items[0]=new f.ItemStack(f.api.CORE);
  const e=await f.die();
  for(let i=0;i<5;i++) f.timers.find(([,interval])=>interval===60)[0]();
  assert.ok(e.isValid);assert.equal(e.items[0].typeId,f.api.CORE);assert.equal(f.drops.length,0);
  await f.touch(e);assert.equal(f.items[0].typeId,f.api.CORE);
});

test('morte inesperada recupera só os drops correspondentes e preserva prazo e dono',async()=>{
  const f=await cemetery();
  f.items[0]=new f.ItemStack(f.api.CORE);
  f.items[1]=new f.ItemStack('minecraft:iron_ingot',7);
  const e=await f.die(),prior=f.ground(e.items[0]);
  f.emit('entityDie',{deadEntity:e,damageSource:{cause:'override'}});e.isValid=false;
  const drops=e.items.filter(Boolean).map(f.ground);
  const other=f.ground(new f.ItemStack('minecraft:diamond'));
  await f.flush();
  const next=f.entities.at(-1);
  assert.ok(prior.isValid && other.isValid && drops.every(d=>!d.isValid));
  assert.equal(next.getDynamicProperty(f.api.OWNER),f.player.id);
  assert.equal(next.getDynamicProperty(f.api.DUE),24100);
  await f.touch(next);assert.equal(f.items[1].amount,7);
});

test('Destilaria isola quatro posições acessíveis da Fornalha, com dois insumos e dois produtos',async()=>{
  const f=await load('systems/crafting/distillery.js');
  const ui=jsonAt(rp,'ui/eb_distillery.json');
  const slots=ui.smelting.controls.flatMap(row=>Object.values(row)[0].controls??[]);
  assert.equal(slots.pop()['icon@common.item_renderer'].collection_index,4);
  assert.deepEqual(slots.map(s=>s['item@common.container_item'].collection_index),[0,1,2,3]);
  const block=f.put('enormousbedrock:distillery'),bag=f.components.inventory.container;
  let full=false;
  block.above=()=>undefined;
  block.getComponent=()=>({container:bag});bag.size=6;
  bag.swapItems=(a,b)=>{[f.items[a],f.items[b]]=[f.items[b],f.items[a]];};
  block.permutation={getState:()=>full,withState:(_,v)=>v};block.setPermutation=v=>{full=v;};
  const tick=()=>f.api.distill({block});
  const water=new f.ItemStack('minecraft:potion');
  water.parts={'minecraft:potion':{potionEffectType:{id:'minecraft:water'}}};
  f.items[0]=new f.ItemStack('minecraft:reeds',3);f.items[1]=water;
  f.items[3]=new f.ItemStack('enormousbedrock:salt',64);
  tick();tick();assert.ok(!full);assert.equal(f.items[0],water);assert.equal(f.items[1].amount,3);
  f.items[3].amount=63;tick();
  assert.ok(full);assert.equal(f.items[4].typeId,'enormousbedrock:kiln_flame');
  for(let t=5;t<=50;t+=5){f.system.currentTick=t;tick();}
  delete f.items[0];tick();assert.ok(!full);assert.equal(f.items[1].amount,3);
  f.items[0]=water;tick();
  for(let t=55;t<=245;t+=5){f.system.currentTick=t;tick();}
  assert.equal(f.items[0],water);assert.equal(f.items[2],undefined);
  f.system.currentTick=250;tick();
  assert.ok(!full);assert.equal(f.items[4].typeId,'enormousbedrock:kiln_timer');
  assert.equal(f.items[0],undefined);assert.equal(f.items[1].amount,2);
  assert.equal(f.items[2].typeId,'enormousbedrock:alcohol');assert.equal(f.items[3].amount,64);
  f.items[0]=water;delete f.items[3];tick();tick();assert.equal(f.items[1].amount,2);
  delete f.items[2];water.parts['minecraft:potion'].potionEffectType.id='minecraft:strength';
  tick();assert.equal(f.drops[0],water);assert.equal(f.items[1].amount,2);
  assert.ok(!f.items[2] && !f.items[3]);
});

test('sal só avança cobre sem cera, consome uma unidade e respeita o último estágio',async()=>{
  const f=await load('systems/crafting/distillery.js');
  let wax=false,stage=0;
  const target={typeId:'minecraft:copper_golem',isValid:true,
    getProperty:k=>k.endsWith('waxed')?wax:['unoxidized','exposed','weathered','oxidized'][stage],
    triggerEvent:k=>{assert.equal(k,'minecraft:oxidize_copper');stage++;}};
  f.items[0]=new f.ItemStack('enormousbedrock:salt',5);
  async function use(){f.emit('before.playerInteractWithEntity',{target,player:f.player,itemStack:f.items[0]});await f.flush();}
  wax=true;await use();assert.equal(stage,0);wax=false;
  await use();assert.equal(stage,1);await use();await use();await use();
  assert.equal(stage,3);assert.equal(f.items[0].amount,2);
});

test('álcool aplica Coragem longa e dois efeitos breves',async()=>{
  const f=await load('systems/combat.js');
  f.emit('itemCompleteUse',{source:f.player,itemStack:new f.ItemStack('enormousbedrock:alcohol')});
  assert.deepEqual(f.effects.map(([name,t])=>[name,t]),[['nausea',160],['slowness',160],['strength',1200]]);
});

test('Molotov acende apenas ar com apoio no raio do impacto',async()=>{
  const f=await load('systems/crafting/distillery.js');
  const spaces=[];
  for(let x=0;x<=3;x++){
    const a=f.put(x===1?'minecraft:glass':'minecraft:air',x);
    a.isAir=x!==1;spaces.push(a);
    f.put('minecraft:stone',x,63).isLiquidBlocking=()=>true;
  }
  f.emit('projectileHitEntity',{dimension:f.dim,location:pos,projectile:{typeId:'enormousbedrock:molotov_shot'}});
  assert.deepEqual(spaces.map(s=>s.typeId),['minecraft:fire','minecraft:glass','minecraft:fire','minecraft:air']);
});

test('cruz de sucata consome quatro blocos e abóbora nos dois eixos',async()=>{
  for(const dx of [0,1]){
    const f=await load('systems/world/scrap_golem.js');
    const top=f.put('minecraft:carved_pumpkin',0,66);
    const junk=(x,y,z)=>f.put('enormousbedrock:junk_block',x,y,z);
    const parts=[top,junk(0,64,0),junk(0,65,0)];
    for(const sign of [-1,1]){
      f.put('minecraft:air',dx*sign,64,(1-dx)*sign).isAir=true;
      f.api.assemble(top);assert.equal(f.entities.length,0);
      parts.push(junk(dx*sign,65,(1-dx)*sign));
    }
    f.api.assemble(top);assert.deepEqual(f.entities,['enormousbedrock:scrap_golem']);
    assert.ok(parts.every(b=>b.typeId==='minecraft:air'));
  }
});

test('sucata prioriza o ferro ferido em perigo, depois auxilia sucata e raspa o cobre',async()=>{
  const f=await load('systems/world/scrap_golem.js');
  const self={id:'s',typeId:'enormousbedrock:scrap_golem',location:pos,dimension:f.dim,
    getDynamicProperty:f.player.getDynamicProperty,setDynamicProperty:f.player.setDynamicProperty,
    triggerEvent:k=>self.mode=k,playAnimation:k=>self.clip=k};
  const mob=(id,typeId)=>{
    const hp={currentValue:50,effectiveMax:60,setCurrentValue:v=>hp.currentValue=v};
    return {...self,id,typeId,isValid:true,hp,getComponent:()=>hp};
  };
  const iron=mob('i','minecraft:iron_golem'),scrap=mob('b',self.typeId),copper=mob('c','minecraft:copper_golem');
  copper.getProperty=k=>k.endsWith('waxed')?false:'exposed';copper.triggerEvent=k=>copper.event=k;
  let danger=true;
  f.world.getDimension=k=>k==='overworld'?f.dim:{getEntities:()=>[]};
  f.dim.getEntities=q=>q.families?(danger?[{}]:[]):q.type===self.typeId?(q.location?[scrap]:[self]):q.type===iron.typeId?[iron]:[copper];
  function tick(n){f.system.currentTick=n;f.timers[0][0]();}
  tick(1);assert.match(self.clip,/consertar/);tick(61);
  assert.equal(iron.hp.currentValue,60);tick(66);assert.equal(self.mode,'eb:free');
  danger=false;tick(71);tick(131);assert.equal(scrap.hp.currentValue,60);
  tick(136);tick(196);assert.equal(copper.event,'minecraft:remove_oxidation_layer');
  const entries=jsonAt(bp,'loot_tables/entities/eb_scrap_dig.json').pools[0].entries;
  assert.equal(entries.length,16);assert.equal(entries.reduce((s,e)=>s+e.weight,0),500);
  assert.equal(entries.find(e=>e.name==='minecraft:book').functions[0].function,'enchant_randomly');
});

test('queda da carga antes do aviso de morte durante a chegada preserva cada pilha uma vez',async()=>{
  const f=await cemetery();
  const prior=f.ground(new f.ItemStack(f.api.CORE));
  f.items[0]=new f.ItemStack(f.api.CORE);
  f.items[1]=new f.ItemStack('minecraft:diamond',8);
  f.emit('before.entityHurt',{hurtEntity:f.player});
  f.items.forEach(f.ground);f.items.length=0;
  f.emit('entityDie',{deadEntity:f.player});
  const e=f.entities.at(-1);
  const drops=e.items.filter(Boolean).map(f.ground);e.items.fill(undefined);
  f.emit('entityDie',{deadEntity:e});e.isValid=false;await f.flush();
  const next=f.entities.at(-1);
  assert.ok(prior.isValid && drops.every(d=>!d.isValid));
  await f.touch(next);assert.equal(f.items[1].amount,8);
  assert.equal(f.items.filter(Boolean).length,2);
});

test('sucata planta e escava sem substituir o solo, e o ferro defende o aliado',async()=>{
  const f=await load('systems/world/scrap_golem.js');
  const e={id:'s',typeId:'enormousbedrock:scrap_golem',location:pos,dimension:f.dim,
    getDynamicProperty:f.player.getDynamicProperty,setDynamicProperty:f.player.setDynamicProperty,
    triggerEvent(){},playAnimation:k=>e.clip=k,lookAt(){}};
  const iron={id:'i',typeId:'minecraft:iron_golem',location:pos,dimension:f.dim,isValid:true,
    getComponent:()=>({currentValue:100,effectiveMax:100}),getHeadLocation:()=>pos,playAnimation(){}};
  const attacker={id:'a',typeId:'minecraft:zombie',location:pos,dimension:f.dim,isValid:true,
    getHeadLocation:()=>pos,applyDamage:(n,s)=>{attacker.hit=[n,s.damagingEntity.id];}};
  f.world.getDimension=name=>name==='overworld'?f.dim:{getEntities:()=>[]};
  f.dim.getEntities=q=>q.type===e.typeId?[e]:q.type===iron.typeId?[iron]:[];
  f.world.gameRules.mobGriefing=true;f.world.gameRules.doMobLoot=true;
  f.world.getLootTableManager=()=>({getLootTable:id=>id,generateLootFromTable:()=>[new f.ItemStack('minecraft:stick')]});
  const soil=f.put('minecraft:dirt',1,63),space=f.put('minecraft:air',1);space.isAir=true;
  function tick(n){f.system.currentTick=n;f.timers[0][0]();}
  tick(0);tick(1001);assert.match(e.clip,/plantar/);tick(1061);
  assert.equal(space.typeId,'minecraft:poppy');
  space.typeId='minecraft:air';f.roll=.8;tick(2200);assert.match(e.clip,/cavucar/);tick(2260);
  assert.equal(f.drops[0].typeId,'minecraft:stick');assert.equal(soil.typeId,'minecraft:dirt');
  f.emit('entityHurt',{hurtEntity:e,damageSource:{damagingEntity:attacker}});
  tick(2265);assert.deepEqual(attacker.hit,[12,'i']);
});

test('descanso interrompido pelo descarregamento remove só a Lápide entregue',async()=>{
  const f=await cemetery();
  f.items[0]=new f.ItemStack(f.api.CORE);
  const e=await f.die(), decoration=f.dim.spawnEntity(f.api.STONE,pos);
  await f.touch(e);await f.flush();
  assert.equal(e.getProperty(f.api.PHASE),3);
  e.isValid=false;await f.flush();f.time(400);
  e.isValid=true;f.emit('entityLoad',{entity:e});await f.flush();
  assert.ok(!e.isValid && !e.killed && decoration.isValid);
  assert.equal(f.items[0].typeId,f.api.CORE);
});

test('Sucata conserva sua origem e não segue pacientes que saíram da área',async()=>{
  const f=await load('systems/world/scrap_golem.js'),events=[];
  const e={typeId:'enormousbedrock:scrap_golem',id:'s',location:pos,dimension:f.dim,
    getDynamicProperty:f.player.getDynamicProperty,setDynamicProperty:f.player.setDynamicProperty,
    triggerEvent:id=>events.push(id)};
  f.emit('entitySpawn',{entity:e});e.location={...pos,x:11};
  f.emit('entityLoad',{entity:e});
  const iron={id:'i',location:{...pos,x:16},getComponent:()=>({currentValue:10,effectiveMax:100})};
  f.dim.getEntities=()=>[iron];
  assert.equal(f.api.patient(e,'minecraft:iron_golem'),undefined);
  iron.location.x=12;assert.equal(f.api.patient(e,'minecraft:iron_golem'),iron);
  assert.equal(events.filter(ev=>ev==='eb:set_home').length,1);
  const c=jsonAt(bp,'entities/scrap_golem.json')['minecraft:entity'].components;
  assert.equal(c['minecraft:home'].restriction_radius,12);
  assert.ok(c['minecraft:behavior.move_towards_home_restriction']);
  for(const suffix of ['', '.longe']){
    const geo=jsonAt(rp,'models/entity/scrap_golem'+suffix+'.geo.json')['minecraft:geometry'][0];
    assert.ok(geo.bones.find(b=>b.name==='chimney').locators.fumaca);
  }
});

test('Molotov quebra uma vez na face norte, sem sobrescrever a parede',async()=>{
  const f=await load('systems/crafting/distillery.js');
  const wall=f.put('minecraft:oak_planks');wall.isLiquidBlocking=()=>true;
  const air=f.put('minecraft:air',0,64,-1);air.isAir=true;
  let hits=0;
  const projectile={id:'m',typeId:'enormousbedrock:molotov_shot',isValid:true,remove(){hits++;}};
  const event={projectile,location:pos,dimension:f.dim,getBlockHit:()=>({face:'North',block:wall})};
  f.emit('projectileHitBlock',event);f.emit('projectileHitBlock',event);
  assert.equal(hits,1);assert.equal(wall.typeId,'minecraft:oak_planks');
  assert.equal(air.typeId,'minecraft:fire');
});

test('Molotov incendeia alvo, entorno e solo ao atingir entidade',async()=>{
  const f=await load('systems/crafting/distillery.js');
  const mob=id=>({id,isValid:true,location:pos,getComponent:()=>({}),setOnFire(t){this.seconds=t;}});
  const target=mob('target'),other=mob('other');
  f.dim.getEntities=()=>[target,other];
  const air=f.put('minecraft:air');air.isAir=true;f.put('minecraft:stone',0,63).isLiquidBlocking=()=>true;
  f.emit('projectileHitEntity',{projectile:{id:'m',typeId:'enormousbedrock:molotov_shot'},location:{...pos,y:67},
    dimension:f.dim,getEntityHit:()=>({entity:target})});
  assert.equal(target.seconds,6);assert.equal(other.seconds,4);assert.equal(air.typeId,'minecraft:fire');
});

test('Coragem ativa conserva o status sem mensagens na barra de ação',async()=>{
  const f=await load('systems/combat.js');
  const tags=[];f.player.addTag=k=>tags.push(k);
  f.emit('itemCompleteUse',{source:f.player,itemStack:new f.ItemStack('enormousbedrock:alcohol')});
  for(const [fn,n] of f.timers) if(n===10) fn();
  assert.ok(tags.includes('enormousbedrock:coragem'));assert.equal(f.messages.length,0);
});

test('Golem de Sucata usa os componentes de empurrão atuais e mantém o ovo registrado',()=>{
  const entity=jsonAt(bp,'entities/scrap_golem.json')['minecraft:entity'];
  const client=jsonAt(rp,'entity/scrap_golem.entity.json')['minecraft:client_entity'].description;
  assert.equal(entity.description.identifier,'enormousbedrock:scrap_golem');
  assert.equal(entity.description.identifier,client.identifier);
  assert.ok(entity.description.is_spawnable && entity.description.is_summonable && client.spawn_egg);
  assert.deepEqual(entity.components['minecraft:pushable_by_block'],{});
  assert.deepEqual(entity.components['minecraft:pushable_by_entity'],{});
  for(const file of readdirSync(new URL('entities/',bp)).filter(name=>name.endsWith('.json'))){
    const doc=jsonAt(bp,'entities/'+file);
    const [major,minor,patch]=doc.format_version.split('.').map(Number);
    if(major===1 && (minor<26 || (minor===26 && patch<10))) continue;
    const mob=doc['minecraft:entity'];
    for(const group of [mob.components,...Object.values(mob.component_groups??{})]){
      assert.ok(!Object.hasOwn(group??{},'minecraft:pushable'),file);
    }
  }
});
