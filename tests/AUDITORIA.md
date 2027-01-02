# Enormous Bedrock 10.53.0 • auditoria da main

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
npm.cmd install --prefix $t.FullName --ignore-scripts --no-audit --no-fund typescript@5 @minecraft/server@2.6.0 @minecraft/server-ui@2.0.0 @minecraft/server-graphics@1.0.0
Push-Location $t
try {
  node node_modules/typescript/bin/tsc --allowJs --checkJs --noEmit --skipLibCheck --target es2022 --module esnext --moduleResolution node (Get-ChildItem scripts -Recurse -Filter *.js).FullName
} finally { Pop-Location }
```

## Resultado

- BP e RP 10.53.0. Validação estática, checagem dos 78 scripts e [suíte de 400 testes](mechanics.test.mjs) com [simulação da API](bedrock.mjs). A validação estática não inicializa o registro do jogo.
- Na 5.17.2, o usuário confirmou viagens curtas, longas, ao próprio pilar e no Nether, com cobrança única. Na Superfície, confirmou chegadas a céu aberto sobre copas, montanhas, rios e oceanos. A versão 6.17.0 mantém esse comportamento.
- Na 3.3.1, a rodada de saída pelo X passou em jogo nas duas estações.
- Na 3.3.0, o usuário confirmou legibilidade, requisitos e log limpo. O botão sem combinação fechava a bigorna.
- Na 3.2.1, os dois totens passaram no teste visual em jogo, sem erros de textura ou log.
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

- main.js alcança os 15 sistemas. Raiz com mana, combat e passive. crafting com hell_core_press, rune_altar e runes. world com copper_hopper, golden_egg, hell_core_piston, hell_core_tick, morganite, totem_greed e vacuum_hopper. survival com durability e arrow_recovery. lib/workbench_inventory.js está fora do grafo. lib/durability.js é auxiliar do sistema homônimo.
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

Importar diretamente no mesmo mundo com BP e RP 4.7.0 e log de conteúdo. Começar isolado, repetir com os mods parceiros. Registrar versão do jogo, erros e tempo de tick sob carga.

Na 3.5.0, o teste manual confirmou Guerreiro, Feiticeiro e Imortal no peitoral, transporte de itens soltos e de recipientes, oxidação, raspagem e parada oxidada. O funil ainda enviava itens com redstone e não tinha painel.

Na 3.6.0, o teste manual confirmou capacidade, armazenamento com e sem saída, trava por redstone, partículas, som e persistência sem mudar a fase. A tela sobrepôs dois menus. A cera expulsou itens e a raspagem e a oxidação causaram perda. Não houve queda expressiva de FPS na fileira com núcleos.

Na 3.7.0, o usuário confirmou inventário nativo e arraste, persistência ao recarregar, sucção, trava e mineração sem duplicação. O título aparecia como Desconhecido e a entidade interceptava favo e machado. No carrinho passaram curvas, aceleração, ativador, coleta e envio para cima. O log registrou erros em deals_damage e na animação vanilla.

Na 3.7.2, o usuário confirmou o ícone, a faixa, a receita e a conservação dos itens ao tratar o funil. O carrinho deslizava de lado em curvas e não inclinava em rampas, sem erros no log. A ferramenta tinha prioridade mesmo de pé.

Na 3.7.3, as interações com Shift e os inventários funcionaram. A etiqueta do funil apareceu no mundo. O carrinho tremeu em curvas e inclinou para o lado oposto ao da rampa. A faixa e o funil acompanharam a carroceria, sem erros de log ou perda perceptível de desempenho.

Na 3.7.4, o usuário confirmou curvas, subidas e descidas com faixa e funil alinhados. Transporte, trava por redstone, sucção e Shift passaram sem erros no log. Funis antigos ainda apresentaram problemas e o inventário mostrou “Desconhecido”. A 4.7.0 mantém o comportamento dessa rodada.

### Retorno da 7.23.0 e rodada da 7.24.0

Na 7.23.0, o usuário confirmou inventário, saque dos animais, três couros para uma Pele, produção de óleo, combustível, velas e coloração. Aprovou as laterais, as animações e o brilho das peças da Criação, com desalinhamento no acabamento superior da Ponte. Não relatou erros no log.

### Retorno da 7.24.0 e rodada da 7.24.1

O usuário confirmou a conversão entre uma Pele e três couros nos dois sentidos, melhora no encaixe da Ponte, orientação, pulsação e luzes do Motor. Relatou falhas de interação, nitidez e materiais do Cortador.

### Retorno da 7.24.1 e rodada da 7.24.2

O usuário confirmou as três entradas, o clique com mão vazia ou ocupada e a nitidez do Motor. A lâmpada continuou acesa mesmo após cinco pós. O item do Cortador apareceu corretamente na mão e no inventário. Na tela faltaram ícones e a textura do bloco ficou borrada.

### Retorno da 7.24.2 e rodada da 7.24.3

O usuário aprovou o sinal do Motor e confirmou que a serra gira. As máquinas tinham texturas com falhas. O cliente fechou ao interagir com o Cortador e a Fornalha do Diabo. Os logs de conteúdo da 7.24.2 não identificaram a causa. As duas interfaces usam mecanismos distintos.

- [ ] Conferir a engrenagem, a grade e as duas iluminações do Motor. A lâmpada deve continuar piscando.
- [ ] Conferir tampo, lateral inteira e movimento da lâmina do Cortador pelos dois lados.
- [ ] Abrir e fechar o Cortador várias vezes com a mão vazia e com uma tora. Conferir os ícones com itens vanilla e do mod. Selecionar, cancelar e retirar um corte sem perda de pilhas.
- [ ] Abrir e fechar a Fornalha do Diabo. Conferir entrada, produto, cinza e indicador na grade nativa. Fundir um ferro bruto e reabrir para conferir o estoque.
- [ ] Conferir aberturas de funis e trituradores e o log de conteúdo.

### Rodada da 7.25.0

O usuário confirmou ausência de novos erros na 7.24.3 e pediu inventário real. A tela do Cortador usa os controles de inventário e a coleção de itens do contêiner. Os seletores são itens técnicos que o script retira do cursor ou da mochila. A saída é um item normal coberto por uma reserva de madeira. O controlador de receitas do cortador vanilla permanece exclusivo dele.

- [ ] Abrir o Cortador em perfil clássico. Verificar título, entrada, saída, cursor, barra rápida, itens de outros packs e painel esquerdo vazio. Reorganizar a mochila sem fechar a tela.
- [ ] Inserir três toras, alternar cortes, escolher o mesmo corte para desfazer, retirar oito lajes e fechar. As duas toras restantes devem voltar. Repetir com o inventário cheio e verificar o excedente no chão.
- [ ] Conferir barcos e jangadas com e sem baú, mosaicos e ausência de barcos no Nether. Com uma tábua, conferir duas lajes. Não deve sobrar seletor na mochila, no chão ou no cursor.
- [ ] Testar Shift, divisão de pilha, retirada parcial, troca de espécie, saída pelo X e Esc e segundo jogador. Nenhum item de outra pessoa deve ser transferido.
- [ ] Abrir Fornalha, funis e cortador de pedra. Confirmar as telas originais e o log. Conferir o contato, as três grades, as luzes e a lâmpada piscando no Motor.

Execute `tests/build_machine_tiles.ps1 -MotorOnly` no Windows PowerShell para compilar o Motor e seus mapas MERS de `redstone engine new new exemples.png`. A compilação completa também requer `wood cutter exemples.png`. A tela usa o modelo de `resource_pack/ui/stonecutter_screen.json` de bedrock-samples local 1.26.20.4 e a [tela de contêiner da Mojang](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/ui/data_driven_container_screen.json) da referência mais recente. Veja [minecraft:block_entity](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/blockreference/examples/blockcomponents/minecraftblock_block_entity?view=minecraft-bedrock-stable) e [minecraft:crafting_table](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/blockreference/examples/blockcomponents/minecraftblock_crafting_table?view=minecraft-bedrock-stable). Para reconstruir os ícones e seletores, execute `tests/build_cut_icons.ps1` e `node --experimental-vm-modules tests/build_cut_selectors.mjs`. A simulação não instancia a interface do cliente.

### Rodada rápida

Na 6.21.0 o usuário confirmou o funcionamento dos cinco usos do óleo, log limpo, escadas aparentemente corretas e repetidor sem travamento ou atraso. As paredes ainda apresentavam aberturas e conexões indevidas.

- [ ] Montar e desmontar paredes retas nos dois eixos e fazer quinas. Conferir pontas sem lacunas, colisões e ausência de braços para flores, grama e lajes.
- [ ] Conferir minérios comuns e de ardósia, os dois produtos e as cadeias da matriz no README. Testar gelo, XP e poções.
- [ ] Em cópia do mundo, comparar slime, mel e magnetita nos dois modelos. Confirmar explosão de ambos com maça, obsidianas, rocha-mãe, ardósia reforçada e catalisador.
- [ ] Conferir os nomes das duas fogueiras e o log.

### Regressão de viagens

- [ ] Configurar a Porta na dimensão atual e viajar para perto, para longe e para o próprio pilar. Conferir a chegada a céu aberto na Superfície, a chegada abaixo do teto no Nether e a cobrança única pelo valor exibido.
- [ ] Gravar uma Fundação, cobrir a Ponte e usar o Totem de outra dimensão. Conferir o retorno lateral e o desconto com Pilar. Sem espaço disponível, confirmar que o saldo permanece intacto.

Na 4.15.1 o usuário confirmou o livro de receitas e a iluminação. O registro do comando de status falhou por conflito de namespace.

Na 4.15.0 o usuário confirmou a fabricação manual, os três elixires no suporte e a correção da mão esquerda. A receita não apareceu na busca mostrada.

Na 4.14.1 a fornalha pôde ser fabricada. A cinza equipava na mão secundária e o suporte não reconhecia o ingrediente.

Na 4.14.0 o usuário confirmou a conversão ampliada, o alcance, a chama e as brasas sem ressalvas.

Na 4.13.0 o usuário confirmou a conversão sem morte, o vínculo e a ausência de duplicação à noite. O contador continuou sem funcionar.

Na 4.12.0 o usuário confirmou a tela de efeitos e o funil. O temporizador estava estático, o zumbi exibia a morte e o rangente morria depois da invocação.

Na 4.11.0 a fornalha e o funil abriram com o layout correto, sem erros de log ou queda perceptível de desempenho. A moldura da consulta de efeitos ficou estreita demais.

Na 4.10.1 o usuário confirmou que os contêineres abriram sem crash, os baús funcionaram sob funis, o Rancor continuou ativo e o desempenho ficou estável. O comando completo foi desconhecido e faltaram as setas.

Na 4.10.0 houve travamentos ao abrir os dois contêineres. O Windows registrou três falhas de acesso no Minecraft.Windows.exe 1.26.71.1 com o mesmo deslocamento. A causa exata não foi isolada. A 4.10.1 retirou a personalização dos contêineres do RP.

Na 4.9.0 a tela por comando e o funil funcionaram sem erros de log. A fornalha continuou com três espaços em linha e o funil impediu a abertura do baú abaixo.

Na 4.8.4 o usuário aprovou o funil compacto, a ausência de mensagens do Rancor e o log limpo. A fornalha exibiu uma linha de três espaços sem setas.

Na 4.8.3 o usuário confirmou a textura, a fundição em 5 s e o log limpo. A interface abriu em tela cheia. Na 4.8.2 foram confirmados em jogo a interação e a mineração dos dois blocos, as conversões de vegetação, as partículas e o dano visível nos zumbis, a conversão em rangente e o log sem erros. As telas ficaram sobrepostas.

- [ ] Abrir o mundo e conferir que o registro dos comandos não gera CustomCommandError.
- [ ] Olhar diretamente para os pés e tocar duas vezes em agachar em até 10 ticks, no teclado e no controle. Conferir também `/enormousbedrock:status` e `/enormousbedrock:efeitos` sem efeitos, depois com cinza e elixir. Conferir ∞ e tempo restante, mirar um alvo, atualizar e usar Fechar. Combinar com efeito vanilla, conferir ícones, textos, detalhes por fonte e Voltar. Conferir Coragem em um alvo com a runa do Imperador.
- [ ] Conferir que olhar para cima não abre a tela. Conferir moldura de 320 × 200, textos legíveis, duas colunas e 12 cartões por página, navegação, atualização e seleção de detalhes. Conferir Rancor no Criativo sem dano ou bloqueio de cura e na Sobrevivência com dano. Abrir também altar e bigorna.
- [ ] Abrir baús simples e duplos sob funis comuns, oxidados e encerados. Conferir transporte pelos funis ativos.
- [ ] Alternar fornalha e funil de cobre encerado, de preferência em Clássico e Pocket. Repetir a abertura sem travar. Conferir no Clássico a chama central e as saídas empilhadas da fornalha e cinco espaços sem setas no funil. Arrastar pilhas em ambos.
- [ ] Cronometrar dois blocos de ferro bruto. Esperar cerca de 5 s para o primeiro e 10 s para os dois. Encher a saída de cinza durante o ciclo e confirmar pausa e retomada. Trocar a matéria-prima e conferir nova contagem. Conferir chama e brasas durante o ciclo, inclusive ao reabrir. Ambas devem parar durante bloqueios e ao terminar.
- [ ] Testar uma fornalha antiga com estoque e outra nova. Verificar os três espaços, o bloqueio da posição técnica e a quebra sem drop do indicador.
- [ ] Observar frente, laterais, topo e base em distâncias diferentes. Conferir contornos, grade, movimento da chama e log sem erros.

- [ ] Usar uma cópia com Recursos de Criador Futuros ativos. Montar a fornalha conforme o README. Conferir a ausência de erros Molang ao fundir ferro bruto.
- [ ] Sem materiais, buscar “Fornalha do Diabo” em todas as receitas da bancada. Com ingredientes na mochila, escolher a receita em Receitas Criáveis e fabricar o bloco.
- [ ] Com Visuais Vibrantes, colocar a fornalha junto a uma parede branca no escuro e conferir a luz azul-ciano.
- [ ] Mineração de pé e arraste nos dois blocos. Testar Clássico e Pocket. Conferir três posições na fornalha, cinco no funil, materiais incompatíveis recuperáveis sem ejeção e baús normais intactos.
- [ ] Dente-de-leão dourado vira rosa do Wither e comum vira olhoquídea. Confirmar partículas acima da grama e recortes em 32×32.
- [ ] Aplicar cinza sozinha, elixir sozinho e ambos ao zumbi. Verificar dano vermelho, almas, barra de ação livre do Rancor e fontes em /enormousbedrock:efeitos, sem duplicar o dano.

- [ ] Abrir fornalha antiga e nova, conferir migração, chama animada, inventário nativo, arrastar e dividir pilhas e processar a tabela do README. Recusar comida. Encher ambas as saídas separadamente, recarregar e esvaziar. Conferir pausa, retomada, funil sem cinza e quebra sem duplicação.
- [ ] Jogar cinza na lava, no fogo e junto a cacto. Conferir sobrevivência e remoção do cacto. Usar sobre madeira, folhas, grama, samambaia, musgo, flores e dente-de-leão de dia e à noite. Usar no ar não lança cinza.
- [ ] Segurar cinza e testar cura, armadura, Proteção e Guerreiro. Conferir 1 HP/s salvo mitigação rúnica. Soltar uma pilha junto ao zumbi e verificar uma unidade na mão. Aplicar Rancor a zumbi, aldeão zumbi, esqueleto, aldeão, mercador viajante, saqueador, vindicador, evocador e bruxa com toras pálidas a 10 e 11 blocos. Só deve surgir rangente até 10 blocos, sem animação de morte nem rosa.
- [ ] Conferir se apenas a madeira mais próxima vira coração. Manter o convertido dentro da nuvem e golpeá-lo. Conferir proteção, trilha de almas e vínculo após recarregar. Quebrar o coração e verificar o desaparecimento. Repetir à noite e verificar se surge outro rangente.
- [ ] Infundir água com olho de aranha fermentado no suporte. Manter três frascos de Fraqueza no suporte e inserir no espaço de ingrediente a cinza, a pólvora e o bafo do dragão, nessa ordem. Conferir que a cinza não equipa na mão esquerda e que a mochila fica intacta ao abrir o suporte. Verificar os três elixires e o retorno do frasco. Conferir consulta própria e do alvo por comando, almas e contorno da nuvem encolhendo. Conferir Vida Extra entre 5 e 10 s na tecla F. Trocar entre os três idiomas e conferir nomes, telas, runas, barra de ação e log.

- [ ] Minerar de pé com picareta pelo bico e pelas laterais. Mirar em funis novos e antigos depois de recarregar. Conferir ausência de nome flutuante e verificar se o título no inventário continua correto. Arrastar e dividir pilhas.
- [ ] De pé, abrir segurando favo ou machado sem tratar o bloco. Com Shift, encerar, remover cera, raspar e apoiar um bloco na lateral. Soltar Shift e reabrir. Conferir som, partículas, desgaste e consumo.
- [ ] Sem destino, manter cinco pilhas durante as trocas, oxidação natural e recarga. Conferir queda única ao minerar, sucção e trava externa.
- [ ] Fabricar com quatro fases ativas, comuns e enceradas. Conferir ícone sem fundo rosa na barra rápida e faixa de cobre nos quatro lados do carrinho, inclusive em movimento. Recusar as duas variantes totalmente oxidadas.
- [ ] Percorrer os quatro cantos e as rampas dos dois eixos nos dois sentidos, devagar e acelerado. Conferir diagonal de 45° sem tremor, inclinação paralela à rampa e alinhamento da faixa, parada e inversão sem meia-volta. Testar ativador, coleta, saída superior e log Molang.
- [ ] Validar Guardião e Nobre, escudo, lentidão, fraqueza, velocidade, limites por tier e voo.
- [ ] Testar Artífice, Imperador e flecha de Imortal. Conferir reparo, explosão, consumo, Coragem, mortos-vivos, saque e puxada.
- [ ] Testar Diabo, desgaste, saque e renascimento com peitoral a 1 de durabilidade.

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
- [ ] Combate. Testar maça e espada, cura, Lentidão, Fraqueza, Coragem e velocidade. Com quatro peças de Guerreiro e 20 de mana, medir redução de 16 para 1 antes das demais defesas.
- [ ] Passivas. Somar vida e mana, retirar peças e verificar limites. Testar escudo, mortos-vivos e desgaste do capacete. Feiticeiro na Elytra continua gastando 1 de mana por segundo de voo.
- [ ] Mana. Verificar barra, +1 por segundo, +1 também com capacete de feiticeiro, +5 por abate e teto inicial de 20.

- [ ] Confirmar desgaste por fogo e imunidade, flechas recuperadas após abate e restauração pelo totem em mundo de teste.

### Rodada da 7.25.1

Consulte a [análise das ferramentas de UI](CORTADOR_UI.md). A 7.25.0 exibiu a grade Pocket de 20 espaços e houve relato de sumiço de madeira.

- [ ] Abrir o Cortador nos dois perfis. Conferir painel à esquerda, entrada, saída, inventário e barra rápida. Se a grade genérica voltar, fechar e verificar o log de conteúdo.
- [ ] Colocar três toras, fechar sem escolher e contar três toras devolvidas. Repetir com Shift e com inventário cheio.
- [ ] Alternar receitas e retirar oito lajes. Confirmar duas toras restantes. Retirar duas de quatro tábuas e conferir as outras duas na saída.
- [ ] Conferir os demais contêineres e as linhas de diagnóstico `[EB Cortador]`.

### Rodada da 7.25.2

[Testes executados no cliente Windows 26.71](CORTADOR_UI.md). Repetir a rodada da 7.25.1 com o pacote de entrega. Conferir a devolução de ferro na entrada e de madeira na saída. Conferir a seleção de lajes, retirada de oito unidades e retorno de duas toras sem outra interação. O perfil Pocket e a coexistência com outros contêineres personalizados de 20 espaços precisam de avaliação separada.

### Rodada da 7.25.3

- [ ] Alternar entre Fornalha, Cortador, Funil e Triturador nos perfis Clássico e Pocket. Conferir rótulos da Fornalha, chama central durante a fundição, produto e cinza à direita, estoque ao reabrir e ausência de telas sobrepostas ou erros de log.
- [ ] Usar Shift+clique com três toras, retirar oito lajes e fechar. Duas toras devem voltar de imediato.
- [ ] Alimentar uma face por vez em repouso zero. Só a grade traseira inicia os pulsos e acende as quatro faces. Conferir emissão vermelha da grade e da frente com Visuais Vibrantes, mesmo em repouso 0 e 5.

### Rodada da 7.26.0

O jogador confirmou a alternância e o funcionamento das duas estações e aprovou a iluminação e a textura do motor na 7.25.3. A textura do Funil de Ouro pode ser regenerada com tests/build_gold_hopper.ps1.

- [ ] Fabricar com cinco barras de ouro e um baú. Posicionar nas seis faces e verificar se o bico encosta no destino e a boca aponta para a origem.
- [ ] Colocar ferro e terra na origem e ferro no chão. Sem filtro nada passa. Com uma amostra de ferro à esquerda, uma pilha de 64 deve passar e o item solto deve ficar no chão.
- [ ] Deixar espaço para três unidades no destino. Conferir 61 à direita, remover o filtro, liberar o destino e recolocar o filtro. A sobra só deve sair após a reposição.
- [ ] Conferir a amostra após reabrir e após conectar funis de cobre e de ouro. Validar a interação com funis vanilla e a quebra com estoque. Conferir log e as telas da Fornalha e do Cortador.

### Rodada da 7.27.0

O usuário aprovou a orientação, a filtragem e a transferência da 7.26.0. A fabricação ficou para revisão futura. Gere os recursos da Forja com tests/build_forge.ps1 usando forge exemples.png.

- [ ] Abrir Funil de Ouro, Fornalha e Cortador em sequência. Verificar filtro separado da passagem, miolo dourado sem faixas laterais e painéis correspondentes.
- [ ] Dar a Forja, colocar apagada e testar baldes, colisão e dano. Conferir a animação nos três pontos, a borda segura e a ausência de calor após apagar.
- [ ] Conferir diagonais, água incompleta e Bigorna Rachada. Validar água cheia com Bigorna comum e Danificada. Usar uma unidade por nível e preservar a peça no limite V.
- [ ] Reabrir o mundo e conferir descrição da peça, runas, encantamentos e combustível. Verificar log e menus de viagem e runas.

### Rodada da 7.28.0

O jogador aprovou Funil de Ouro, Cortador e Fornalha. As ferramentas são geradas por tests/build_tempered_tools.py. As texturas e os controles da Forja são gerados por tests/build_forge.ps1.

- [ ] Conferir revestimento interno e externo da Forja apagada e acesa. Testar as três bigornas. A mais desgastada deve ser recusada.
- [ ] Sem equipamentos, com um equipamento e com materiais insuficientes, clicar nas setas e na ação. Conferir ícone, preços e fechamento por X e Esc.
- [ ] Conferir custos I a V, poção de Força, pilhas divididas, preservação de encantamentos, nome e runas.
- [ ] Comparar dano e repulsão, tridente arremessado, armaduras de jogador e cavalo, desgaste e barra de durabilidade. Conferir velocidade original na picareta V, queda de itens e usos secundários. Comparar Afiação, Inquebrável e Proteção com e sem têmpera. Abrir a Forja com réplicas antigas na mochila e conferir a conversão.
- [ ] Verificar log de conteúdo, telas de viagem, rúnicas, Cortador, Fornalha e Funil de Ouro.

### Britadeira 8.30.0

- [ ] Montar as duas receitas e reparar com cada pistão. Conferir +9 de dano e desgaste em combate e mineração simples.
- [ ] Conferir empunhadura, brilho e animação em primeira e terceira pessoa. Conferir corte de 27 blocos e som de pistão. Comparar pedra, obsidiana, terra, folhas e madeira com ferramentas de ferro. Confirmar que baús vizinhos quebram mesmo em pé.
- [ ] Comparar pedra e minérios com Fortuna e Toque de Seda. Testar Eficiência, Inquebrável e Reparação.
- [ ] Testar lava, água, laje encharcada, rocha-mãe, baú com conteúdo e máquinas em pé e agachado. Conferir log e ausência de duplicação.

### Soldado de Cobre Ancião 8.30.0

- [ ] Invocar em local aberto, observar nome, barra, som e rugido. Afastar e aproximar passando por 40 blocos, sem perda de textura nem de animações.
- [ ] Testar perseguição e golpe de dois punhos. Conferir dano após 1,1 s, som, drops, experiência e log.
- [ ] Observar surgimento raro e solitário à noite em planícies e florestas de pinheiros gigantes.

### Guardiões 8.31.0

- [ ] Em cópia de teste, morrer com Totem, Núcleo e itens encantados. Conferir retorno sem duplicação, sem Lápide e sem apagar itens já caídos.
- [ ] Morrer só com Núcleo. Conferir proteção, devolução com mochila cheia e localização de mortes sucessivas pelo duplo agachamento.
- [ ] Aguardar 20 minutos longe e voltar. Conferir um único Núcleo consumido, fuga do Mausoléu e queda da carga ao morrer para outro jogador.
- [ ] Testar captura de vazios, geradores, etiquetas, comandos sem cheats e devolução das cargas na limpeza de região descarregada.
- [ ] Conferir empunhadura nas duas câmeras, barra do chefe, grito, repulsão e perseguição. Verificar log.

### Reteste 8.31.1

- [ ] Carregar longe dos trituradores e testar saída na borda de chunk. Esperar log limpo e uma entrega sem perda de entrada.
- [ ] Comparar as duas perspectivas da Britadeira. Verificar aumento de 40% sem alteração da inclinação.
- [ ] Usar Ovo Dourado no Soldado e depois no aldeão zumbi. Conferir aviso sem débito e captura subsequente.
- [ ] Resgatar carga da Lápide. Verificar devolução, descida e morte com partículas. Verificar olhos do Mausoléu vazio e fuga ao receber golpe.

### Lápide 8.31.2

- [ ] Invocar Lápide decorativa e morrer em terra com Núcleo. Conferir que ambas emergem, ficam visíveis e permanecem após recarregar.
- [ ] Verificar que só a retirada completa inicia a devolução, a descida e a morte. Repetir com espaço insuficiente.
- [ ] Testar afogamento e lava com itens dispensáveis. Conferir a margem escolhida e a posição mostrada no rastreamento. Em mar aberto, verificar a suspensão acima do líquido.
- [ ] Conferir as quantidades e os dados de itens no resgate. Repetir na lava com Totem e Núcleo, confirmando a prioridade do Totem sem duplicações.

### Rodada rápida 8.32.0

- [ ] Limpar Lápides, morrer com Núcleo em terra, água e lava, observar por mais de 10 s e recarregar. Conferir rastreio, proteção, devolução sem duplicação, descanso e prioridade do Totem. Registrar eventuais avisos [EB].
- [ ] Colocar a abóbora por último nos dois eixos. Conferir montagem, consertos, fuga, defesa pelo ferro, flores e escavação.
- [ ] Alternar Fornalha, Cortador e Destilaria no Clássico e Pocket. O contêiner nativo de seis posições distingue a Destilaria da Fornalha. Só quatro são operacionais. Verificar Shift+clique, entradas invertidas, excedentes, saídas cheias, quebra e as duas aparências.
- [ ] Checar Sal com cera e sem cera, raspagem pela Sucata, bebida e Molotov em área de teste sem construções. Conferir o log.

### Rodada rápida 8.32.1

- [ ] Recuperar a carga em terra e na margem, recarregar a região durante o descanso e confirmar remoção da Lápide vazia. Conferir que a decorativa e a com itens permanecem.
- [ ] Observar fumaça, flores, conserto, fuga e retorno da Sucata perto da montagem após afastamento e recarga.
- [ ] Conferir tampa, chama e bolhas durante 10 s. Retirar um insumo, bloquear saídas e testar funis. Alternar com Fornalha e Cortador.
- [ ] Beber Álcool e consultar a tela de efeitos. A barra permanece livre. Arremessar Molotov em parede e criatura em área isolada, conferir fogo e log.

### Rodada rápida 8.32.2

- [ ] Carregar o mundo sem erro de esquema da Sucata e verificar o ovo no Criativo.
- [ ] Usar o ovo e montar o T com abóbora esculpida por último. Conferir as duas invocações sem InvalidArgumentError, fumaça e retorno à origem.

### Rodada rápida 9.32.0

Montagem e ovo da Sucata confirmados na 8.32.2. A fumaça não apareceu e fica para uma revisão estética.

- [ ] Afastar a Sucata e recarregar a região. Conferir retorno à origem e plantio de flores em solo adequado.
- [ ] Destilar água e cana. Conferir chama e bolhas por 10 s, entrega única e interrupção ao retirar um insumo.
- [ ] Testar a Lápide com outro jogador e recuperar a carga como dono. Conferir proteção e remoção após o descanso. Em outra morte, voltar após 20 minutos e conferir a evolução.
- [ ] Observar planícies e florestas de pinheiros gigantes para confirmar o surgimento raro do Soldado.

### Rodada rápida 9.33.0

- [ ] Conferir ovo, montagem do Sino nos dois eixos com toras mistas e aceno a aldeões e jogadores.
- [ ] Aproximar um zumbi, um Golem de Ferro e aldeões. Conferir alerta, aproximação, três sons com dano sônico, Força, Regeneração e Velocidade. Atacar o Sino como jogador e verificar ausência de retaliação.
- [ ] Visitar vilas com cama, sino e aldeões. Observar o sorteio natural e a ausência de duplicação ao recarregar.
- [ ] Observar a fumaça da Sucata, passeio e retorno dos dois golens. Conferir cura, flores e os saques ao morrer. Verificar o log.

### Rodada rápida 9.34.0

- [ ] Montar Sucata de três blocos nos dois eixos. Conferir 1,5 bloco, passos lentos, fumaça e conserto do Sino de 3 blocos. Observar patrulha e retorno dos dois após afastamento além de 48 blocos.
- [ ] Passar pelo Sino com um aldeão. Verificar pausa e olhar durante o aceno. Aproximar zumbi e Ferro. Contar oito toques rápidos e trios de ataque a cada 4,5 s. Verificar partículas, Força nos aliados e cura e velocidade em aldeão ferido. Surgimento em vilas segue probabilístico.
- [ ] Colocar abóbora em fornalha comum ou potente vazia. Checar que fornalhas ocupadas e do Diabo ficam intactas.
- [ ] Montar, subir, virar, descer, desmontar e pular em cima. Conferir plataforma e retomada do voo ao sair.
- [ ] Testar bola de neve, gelo comum, compacto e azul, neve em camada e bloco, baldes de neve em pó e água e voo na água. Verificar pouso apagado e persistência após recarga.
- [ ] Em terra, reacender com pederneira, magma e lava. Conferir desgaste, consumo e retorno dos baldes.
- [ ] Verificar laço recusado, ausência de agressão, imersão sem afogamento dos três golens, carvão e pedregulho ao morrer e log sem erros.

### Rodada rápida 9.35.0

- [ ] Apagar a Fornalha em voo e entrar na água. Verificar chiado, queda e repouso no fundo. Reacender em terra e ouvir chama e hélice.
- [ ] Trocar o jogador mais próximo e testar voo pilotado e plataforma. Conferir aproximação tranquila e ausência de retorno à montagem.
- [ ] Colocar abóbora esculpida em baú simples vazio, ocupado e duplo. Só o primeiro vira golem.
- [ ] Interagir de pé, transferir pilhas com Shift, fechar e reabrir. Conferir 54 espaços, pose, tampa, sons e persistência após recarga. Alternar jogadores e verificar acompanhamento do último.
- [ ] Largar dois tipos de item com uma amostra. Conferir coleta apenas do tipo presente, animação e quantidade total. Testar Ovo Dourado com carga e verificar que não captura.
- [ ] Alternar sentado agachado, lotar os 54 espaços e sentar no funil. Verificar trava por redstone, descarga completa e postura após liberar espaço.
- [ ] Aproximar um monstro e bater no Baú. Conferir fuga, som de madeira e ausência de ataque. Verificar queda dos itens ao morrer e log.

### Rodada rápida 9.35.1

- [ ] Subir na Fornalha acesa. Conferir hélice contínua, plataforma estável e silêncio depois de apagar.
- [ ] Guiar Baú, Sino, Sucata e Mausoléu por degraus de um bloco. Conferir subida sem saltos repetidos.
- [ ] Abrir um Baú antigo, retirar pilhas, fechar e reabrir. Verificar se o conteúdo extra salvo reaparece. Repetir até esvaziar e conferir quantidades.
- [ ] Abrir um Baú novo e um nomeado. Verificar título, tampa e postura. Ocupar 27 espaços e soltar itens compatíveis. O golem deve sentar e recusar a coleta.
- [ ] Espalhar amostras, afastar o guia e aproximar um zumbi. Conferir coleta antes da perseguição ao guia, fuga e retorno sem tremores.
- [ ] Sentar sob cobre ou sobre funil comum. Checar transferência, trava de redstone e queda sem dano após remover o chão. Verificar o log.

### Rodada rápida 9.36.0

- [ ] Criar Baú e abrir com dois jogadores. Nasce sentado sem etiqueta, mantém 27 espaços e segue quem o levantar.
- [ ] Levar o Baú por degraus e buracos, soltar amostras e aproximar zumbi duas vezes. Verificar direção, desvio, coleta, fuga e retorno.
- [ ] Conferir lotação, descarga no cobre, queda sem dano e reparo de Baú e Fornalha pela Sucata.
- [ ] Montar Magnetita, alternar poses, fechar menu e desmontar. Conferir gestos e devolução dos dois blocos.
- [ ] Testar raios 0, 1 e 2 com circuitos dentro e fora, animais, itens e farms longe do jogador. Reabrir o mundo e comparar.
- [ ] Atingir a Magnetita e levá-la por água e lava entre chunks. Conferir imunidade, deslocamento da área, limite e log.

### Rodada rápida 9.37.0

- [ ] Correr 16 blocos à frente do Baú. Verificar teleporte seguro, imobilidade sentado ou cheio, fuga e coleta.
- [ ] Usar a Britadeira em primeira e terceira pessoa. Conferir retículo livre e escala preservada.
- [ ] Montar Magnetita sobre ouro. Virar ao interagir, alternar poses, cancelar sem gesto, passar de 0 para 2 e ver a carga.
- [ ] Testar feixes desligados, por 10 segundos e sempre ativos. Conferir cantos após mudança de chunk e recarga. Desmontar e recuperar três blocos após o gesto.
- [ ] Colocar abóbora sobre um e dois blocos de cobre. Conferir golem vanilla e Relojoeiro, respectivamente.
- [ ] Comparar plantas, mudas, grama, cana, bambu, mel, ametista e cobre dentro e fora de 15 blocos. Testar filhotes e bebê zumbi.
- [ ] Verificar oxidação após pulso útil, cera antes e depois de travar, repetição, reparo e log de conteúdo.

### Rodada rápida 9.38.0

- [ ] Conferir recuo e custo de 27 no corte cheio e cobrança proporcional no parcial.
- [ ] Fabricar malha com correntes e Motor com repetidores. Verificar as quatro faces e MERS.
- [ ] Conferir ferrugem, calor, slime, bola de fogo, explosões, ferramenta ideal e quebra.
- [ ] Testar óleo e sal em cobre, mesa de ferraria, funil, carrinho e golens. Conferir efeito verde, cera e inventários.
- [ ] Montar Relojoeiro com moldura lateral. Testar falta de alvo, máximos, 15 blocos, corda e novo pulso.
- [ ] Testar os três combustíveis, esgotamento e limite de altura da Fornalha.
- [ ] Testar dano do Sino, som de impacto, invisibilidade e coleta comum da Sucata.
- [ ] Usar comandos de progressão, testar saque de monstros equipados e restaurar automático.
- [ ] Retornar a chunks antigos e testar Soldado contra Warden. Verificar o log de conteúdo.

### Rodada rápida 9.39.0

- [ ] Fabricar as máquinas, as quatro peças da Criação, o carrinho e a runa. Misturar madeiras e conferir o Motor ligado e desligado com MERS.
- [ ] Fazer cinco cortes completos com a Mineradora e conferir o saldo de cinco pontos. Verificar seis corações no Baú.
- [ ] Montar o Relojoeiro com lâmpada e moldura brilhante. Recusar moldura comum.
- [ ] Aplicar sal e óleo nas variantes de cobre, conferir estados, portas, partículas e proteção do inventário. Testar armadura na água.
- [ ] Jogar sal no slime e conferir o consumo de uma unidade por contato com dano.
- [ ] Testar dano 200, PvP e ambiente, equipamento 100 5, inspeção e saque. Restaurar automático, conferir avisos nos dias 161 e 171 e equipamento no 200. Conferir o log.

### Rodada rápida 9.40.0

- [ ] Usar equipamento 100 5 5 100, criar zumbis por ovo e consultar progressao. Conferir cinco peças e saque completo, inclusive após recarregar.
- [ ] Variar chance, qualidade, aprimoramento e saque separadamente em novos zumbis. Confirmar saque zero e restaurar progressao_auto.
- [ ] Usar receitas e abrir a bancada sem filtro. Conferir receitas do pacote e Totem Quebrado com quatro pérolas.
- [ ] Conferir nitidez, bordas, iluminação e MERS do Motor desligado e ligado.
- [ ] Conferir partículas douradas ao encerar e verdes ao oxidar. Comparar armaduras de cobre, ferro, ouro e netherita após oito segundos na água.
- [ ] Conferir o log. O surgimento natural do Soldado continua pendente de observação.

### Rodada rápida 9.43.0

- [ ] Conferir o registro da iluminação e iniciar lua_sangue perto da água. Verificar a cópia e o log de preenchimento.
- [ ] Invocar o Vulto durante o intervalo, olhar duas vezes e verificar o início da Lua.
- [ ] Usar os três ovos na Superfície e repetir por comando. Em Sobrevivência, testar luz e alerta, impacto do sangue, recuo, perseguição e saque do Wendigo. Conferir ausência de itens nos dois voadores.
- [ ] Matar a Mariposa na Lua e conferir escuridão após reaparecer e reconectar. Uma nova Lua deve gerar outra companheira.

- [ ] Testar equipamento 100 15 15 100 em zumbis, Gélidos, piglins, saqueadores, esqueletos Wither e criaturas excluídas. Testar os quatro cavaleiros e lanceiros montados. Conferir bardas, materiais, encantamentos, têmpera no saque e progressao_auto.
- [ ] Invocar Vulto na Superfície. Testar obstáculos, visão lateral, segundo observador, gargalhada e transição.
- [ ] Testar lua_sangue, lua_fim, retorno e reconexão. Conferir a dimensão própria, céu, iluminação, expansão horizontal, fluidez, ausência de líquidos, fogo e recipientes e proteção da Superfície.
- [ ] Desviar do sangue e depois receber o impacto. Testar Medo, fome, duração do Miasma, órbita e alerta da Mariposa, investida, garrada, bramido, fuga e retorno do Wendigo. Morrer, reaparecer em outra região e conferir a devolução dos itens, XP, equipamentos e posição inicial na saída.

### Rodada rápida 9.44.0

- [ ] Usar lua_fim após retorno preso, testar blocos e conferir remoção da névoa. Voltar por Vulto e por lua_sangue.
- [ ] Viajar, construir um golem, minerar e revisitar. Observar fluidez, céu, cegueira, música e ausência dos voadores.
- [ ] Bater no Wendigo e conferir grito e recuo. Morrer, reaparecer no pesadelo e reconectar.
- [ ] Vencer por tempo e por Totem. Conferir origem, XP e itens, inclusive após lua_fim.
- [ ] Testar Mariposa por ovo, luz, voo e lampião. Verificar o projétil do Coágulo.
- [ ] Em cópia de teste, acender o portal, conferir aviso, destino sem portal de volta e possíveis ataques nas trovoadas. Verificar o log.

### Rodada rápida 9.45.0

- [ ] Entrar na Lua, tentar Criativo, aproximar-se do Wendigo, morrer e ler as mensagens privadas.
- [ ] Abrir baú de trecho novo, comer Coração e conferir efeitos e progressão automática.
- [ ] Morrer com Corações e Totens. Usar um Totem, conferir saldo, posição na barra e excesso com inventário cheio.
- [ ] Interagir com o Vulto em dupla. Só um sai. Conferir reaparição e ausência de névoa após sair.
- [ ] Dar farelo à Mariposa com dois jogadores, conferir asas, cura e fuga do Creeper. Testar alerta com Wendigo distante e luz nos Visuais Vibrantes.
- [ ] Procurar ilhas e usar ilha_nuvens em planície. Verificar cenário, habitantes e persistência.
- [ ] Atrair a Baleia, dar peixe, montar, pedir arco-íris, tocar chifre e observar chuva sobre plantas em dia claro. Conferir o log.

### Rodada rápida 9.46.0

- [ ] Abrir o mundo com Biomas Personalizados e conferir o log de geometria, animação, bioma e receitas.
- [ ] Usar ilha_nuvens de 1 a 4 em planícies separadas. Conferir os formatos e o baú no segundo gazebo.
- [ ] Aproximar-se sem comida, segurar farelo e alimentar a Mariposa. Verificar vínculo, corações, luz e sons com Creeper e Wendigo.
- [ ] Laçar e soltar a Baleia longe da ilha. Montar, guiar com a vara, usar o jato e ouvir o chifre, a alimentação e a chuva.
- [ ] Afastar-se durante a chuva e a morte de animais. Conferir o log de chunks.
- [ ] Morrer na Superfície com o Coração sem proteção adicional. Conferir quantidade e ausência de duplicação.
- [ ] Confrontar Wendigo livre com Warden e Soldado. Conferir revide sem danos ao terreno e recuo preservado no pesadelo.

### Rodada rápida 9.47.0

- [ ] Aproximar-se do Wendigo a quatro blocos durante a espreita e testar garradas repetidas contra Warden, Ferro e Soldado fora do pesadelo.
- [ ] Com a maldição ativa, testar trovoada com visitante, cegueira local e desaparecimento ao limpar o tempo.
- [ ] Alimentar Baleia, montar, guiar e usar o espiráculo. Conferir corações e jato azul-claro.
- [ ] Testar chuva a menos de 48 blocos acima de cultivos e blocos de grama. Comparar crescimento além do alcance e conferir se gotas param no chão.
- [ ] Esperar 15 minutos com animais silvestres e protegidos. Recarregar a ilha e conferir reposição sem excesso.
- [ ] Gerar ilha_nuvens 5, afastar-se e voltar. Conferir nove partes, muralhas, jardim, cúpula e quatro guardas. Conferir o log.

### Rodada rápida 9.48.0

- [ ] Explorar regiões novas. Conferir ilhas naturais sobre água contínua e ausência em terra.
- [ ] Gerar ilha_nuvens 5 em terra. Quebrar o centro do piso, conferir provisões e um Núcleo de Golem. Esvaziar e recarregar sem reposição.
- [ ] Encostar a Baleia num cacto e verificar vida. Repetir chuva sobre cultivos e grama até 48 blocos abaixo, conferir partículas e log.
- [ ] Testar trovoada com Wendigo visitante após a maldição. Conferir cegueira próxima e desaparecimento ao limpar.

### Rodada rápida 9.49.0

- [ ] Explorar regiões novas sobre água e em terra. Conferir ilhas naturais só sobre água e ausência do erro de direção em overWater.
- [ ] Descer a Baleia de Y 192 até o chão. Conferir vida, crescimento dos cultivos e vegetação no gramado sob chuva a 40 e 128 blocos de altura.
- [ ] Escapar pelo portal com dois jogadores. Confirmar mensagem global após retorno, repetição em cada login e ausência de repetição ao morrer.
- [ ] Invocar colossal_clot. Conferir barra, gritos, chicotada, três projéteis com Fome, Medo e Veneno, crias limitadas, sons e morte.
- [ ] Invocar clotted_brute. Comparar estocada e pancada lenta, desviar da trombada e receber uma para verificar fadiga. Conferir animações, sons e morte.
- [ ] Conferir cuspe comum sem veneno. Comparar log na mesma vila com e sem A&S, inclusive perto de filhotes e Golem de Ferro.

### Rodada rápida 10.53.0

O usuário confirmou na 9.53.2 o Motor, os pulsos, o TPS, a arena seca e o Rei com vida cheia. Houve tremores no mundo antigo, apagado antes do diagnóstico. No mundo novo não se repetiram. A persistência da vida após recarga ficou fora desta rodada por decisão do usuário.

- [ ] Caminhar perto do Rei nas duas fases e ouvir vários passos seguidos. Esperar impactos mais curtos e graves, com martelada e demais sons preservados.
- [ ] Observar o movimento antes e depois de ligar motores. Se houver tremor, registrar mundo, posição, dimensão, câmera, FPS, TPS e log antes de mudar o cenário.
- [ ] Conferir o log de conteúdo ao carregar o mundo e ao entrar na arena.

### Histórico 9.53.2

- [ ] Colocar motores nos quatro sentidos e lado a lado. Verificar o encaixe das quinas, o visor frontal, a grade e a textura superior e inferior.
- [ ] Energizar pela grade, medir 2 ticks de força 15 e 8 de pausa. Desligar e alternar o repouso 0 ou 5. Comparar caminhada e TPS antes e depois, inclusive em um circuito com vários motores.
- [ ] Em Lixão novo conferir o Rei com 500 e recarregar depois de feri-lo. Conferir que o dano persiste.
- [ ] Visitar o centro das arenas nova e antiga no nível da água. Cruzar os rebaixos e abrir os baús sem nadar nem perder ar. Revisar o log.

### Rodada rápida 9.53.1

- [ ] Pegar e fabricar o Motor, conferir ícone, colocar sobre pedra, energizar por trás e testar o repouso.
- [ ] Chegar ao Lixão novo, procurar um único Rei antes de entrar, recarregar, comparar o passo andando e conferir água invisível perto dos baús.
- [ ] Abaixo de 250 e depois em fúria abaixo de 125 conferir atração, cura, baldes consecutivos e crescimento apenas na primeira ativação.
- [ ] Ouvir passos, sopros, dano e martelada. No golpe final verificar barra oculta, quebra e um coração sem queda padrão.
- [ ] Iniciar lua_sangue, observar gotas entre levas e acertar as três criaturas. Conferir a noite eterna e o log de conteúdo.

### Rodada rápida 9.53.0

- [ ] Conferir Motor na busca do Criativo, posicionamento, pulso e repouso.
- [ ] Visitar lixões novos e antigos perto de água. Conferir baús secos, ar, movimento e Rei já presente.
- [ ] Conferir aproximação a pé, limite, lixo, som dos passos, martelo e dano. Abaixo de 250 testar cura, balde jogado e interação em lutas diferentes, fúria e morte de cinco segundos.
- [ ] Conferir densidade da chuva e ondas a cada oito segundos. No Pesadelo ouvir passos, sustos e bramido.
- [ ] Fugir pelo portal, verificar o salto ao anoitecer, progressão e sorteio. Testar o perdão em cópia e conferir o log.

### Histórico 9.52.0

- [ ] No lixão, aproximar-se do centro e recarregar. Conferir um único Rei, martelada, sucata e ferramentas quase quebradas.
- [ ] Testar a cura abaixo da metade e o balde em lutas separadas. Conferir crescimento, fúria, dano recebido e Coração Maquinal.
- [ ] Montar o motor e comparar direção, pulso, repouso e dois visuais. Conferir o log.
- [ ] Derrotar os três coagulados e verificar os saques. Confirmar perdão a 1% e recusa acima. Testar Lua por comando em dia chuvoso após o perdão e retorno do clima.

### Histórico 9.51.0

- [ ] Localizar enormousbedrock:lixao em planície nova. Conferir acesso, terreno, gruas, brasão e centro livre sem chefe. Abrir barris e baús, conferir sucata e prêmios e verificar persistência.
- [ ] Rodar lua_sangue no Criativo e em Sobrevivência. Conferir ondas no escuro e sob luar fraco a cada 20 segundos e bloqueio em área bem iluminada. Usar lua_fim e conferir o log.
- [ ] Em cópia descartável, fixar equipamento 0 0 0 25 e dano 0.011. O Totem deve recusar. Com dano 0.001 na Superfície deve aceitar e desativar a progressão definitivamente.

### Rodada anterior 9.50.2

- [ ] Em dupla, comer o Coração e usar o Totem na Superfície antes e depois do perdão. Conferir os três avisos nas duas telas.
- [ ] Usar o Totem dentro do Pesadelo. Ambos recebem o aviso e só quem usou sai.

- [ ] Dois jogadores em dimensões distintas, com efeitos e regeneração de mana. Iniciar e encerrar lua_sangue com lua_fim e conferir os dois avisos nas duas telas.
- [ ] Com Visuais Vibrantes, observar a lua nativa e o céu ao trocar de bioma, sair da Superfície e voltar. Conferir restauração ao amanhecer e ausência de quadrado também no modo clássico.
- [ ] Em Sobrevivência com doMobSpawning ativo, comparar salão amplo sem luz e salão iluminado. Verificar origem dos três visitantes e das crias em luz zero ou sob luar fraco.
- [ ] Aproximar-se de jardim e fortaleza em etapas. Conferir três mariposas e uma baleia sem duplicação. Revisar o log com apenas os packs EB ativos.

- [ ] Localizar ilha_nuvens e fortaleza_ventos com /locate structure em regiões novas. Conferir Y 192, baús, moradores, guardas e ausência de duplicação após recarga.
- [ ] Invocar Baleia em dia claro sobre grama e cultivos. Verificar chuva em até 20 segundos e fertilização.
- [ ] Comparar alcance da chicotada a três e quatro blocos. Observar o Brutamontes de frente durante os três golpes.
- [ ] Iniciar lua_sangue a céu aberto. Conferir chuva, lua e névoa. Procurar os visitantes em trechos totalmente escuros. Visitar outra dimensão, reconectar e conferir limpeza ao amanhecer ou por lua_fim.
- [ ] Entrar com pesadelo e voltar com pesadelo_fim. Conferir inventário, visão normal e log de conteúdo.
