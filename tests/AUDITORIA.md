# Enormous Bedrock 3.2.0 • auditoria da main

Para entregar o pacote atualizado, execute `python tests/build_test.py` na raiz de NOSSOMOD. Inclua a rodada rápida na resposta.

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

- BP e RP 3.2.0. Validação estática, checagem dos 22 scripts e [suíte de 88 testes](mechanics.test.mjs) com [simulação da API](bedrock.mjs). A validação estática não inicializa o registro do jogo.
- Na 2.2.5, a infusão por itens soltos funcionou e o log ficou limpo. Nomes, ícones e interação da grade continuaram pendentes.
- Na 2.0.4 o núcleo já podia ser colocado, mas aparecia quadriculado. O PNG terminava no meio de um bloco IDAT. Ritual, altar, sucção e captura funcionaram. Bigorna, iluminação e britadeira falharam. Elytra e TPS ficaram pendentes.
- Na 2.0.5 passaram importação, núcleo, ritual, altar, funil, britadeira, partículas do ovo e mana. Sem queda percebida de FPS ou TPS. A faixa preta e a falta de interação na bigorna bloquearam a elytra. Frascos e retorno aos núcleos geraram erros no log.
- Na 2.1.0 passaram bigorna, altar, infusão, gerador, frascos e recarga de chunks. A elytra recebeu a runa, mas acelerava a planagem. Regressão geral pendente.
- Na 2.1.1 passaram mana, ícones 3D, britadeira, funil e ovo. O ritual entregou o item sem as partículas esperadas. O voo travou a câmera e atravessou blocos.
- Na 2.2.0 passaram câmera, colisões, mana e desempenho. O voo oscilou. Os menus abriram vazios. Toque Suave recuperou o altar, e o pistão deslocou uma mesa. A reversão funcionou e foi posteriormente descartada.
- Na 2.2.1 passaram dependências recíprocas, partículas e recompensa do cálice. Os menus voltaram a exibir elementos. O voo ainda tremia e a descida falhou. O lamento foi aprovado como base do coro.
- Na 2.2.2 o jogador morreu de queda quando a mana acabou a menos de dois blocos do chão. A descida funcionou com tremor residual. O coro foi aprovado, e a destruição sem drops passou inclusive com pistão.
- Na 2.2.3 os testes confirmam a aplicação preventiva e o fim da renovação de Queda Lenta. A simulação não reproduz o cálculo de dano do motor. Os testes também conferem a ordem da mochila, a confirmação da bigorna, o bloqueio das ofertas e o som da britadeira.
- Referências da Microsoft para [componentes de bloco](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/blockcomponenttypes?view=minecraft-bedrock-stable) e [resistência do item ao fogo](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_fire_resistant?view=minecraft-bedrock-stable).

## Seis regressões corrigidas

| Local | Antes | Agora |
| --- | --- | --- |
| main.js | Ritual ausente | Import único de hell_core_press |
| golden_egg | Evento inexistente travava a inicialização | Colocação nativa seguida de conversão, sem segundo débito |
| golden_egg | isValid chamado como função | Booleano, verificação do alvo e reversão da troca em falha |
| hell_core_piston | Dependia de pulso externo | Contato direto com o núcleo, agora fonte de força 1 |
| hell_core_piston | Drop após falha de remoção | Confirma ar antes de gerar o drop |
| passive | Quatro argumentos de impulso | Velocidade ajustada com câmera livre, sem teleporte |

## Inventário e pontos de atenção

- main.js alcança os 14 sistemas. Raiz com mana, combat e passive. crafting com hell_core_press, rune_altar e runes. world com golden_egg, hell_core_piston, hell_core_tick, morganite, totem_greed e vacuum_hopper. survival com durability e arrow_recovery. lib/workbench_inventory.js está fora do grafo. lib/durability.js é auxiliar do sistema homônimo.
- config.js centraliza oito runas, três tiers, mana, morganita, núcleo, ovo, totem, funil e durabilidade. IDs e ingredientes de runas únicos. passive importa mana, já importado em main. ESM compartilha a instância.
- A extração depende de o add-on ter observado a configuração do gerador. Sem identificação, a troca é recusada. A conversão de bloco recém-colocado é separada da extração. Se falhar, o bloco vazio permanece no local. O drop da galinha remove a entidade de ovo próxima inteira se encontrada.
- O ritual verifica Nether e pelo menos seis blocos de areia ou terra das almas, sem consultar o bioma. O altar percorre altares ativos a cada 10 ticks. O altar e o ritual usam enormousbedrock:soul do RP. Cada bigorna consulta somente itens sobre ela a cada 10 ticks.

