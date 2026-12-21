# Enormous Bedrock

Enormous Bedrock é o add-on de Minecraft Bedrock Edition desenvolvido no projeto NOSSOMOD. Ele reúne ideias de combate, progressão, exploração e sobrevivência para jogar em conjunto com outros mods.

## Marco 4.7.0

As estações rúnicas permitem combinar até uma runa de cada tier por equipamento. Para transportar itens para cima, use o funil de cobre com cinco espaços ou o carrinho com funil de cobre nos trilhos.

**Limitações conhecidas** — O inventário pode exibir “Desconhecido” como título. Funis colocados em versões anteriores ainda podem apresentar problemas de interação.

## Mecânicas

- **Combate e progressão** — A mana se regenera ao longo do tempo e pode ser obtida ao derrotar criaturas. Cada equipamento aceita até três runas de tiers diferentes.
- **Runas** — O altar de runas e as receitas de criação fazem parte do sistema de rituais.
- **Mundo e automação** — Inclui morganita, totem da ganância, funil a vácuo, melhorias para pistões próximos ao Hell Core e ovo dourado.
- **Sobrevivência** — Inclui ajustes de durabilidade e recuperação de flechas em criaturas compatíveis.

## Teste in-game

Execute `python tests/build_test.py` na raiz do projeto. O comando valida os packs, verifica os scripts, roda a suíte e confere o ZIP antes de substituir [teste.mcaddon](teste.mcaddon). Importe a versão gerada em um mundo de teste e siga a [rodada rápida](tests/AUDITORIA.md#rodada-rápida).

Para atualizar no mesmo mundo, importe diretamente o novo teste.mcaddon. Os UUIDs são preservados e a versão dos dois manifests aumenta. Confira uma única entrada ativa de cada tipo, com a mesma versão no nome do BP e do RP. Se houver duplicatas, feche o mundo e rode `python tests/check_world.py "<pasta do mundo>"` para comparar as listas e cópias locais com o ZIP. Esse diagnóstico é somente leitura.

## Uso das mecânicas na versão 4.7.0

[Prévia dos menus rúnicos](tests/previa-estacoes.png) com dados de exemplo e fonte simulada.

- **Núcleo do Inferno** — No Nether, cerque a lava com obsidiana chorona nos quatro lados e embaixo. Mantenha pelo menos seis blocos de areia ou terra das almas ao redor. Sacrifique cinco criaturas junto à lava. As almas surgem sobre o cálice no sacrifício e nas batidas seguintes, cada vez mais rápidas. O ritual consome a lava, transforma o cálice em obsidiana comum e libera um núcleo após 40 ticks, em meio às chamas. Apague o fogo no fundo do cálice para recolher o item resistente ao fogo. O script verifica os blocos próximos, sem exigir o bioma do vale.
- **Luz e energia** — O núcleo emite luz 15, partículas de alma e redstone de intensidade 1 nas seis faces. O azul da iluminação local requer Vibrant Visuals. Uma mesa de encantamento acima dele vira altar de runas. Um funil encostado atrai itens próximos.
- **Altar de runas** — A transformação da mesa toca uma sequência de lamentos. A transformação é irreversível. Remover o núcleo, minerar o altar com qualquer ferramenta (inclusive Toque Suave) ou empurrá-lo com um pistão estilhaça a estação. Nenhuma dessas ações devolve a mesa ou o altar.
- **Runas** — Cada espaço comporta até quatro runas vazias ou uma única runa encantada.
- **Menus rúnicos** — Para sair, use o **X no canto superior esquerdo**. Esc ou Voltar reabre o painel. Clicar sem requisitos mantém a seleção e não consome itens. Após uma operação, o painel atualiza os materiais e as opções. Se o jogador perder acesso à estação ou o cliente estiver ocupado, a sessão termina.
- **Altar roxo** — Leve uma runa vazia e uma areia das almas na mochila. O painel confere os materiais e o nível atual. Terra das almas não serve. Escolha entre cinco ofertas distintas, uma de 5 níveis, duas de 15 e duas de 30. Confira o custo e pressione **Encantar runa**. Só a confirmação consome os materiais e os níveis. Fechar e reabrir durante a sessão mantém as ofertas. Após o encantamento, o altar sorteia outra lista.
- **Bigorna rúnica** — Coloque a bigorna diretamente sobre o núcleo e interaja sem agachar. No painel turquesa, o botão esquerdo alterna os equipamentos da mochila, começando pelo item na mão quando válido. O número identifica a posição na mochila, contando primeiro a barra rápida. O direito alterna as runas compatíveis disponíveis. Confira o tier e a prévia do efeito e pressione **Infundir equipamento**. A infusão consome uma runa, mantém nome e descrição, não cobra XP e recusa um tier já ocupado. Sair pelo X descarta apenas a prévia. Também é possível soltar a runa e o equipamento no topo. A estação é indestrutível enquanto ativa. Se perder o núcleo, volta a ser uma bigorna comum.
- **Britadeira** — O contato direto com o núcleo já ativa o pistão comum ou grudento. Deixe a frente livre ao montar. A máquina tritura blocos na frente da base ou do braço estendido, inclusive obsidiana e rocha matriz. Preserva inventários com conteúdo, núcleos, bigornas rúnicas e blocos sem item válido.
- **Mana** — O indicador aparece ao regenerar, ganhar ou gastar mana. Com o saldo parado, a barra fica livre para outras mensagens.
- **Ovo dourado** — Interaja com uma criatura ou use o ovo mirando nela a até cinco blocos. A captura troca uma unidade pelo ovo de invocação correspondente. Estrelas verdes sinalizam sucesso na captura ou extração.
- **Geradores** — Com o add-on ativo, use um ovo de invocação no gerador para registrar a espécie. Depois, use o ovo dourado para extrair um ovo e deixar o gerador vazio. O script não identifica a criatura de um gerador pré-configurado. Reconfigure esses geradores antes de extrair. Mudanças feitas por comandos ou editores externos podem deixar o registro desatualizado. A extração deixa um gerador vanilla vazio. Em sobrevivência com drops ativos, use uma picareta com Toque Suave para recolher qualquer gerador vanilla sem a criatura. Extraia a criatura antes de minerar para conservá-la. Geradores vazios antigos migram ao carregar ou colocar o bloco.
- **Elytra** — Equipe a elytra com a runa de Feiticeiro em sobrevivência ou aventura. Aperte pular duas vezes em até 7 ticks para iniciar ou encerrar o voo. Segure pular para subir e agachar para descer. Use os controles de movimento para voar no plano horizontal. Solte os controles para pairar. Ao agachar, a sustentação é interrompida até a queda ganhar velocidade. Soltar o comando retoma a sustentação. O voo filtra variações rápidas de velocidade ao pairar. Desça até o chão para pousar.
- **Duração do voo** — Pairar também custa mana. O custo padrão é 1 por segundo (0,25 a cada 5 ticks), ajustável em `CONFIG.mana.flightCost`. A regeneração passiva pausa durante o voo. Com 20 de mana são 20 segundos a 20 TPS sem ganhos extras. Ao descer nos últimos 2,5 blocos, o jogador recebe Queda Lenta. Na aproximação final, a sustentação termina para permitir o pouso. O efeito também protege a descida após o último débito, o desligamento manual ou a retirada da elytra no ar. A renovação termina ao pousar. O efeito residual do mod dura até 12 ticks. A proteção não permite continuar voando sem mana.
- **Inventário** — Núcleo do Inferno e Altar de Runas usam o modelo tridimensional do bloco como ícone.
- **Fogo** — A armadura sem imunidade sofre desgaste enquanto o jogador queima.

## Funil de cobre

[Prévia das cinco fases em 32×32](tests/previa-funil.png) com perspectiva simulada. O modelo tem a boca voltada para baixo e o bico para cima.

Na bancada, use cinco lingotes de cobre e um baú.

| Esquerda | Centro | Direita |
|---|---|---|
| Cobre | — | Cobre |
| Cobre | Baú | Cobre |
| — | Cobre | — |

- De pé, use o botão direito no centro ou no topo para abrir o inventário nativo de cinco espaços do funil de cobre, mesmo segurando um favo ou machado. A borda inferior da lateral serve para alcançar o bloco com a picareta. Em funis antigos ainda sem recipiente, a primeira interação pode criar a entidade. Interaja novamente nesse caso.
- A cada 8 ticks, recolhe uma unidade do recipiente inferior ou uma pilha solta na célula abaixo até o limite de uma posição livre ou parcial. Envia uma unidade por ciclo apenas para cima, inclusive para outro funil de cobre ativo. Sem destino ou com a saída cheia, continua armazenando até encher. Ao quebrar, libera o conteúdo. Pistões e britadeiras não deslocam o funil.
- Redstone externa pausa a entrada, a saída e a sucção. O inventário continua disponível. Encoste um Núcleo do Inferno em uma face para atrair itens em até 8 blocos até a boca inferior. O sinal 1 do próprio núcleo é ignorado. Para travar com um núcleo conectado, prefira uma alavanca ou um sinal maior que 1.
- As dez variantes compartilham o mesmo recipiente invisível, ancorado ao bloco. Evite comandos que removam todas as entidades. Encerar, raspar ou oxidar mantém o recipiente e suas pilhas. A troca de fase deixa de executar a lógica de quebra.
- Cobre → Exposto → Manchado → Desgastado → Oxidado. A última fase para completamente. No padrão de 20 TPS, cada avanço leva em média 10 minutos com o bloco ativo. O tempo é aleatório e pode variar. A chance por ciclo fica em `CONFIG.copperHopper.oxidationChance`.
- Segure **Shift** (agachar) com um item na mão e mire no funil para usar o item diretamente no bloco. Use um favo para encerar, um machado para raspar ou um bloco para construir na face. Solte Shift para abrir o inventário. Também é possível combinar o funil com um favo na bancada. A cera fixa a fase, inclusive a parada. Use um machado para retirar a cera e depois para regredir uma fase por uso. A raspagem emite som e estrelas verdes, a remoção da cera usa estrelas claras e o favo produz estrelas douradas. Ao minerar, o funil mantém a fase e a cera.

## Carrinho com funil de cobre

- Na bancada, coloque um funil de cobre novo, exposto, manchado ou desgastado acima de um carrinho comum. As quatro fases aceitam cera. Funis totalmente oxidados não servem, mesmo encerados. As oito receitas produzem o mesmo carrinho com um ícone de 32×32 que mostra o bico quadrado para cima. Uma faixa de cobre contorna os quatro lados do carrinho no mundo.
- Use o item em um trilho. O carrinho tem cinco espaços e mantém a aparência de cobre novo. O carrinho não oxida e não herda a cera nem a oxidação do ingrediente. A carroceria, a faixa e o funil seguem o mesmo ângulo. No trecho curvo, o carrinho usa a diagonal de 45° entre as duas retas.
- Coleta pilhas na via ou na célula inferior e retira uma unidade do recipiente logo abaixo do trilho. Descarrega uma unidade no recipiente imediatamente acima da via. Entrada e saída têm intervalos independentes de 8 ticks após cada transferência. Para carregar ou descarregar várias unidades, pare o carrinho na estação.
- O trilho ativador energizado pausa as transferências enquanto o carrinho estiver sobre ele. Desligue o sinal ou saia do trilho para retomar.

## Runas por tier

Na bigorna, use **uma runa por tier**, tanto pelo menu quanto soltando os itens. A ordem é livre. Uma maça pode combinar Guardião, Feiticeiro e Imperador. Guerreiro e Guardião disputam o mesmo espaço. Inscrições antigas permanecem. Só a primeira de cada tier vale e o equipamento precisa ser compatível. Toda referência a espada inclui a maça.

| Tier | Níveis no altar | Runa | Efeito por equipamento |
| --- | ---: | --- | --- |
| I | 5 | Guerreiro | Espada, machado, enxada e picareta curam meio coração por acerto em criatura por 1 de mana se faltar vida. Cada peça de armadura com 5 de mana disponíveis divide o dano por dois. Quatro peças gastam 20 e deixam 1/16 do dano. |
| I | 5 | Guardião | Escudo erguido dá Velocidade. Cada peça de armadura soma 1 coração. Espada ou machado aplica Lentidão X por 3 s. |
| II | 15 | Nobre | Armas e ferramentas aplicam Fraqueza e bloqueiam o dano causado pelo alvo por 1,5 s. Calças ou botas dão Velocidade II por 3 s após sofrer dano. |
| II | 15 | Artífice | Flecha retorna por 1 de mana. Arco e besta causam explosão de 6 pontos num raio de 3 blocos, sem fogo nem destruição. Escudo na mão recupera 1 de durabilidade a cada 5 s. |
| II | 15 | Feiticeiro | Voo da Elytra preservado. Cada peça de armadura soma 15 de mana máxima. Espada, machado, arco e besta concedem 5 XP extras ao matar uma criatura. |
| III | 30 | Imperador | Interaja com espada para conceder Coragem por 10 s. Capacete repele mortos-vivos e bloqueia seus ataques. Picareta e enxada geram uma segunda rolagem de saque no bloco adequado. Arco dá velocidade máxima à flecha mesmo com puxada breve. |
| III | 30 | Imortal | Flecha gasta 10 de mana ao atingir morto-vivo para tentar execução com 25% de chance. Sozinha, é consumida. Armadura soma 2 corações por peça. Escudo erguido dá Regeneração. |
| III | 30 | Diabo | Armas e ferramentas perdem 8 de durabilidade extra por uso e têm 15% de chance de saque adicional ao matar ou minerar o bloco adequado. Peitoral equipado permite renascer no local da morte com a peça a 1 de durabilidade. Capacete dá Visão Noturna, Respiração Aquática e Coragem e perde 1 de durabilidade a cada 5 s. |

### Particularidades para os testes

- Para infundir, separe **uma flecha**. Para disparar, use a mão secundária ou deixe apenas essa flecha na mochila. A seleção usa a mão secundária e depois a ordem dos slots. Evite trocar de munição durante a puxada. A besta precisa ser carregada e disparada na mesma sessão. Artífice sem mana cancela o projétil. Artífice e Imortal juntos podem gastar 11 de mana.
- O arco de Imperador ainda exige soltar o disparo vanilla. O script acelera o projétil. A explosão do Artífice respeita a janela de invulnerabilidade do jogo. A segunda rolagem do Imperador pode variar com Fortuna e outros saques aleatórios.
- Coragem usa Força IV. Criaturas perseguem e atacam monstros próximos por script. Jogadores mantêm controle. O capacete de Imperador afasta os mortos-vivos, que ainda podem mirar no jogador.
- O escudo usa o agachamento como sinal de defesa. O bônus vanilla de vida cresce de dois em dois corações. Com bônus ímpar, pode aparecer um coração vazio extra. O script limita a vida útil a cada 5 ticks.
- O peitoral do Diabo fica retido na morte, mesmo guardado. Só a peça vestida ativa o retorno. O local pode continuar perigoso.
- Os valores de balanceamento estão em `CONFIG.runeBalance` em [config.js](EB_behavior_pack/scripts/config.js). A compatibilidade de outros mods depende do identificador ou da categoria de encantamento.

## Áudio do altar

O grito [Rasgo da Alma](EB_resource_pack/sounds/soul_rend.ogg) toca na destruição do altar. Para reutilizá-lo em outros eventos, use `dimension.playSound("enormousbedrock.soul_rend", local, { volume: 0.52 })`. O arquivo usa [scream_female_dry, de perspektywa_tn](https://freesound.org/people/perspektywa_tn/sounds/844112/), CC0, com corte, ajuste de volume e reverberação.

O [lamento do altar](EB_resource_pack/sounds/altar_lament.ogg) combina trechos de [Woman Crying.wav, de purplereptar](https://freesound.org/people/purplereptar/sounds/449439/) e [Sobbing, de 9voltfan](https://freesound.org/people/9voltfan/sounds/776321/), ambos CC0. A mixagem mantém o lamento anterior e sobrepõe mais sete camadas das mesmas gravações, com entradas, tons e reverberação diferentes. O coro dura 6,7 segundos.

## Estrutura

| Pasta | Conteúdo |
| --- | --- |
| [EB_behavior_pack](EB_behavior_pack/) | Comportamentos, scripts, itens, blocos, entidades e receitas |
| [EB_resource_pack](EB_resource_pack/) | Texturas, modelos, animações e sons |

Os scripts são carregados por [main.js](EB_behavior_pack/scripts/main.js). Os parâmetros de jogo ficam em [config.js](EB_behavior_pack/scripts/config.js).

## Compatibilidade

Use Bedrock 1.26.0 ou superior com suporte a `@minecraft/server` 2.6.0 e `@minecraft/server-ui` 2.0.0 com BP e RP da mesma versão. Os dois manifests declaram dependência recíproca e o RP é exclusivo do mundo, conforme as [orientações de integração da Microsoft](https://learn.microsoft.com/en-us/minecraft/creator/documents/practices/guidelinesforbuildingcooperativeaddons?view=minecraft-bedrock-stable). A tela do Bedrock controla a desativação. Veja os requisitos de [redstone](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/blockreference/examples/blockcomponents/minecraftblock_redstone_producer?view=minecraft-bedrock-stable) e [iluminação local](https://learn.microsoft.com/en-us/minecraft/creator/documents/vibrantvisuals/lightingcustomization?view=minecraft-bedrock-stable). Confira as dependências no [manifesto do BP](EB_behavior_pack/manifest.json) e a versão do [RP](EB_resource_pack/manifest.json). A compatibilidade com outros mods depende das versões usadas em conjunto.

## Versionamento

BP e RP usam o mesmo array de três inteiros pequenos `[X, Y, Z]`. Cada entrega recebe um incremento.

| Mudança | Próxima versão |
| --- | --- |
| Commit de marco | `[X+1, Y, 0]` com Y preservado |
| Nova feature | `[X, Y+1, 0]` |
| Qualquer outra edição, em qualquer arquivo | `[X, Y, Z+1]` |

O [changelog](CHANGELOG.md) registra as features acumuladas desde o último marco. Essa contagem reinicia a cada marco, mesmo quando Y é preservado.

## Desenvolvimento

A branch `main` contém o Enormous Bedrock. A branch `teste-de-implementação-claude` guarda o backup dos patches para outros mods. Esses patches são mantidos separadamente do add-on.
