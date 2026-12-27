# Prompt 14: Reduzir tempo de quebra das fogueiras ensebadas

Arquivos:
- `EB_behavior_pack/blocks/smokeless_campfire.json`
- `EB_behavior_pack/blocks/smokeless_campfire_off.json`
- `EB_behavior_pack/blocks/smokeless_soul_campfire.json`
- `EB_behavior_pack/blocks/smokeless_soul_campfire_off.json`

Problema: o tempo de quebra está anormalmente longo (2 segundos), inclusive com machado.

Ação: alterar `minecraft:destructible_by_mining.seconds_to_destroy` de `2` para `0.5` em todos os 4 arquivos.

Não alterar: nenhum outro componente.

Saída esperada: fogueiras ensebadas quebram rapidamente, como uma fogueira vanilla.