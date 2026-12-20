# Enormous Bedrock 2.0.1 • auditoria da main

## Reproduzir em NOSSOMOD/ com Node 22 e Python

```powershell
node --experimental-vm-modules --test tests/mechanics.test.mjs
Get-ChildItem EB_behavior_pack/scripts -Recurse -Filter *.js | ForEach-Object { node --check $_.FullName }
python tests/check.py --bp EB_behavior_pack --rp EB_resource_pack --vanilla '../material - minecraft base/bedrock-samples-main/resource_pack' --strict
```

Para repetir a checagem de tipos sem instalar dependências nos packs, rode em PowerShell a partir do mesmo diretório.

```powershell
$t = New-Item -ItemType Directory -Path "$env:TEMP/eb-check-$([guid]::NewGuid())"
Copy-Item EB_behavior_pack/scripts "$t/scripts" -Recurse
npm.cmd install --prefix $t.FullName --ignore-scripts --no-audit --no-fund typescript@5 @minecraft/server@2.0.0 @minecraft/server-ui@2.0.0
Push-Location $t
try {
  node node_modules/typescript/bin/tsc --allowJs --checkJs --noEmit --skipLibCheck --target es2022 --module esnext --moduleResolution node (Get-ChildItem scripts -Recurse -Filter *.js).FullName
} finally { Pop-Location }
```

## Resultado

- BP e RP 2.0.1 com UUID da dependência correto. Sintaxe válida nos 19 JS e nos 64 JSON do BP e 26 do RP. Nenhum import repetido ou módulo local faltante.
- [Suíte](mechanics.test.mjs) com [simulação da API](bedrock.mjs) em memória. Antes, 17 de 23 passaram. Agora, os 23 originais e mais 14 regressões passam. O mock não fornece o antigo evento de colocação. O teste de extração simula um gerador cujo tipo de criatura é legível.
- Validação estrita local aprovada sem avisos. O atlas usa as texturas de bloco empty_spawner, hell_core e rune_altar_top. Os quatro avisos restantes do validador compartilhado são falsos positivos de herança, detalhados abaixo.
- TypeScript com server e server-ui 2.0.0 passou de 15 diagnósticos para zero. golden_egg (2) usa apenas colocação posterior e validade booleana. combat (2) usa EquipmentSlot e entityHurt posterior. Isso permite compensar dano, sem garantir proteção contra dano letal. durability (7) usa EquipmentSlot e onFireTicksRemaining. arrow_recovery (2) valida contador inteiro. totem_greed (1) e workbench_inventory (1) filtram dados de tipo incorreto antes de JSON.parse.

## Geometrias de armadura

A base bedrock-samples-main/version.json indica 1.26.20.4. Não há schema específico de attachable ou geometria em metadata/json_schemas. Conferimos cada ID de description.geometry.default no RP com o attachable chainmail equivalente na linha 15 e a definição em resource_pack/models/mobs.json da base vanilla.

| EB_resource_pack/attachables | ID apontado como ausente | mobs.json | Base herdada |
| --- | --- | --- | --- |
| bone_boots.json:15 | geometry.humanoid.armor.boots | 686 | geometry.humanoid.armor1 |
| bone_chestplate.json:15 | geometry.humanoid.armor.chestplate | 670 | geometry.humanoid.armor1 |
| bone_helmet.json:15 | geometry.humanoid.armor.helmet | 661 | geometry.humanoid.armor1 |
| bone_leggings.json:15 | geometry.humanoid.armor.leggings | 678 | geometry.humanoid.armor2 |

O [validador compartilhado](../../.agents/skills/bedrock-validation-and-packaging/scripts/check.py) na linha 145 indexa a chave inteira `filha:base` e retorna código 1 em modo estrito. As bases armor1 e armor2 estão nas linhas 621 e 695. A [entrada local](check.py) reconhece também o nome da filha em mobs.json 1.8.0, em memória. A mesma validação retorna código 0. Em cópia temporária, substituir o ID do capacete por geometry.humanoid.armor.invalid produziu um aviso e código 1, como esperado.

## Seis regressões corrigidas

| Local | Antes | Agora |
| --- | --- | --- |
| main.js | Ritual ausente | Import único de hell_core_press |
| golden_egg | Evento inexistente travava a inicialização | Colocação nativa seguida de conversão, sem segundo débito |
| golden_egg | isValid chamado como função | Booleano, verificação do alvo e reversão da troca em falha |
| hell_core_piston | Quebra ao colocar núcleo sem sinal | Expansão real ou energia positiva conferida após dois ticks |
| hell_core_piston | Drop após falha de remoção | Confirma ar antes de gerar o drop |
| passive | Quatro argumentos de impulso | Vetor horizontal da visão × 0,6 e componente vertical × 0,4 |

## Inventário e pontos de atenção

