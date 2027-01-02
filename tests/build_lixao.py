"""Gera a arena e as tabelas de saque do Lixão do Rei Bigorna."""
from build_sky import BP, NS, tag
from math import hypot, sin, cos, pi
import json
import random

rng = random.Random(1951)
name = 'lixao'
size = 63
height = 26
floor = 5
cells = {}
copper = 'waxed_exposed_cut_copper'
trim = 'waxed_exposed_copper'
grate = 'waxed_exposed_copper_grate'
brick = 'deepslate_bricks'
tile = 'deepslate_tiles'
junk = NS+':junk_block'
rubble = ['cobblestone', 'cracked_stone_bricks', 'cobbled_deepslate', 'tuff',
          'cracked_deepslate_bricks', junk, 'gravel', 'coarse_dirt']

def put(x,y,z,block):
    assert abs(x)<=31 and abs(z)<=31 and -floor<=y<height-floor
    cells[x,y,z] = block

def pillar(x,z,a,b,block):
    for y in range(a,b+1):
        put(x,y,z,block)

# Octógono aberto ao sul. O anel de cobre e os quatro raios ficam livres.
for x in range(-31,32):
    for z in range(-31,32):
        a,b=abs(x),abs(z)
        edge=min(31-max(a,b),50-a-b)
        if edge<0: continue
        r=hypot(x,z)
        lane=min(a,b)<=2 or r<=11 or 15<=r<=18
        y=0 if lane else round(.65*sin(x*.63)+.57*cos(z*.74))
        if edge<=2: y=0
        if z<=-20 and a<=10: y=min(3,-19-z,11-a)
        pillar(x,z,-floor,y-1,'cobbled_deepslate')
        surface=rng.choice(rubble)
        if r<6: surface=tile
        if 5<=r<6 or 16<=r<17: surface=copper
        if a==b and r<5: surface=grate
        if z<=-20 and a<=10: surface=tile if a<9 else copper
        put(x,y,z,surface)
        pillar(x,z,y+1,height-floor-1,'air')
        if edge<=1 and not (z>27 and a<=4):
            rib=(min(a,b)%7==0 or a==b or (z>27 and a==5))
            h=12 if rib else 9
            for k in range(1,h+1):
                block=brick if rng.random()>.18 else 'cracked_deepslate_bricks'
                if k in (2,8,h): block=copper
                if rib: block=trim if k%4 else 'polished_deepslate'
                if k in (5,6) and not rib: block=grate
                put(x,k,z,block)
            if rib: put(x,h+1,z,'lantern')
        if edge>2 and r>18 and not lane and not(z<-18 and a<=11):
            mound=max(0,4-abs(24-r)*.72+sin(x*.48)*2+cos(z*.55)*1.5)
            for k in range(1,int(mound+rng.random())+1):
                put(x,y+k,z,rng.choice([junk,junk,brick,grate,'iron_bars','cracked_stone_bricks','cobblestone']))

# Pórtico, luzes e brasão acima da tribuna.
for x in range(-5,6):
    for z in (30,31):
        for y in range(8,12):
            put(x,y,z,copper if y in (8,11) else tile)
    pillar(x,30,7,7,'iron_bars')
for x in (-4,0,4):
    pillar(x,29,8,8,trim)
    put(x,7,29,'lantern')
for x in range(-9,10):
    pillar(x,-29,4,15,tile if abs(x)<9 else copper)
    put(x,16,-29,trim)
for i,row in enumerate(['###############',' ############# ','   ##########  ','     #####     ','     #####     ','    #######    ','   #########   ']):
    for j,c in enumerate(row):
        if c=='#': put(j-7,13-i,-28,trim)
for x in (-7,7):
    pillar(x,-24,4,8,brick)
    put(x,9,-24,copper)
    put(x,10,-24,'lantern')

# Duas gruas de treliça com cabos e cargas suspensas fora do campo central.
for sign in (-1,1):
    z=sign*10
    x=sign*24
    for dx in (-1,1):
        for dz in (-1,1):
            for y in range(1,17):
                put(x+dx,y,z+dz,trim if y%4==0 else tile)
    for y in range(3,16):
        put(x+sign*(y%4-1 if y%4<3 else 0),y,z+1,grate)
    for n in range(-4,12):
        u=x-sign*n
        put(u,16,z,copper)
        put(u,17,z,grate if n%2 else 'iron_bars')
        if n<0: put(u,15,z,brick)
    pillar(sign*13,z,10,15,'iron_chain')
    for i in (-1,0,1):
        for j in (-1,0,1):
            put(sign*13+i,9,z+j,grate if i*j else junk)
    put(sign*13,8,z,'lantern')