## Skills e suporte

15 pastas em ../.agents/skills/ com SKILL.md e agents/openai.yaml, 11 Mojang e 4 bedrock-*. Somente quatro entradas lidas.

- [Validação local](../../.agents/skills/bedrock-validation-and-packaging/SKILL.md) e [check.py](../../.agents/skills/bedrock-validation-and-packaging/scripts/check.py)
- [Script API](../../.agents/skills/bedrock-script-api/SKILL.md)
- [Diagnóstico](../../.agents/skills/debug-addon/SKILL.md)
- [CLI](../../.agents/skills/creator-tools-cli/SKILL.md)

Sem skill específica, dependência ou suíte GameTest no projeto. bedrock_server e mct ausentes do PATH.

## Checklist in-game pendente

Importar diretamente no mesmo mundo com BP e RP 3.2.0 e log de conteúdo. Começar isolado, repetir com os mods parceiros. Registrar versão do jogo, erros e tempo de tick sob carga.

### Rodada rápida

- [ ] Comparar pistão, gerador, areia das almas, funil e núcleo com a mochila. Conferir nomes e quantidades em pilhas de 1, 3 e 12.
- [ ] Altar. Pegar uma runa, testar o encaixe errado e devolver à mochila. Encaixar runa e areia nos destinos destacados. Só a oferta escolhida deve cobrar.
- [ ] Bigorna. Pegar e encaixar os dois itens, cancelar e repetir. Somente a saída válida consome a runa. Repetir com itens soltos.
- [ ] Verificar os ícones originais dos dois totens e o log de conteúdo.

### Verificações detalhadas

- [ ] Confirmar inicialização sem exceções e carregamento do ritual antes dos demais testes. Inspecionar os três ícones e as traduções.
- [ ] Ovo dourado. Capturar vaca com pilha de dois ovos e com inventário cheio. Consumir uma unidade e entregar um ovo de vaca. Alvo inválido deve permanecer sem cobrança.
- [ ] Gerador. Extrair com ovo dourado e confirmar visual vanilla sem criatura. Minerar com Toque Suave e recolocar vazio. Sem o encantamento, nenhum gerador deve cair. Conferir migração de blocos antigos.
- [ ] Log. Lançar frascos de XP, afastar-se dos núcleos em bordas de chunk e voltar. Conferir ausência de InvalidEntityError e LocationInUnloadedChunkError.
- [ ] Bigorna e altar. Conferir traços roxos sem faixa preta. Segurar a elytra, abrir a bigorna, cancelar e repetir escolhendo Feiticeiro. Só a confirmação deve gastar uma runa.
- [ ] Galinha. Conferir drop raro de 0,1% e se uma pilha de ovos próxima é removida indevidamente. Uma amostra curta sem drop é inconclusiva.
- [ ] Britadeira. Comparar pistão comum e grudento, com e sem núcleo. Testar alvo encostado no pistão e alvo na frente do braço estendido. Conferir um drop por remoção, ausência de energia residual e tempo de tick com várias máquinas.
- [ ] Cálice. No vale das almas do Nether cercar lava com obsidiana chorona nas quatro laterais e embaixo. Manter seis blocos de almas próximos. Sacrificar cinco mobs junto à lava. Confirmar partículas sem erros Molang, contador, raio, um núcleo após 40 ticks e com fogo no centro, lava removida, obsidiana normal e areia convertida em terra. Repetir fora do vale e no Overworld como controles.
- [ ] Altar. Mesa de encantamentos sobre núcleo, UI única com custos de 5/15/30 níveis. Cancelar, faltar XP ou ingrediente sem débito. Sucesso consome uma runa vazia e uma areia das almas. Verificar livro, partículas, raio, desmontagem e custo com zero e vários altares.
- [ ] Morganita. Quebrar sculk e pedra de controle. Conferir fragmento, som e taxa configurada de 50% em série.
- [ ] Runas. Jogar runa e espada na bigorna sobre núcleo. Conferir lore único, consumo, pilhas, repetição e desempenho com muitos itens.
- [ ] Combate. Guerreiro cura 2 até o máximo. Testar nobre contra fogo e queda, inclusive dano letal.
- [ ] Passivas. Conferir resistência com duas e quatro peças de guerreiro, regeneração imortal, velocidade na água e voo com gasto de 1 de mana por segundo.
- [ ] Mana. Verificar barra, +1 por segundo, +2 com capacete de feiticeiro, +5 por abate e teto inicial de 20.

- [ ] Confirmar desgaste por fogo e imunidade, flechas recuperadas após abate e restauração pelo totem em mundo de teste.
