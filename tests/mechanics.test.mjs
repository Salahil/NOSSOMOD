import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {load,core,pos} from './bedrock.mjs';

const bp=new URL('../EB_behavior_pack/',import.meta.url);
const manifest=url=>JSON.parse(readFileSync(url,'utf8'));
const egg='enormousbedrock:golden_egg';
const golden=()=>load('systems/world/golden_egg.js');
const piston=()=>load('systems/world/hell_core_piston.js');
const altar=()=>load('systems/crafting/rune_altar.js');
const {CONFIG,getRuneById,getRuneByIngredient}=(await load('config.js')).api;
const lore=key=>({getLore:()=>[CONFIG.runes[key].name]});

test('BP e RP pareados por UUID e versão',()=>{
  const b=manifest(new URL('manifest.json',bp)), r=manifest(new URL('../EB_resource_pack/manifest.json',bp));
  assert.deepEqual(b.header.version,r.header.version);
  for(const pack of [b,r]){
    assert.equal(pack.header.version.length,3);
    assert.ok(pack.header.version.every(n=>Number.isSafeInteger(n)&&n>=0));
    for(const mod of pack.modules) assert.deepEqual(mod.version,pack.header.version);
  }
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
  f.emit('playerInteractWithEntity',{player:f.player,target});
  assert.equal(target.isValid,false);
  assert.equal(f.gear.Mainhand.amount,1);
  assert.equal(f.items[0].typeId,'minecraft:cow_spawn_egg');
});
test('spawner: sem dados preserva ovo, com ID simulado troca uma vez',async()=>{
  const f=await golden(), b=f.put('minecraft:mob_spawner');
  f.gear.Mainhand=new f.ItemStack(egg);
  b.permutation.getState=()=>undefined;
  const click=async()=>{f.emit('before.playerInteractWithBlock',{player:f.player,block:b});await f.flush();};
  await click();
  assert.equal(f.gear.Mainhand.typeId,egg);
  assert.equal(b.typeId,'minecraft:mob_spawner');
  b.getComponent=()=>({entityType:{id:'minecraft:zombie'}});
  await click();
  assert.equal(f.gear.Mainhand,undefined);
  assert.equal(b.typeId,CONFIG.goldenEgg.emptySpawner);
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
test('sem redstone: colocar núcleo não deve triturar',async()=>{
  const f=await piston(); f.put('minecraft:piston'); f.put('minecraft:bedrock',1);
  f.emit('playerPlaceBlock',{dimension:f.dim,block:f.put(core,0,63)});
  await f.flush();
  assert.equal(f.drops.length,0);
});
test('britadeira não duplica drop se a remoção falhar',async()=>{
  const f=await piston(), block=f.put('minecraft:piston');
  f.put(core,0,63);
  f.put('minecraft:obsidian',1).setType=()=>{throw Error('bloco indisponível');};
  f.emit('pistonActivate',{dimension:f.dim,piston:{block},isExpanding:true});
  assert.equal(f.drops.length,0);
});
test('cálice isolado: Nether, 5 almas, raio, exaustão e drop após 4 ticks',async()=>{
  const f=await load('systems/crafting/hell_core_press.js');
  const lava=f.put('minecraft:lava');
  const walls=[[1,64,0],[-1,64,0],[0,63,0],[0,64,1],[0,64,-1]].map(v=>f.put('minecraft:crying_obsidian',...v));
  const sand=Array.from({length:6},(_,i)=>f.put('minecraft:soul_sand',i-3,62,2));
  const die=()=>f.emit('entityDie',{deadEntity:{typeId:'minecraft:piglin',location:pos,dimension:f.dim}});
  die(); f.dim.id='minecraft:nether';
  for(let i=0;i<4;i++)die();
  assert.equal(lava.typeId,'minecraft:lava');
  die();
  assert.equal(lava.typeId,'minecraft:air');
  assert.ok(walls.every(b=>b.typeId==='minecraft:obsidian'));
  assert.ok(sand.every(b=>b.typeId==='minecraft:soul_soil'));
  assert.deepEqual(f.entities,['minecraft:lightning_bolt']);
  assert.equal(f.queue[0][1],4);
  await f.flush();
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
    f.player.level=level; f.player.answer={selection:choice,canceled:choice===undefined};
    const ev={player:f.player,block:b,isFirstEvent:true};
    f.emit('before.playerInteractWithBlock',ev);
    await f.flush();
    assert.ok(ev.cancel);
    assert.equal(f.forms[0].length,3);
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
test('runa na bigorna sobre núcleo grava lore uma vez',async()=>{
  const f=await load('systems/crafting/runes.js');
  const a=f.put('minecraft:anvil'), base=f.put(core,0,63);
  a.offset=()=>base;
  const entities=[CONFIG.runes.warrior.id,'minecraft:iron_sword'].map(id=>({
    id,location:pos,stack:new f.ItemStack(id),getComponent(){return {itemStack:this.stack};},kill(){this.dead=true;}
  }));
  f.dim.getEntities=()=>entities.filter(e=>!e.dead);
  f.timers[0][0]();
  assert.ok(entities.every(e=>e.dead));
  assert.deepEqual(f.drops.map(i=>i.getLore()[0]),[CONFIG.runes.warrior.name]);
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
  f.system.currentTick=20; f.timers.find(([,ticks])=>ticks===5)[0]();
  assert.equal(f.effects[0][0],'resistance');
});
test('elytra usa a assinatura vetorial da API 2',async()=>{
  const f=await load('systems/passive.js');
  f.gear.Chest=lore('sorcerer');f.props.set('mana_current',1);
  f.player.isGliding=true;f.player.getViewDirection=()=>({x:1,y:0,z:0});
  let args;f.player.applyKnockback=(...a)=>args=a;
  f.timers.find(([,ticks])=>ticks===5)[0]();
  assert.equal(args.length,2);
  assert.equal(args[0].x,0.6);
  assert.equal(args[0].z,0);
  assert.equal(args[1],0);
  assert.equal(f.props.get('mana_current'),0.8);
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
    f.emit('playerInteractWithEntity',{player:f.player,target});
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
  f.emit('playerInteractWithEntity',{player:f.player,target});
  assert.equal(f.gear.Mainhand.amount,2);
  assert.equal(f.drops.length,0);
  target.remove=()=>{target.isValid=false;};
  f.emit('playerInteractWithEntity',{player:f.player,target});
  assert.equal(f.gear.Mainhand.amount,1);
  assert.deepEqual(f.drops.map(i=>i.typeId),['minecraft:cow_spawn_egg']);
});
for(const failure of ['troca de slot','bloco substituído','débito negado','escrita recusada','entrega negada']){
  test('gerador preservado em falha de troca: '+failure,async()=>{
    const f=await golden(), block=f.put('minecraft:mob_spawner');
    f.gear.Mainhand=new f.ItemStack(egg);
    block.getComponent=()=>({entityType:{id:'minecraft:zombie'}});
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
test('britadeira reavalia energia e núcleo após o atraso da alavanca',async()=>{
  const f=await piston(), block=f.put('minecraft:lever',0,65);
  const machine=f.put('minecraft:piston'), base=f.put(core,0,63);
  f.put('minecraft:obsidian',1);
  let power=15;
  machine.getRedstonePower=()=>power;
  const signal=()=>f.emit('playerInteractWithBlock',{block,isFirstEvent:true});
  signal();power=0;await f.flush();
  assert.equal(f.drops.length,0);
  power=15;signal();base.setType('minecraft:air');await f.flush();
  assert.equal(f.drops.length,0);
  base.setType(core);signal();await f.flush();
  assert.deepEqual(f.drops.map(i=>i.typeId),['minecraft:obsidian']);
});
test('remoção sem efeito não gera drop nem atinge o segundo bloco',async()=>{
  const f=await piston(), block=f.put('minecraft:piston');
  f.put(core,0,63);f.put('minecraft:obsidian',1).setType=()=>{};
  const far=f.put('minecraft:bedrock',2);
  f.emit('pistonActivate',{dimension:f.dim,piston:{block},isExpanding:true});
  assert.equal(f.drops.length,0);
  assert.equal(far.typeId,'minecraft:bedrock');
});
test('elytra inclina impulso no eixo vertical e respeita saldo',async()=>{
  const f=await load('systems/passive.js');
  f.gear.Chest=lore('sorcerer');f.player.isGliding=true;
  f.player.getViewDirection=()=>({x:0,y:0.6,z:-0.8});
  const calls=[];f.player.applyKnockback=(v,y)=>calls.push([v.x,v.z,y]);
  const tick=f.timers.find(([,n])=>n===5)[0];
  tick();assert.equal(calls.length,0);
  f.props.set('mana_current',0.2);tick();
  assert.deepEqual(calls,[[0,-0.48,0.24]]);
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