- main.js importa 13 dos 13 sistemas. Raiz com mana, combat e passive. crafting com hell_core_press, rune_altar e runes. world com golden_egg, hell_core_piston, morganite, totem_greed e vacuum_hopper. survival com durability e arrow_recovery. lib/workbench_inventory.js está fora do grafo. lib/durability.js é auxiliar do sistema homônimo.
- config.js centraliza oito runas, três tiers, mana, morganita, núcleo, ovo, totem, funil, pistões e durabilidade. IDs e ingredientes de runas únicos. passive importa mana, já importado em main. ESM compartilha a instância.
- A extração depende de o gerador expor a criatura. Sem identificação, a troca é recusada. A conversão de bloco recém-colocado é separada da extração. Se falhar, o bloco vazio permanece no local. O drop da galinha remove a entidade de ovo próxima inteira se encontrada.
- O ritual verifica Nether e pelo menos seis blocos de areia ou terra das almas, sem consultar o bioma. O altar percorre altares ativos a cada 10 ticks. A partícula enormousbedrock:rune_altar_particle não foi localizada no RP. runes varre itens nas dimensões com jogadores a cada 20 ticks.

## Skills e suporte

15 pastas em ../.agents/skills/ com SKILL.md e agents/openai.yaml, 11 Mojang e 4 bedrock-*. Somente quatro entradas lidas.

- [Validação local](../../.agents/skills/bedrock-validation-and-packaging/SKILL.md) e [check.py](../../.agents/skills/bedrock-validation-and-packaging/scripts/check.py)
- [Script API](../../.agents/skills/bedrock-script-api/SKILL.md)
- [Diagnóstico](../../.agents/skills/debug-addon/SKILL.md)
- [CLI](../../.agents/skills/creator-tools-cli/SKILL.md)

Sem skill específica, dependência ou suíte GameTest no projeto. bedrock_server e mct ausentes do PATH. Sem alteração nos manifests.

## Checklist in-game pendente

Usar mundo descartável, BP e RP 2.0.1 e log de conteúdo. Começar isolado, repetir com os mods parceiros. Registrar versão do jogo, erros e tempo de tick sob carga.

### Rodada rápida

- [ ] Armadura de osso. Equipar as quatro peças em terceira pessoa, caminhar e agachar. Conferir encaixe, textura e brilho com encantamento.
- [ ] Ritual. No Nether, conferir que quatro almas não completam o cálice e a quinta gera raio, exaustão e exatamente um núcleo.
- [ ] Ovo dourado. Capturar uma criatura, extrair de gerador identificável e repetir com alvo inválido. Verificar troca unitária e nenhum débito em falha.
- [ ] Britadeira. Confirmar zero quebra sem energia e um drop por bloco removido ao ativar. Desligar e conferir que a máquina para.
- [ ] Elytra de Feiticeiro. Conferir direção, subida e custo de 0,2 de mana por impulso. Sem saldo, nenhum impulso.
- [ ] TPS. No mesmo local, medir 60 s em repouso e 60 s com várias britadeiras e altares ativos. Registrar TPS médio, mínimo, quantidade de máquinas e recuperação ao desligar. Sem medidor, marcar como não medido.

### Verificações detalhadas

- [ ] Confirmar inicialização sem exceções e carregamento do ritual antes dos demais testes. Inspecionar os três ícones e as quatro peças de armadura.
- [ ] Ovo dourado. Capturar vaca com pilha de dois ovos e com inventário cheio. Consumir uma unidade e entregar um ovo de vaca. Alvo inválido deve permanecer sem cobrança.
- [ ] Gerador. Extrair de spawner de zumbi, verificar ovo e bloco vazio. Recolocar por cima e pela lateral sem duplicar cobrança. Se o tipo não for legível, preservar tudo.
- [ ] Galinha. Conferir drop raro de 0,1% e se uma pilha de ovos próxima é removida indevidamente. Uma amostra curta sem drop é inconclusiva.
- [ ] Britadeira. Comparar pistão comum e grudento, com e sem núcleo. Colocar núcleo, desligar alavanca e retrair sem quebra. Pulsar com obsidiana a um e dois blocos. Verificar perda de energia durante os dois ticks da alavanca. Conferir um drop por remoção, ausência de energia residual e tempo de tick com várias máquinas.
- [ ] Cálice. No vale das almas do Nether cercar lava com obsidiana chorona nas quatro laterais e embaixo. Manter seis blocos de almas próximos. Sacrificar cinco mobs junto à lava. Confirmar contador, raio, um núcleo após quatro ticks, lava removida, obsidiana normal e areia convertida em terra. Repetir fora do vale e no Overworld como controles.
- [ ] Altar. Mesa de encantamentos sobre núcleo, UI única com custos de 5/15/30 níveis. Cancelar, faltar XP ou ingrediente sem débito. Sucesso consome uma runa vazia e uma areia ou terra das almas. Verificar livro, partículas, raio, desmontagem e custo com zero e vários altares.
- [ ] Morganita. Quebrar sculk e pedra de controle. Conferir fragmento, som e taxa configurada de 50% em série.
- [ ] Runas. Jogar runa e espada na bigorna sobre núcleo. Conferir lore único, consumo, pilhas, repetição e desempenho com muitos itens.
- [ ] Combate. Guerreiro cura 2 até o máximo. Testar nobre contra fogo e queda, inclusive dano letal.
- [ ] Passivas. Conferir resistência com duas e quatro peças de guerreiro, regeneração imortal, velocidade na água e impulso da elytra com gasto de 0,2 de mana.
- [ ] Mana. Verificar barra, +1 por segundo, +2 com capacete de feiticeiro, +5 por abate e teto inicial de 20.

- [ ] Confirmar desgaste por fogo e imunidade, flechas recuperadas após abate e restauração pelo totem em mundo de teste.
