// node --experimental-vm-modules tests/build_cut_selectors.mjs
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {load} from './bedrock.mjs';

const {api}=await load('systems/crafting/wood_cutter.js');
const bp=new URL('../EB_behavior_pack/items/cuts/',import.meta.url);
const rp=new URL('../EB_resource_pack/',import.meta.url);
const vanilla=new URL('../../material - minecraft base/bedrock-samples-main/resource_pack/',import.meta.url);
const atlas=new URL('textures/item_texture.json',rp);
const entries=new Map();
mkdirSync(bp,{recursive:true});
for(const wood of 'oak spruce birch jungle acacia dark_oak mangrove cherry pale_oak crimson warped bamboo poplar'.split(' ')){
    const type=wood==='bamboo'?'block':['warped','crimson'].includes(wood)?'stem':'log';
    const legacy={wooden_door:'door',wooden_pressure_plate:'pressure_plate',wooden_button:'button',
        fence_gate:'fence_gate',trapdoor:'trapdoor'};
    for(const {typeId} of api.cuts('minecraft:'+wood+'_'+type)){
        const name=typeId.slice(10);
        const key='enormousbedrock:cut_'+name;
        const part=legacy[name] ?? name.replace('stripped_','').slice(wood.length+1)
            .replace('hyphae','wood').replace(/^(stem|block)$/,'log');
        let path='textures/ui/cuts/'+wood+'_'+(name.startsWith('stripped_')?'stripped_':'')+part;
        if(wood!=="poplar" && /_(boat|raft)$/.test(name)){
            path='textures/items/'+name;
            if(!existsSync(new URL(path+'.png',vanilla)))path='textures/items/boat_'+wood;
        }
        if(![rp,vanilla].some(root=>existsSync(new URL(path+'.png',root))))throw Error(path);
        entries.set(key,path);
        const definition={format_version:'1.26.0','minecraft:item':{
            description:{identifier:key,menu_category:{category:'none',is_hidden_in_commands:true}},
            components:{'minecraft:display_name':{value:'eb.cutter.select'},'minecraft:icon':key,'minecraft:max_stack_size':1}
        }};
        writeFileSync(new URL(name+'.json',bp),JSON.stringify(definition,null,2)+'\n');
    }
}
const text=readFileSync(atlas,'utf8').replaceAll('\r\n','\n').replace(/^    "enormousbedrock:cut_.*\n/gm,'');
const lines=[...entries].map(([key,path])=>'    "'+key+'": { "textures": "'+path+'" },\n').join('');
writeFileSync(atlas,text.replace('"texture_data": {\n','"texture_data": {\n'+lines));
console.log(entries.size);