# Recipientes isolados e acessíveis pelo lado de dentro.
containers=[]
for ring,n in [(13,12),(20,20),(27,24)]:
    for i in range(n):
        angle=(i+.5)*2*pi/n
        x,z=round(ring*sin(angle)),round(ring*cos(angle))
        if abs(x)<=2 or abs(z)<=2 or (z<=-18 and abs(x)<=11): continue
        if abs(abs(x)-24)<=2 and abs(z-10*(1 if x>0 else -1))<=2: continue
        y=0 if ring==13 else 1
        for dx in (-1,0,1):
            for dz in (-1,0,1):
                pillar(x+dx,z+dz,-1,y-1,'cobblestone')
                pillar(x+dx,z+dz,y,y+3,'air')
        block=rng.choice(['chest','barrel'])
        put(x,y,z,block)
        containers.append((x,y,z))

def write(category,body):
    path=BP/category/(name+'.json')
    path.write_text(json.dumps(body,indent=2)+'\n',encoding='utf8')

def worldgen(folder,key,**args):
    write('worldgen/'+folder,{'format_version':'1.21.100','minecraft:'+key:{
        'description':{'identifier':NS+':'+name},**args}})

worldgen('structures','jigsaw',step='surface_structures',
         biome_filters=[dict(test='has_biome_tag',value='plains')],
         terrain_adaptation='beard_box',start_pool=NS+':'+name,max_depth=1,
         heightmap_projection='world_surface',start_height=dict(type='constant',value=dict(absolute=-4)))
worldgen('template_pools','template_pool',elements=[dict(weight=1,element=dict(
    element_type='minecraft:single_pool_element',location=NS+'/'+name,projection='rigid'))])
worldgen('structure_sets','structure_set',placement=dict(type='minecraft:random_spread',
    salt=1951835,separation=18,spacing=46,spread_type='linear'),structures=[dict(structure=NS+':'+name,weight=1)])

def item(id,weight=1,maximum=1):
    out=dict(type='item',name=id if ':' in id else 'minecraft:'+id,weight=weight)
    if maximum>1: out['functions']=[dict(function='set_count',count=dict(min=1,max=maximum))]
    return out

prizes=[item('echo_shard',4,3),item('end_rod',3,5),item('shulker_shell',2,2),
        item(NS+':broken_totem',2),item('diamond_ore'),item('gold_ore',3,4),item('iron_ore',4,6),
        item('iron_chestplate'),item('diamond_boots'),item('iron_axe'),item('diamond_pickaxe')]
prizes.extend(item('music_disc_'+disc) for disc in ['cat','stal','blocks','mall'])
write('loot_tables/chests',dict(pools=[
    dict(rolls=1,entries=[item(NS+':junk',1,9)]),
    dict(rolls=1,entries=[dict(type='empty',weight=4*sum(e['weight'] for e in prizes)),*prizes])]))

palette={}
indices=[-1]*(size*height*size)
data={}
for (x,y,z),block in cells.items():
    i=((x+31)*height+y+floor)*size+z+31
    full=block if ':' in block else 'minecraft:'+block
    indices[i]=palette.setdefault(full,len(palette))
    if block in ('chest','barrel'):
        data[str(i)]={'block_entity_data':dict(id=block.capitalize(),x=x+31,y=y+floor,z=z+31,
            LootTable='loot_tables/chests/lixao.json')}
assert len(data)==len(containers)>=32
assert all(cells[x,y+1,z]=='air' for x,y,z in containers)
entries=[dict(name=k,states={},version=18168865) for k in palette]
payload=dict(format_version=1,size=[size,height,size],structure_world_origin=[0,0,0],
    structure=dict(block_indices=[indices,[palette['minecraft:air'] if i>=0 else -1 for i in indices]],entities=[
            dict(identifier=NS+':anvil_king',Pos=[31.5,float(floor+1),31.5],
                 Attributes=[dict(Name='minecraft:health',Base=500.,Current=500.,DefaultMax=500.,DefaultMin=0.,Max=500.,Min=0.)],
                 Motion=[0.,0.,0.],Rotation=[0.,0.],Tags=['eb_lixao_king'])],
        palette=dict(default=dict(block_palette=entries,block_position_data=data))))
(BP/'structures'/NS/'lixao.mcstructure').write_bytes(b'\x0a\0\0'+tag(payload)[1])
print(len(data),'recipientes')
