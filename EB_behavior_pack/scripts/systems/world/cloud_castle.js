// Fortaleza dos Ventos. Cada seção tem 21 × 21 colunas, sem sobreposição.
const verdigris="waxed_oxidized_cut_copper",copper="waxed_exposed_cut_copper";
const paving="tuff_bricks",trim="smooth_quartz",lamp="sea_lantern";
const squares=[[0,0],[0,1],[1,0],[0,-1],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]];
export function sectionBounds(index){
    const [i,j]=squares[index];
    return {x:i*21-10,z:j*21-10};
}
export function castleSection(index){
    const corner=sectionBounds(index),blocks=[];
    for(let x=corner.x;x<=corner.x+20;x++) for(let z=corner.z;z<=corner.z+20;z++){
        const ax=Math.abs(x),az=Math.abs(z),d=Math.hypot(x,z);
        const near=Math.min(ax,az),far=Math.max(ax,az);
        const seed=Math.abs((x*3917+z*6197+x*z*11)%101);
        const tower=Math.hypot(ax-17,az-17);
        if(d>29+Math.sin(x*.5)+Math.cos(z*.9) && tower>6 && !(near<=4 && far<=31)) continue;
        const column=new Map();
        const put=(y,id)=>column.set(y,id);
        const depth=Math.max(3,Math.floor(14-d*.4+Math.sin(x*.63)*1.3+Math.cos(z*.4)));
        for(let h=1;h<=depth;h++) put(-h,h<=2?paving:h===depth && seed<14?"moss_block":seed%3?"stone":"calcite");
        if(d<6 || tower<3){
            const drop=Math.floor((d<6?24-2*d:14-2*tower)+seed%3);
            for(let h=depth+1;h<=drop;h++) put(-h,h===drop?lamp:h%4?verdigris:"chiseled_tuff_bricks");
        }
        const path=near<=2 || (d>=12 && d<=15) || Math.abs(ax-az)<=1;
        put(0,path?(near===2?copper:seed%9?trim:lamp):"grass_block");
        if(!path && d>11 && d<25 && seed<32) put(1,["poppy","flowering_azalea","oxeye_daisy","cornflower","fern"][seed%5]);
        // Muralha circular com portões nas quatro direções e ameias espaçadas.
        if(d>=25 && d<27 && near>2){
            for(let y=1;y<=4;y++) put(y,y===4?trim:seed%6?paving:"mossy_stone_bricks");
            if((ax+az)%4<2) put(5,"chiseled_tuff_bricks");
        }
        if(far>=25 && far<=26 && near<=3){
            if(near===3) for(let y=1;y<=7;y++) put(y,y===4?lamp:"quartz_pillar");
            put(near===2?6:7,trim);put(8,verdigris);
        }
        if(near===3 && far>=27) put(1,far===31?lamp:trim);
        // Escadarias para as passarelas da muralha.
        if(ax>=6 && ax<=8 && az>=21 && az<=25){
            for(let y=1;y<=az-20;y++) put(y,"stone_bricks");
        }
        // Jardins suspensos, fora dos eixos de circulação.
        const tree=Math.hypot(ax-9,az-17);
        if(tree<3.4){
            if(tree===0) for(let y=1;y<=6;y++) put(y,"oak_log");
            for(let y=4;y<=8;y++) if(tree+Math.abs(y-6)*.8<=3.3 && (tree || y>6))
                put(y,seed%3?"azalea_leaves":"azalea_leaves_flowered");
        }
        // Quatro torres de vigia com portas voltadas para o pátio.
        if(tower<5.6){
            const roof=x*z>0?16:12;
            put(0,paving);
            if(tower>=3.6 && tower<4.9){
                for(let y=1;y<roof;y++){
                    if(y<=4 && ((ax<17 && Math.abs(az-17)<=1)||(az<17 && Math.abs(ax-17)<=1))) continue;
                    const slit=(ax===17 || az===17) && (y%6===1 || y%6===2 || y%6===3);
                    put(y,y%6===0?trim:slit?"light_blue_stained_glass":seed%5?paving:"stone_bricks");
                }
            }
            put(roof,trim);
            const cap=roof+1+Math.floor((5.6-tower)*1.55);
            put(cap,tower===0?lamp:verdigris);put(cap-1,tower===0?copper:verdigris);
            if(tower===0) put(cap+1,"lightning_rod");
        }
        // Salão central octogonal com arcadas, anéis de cobre e cúpula de vidro.
        const oct=Math.max(far,(ax+az)*.72);
        if(oct<=11){
            if(!d) put(-1,"chest");
            put(0,d<2?lamp:near===2?copper:"quartz_bricks");
            if(oct<=9.6 && oct>=8.5){
                for(let y=1;y<=17;y++){
                    if(near<=2 && y<8-Math.floor(near/2)) continue;
                    if(near>=5 && near<=6 && y<6) continue;
                    const window=near<=1 || near===5;
                    put(y,y===8 || y===15?copper:window && y>9 && y<15?"light_blue_stained_glass":
                        near===3 || near===6?"quartz_pillar":y%5===0?trim:paving);
                }
            }
            if(oct<=10.5 && oct>=7.4) for(const y of [9,17]) put(y,trim);
            if(oct<=10.5){
                const top=18+Math.floor(Math.sqrt(111-oct*oct));
                const rib=near===0 || ax===az || top===28;
                const low=Math.floor(Math.sqrt(Math.max(0,111-(oct+1)**2)))+18;
                for(let y=low;y<=top;y++) put(y,rib?verdigris:"light_blue_stained_glass");
                if(rib) put(low-1,copper);
                if(!d){
                    for(let y=20;y<=26;y++) put(y,"quartz_pillar");
                    put(19,lamp);
                }
            }
            if(d<=1.5) for(let y=29;y<=32;y++) put(y,y===31?lamp:verdigris);
            if(!d) for(let y=33;y<=37;y++) put(y,y===37?lamp:"quartz_pillar");
        }
        for(const [y,id] of column) blocks.push({x,y,z,id:"minecraft:"+id});
    }
    return blocks.sort((a,b)=>a.y-b.y);
}
export function guards(d,x,z,level=192){
    for(const [kind,dx,dz] of [["minecraft:iron_golem",0,13],["minecraft:iron_golem",0,-13],
        ["enormousbedrock:scrap_golem",13,0],["enormousbedrock:scrap_golem",-13,0]]){
        const at={x:x+dx+.5,y:level+1,z:z+dz+.5};
        if([0,1,2].every(n=>d.getBlock({...at,y:at.y+n})?.isAir)) d.spawnEntity(kind,at);
    }
}
