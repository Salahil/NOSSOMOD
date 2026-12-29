from pathlib import Path
import json

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'EB_behavior_pack/items/tempered'
OUT.mkdir(exist_ok=True)
# material, base uses, mining speed, sword damage bonus, enchantability
for mat, uses, speed, damage, value in [
    ('copper', 190, 5, 5, 13), ('iron', 250, 6, 6, 14), ('golden', 32, 12, 4, 22),
    ('diamond', 1561, 8, 7, 10), ('netherite', 2031, 9, 8, 15)
]:
    metal = 'gold' if mat == 'golden' else mat
    for kind, penalty in [('sword', 0), ('axe', 1), ('pickaxe', 2), ('shovel', 3), ('hoe', damage)]:
        for stage, rate in [(2, speed), (4, 24), (5, 100)]:
            name = f'{mat}_{kind}'
            slug = f'tempered_{stage}_{name}'
            tags = ['minecraft:is_tool', 'minecraft:is_'+kind, 'minecraft:'+metal+'_tier']
            if kind != 'sword':
                tags.append('minecraft:digger')
            rule = f"q.any_tag('minecraft:is_{kind}_item_destructible')"
            speeds = [{'block': {'tags': rule}, 'speed': rate}]
            if kind == 'sword':
                speeds.append({'block': 'minecraft:web', 'speed': 15 if stage == 2 else rate})
            if kind == 'pickaxe':
                speeds.insert(0, {'block': 'minecraft:stone', 'speed': rate})
            c = {
                'minecraft:display_name': {'value': 'item.enormousbedrock:'+name+'.name'},
                'minecraft:icon': 'eb_tempered_'+name,
                'minecraft:max_stack_size': 1, 'minecraft:hand_equipped': True,
                'minecraft:damage': damage-penalty,
                'minecraft:tags': {'tags': tags},
                'minecraft:durability': {'max_durability': (uses*3+1)//2},
                'minecraft:enchantable': {'slot': kind, 'value': value},
                'minecraft:digger': {'use_efficiency': True, 'destroy_speeds': speeds},
                'minecraft:repairable': {'repair_items': [{
                    'items': ['minecraft:'+metal+('' if mat=='diamond' else '_ingot')],
                    'repair_amount': round(uses*1.5/4)
                }]}
            }
            if mat == 'netherite':
                c['minecraft:fire_resistant'] = {}
            data = {'format_version': '1.26.50', 'minecraft:item': {
                'description': {'identifier': 'enormousbedrock:'+slug}, 'components': c}}
            (OUT/(slug+'.json')).write_text(json.dumps(data, indent=2)+'\n', encoding='utf8')
