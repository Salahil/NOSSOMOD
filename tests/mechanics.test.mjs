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
for(const [choice,level,cost] of [[0,5,5],[1,15,15],[2,30,30],[2,29,0],[undefined,30,0]]){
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
    f.player.level=level; f.player.answers=[{selection:27},{selection:39},{selection:28},{selection:40},{selection:choice===undefined?undefined:36+choice,canceled:choice===undefined}];
    const ev={player:f.player,block:b,isFirstEvent:true};
    f.emit('before.playerInteractWithBlock',ev);
    await f.flush();
    assert.ok(ev.cancel);
    assert.equal(f.forms[0].length,77);
    assert.deepEqual(f.screens[4].icons.slice(39,41),['textures/items/empty_rune',String(88*65536)]);
    assert.equal(f.player.level,level-cost);
    assert.equal(f.items.filter(Boolean).length,cost?1:2);
    if(cost)assert.ok(CONFIG.runeForge.tiers[choice+1].some(o=>o.id===f.items[2].typeId));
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
test('combate: guerreiro cura até o máximo',async()=>{
  const f=await load('systems/combat.js');
  f.gear.Mainhand=lore('warrior');
  f.components.health={currentValue:19,effectiveMax:20,setCurrentValue(v){this.currentValue=v;}};
  f.emit('entityHitEntity',{damagingEntity:f.player});
  assert.equal(f.components.health.currentValue,20);
});
test('passiva: duas peças de guerreiro ativam resistência',async()=>{
  const f=await load('systems/passive.js');
  f.gear.Head=f.gear.Legs=lore('warrior');
  f.system.currentTick=20; f.timers.filter(([,ticks])=>ticks===20).forEach(([tick])=>tick());
  assert.equal(f.effects[0][0],'resistance');
});
test('mana: regeneração, bônus, gasto, recusa e limite',async()=>{
  const f=await load('systems/mana.js');
  const value=()=>f.props.get('mana_current');
  f.timers[0][0]();assert.equal(value(),1);
  f.gear.Head=lore('sorcerer');f.timers[0][0]();assert.equal(value(),3);
  assert.ok(!f.api.consumeMana(f.player,4));assert.ok(f.api.consumeMana(f.player,2));
  f.emit('entityDie',{damageSource:{damagingEntity:f.player}});
  assert.equal(value(),6); f.api.addMana(f.player,99);assert.equal(value(),20);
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
test('nobre compensa dano de fireTick após o golpe',async()=>{
  const f=await load('systems/combat.js');
  f.gear.Chest=lore('noble');
  f.components.health={currentValue:16,effectiveMax:20,setCurrentValue(v){this.currentValue=v;}};
  f.emit('entityHurt',{hurtEntity:f.player,damage:2,damageSource:{cause:'fireTick'}});
  assert.equal(f.components.health.currentValue,18);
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
  f.player.answers=[27,36,28,37,38,27,36,28,37].map(selection=>({selection}));
  f.player.answers.push({canceled:true});
  const click=()=>{
    const event={player:f.player,block,isFirstEvent:true};
    f.emit('before.playerInteractWithBlock',event);
    assert.equal(event.cancel,true);
  };
  click();click();await f.flush();
  assert.equal(f.forms.length,5);
  assert.deepEqual([...f.items[0].getLore()],['original',rune.name]);
  click();await f.flush();
  assert.equal(f.items[1].amount,1);
});

test('trocar de equipamento durante a escolha preserva a runa',async()=>{
  const f=await machines(), block=f.put('enormousbedrock:runic_anvil');
  f.put(core,0,63);
  f.items.push(new f.ItemStack('minecraft:elytra'),new f.ItemStack(CONFIG.runes.sorcerer.id));
  f.player.answer={get selection(){f.player.selectedSlotIndex=2;return 28;}};
  f.emit('before.playerInteractWithBlock',{player:f.player,block,isFirstEvent:true});
  await f.flush();
  assert.equal(f.player.selectedSlotIndex,2);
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
  f.tick(20);assert.equal(f.props.get('mana_current'),2);assert.equal(f.moves.length,40);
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
    f.player.answers=[{selection:27},{selection:39},{selection:28},{selection:40},
      {get selection(){if(fail==='core')base.setType('minecraft:air');return 36;}},{canceled:true}];
    f.emit('before.playerInteractWithBlock',{player:f.player,block,isFirstEvent:true});await f.flush();
    assert.equal(f.forms.length,fail==='core'?5:6);assert.equal(f.player.level,30);assert.equal(f.items.filter(Boolean).length,2);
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
  f.player.answers=[28,36,30,37,38].map(selection=>({selection}));
  f.emit('before.playerInteractWithBlock',{player:f.player,block,isFirstEvent:true});await f.flush();
  assert.deepEqual(f.forms.map(form=>form.length),[77,77,77,77,77]);
  assert.equal(f.items[1].nameTag,'Véu');assert.equal(f.items[1].getLore()[0],CONFIG.runes.sorcerer.name);
  assert.equal(f.items[2],invalid.stack);assert.equal(f.items[3],undefined);
});

test('bigorna usa a categoria encantável de armaduras externas',async()=>{
  const f=await machines(),block=f.put('enormousbedrock:runic_anvil');
  f.put(core,0,63);
  const gear=new f.ItemStack('example:shadow_mask');
  gear.hasComponent=k=>k==='minecraft:durability';
  gear.getComponent=()=>({slots:['ArmorHead']});
  f.items.push(gear,new f.ItemStack(CONFIG.runes.emperor.id),new f.ItemStack(CONFIG.runes.sorcerer.id));
  f.player.answers=[27,36,29,37,38].map(selection=>({selection}));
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
  const titles=['§8Altar de Runas','§8Bigorna Rúnica'];
  assert.equal(ui.eb_root.controls.length,2);
  for(const [i,entry] of ui.eb_root.controls.entries()){
    const frame=Object.values(entry)[0],expr=frame.bindings[1].source_property_name;
    assert.equal(expr,"(#title_text = '"+titles[i]+"')");
    assert.ok(hide.includes(expr));
    assert.equal(ui[frame.$child_control.split('.')[1]].type,'panel');
  }
  for(const key of ['eb_offer','eb_slot','eb_choice']){
    assert.equal(ui[key+'@common.button'].$pressed_button_name,'button.form_button_click');
  }
  const groups=id=>ui[id].controls.map(entry=>Object.values(entry)[0]).filter(c=>c.collection_name);
  const indices=id=>{
    assert.equal(ui[id].collection_name,undefined);
    return groups(id).flatMap(group=>{
      assert.equal(group.type,'stack_panel');
      assert.equal(group.collection_name,'form_buttons');
      return group.controls.map(entry=>Object.values(entry)[0].collection_index);
    });
  };
  const rows=groups('eb_bag');
  assert.deepEqual(rows.map(row=>row.controls.length),[9,9,9,9]);
  assert.deepEqual(indices('eb_bag'),Array.from({length:36},(_,i)=>i));
  assert.equal(rows[3].offset[1]-rows[2].offset[1],22);
  assert.deepEqual(indices('eb_counts'),Array.from({length:36},(_,i)=>41+i));
  assert.equal(ui.eb_native.renderer,'inventory_item_renderer');
  assert.deepEqual(indices('eb_altar'),[39,40,36,37,38]);
  assert.deepEqual(indices('eb_infuse'),[36,37,38]);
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
  f.items[3]=new f.ItemStack(CONFIG.runes.tinker.id);
  f.player.answers=[{selection:29},{selection:36},{selection:30},{selection:37},{canceled:true}];
  f.emit('before.playerInteractWithBlock',{player:f.player,block,isFirstEvent:true});await f.flush();
  assert.deepEqual(f.screens.map(s=>s.heading),Array(5).fill('§8Bigorna Rúnica'));
  assert.equal(f.forms[0][29].translate,'item.netherite_pickaxe.name');
  assert.equal(f.screens[0].icons[29],'textures/items/netherite_pickaxe');
  assert.equal(f.screens[1].icons[36],f.screens[0].icons[29]);
  assert.equal(f.screens[4].icons[37],'textures/items/tinker_rune');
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

test('todas as referências locais da UI têm definição e as três telas têm scripts',()=>{
  const ui=jsonAt(rp,'ui/server_form.json');
  const ids=new Set(Object.keys(ui).map(id=>id.split('@')[0]));
  const references=[...JSON.stringify(ui).matchAll(/server_form[.]([a-z_]+)/g)].map(m=>m[1]);
  assert.ok(references.length>=10);
  for(const id of references)assert.ok(ids.has(id),id);
  const sources=['runes','rune_altar'].map(name=>readFileSync(new URL('scripts/systems/crafting/'+name+'.js',bp),'utf8')).join(' ');
  for(const entry of ui.eb_root.controls){
    const title=Object.values(entry)[0].bindings[1].source_property_name.split("'")[1];
    assert.ok(sources.includes('.title("'+title+'")'));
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

test('inventário do altar espelha mochila e barra rápida sem oferecer runas sem areia',async()=>{
  const f=await altar(),block=f.put('enormousbedrock:rune_altar');
  f.put(core,0,63);
  f.items[0]=new f.ItemStack('minecraft:netherite_pickaxe');
  f.items[9]=new f.ItemStack(CONFIG.runeForge.emptyRune,3);
  f.player.answers=[{selection:36},{canceled:true}];
  f.emit('before.playerInteractWithBlock',{player:f.player,block,isFirstEvent:true});await f.flush();
  const screen=f.screens[0];
  assert.equal(screen.icons[0],'textures/items/empty_rune');
  assert.equal(screen.buttons[41],'3');
  assert.equal(screen.buttons[0],'Runa vazia');
  assert.equal(screen.icons[27],'textures/items/netherite_pickaxe');
  assert.deepEqual(screen.icons.slice(36,39),['','','']);
  assert.equal(screen.icons[40],'');assert.equal(f.items[9].amount,3);
  assert.equal(f.player.level,30);
});

test('runas vazias empilham até quatro e as encantadas ocupam espaços individuais',()=>{
  const files=readdirSync(new URL('items/',bp)).filter(name=>name.endsWith('_rune.json'));
  assert.ok(files.includes('empty_rune.json') && files.includes('sorcerer_rune.json'));
  for(const file of files){
    const item=jsonAt(bp,'items/'+file)['minecraft:item'];
    assert.equal(item.components['minecraft:max_stack_size'],file==='empty_rune.json'?4:1,file);
  }
});

test('altar permite retirar a areia e oculta as runas até confirmar',async()=>{
  const f=await altar(),block=f.put('enormousbedrock:rune_altar');
  f.put(core,0,63);
  f.items.push(new f.ItemStack('minecraft:soul_sand',12),new f.ItemStack(CONFIG.runeForge.emptyRune,4));
  f.player.answers=[{selection:27},{selection:40},{selection:28},{selection:39},{selection:40},{canceled:true}];
  f.emit('before.playerInteractWithBlock',{player:f.player,block,isFirstEvent:true});await f.flush();
  assert.equal(f.forms[2][68],'11');
  assert.equal(f.forms[2][27].translate,'tile.soul_sand.name');
  assert.ok(f.forms[4].slice(36,39).every(text=>text.includes('§k')));
  assert.equal(f.forms[5][36],'');
  assert.equal(f.items[0].amount,12);assert.equal(f.items[1].amount,4);
  assert.equal(f.player.level,30);
});

test('bigorna aceita runa primeiro, permite devolução e mantém nomes nas pilhas',async()=>{
  const f=await machines(),block=f.put('enormousbedrock:runic_anvil');
  f.put(core,0,63);
  f.items.push(new f.ItemStack('minecraft:elytra'),new f.ItemStack(CONFIG.runes.sorcerer.id),
    new f.ItemStack('minecraft:fox_spawn_egg',12),new f.ItemStack(core));
  f.player.answers=[{selection:28},{selection:37},{selection:27},{selection:36},{selection:37},{canceled:true}];
  f.emit('before.playerInteractWithBlock',{player:f.player,block,isFirstEvent:true});await f.flush();
  assert.equal(f.forms[0][29].translate,'item.spawn_egg.entity.fox.name');
  assert.equal(f.screens[0].icons[30],'textures/ui/eb_blocks/hell_core');
  assert.equal(f.screens[4].icons[38],'textures/items/elytra');
  assert.equal(f.screens[5].icons[38],'');
  assert.equal(f.items[1].amount,1);assert.equal(f.items[0].getLore().length,0);
});

test('pegar e soltar no encaixe errado ou devolver à grade não gasta itens',async()=>{
  const f=await altar(),block=f.put('enormousbedrock:rune_altar');
  f.put(core,0,63);
  f.items.push(new f.ItemStack(CONFIG.runeForge.emptyRune),new f.ItemStack('minecraft:piston',13));
  f.items[1].nameTag='13 pistões';
  f.player.answers=[{selection:27},{selection:40},{selection:27},{canceled:true}];
  f.emit('before.playerInteractWithBlock',{player:f.player,block,isFirstEvent:true});await f.flush();
  assert.equal(f.forms[0][28],'13 pistões');
  assert.equal(f.forms[0][69],'13');
  assert.equal(f.screens[0].icons[28],String(33*65536));
  assert.equal(f.forms[1][39],'§7◇');
  assert.equal(f.forms[2][40],'');
  assert.equal(f.forms[3][27],'Runa vazia');
  assert.equal(f.items[0].amount,1);assert.equal(f.player.level,30);
});
