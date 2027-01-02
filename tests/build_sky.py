"""Compila os desenhos do comando em templates Bedrock little-endian para Jigsaw."""
import json
import struct
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BP = ROOT / 'EB_behavior_pack'
NS = 'enormousbedrock'
JS = """
import {load} from './tests/bedrock.mjs';
const {garden}=(await load('systems/world/cloud_island.js')).api;
const {castleSection}=(await load('systems/world/cloud_castle.js')).api;
console.log(JSON.stringify([...Array.from({length:4},(_,i)=>garden(1768+i,i)),
  Array.from({length:9},(_,i)=>castleSection(i)).flat()]));
"""

def string(value):
    raw=value.encode()
    return struct.pack('<H',len(raw))+raw

def tag(value):
    if isinstance(value,dict):
        out=bytearray()
        for k,v in value.items():
            kind,body=tag(v)
            out.extend(bytes([kind])+string(k)+body)
        return 10,bytes(out)+b'\0'
    if isinstance(value,float):
        return 5,struct.pack('<f',value)
    if isinstance(value,str):
        return 8,string(value)
    if isinstance(value,list):
        if not value:
            return 9,struct.pack('<bi',10,0)
        if isinstance(value[0],int):
            return 9,struct.pack('<bi'+'i'*len(value),3,len(value),*value)
        return 9,struct.pack('<bi',tag(value[0])[0],len(value))+b''.join(tag(v)[1] for v in value)
    return 3,struct.pack('<i',value)

def template(blocks,castle):
    sx,sy,sz=(63,64,63) if castle else (35,32,27)
    dy=26 if castle else 12
    indices=[-1]*(sx*sy*sz)
    palette={}
    data={}
    for y,name in [(-2,'lodestone'),(-3,'tuff_bricks' if castle else 'quartz_bricks')]:
        blocks.append(dict(x=0,y=y,z=0,id='minecraft:'+name))
    for block in blocks:
        x,y,z=block['x']+sx//2,block['y']+dy,block['z']+sz//2
        assert 0<=x<sx and 0<=y<sy and 0<=z<sz
        n=(x*sy+y)*sz+z
        name=block['id']
        indices[n]=palette.setdefault(name,len(palette))
        if name=='minecraft:chest':
            loot='sky_castle' if castle else 'sky_garden'
            data[str(n)]={'block_entity_data':dict(id='Chest',x=x,y=y,z=z,LootTable='loot_tables/chests/'+loot+'.json')}
    entries=[dict(name=name,states={},version=18168865) for name in palette]
    payload=dict(format_version=1,size=[sx,sy,sz],structure_world_origin=[0,0,0],
        structure=dict(block_indices=[indices,[-1]*len(indices)],entities=[],
            palette=dict(default=dict(block_palette=entries,block_position_data=data))))
    return b'\x0a\0\0'+tag(payload)[1]

if __name__=='__main__':
    folder=BP/'structures'/NS
    folder.mkdir(parents=True,exist_ok=True)
    drawings=json.loads(subprocess.check_output(['node','--experimental-vm-modules','--input-type=module','-e',JS],cwd=ROOT))
    for i,blocks in enumerate(drawings):
        name='fortaleza_ventos' if i==4 else f'ilha_{i+1}'
        (folder/(name+'.mcstructure')).write_bytes(template(blocks,i==4))
