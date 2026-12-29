# Enormous Bedrock

Enormous Bedrock é o add-on de Minecraft Bedrock Edition desenvolvido no projeto NOSSOMOD. Ele reúne ideias de combate, progressão, exploração e sobrevivência para jogar em conjunto com outros mods.

## Instalação da versão 9.32.0

**Se ainda estiver na 6.19.0**, esvazie os trituradores antigos. O novo inventário tem apenas um espaço e o jogo pode descartar o conteúdo dos oito espaços removidos. Faça a primeira prova das explosões em uma cópia do mundo.

A 6.21.0 retirou o Dejeto do pacote. Use os antigos antes de atualizar. A Sucata passa a cumprir as duas funções.

1. Abra o [teste.mcaddon](teste.mcaddon) no Minecraft Bedrock 1.26.50 ou superior. O arquivo inclui o pacote de comportamento (BP) e o pacote de recursos (RP).
2. Nas configurações do mundo, confira se os dois pacotes **Enormous Bedrock 9.32.0** estão ativos. O add-on inclui os próprios recursos visuais e dispensa pacotes de textura e animação de terceiros.
3. Ative **Recursos de Criador Futuros** (*Upcoming Creator Features*) para usar os inventários de bloco. Antes de ativar experimentos em um mundo existente, faça uma cópia.

Para consultar os efeitos, olhe para os pés e agache duas vezes rapidamente ou digite `/enormousbedrock:efeitos`. Veja [Efeitos de status](#efeitos-de-status) e o [histórico de versões](CHANGELOG.md).

## Golens de Lápide e Mausoléu

Com a regra de manter inventário desativada, leve um Núcleo de Golem na mochila para proteger os pertences na morte. O **Totem da Ganância tem prioridade**. Se presente, um Totem é consumido e os itens voltam ao renascer, incluindo os núcleos. Com a regra de manter inventário ativa, o próprio jogo cuida dos itens.

1. O Golem de Lápide emerge na posição da morte e permanece de guarda. Se você morrer na água ou na lava, ele procura uma margem seca com piso seguro e dois blocos livres em até 16 blocos na horizontal, nas alturas da morte e da superfície. Sem margem, tenta pairar sobre o líquido. O rastreamento mostra a posição escolhida. É imóvel e imune a dano. Interaja para reaver os itens e o Núcleo. Outros jogadores recebem apenas a animação de proteção. Após entregar a última pilha, a Lápide termina a animação de devolução, se recolhe na terra e desaparece ao fim da despedida.
2. Depois de **20 minutos de mundo** (24.000 ticks), mesmo longe, a Lápide evolui para Golem de Mausoléu e consome um único Núcleo. Em regiões descarregadas a troca ocorre ao carregar. O Mausoléu entrega os itens ao dono. Qualquer jogador pode matá-lo para obter a carga. Ao receber um golpe, tenta se afastar dos jogadores durante sete segundos. Mesmo vazio, mantém os olhos abertos.
3. Se faltar espaço, abra espaço e interaja de novo. Os itens que sobraram permanecem guardados. Os guardiões com carga não somem por distância. Um Mausoléu vazio sem nome pode desaparecer após um minuto se não houver jogadores a 32 blocos. Use uma etiqueta para mantê-lo.

Agache duas vezes olhando para os pés para ver os guardiões vinculados a você na tela de efeitos. Cada morte tem registro próprio com dimensão, coordenadas e prazo de evolução. A posição é a última observada pelo servidor. A coleta usa as pilhas derrubadas perto da morte. Na lava, se faltarem itens após duas verificações adicionais, o sistema usa uma cópia feita antes do golpe para repor possíveis perdas. Itens mantidos pelo jogo, com maldição de desaparecimento ou em pilhas de mesmo tipo ainda no chão não entram nessa reposição. Itens destruídos no vazio podem não ser recuperáveis.

Os dois golens têm ovos e podem povoar geradores. Só os exemplares sem carga podem ser capturados pelo Ovo Dourado. Uma Lápide decorativa permanece imóvel e imortal. Um Mausoléu gerado sem dono não tem tesouro.

### Comandos de manutenção

Todos dispensam cheats e modo Criativo. Os três comandos de limpeza são para operadores e abrangem todas as dimensões. **A limpeza solta a carga no local, ao alcance de qualquer jogador.** Nas regiões descarregadas a limpeza é aplicada ao carregar.

| Comando | Ação |
| --- | --- |
| `/enormousbedrock:rastrear` | Mostrar meus guardiões com itens |
| `/enormousbedrock:lapides` | Remover todas as Lápides |
| `/enormousbedrock:lapides_sem_nome` | Remover apenas Lápides sem nome |
| `/enormousbedrock:mausoleus` | Remover todos os Mausoléus |

## Soldado de Cobre Ancião

O chefe surge raramente na superfície de planícies e florestas de pinheiros gigantes, com luz de 0 a 7 e dificuldade Fácil ou superior. Aparece sozinho, com peso de surgimento 1 e limite local de um na superfície. Não tem ovo. O Ovo Dourado avisa que o Soldado não pode ser capturado e permanece na mão. As versões atuais de aldeão e aldeão zumbi podem ser capturadas normalmente. Para testar, use `/summon enormousbedrock:ancient_copper_soldier` em uma área aberta. A colisão mede 2,6 blocos de largura e 4,4 de altura.

O Soldado tem 1.300 pontos de vida e barra de chefe visível até 55 blocos. Ele persegue jogadores a até 32 blocos (velocidade base 0,17, multiplicada por 1,15 na perseguição) e resiste à repulsão. O golpe de dois punhos causa de 32 a 48 de dano base. Afaste-se durante a preparação de 1,1 segundo. A animação completa dura dois segundos. A cada 16 segundos o Soldado verifica se tem alvo. Durante o grito de 3,2 segundos ele repele jogadores a até cinco blocos e causa seis pontos de dano. Em seguida recebe Força I e Velocidade II por oito segundos. Pode desaparecer quando os jogadores se afastam.

Com os drops de criaturas ativos, ele deixa um Núcleo de Golem, 3 a 6 blocos de cobre, 2 a 5 blocos de musgo e 4 a 8 blocos de tijolos de ardósia. A derrota pelo jogador rende 100 pontos de experiência.

## Britadeira

Use a bancada ou obtenha a ferramenta com `/give @s enormousbedrock:jackhammer`. Preencha a primeira e a última fileira com três barras de cobre (`minecraft:copper_ingot`) cada. No meio, da esquerda para a direita, coloque um Motor de Redstone, um pistão comum ou grudento e um bloco de ferro.

```text
XXX
ABC
XXX
```

- Minere normalmente para quebrar um bloco com velocidade 6, equivalente à de ferro. A dureza de cada material continua influindo no tempo. Use a interação para abrir um cubo de 3×3×3 centrado no alvo, com um bloco de alcance em cada sentido.
- **Atenção aos baús vizinhos.** Em pé, clicar diretamente em um bloco interativo reconhecido mantém a interação dele. Agache para quebrá-lo diretamente. Se o alvo for outro bloco, o corte inclui os recipientes e máquinas vizinhos mesmo em pé. O script preserva água, lava e a água contida em blocos encharcados. Blocos de interação de outros packs podem precisar de integração.
- A ferramenta fornece +9 de dano na mão, tem 4.096 de durabilidade e gasta um uso por corte bem-sucedido, mesmo quebrando 27 blocos. Golpes usam o desgaste nativo de ferramenta. Na bigorna, cada pistão comum ou grudento repara até 1.024 pontos.
- A classe interna é própria. A compatibilidade de picareta permite Inquebrável, Reparação, Eficiência, Fortuna e Toque de Seda. Eficiência vale para a mineração individual. No 3×3×3 o script consulta o saque com a ferramenta equipada antes de remover cada bloco. Recipientes e algumas estruturas compostas usam a destruição do jogo. O corte por script não reproduz todos os eventos da mineração manual, como a geração de experiência por minério.

## Forja

Obtenha a Forja no Criativo ou com `/give @s enormousbedrock:forge`. A receita fica para a revisão de fabricação. Ela começa apagada. Use um balde de lava para acender ou um balde de água para apagar. No Sobrevivência o balde volta vazio. A lava permanece até o resfriamento. Enquanto acesa, a Forja anima a grade, as frestas e o braseiro e causa quatro pontos de dano de lava a cada meio segundo a quem pisar dentro, além de atear fogo por oito segundos.

Encoste um caldeirão cheio de água e uma bigorna intacta ou com desgaste intermediário na Forja. A bigorna mais desgastada e blocos em diagonal não contam. O caldeirão permanece cheio após o uso.

Interaja sem balde e sem agachar. Deixe a peça na mochila ou na barra rápida. Use as setas para escolhê-la e confira os três indicadores. Os materiais aparecem em verde quando há quantidade suficiente e em vermelho quando faltam. Use X ou Esc para fechar.

### Receitas de têmpera

Escolha armas, ferramentas e armaduras de cobre, ferro, ouro, diamante ou netherita. Armaduras de cavalo desses materiais também entram. Cota de malha usa ferro. Couro, madeira, pedra, arcos, bestas, vara de pesca, tesoura, pederneira, armadura de lobo, élitros e utilitários ficam fora. Para os três primeiros níveis use o material correspondente à peça.

| Nível | Custo por peça |
| --- | --- |
| I | 1 barra ou 1 diamante e 2 óleos |
| II | 3 barras ou 3 diamantes e 3 óleos |
| III | 1 bloco do material, 3 óleos e 1 agregado de resina |

| Material | IV | V |
| --- | --- | --- |
| Cobre, ferro ou ouro | 1 bloco do metal, 1 bloco bruto correspondente e 1 elixir de Rancor Antigo | 1 bloco de ametista, 1 obsidiana chorona e 1 elixir de Rancor Antigo |
| Diamante | 1 bloco de diamante e 3 blocos de ametista | 1 gelo azul e 1 elixir persistente de Rancor Antigo |
| Netherita | 1 bloco de netherita e 1 bafo de dragão | 1 estrela do Nether, 1 Núcleo de Golem e 1 Cinza de Almas |

Tridente, escudo e maça usam uma sequência própria. I custa 2 ferros brutos e 3 óleos. II exige 3 barras de ouro e 3 óleos. III exige uma poção bebível de Força e uma obsidiana. IV usa um elixir de Rancor Antigo. No V, tridente e escudo usam uma estrela do Nether. A maça usa um núcleo pesado e uma areia de almas.

### Efeitos por nível

| Nível | Armas e ferramentas | Armaduras e escudo empunhado |
| --- | --- | --- |
| I | +1 de dano | 5% de resistência à repulsão por peça |
| II | +50% de durabilidade efetiva | +50% de durabilidade efetiva se houver desgaste |
| III | +3 de dano total e repulsão adicional | Reduz em 8% o dano de explosões e projéteis por peça |
| IV | Mantém III enquanto a mineração está em revisão | Reduz o dano físico em 16% por peça |
| V | +5 de dano total e forte repulsão | Resistência à repulsão de 20% por peça e +100% de durabilidade efetiva |

A Forja mantém o tipo original e lista os bônus abaixo da têmpera. Abra a Forja com peças antigas na mochila para atualizar as descrições e converter réplicas da 7.28.0 ao tipo original com desgaste proporcional. As definições antigas continuam disponíveis para carregar itens guardados.

A têmpera soma dano ao golpe e preserva a Afiação. A espada de ferro II passa de 6 para 7 em um golpe comum antes da defesa. As reduções física e à distância multiplicam o dano restante e preservam os encantamentos. A resistência à repulsão é limitada a 90%. Os atributos e indicadores nativos permanecem iguais.

O script poupa um ponto a cada três de desgaste observado com a peça equipada após Inquebrável, ou um a cada dois na armadura V. Assim, 250 pontos rendem cerca de 375 com desgaste unitário. Quebra por dano em lote ou troca imediata da peça pode ocorrer antes da compensação. A mineração usa a velocidade original. O nível IV de ferramentas ainda cobra a receita para avançar ao V.


## Funil de Ouro

Na bancada, use `O O / OBO /  O ` com cinco barras de ouro e um baú no centro. No Criativo, use `/give @s enormousbedrock:gold_hopper`. Ative os recursos experimentais de criador indicados na instalação para usar o inventário do bloco.

Agache e coloque o funil contra o recipiente de destino. O bico aponta para a face clicada e a boca fica no lado oposto. O corpo inteiro gira nas seis direções. Para transportar para cima, coloque o funil sob o destino e o baú de origem embaixo do funil.

A interface separa os dois espaços com uma seta. Outros add-ons com contêineres personalizados de dois espaços podem receber o mesmo painel.

- **Filtro à esquerda.** Coloque uma amostra. Ela permanece no funil. O filtro compara o tipo do item, independentemente de nome, dano e encantamentos. Sem amostra o transporte para nos dois sentidos.
- **Passagem à direita.** A cada oito ticks, a boca pode retirar uma pilha correspondente do inventário vizinho e enviá-la pelo bico no mesmo ciclo. Itens soltos no chão são ignorados. Se faltar espaço, a sobra aguarda aqui. Se mudar o filtro, retire a pilha incompatível ou recoloque a amostra anterior.
- Em série, alinhe os bicos e configure o mesmo filtro em cada funil de ouro. A Fornalha do Diabo recebe na entrada e permite extrair produto ou cinza. O Cortador de Madeira fica fora do circuito. O Funil de Cobre deixa os dois espaços do Funil de Ouro sob controle deste último.

## Motor de Redstone

Na bancada, use `.F. / RPR / CCC`. F é barra de ferro, R é pó de redstone, P é repetidor e C é pedregulho. O ponto é um espaço vazio. No Criativo, use `/give @s enormousbedrock:redstone_engine`.

O cubo vermelho marca a saída e fica voltado para você na colocação. Alimente apenas a grade traseira com uma alavanca ligada, pó energizado ou bloco de redstone. As duas laterais, o topo e a base acendem enquanto houver energia na traseira. A saída frontal alterna entre força 15 por dois ticks e zero por oito ticks, dois pulsos por segundo a 20 TPS. A pausa permite que uma lâmpada de redstone se apague entre pulsos. Com Visuais Vibrantes, as partes vermelhas da frente e da grade brilham mesmo em repouso. O brilho das outras quatro faces acompanha a alimentação traseira.

Interaja com o motor de mão vazia ou com um item para escolher o sinal quando a entrada estiver desligada. O padrão é apagado, com força zero. No modo aceso, a força 5 alimenta até cinco pós em linha à frente. Agache para colocar blocos sem mudar o modo.

## Cortador de Madeira

Na bancada, coloque uma barra de ferro centralizada sobre uma fileira de três tábuas. No Criativo, use `/give @s enormousbedrock:wood_cutter`. Abra o bloco com **Recursos de Criador Futuros** ativos. A tela usa o inventário do jogador e a barra rápida. Arraste a madeira até a entrada, escolha um corte à esquerda e pegue o produto à direita da seta. É possível reorganizar as pilhas enquanto a estação está aberta.

A escolha reserva o material de um lote e coloca o produto no espaço de saída. Clique no mesmo corte para desfazer ou escolha outro para trocar. Retirar parte do lote confirma o corte. Depois de esvaziar a saída, o próximo lote fica pronto se houver material. Fechar a tela devolve a madeira restante e a reserva intacta ao inventário. O excedente cai junto ao bloco. Esses espaços usam itens reais também no Criativo.

Aceita toras, madeira com casca, hastes, hifas, blocos de bambu, suas versões descascadas e tábuas. Uma tora rende quatro tábuas, oito lajes ou quatro escadas. Um bloco de bambu equivale a duas tábuas. Com tábuas na entrada aparecem os cortes que a pilha comporta. Uma tábua rende duas lajes, por exemplo.

As 13 famílias, incluindo álamo (`poplar`), têm cortes próprios. Os cortes incluem cercas, portões, portas, alçapões, placas de pressão, botões, placas, placas suspensas e prateleiras da própria espécie. Há também madeira e hifas descascadas, mosaicos de bambu, barcos, jangadas e versões com baú. A embarcação com ou sem baú custa uma tora ou um bloco de bambu, sem exigir baú à parte. As madeiras do Nether não geram barcos. Graveto e produtos genéricos ficam de fora.

O Cortador aceita apenas madeira compatível na entrada e devolve depósitos indevidos na saída. O script faz essa verificação no próximo ciclo do jogo. Ao fechar, aguarde três ticks para receber as sobras. [Veja a bancada no Minecraft 26.71 para Windows](tests/cortador-26-71.png).

A interface identifica o Cortador pelos 20 espaços do contêiner personalizado. Outro add-on que use exatamente 20 espaços em um bloco com `minecraft:block_entity` também pode mostrar esse painel. A estação atende um jogador por vez. Recomenda-se Bedrock 26.70 ou posterior para a devolução ao fechar. Sem eventos de fechamento, afaste-se mais de oito blocos para encerrar a sessão. Outros pacotes que substituem a tela de contêineres podem interferir. Evite acoplar funis vanilla durante os testes.

Consulte o [mapa de compatibilidade](COMPATIBILIDADE.md) antes de combinar o pacote com outros add-ons.

## Triturador e Triturador Potente

Se a região da saída estiver descarregada, o triturador aguarda a disponibilidade da boca sem consumir o ingrediente. Com sinal mantido, a próxima verificação retoma o pulso.

Com **Recursos de Criador Futuros** ativos, procure os dois blocos no Criativo ou use `/give @s enormousbedrock:grinder` e `/give @s enormousbedrock:powerful_grinder`. Ao colocar qualquer um dos dois, a boca fica voltada para você conforme a direção da mira. Mire para cima para obter uma saída para baixo, ou para baixo para obter uma saída para cima. Nesta versão, os blocos ainda não têm receita de fabricação.

Coloque uma pilha no único espaço do triturador. Se estiver vazio ao receber um pulso, ele tenta puxar uma unidade de um funil comum ou de cobre desbloqueado em qualquer uma das seis faces e processá-la no mesmo pulso. As engrenagens e as moendas giram mesmo em repouso. Cada vez que o sinal de redstone passa de zero para uma potência positiva, o triturador consome uma unidade e cospe o resultado pela boca, com som e partículas. Deixe a saída livre. Manter a alavanca ligada ou mudar a potência sem desligar não repete a operação.

| Entrada | Resultado por pulso |
| --- | --- |
| Armadura de ferro, malha, ouro ou cobre | Pepitas do metal, com ferro para malha. Capacete 5, peitoral 8, calças 7 e botas 4 |
| Ferramenta ou arma de ferro, ouro ou cobre | 1 graveto e pepitas do metal. Machado e picareta 3, espada, enxada e tesoura 2, pá e lança 1 |
| Arma ou ferramenta de pedra ou madeira | 1 graveto |
| Equipamento de diamante | 1 diamante por peça, mais 1 graveto para arma ou ferramenta |
| Tora, inclusive descascada, ou caule de fungo do Nether | 10 gravetos |
| Folhas | 2 serrapilheiras |
| Flor com receita de corante | 1 corante correspondente |
| Pedra → pedregulho → cascalho → areia | Uma etapa por pulso. Reinsira o resultado para continuar |
| Granito, diorito, andesito e outras rochas comuns | 1 cascalho |
| Arenito comum ou vermelho e derivados | 1 areia |
| Tufo e derivados, calcita, bloco de espeleotema ou andaime | 1 sucata |
| Cana-de-açúcar | 2 açúcares |
| Osso ou bloco de ossos | 4 ou 12 farinhas de osso, respectivamente |
| Bloco de magma | 1 bola de fogo |
| Bloco de ferro, ouro ou cobre | 80 pepitas do metal em pilhas de 64 e 16 |
| Bloco de diamante, esmeralda, lápis-lazúli, redstone ou carvão | 8 unidades do material |
| Carnes e peixes crus, carne podre, cogumelo vermelho ou marrom | 1 óleo |
| Farinha de osso, sementes, vegetais, abóbora, melancia e alimentos comuns sem receita | Consumidos sem saída |
| Item com `totem` no ID ou Totem da Impermanência, exceto o próprio Totem Quebrado | 1 Totem Quebrado |
| Barra, bloco, arma, ferramenta ou armadura de netherita e núcleo pesado | A peça volta intacta, mas a máquina explode |
| Totem Quebrado | 1 sucata, sem explosão |
| Bloco de ametista | 4 fragmentos de ametista |
| Demais itens, inclusive de outros pacotes sem regra específica | 1 sucata |

### Minérios com Toque Suave

Cada minério da tabela libera o material indicado **e um pedregulho**. Na variante de ardósia, a segunda saída é um pedregulho de ardósia. O rendimento é fixo, independentemente da Fortuna.

| Minério | Material recuperado |
| --- | --- |
| Ferro ou ouro | 2 unidades do metal bruto |
| Cobre | 8 cobres brutos |
| Diamante, esmeralda ou carvão | 2 unidades do mineral |
| Lápis-lazúli | 9 lápis-lazúlis |
| Redstone | 6 pós de redstone |

O minério de ouro do Nether rende 8 pepitas de ouro e o de quartzo rende 2 quartzos. Ambos também devolvem uma netherrack.

### Reciclagem por material

| Entrada | Resultado por pulso |
| --- | --- |
| Barra ou unidade bruta de ferro, cobre ou ouro | 8 pepitas correspondentes |
| Bloco de metal bruto | 8 unidades brutas |
| Grades de ferro ou cobre | 3 pepitas do metal por grade |
| Porta de ferro ou cobre | 2 pepitas do metal |
| Alçapão de ferro ou cobre | 4 pepitas do metal |
| Balde, funil e carrinho comuns | 3, 5 e 5 pepitas de ferro, respectivamente |
| Bigorna, inclusive desgastada | 31 pepitas de ferro |
| Cobre cortado, suas escadas, cobre cinzelado ou gradeado | 17 pepitas de cobre. A laje rende 8. Cera e oxidação não alteram o rendimento |
| Prismarinho e derivados | 4 fragmentos, ou 2 por laje. Lanterna do mar rende 4 cristais |
| Lã e tapete de lã | 4 e 2 linhas, respectivamente |
| Portas, alçapões, tábuas, cercas, portões e escadas de madeira, escada de mão | 2 gravetos. Mudas e lajes de madeira rendem 1 |
| Ardósia e derivados | Pedregulho de ardósia → cascalho → areia → nenhuma saída |
| Vidros, painéis, pedra do End, tijolos do End e quartzo | 1 areia. Areia comum ou vermelha é consumida sem saída |
| Blocos e peças de quartzo | 4 quartzos, ou 2 por laje |
| Concreto e pó de concreto | 1 areia e 1 cascalho |
| Bloco de resina, tijolo avulso, bloco de tijolos, laje de tijolos | 8, 1, 4 e 2 grumos de resina, respectivamente. Cada grumo rende 1 óleo |
| Terracota colorida, argila, lama e lama compactada | 4 bolas de argila |
| Terracota vitrificada, barro endurecido, tijolos de barro, tijolos de argila e Terra Desolada | 1 sucata |
| Gelo comum, compactado, azul ou congelado | 4 bolas de gelo. Se o jogo não reconhecer o item, a entrada fica intacta |
| Bloco de neve ou camada de neve | 4 ou 1 bola de neve |
| Bloco de favos de mel e fardo de feno | 4 favos e 9 sementes de trigo, respectivamente |
| Blocos de fungos do Nether e cogubrilho | 4 fungos do Nether. Fungos carmesim ou distorcidos avulsos rendem 1 |
| Corais, inclusive mortos | 1 farinha de osso |
| Trepadeiras, gramas, raízes e samambaias | 1 serrapilheira |
| Frasco de experiência | O projétil vanilla libera XP no impacto. Não sobra frasco |
| Outras poções | Consumidas sem saída |

### Flores e corantes

Cada flor rende um corante, inclusive as flores altas. A cor depende da espécie.

| Cor | Flores |
| --- | --- |
| Vermelho | Papoula, roseira e tulipa vermelha |
| Laranja | Tulipa laranja, flor de tocha e olho-flor aberto |
| Amarelo | Dente-de-leão comum ou dourado, girassol e flores silvestres |
| Azul e azul-claro | Centáurea e orquídea azul, respectivamente |
| Rosa | Tulipa rosa, peônia, pétalas rosas e flor de cacto |
| Cinza-claro | Tulipa branca, margarida e flor silvestre azul (`azure_bluet`) |
| Magenta | Alho silvestre e lilás |
| Branco, preto, cinza e ciano | Lírio-do-vale, rosa do Wither, olho-flor fechado e planta de jarro, respectivamente |

**Risco de explosão.** O comum explode ao moer totens inteiros, TNT, carrinho com TNT, foguetes, estrelas de fogos, bolas de fogo ou pólvora. O Potente resiste a esses materiais. Bloco e bola de slime, bloco de mel e magnetita também explodem o comum. O Potente consome o slime e o bloco de mel sem saída e recupera 10 pepitas de ferro da magnetita.

**Ambos os modelos explodem** com equipamentos, barras e blocos de netherita, núcleo pesado, maça, obsidiana comum ou chorona, rocha-mãe, ardósia reforçada e catalisador de sculk. Esses materiais resistentes voltam intactos. Moer o Totem da Impermanência apaga os destinos guardados nele.

A máquina destruída não cai como item. A explosão pode ferir entidades e quebrar blocos próximos. O raio padrão é 3, sem fogo. Ajuste `CONFIG.grinder.explosionRadius` e `CONFIG.grinder.breaksBlocks` em [config.js](EB_behavior_pack/scripts/config.js). O script afasta temporariamente os itens soltos da área, devolve-os após a onda e só então libera o produto e o restante da pilha.

## Pele, Gordura e Núcleo de Golem

Três couros na bancada rendem uma Pele. Para desfazer a receita, coloque uma Pele sozinha e receba três couros. Urso-polar, panda, camelo, cavalo e lobo deixam Pele.

Urso-polar, panda, porco, lhama, bacalhau, salmão, baiacu e peixe tropical deixam Gordura. Asse uma unidade para obter óleo ou use-a como combustível por 80 segundos. Combine gordura, açúcar e linha para obter uma vela e use um corante na vela pronta. O Núcleo de Golem fica disponível no Criativo, ainda sem saque de golens.

### Óleo

- **Velas.** Ponha uma linha diretamente acima de uma unidade de óleo na bancada para obter uma vela.
- **Combustível.** Uma unidade de óleo alimenta a fornalha por 80 segundos, o equivalente a oito operações comuns.
- **Cobre.** Use o óleo no bloco para encerar sem alterar a oxidação. Para o funil de cobre do pacote, agache ao aplicar. Para baús de cobre, use um baú simples vazio. Baús duplos ou com itens ficam intactos.
- **Fogueiras.** Use o óleo em uma fogueira comum ou das almas acesa e vazia. A **Fogueira Ensebada** e a **Fogueira de Alma Ensebada** mantêm a chama e a iluminação sem fumaça. Use a pá para apagar e a pederneira para reacender, preservando a direção. O machado não alterna a chama. Só as acesas causam dano ao pisar e emitem luz. Com Vibrant Visuals, a luz é laranja na comum e azul na de alma. Nenhuma cozinha alimentos. O tempo de quebra configurado é de 0,5 segundo nas quatro variantes. Quebrar rende dois carvões vegetais ou, com Toque Suave, a fogueira vanilla correspondente.
- **Consumo.** Beber óleo causa náusea por 10 segundos e veneno por 5 segundos, sem devolver frasco.

### Terra Desolada e construção com sucata

Use a **Sucata** na terra comum ou no bloco de grama para criar **Terra Desolada**. Em Sobrevivência, cada aplicação consome uma sucata. O novo bloco decorativo não aceita plantio nem fertilização com farinha de osso.

1. Preencha a bancada com 9 sucatas para obter um Bloco de Sucata. Funda o bloco na fornalha comum para obter Sucata Fundida.
2. Monte um quadrado de 2×2 com Sucata Fundida para obter 4 blocos de Tijolos de Sucata Fundida.
3. Com qualquer uma dessas duas variantes, use 3 blocos em linha para 6 lajes ou 6 em degraus para 4 escadas. Duas linhas de 3 blocos de tijolos rendem 6 paredes.
4. Empilhe duas lajes de Sucata Fundida lisa na bancada para obter Sucata Fundida Cinzelada. No mundo, aplicar uma laje igual na face interna de outra recompõe o bloco inteiro. As escadas lisas e de tijolos formam cantos internos e externos entre si. As paredes de tijolos se ligam nas quatro direções horizontais. O trecho reto fica fino e as quinas e interseções mantêm o poste. Grama, flores, samambaias e lajes simples não criam braços. Interaja com uma parede antiga para recalcular as junções próximas.

## Pilares da Criação

Monte na vertical uma **Porta** para partir ou uma **Fundação** para voltar. Termine com a **Ponte da Criação**. Entre a base e a Ponte, encaixe quantos Pilares quiser dentro da altura do mundo. Agache para colocar um bloco sobre a Porta. O acabamento superior da Ponte ocupa os quatro pixels superiores do bloco. As quatro peças têm bordas de osso e pontos de luz pulsantes. Com Visuais Vibrantes, iluminam o entorno em verde.

### Viagem pela Porta

Interaja com a **Porta da Criação** sem agachar. Em **Editar destino**, informe X e Z inteiros na dimensão atual. Se uma Porta antiga apontar para outra dimensão, edite o destino antes de viajar. A Porta guarda um destino compartilhado até ser quebrada ou reconfigurada. Confira a distância, o alcance e o custo antes de escolher **Viajar**. A ida dispensa totem e estrutura no destino.

- O alcance é de 5.000 blocos mais 10.000 por Pilar. Os Pilares da Porta não dão desconto.
- A distância em linha reta usa X e Z. Cada 10 blocos ou fração custa 1 ponto de XP, mínimo de 1. A tela mostra o total em pontos e o primeiro nível inteiro que cobre o preço a partir do zero. Por exemplo, 5.000 blocos custam 500 XP. O nível 19 começa em 493 e o 20 em 550. Com 19 níveis e mais 7 pontos você já pode viajar, pois a cobrança usa só os pontos.
- Na Superfície, a Porta verifica a coluna X/Z do céu para baixo. Se o terreno demorar a responder, repete a busca por até 60 ticks após o carregamento e faz uma última leitura vertical. Se não confirmar espaço, cancela sem cobrar XP.
- A chegada na Superfície fica acima do bloco sólido mais alto, inclusive copas e telhados, ou sobre a superfície da água ou da lava. **A lava continua perigosa** e a Porta não cria uma plataforma. No Nether busca-se o piso livre mais alto abaixo do teto. No End, **coordenadas no vazio levam à queda a partir de Y 64**, sem plataforma de proteção.

### Volta com o Totem da Impermanência

Segure o totem e interaja com a Ponte acima de uma **Fundação da Criação**. Dê um nome ao lugar e salve. A lista de até 64 destinos fica no próprio item. Passe-o a outro jogador para compartilhar os registros. Gravar a mesma Fundação atualiza a entrada.

Use o totem no ar para abrir a lista com quatro faixas por página. O ícone indica a dimensão ou, na Superfície, o tipo de bioma reconhecido ao gravar. Toque no nome e nas coordenadas para voltar ou em **Editar** para renomear ou remover. A lista vazia mostra apenas as faixas. Mantenha o totem selecionado durante a viagem.

Só o Totem atravessa dimensões. O retorno mede a distância horizontal do jogador à Fundação pelas coordenadas locais, sem conversão do Nether nem limite de alcance. Sem Pilar, vale a mesma tarifa da ida. Com um ou mais Pilares, custa 1 XP a cada 100 blocos ou fração, mínimo de 1. O jogo verifica a coluna novamente e procura um piso com dois blocos de ar até dois blocos ao redor da Fundação e até dois de desnível. Se não encontrar, tenta o topo da Ponte. Alterar a altura da coluna preserva o registro. Falha de carregamento, chegada obstruída ou teleporte recusado não consomem XP. Ajustes em `CONFIG.soulBridge` em `EB_behavior_pack/scripts/config.js`.

Na bancada, cada barra separa uma linha. Use **D** para ardósia polida, **P** para pérola do End, **C** para catalisador de sculk, **S** para gritador de sculk, **E** para fragmento de eco e ponto para espaço vazio.

| Peça | Receita |
| --- | --- |
| Porta da Criação | `.D. / DPD / DCD` |
| Fundação da Criação | `.D. / DPD / DSD` |
| Pilar da Criação | `.D. / .E. / .D.` |
| Ponte da Criação | `DPD / .S. / .D.` |
| Totem da Impermanência | `.E. / EPE / .E.` |

## Fornalha do Diabo

A receita fica sempre desbloqueada. No livro da bancada, selecione todas as receitas e busque **Fornalha do Diabo**. A opção de mostrar apenas as receitas criáveis exige ter os ingredientes disponíveis.

Com **Visuais Vibrantes**, a fornalha ilumina os arredores em azul-ciano. A intensidade permanece em 12 em todos os modos gráficos.

Na bancada, use seis blocos de tijolos vermelhos do Nether, dois blocos de cobre cinzelado e uma areia das almas.

| Esquerda | Centro | Direita |
|---|---|---|
| Tijolos vermelhos do Nether | Tijolos vermelhos do Nether | Tijolos vermelhos do Nether |
| Cobre cinzelado | Areia das almas | Cobre cinzelado |
| Tijolos vermelhos do Nether | Tijolos vermelhos do Nether | Tijolos vermelhos do Nether |

A Fornalha do Diabo (`enormousbedrock:devils_furnace`) trabalha sem combustível. Cada item leva 100 ticks (5 segundos a 20 TPS) a partir da detecção da entrada, verificada a cada 5 ticks. Saída bloqueada pausa a contagem. Trocar o tipo de material ou recarregar o mundo reinicia a contagem do item em andamento e preserva as pilhas.

Coloque o material na entrada à esquerda. Retire o produto à direita e a Cinza de Almas logo abaixo. A chama no centro é apenas um indicador. A tela usa os quatro espaços do contêiner para identificar a fornalha. Blocos personalizados de outros pacotes com quatro espaços também podem exibir esse painel. A chama acende durante a fundição e apaga quando falta material ou uma saída fica bloqueada. Enquanto trabalha, a fornalha emite duas brasas azuis a cada cinco ticks (oito por segundo a 20 TPS).

O funil de cobre mantém cinco espaços. O Bedrock permite depositar itens fora da receita. Eles ficam disponíveis para retirada e não são processados nem ejetados. Para minerar, basta mirar e quebrar de pé, mesmo com o inventário cheio. O estoque da 4.8.0 e os recipientes invisíveis da 4.8.1 têm migração ao carregar. Se uma posição já estiver ocupada, a pilha anterior cai no local.

| Entrada | Produto |
| --- | --- |
| Ferro, ouro ou cobre brutos e respectivos minérios, inclusive de ardósia e ouro do Nether | Lingote correspondente |
| Bloco de ferro, ouro ou cobre bruto | Bloco do metal |
| Netherrack | Pedra-negra |
| Terra das almas | Basalto |
| Areia | Vidro fumê |
| Obsidiana | Obsidiana chorona |
| Bloco de ossos | Calcita |

Cada operação gera uma cinza. A produção para com 64 cinzas, produto cheio ou saída incompatível. Um funil comum ou de cobre desbloqueado logo abaixo recebe apenas o produto. Quebrar a fornalha libera o estoque.

### Cinza de Almas e Rancor Antigo

A cinza (`enormousbedrock:soul_ashes`) resiste ao fogo e à lava e destrói cactos próximos quando caída. Interaja diretamente com o bloco. A cinza não pode ser arremessada. Troncos, madeira, tábuas, folhas e peças de construção viram equivalentes de carvalho pálido. Musgo e blocos de grama viram musgo pálido. Gramas e samambaias, inclusive altas, viram carpetes de musgo pálido. Flores viram olhoquídeas fechadas de dia ou abertas à noite. O dente-de-leão dourado vira rosa do Wither. O comum segue a regra das demais flores.

A cinza só pode ser equipada na mão principal. Segurar a cinza aplica Rancor Antigo. O efeito por script tira 1 HP por segundo, ignora armadura e Proteção e reverte curas. Cada peça com Guerreiro reduz o dano à metade por 5 de mana. No Criativo, o Rancor aparece na consulta, mas não causa dano nem bloqueia a cura. No Espectador, o efeito fica inativo. Um zumbi ou aldeão zumbi com a mão principal livre pode recolher uma unidade da pilha no chão.

### Transformação em rangente

Quando o Rancor seria fatal, zumbis, aldeões zumbis, esqueletos, aldeões, mercadores viajantes, saqueadores, vindicadores, evocadores e bruxas podem virar rangentes no local, sem animação de morte nem saque. O mesmo vale para golpes letais recebidos com cinza na mão. A busca considera um raio esférico de 10 blocos a partir do bloco dos pés da criatura. Sem madeira pálida nesse alcance, o dano segue normalmente.

**A transformação substitui a tora ou madeira de carvalho pálido mais próxima por um coração de rangente**, inclusive se for descascada ou fizer parte de uma construção. O script guarda o vínculo no rangente. Enquanto o coração existir, o convertido resiste aos golpes e à nuvem de Rancor. Golpeie-o para ver uma trilha de almas até o coração. Quebre o coração para desfazer a criatura. O vínculo é próprio do mod e não depende da geração noturna do jogo.

### Consulta do Rancor

Almas marcam os afetados e o dano em criaturas usa o evento de dano do jogo. Rancor e Coragem aparecem na tela de efeitos e deixam livre a barra de ação. Consulte as fontes e os tempos com o comando abaixo. A cinza mostra ∞ enquanto estiver na mão. Elixir tem seu próprio contador. Com ambos ativos, o dano continua em 1 HP/s antes das runas. O símbolo ⊕ identifica os efeitos da entidade na mira.

### Efeitos de status

**Olhe diretamente para os pés e toque duas vezes em agachar.** Mantenha a mira a até 10° da vertical para baixo nos dois toques, com intervalo de até 10 ticks (meio segundo a 20 TPS). Use a ação de agachar do teclado ou do controle. O gesto funciona independentemente do registro de comandos.

Também é possível solicitar a tela por `/enormousbedrock:status` ou `/enormousbedrock:efeitos`, sem exigir cheats. A lista mostra os seus e os da entidade na mira a até 16 blocos. A tela mostra até 12 efeitos por página em duas colunas. As setas alternam as páginas. Cada botão combina ícone, nome, tempo e descrição. Selecione o efeito para ver o prazo por fonte. No Rancor, ∞ indica cinza na mão mesmo quando há um elixir com prazo próprio. **Voltar** e **Atualizar** consultam novamente os tempos e a mira. A tela não faz contagem contínua. Use **Fechar** para sair.

Se a interface continuar ocupada, o jogo envia os efeitos do mod e os prazos no seu chat privado. A tecla **F** continua abrindo os efeitos nativos. A API de entrada do pacote não oferece um evento para essa tecla.

Rancor e Coragem do Imperador compartilham o registro em `scripts/lib/status_effects.js`. Sistemas podem consultar `getStatuses(entity)` e a tag `enormousbedrock:ancient_grudge`. São status geridos pelo BP. A API de efeitos nativos não registra novos tipos para a tecla F ou o comando vanilla `/effect`.

A resolução padrão é 32×32 pixels. Os golens de Lápide e Mausoléu usam os atlas originais de 128×256 e 256×256, respectivamente. O Soldado usa o atlas de 256×256 do modelo original. A Britadeira usa ícone de 32×32 e textura de mão de 128×128. O Motor usa 128×128 com mapas MERS e o Cortador usa 64×64, inclusive nos 32 quadros da serra. Veja a [frente](EB_resource_pack/textures/blocks/redstone_engine_front.png) e a [grade traseira](EB_resource_pack/textures/blocks/redstone_engine_back.png). A Forja usa 64×64 com 16 quadros nas faces animadas. A frente da fornalha usa 16 quadros de 32×32. Os painéis da interface conservam as dimensões próprias.

### Elixires e idiomas

1. No suporte de poções abastecido com pó de blaze, infunda um frasco de água com olho de aranha fermentado para obter a Poção de Fraqueza comum.
2. Deixe as poções de Fraqueza nos espaços inferiores. Coloque a Cinza de Almas no espaço de ingrediente, acima dos frascos, e aguarde a infusão do Elixir de Rancor Antigo.
3. Para a versão arremessável, mantenha os elixires no suporte e adicione pólvora. Depois, adicione bafo do dragão para obter a versão persistente. Aguarde o fim de cada etapa antes de trocar o ingrediente.

A bebida dura 30 s. O arremesso atinge até quatro blocos e perde duração com a distância. O círculo de almas indica o alcance da névoa, que encolhe por 15 s e renova o efeito por 7,5 s.

O idioma do cliente seleciona português brasileiro, inglês americano ou espanhol da Espanha. As novas inscrições rúnicas acompanham o idioma. Inscrições antigas em português continuam válidas e mantêm o texto gravado.

## Estações rúnicas e transporte de cobre

As estações rúnicas permitem combinar até uma runa de cada tier por equipamento. Para transportar itens para cima, use o funil de cobre com cinco espaços ou o carrinho com funil de cobre nos trilhos.

Ao atualizar um mundo antigo, confira os estoques após a migração. A seção da fornalha descreve a disposição dos espaços nos perfis Clássico e Pocket.

## Mecânicas

- **Viagens** — A [Porta da Criação](#pilares-da-criação) leva a coordenadas da dimensão atual. O Totem da Impermanência guarda destinos compartilháveis e permite voltar a uma Fundação mesmo de outra dimensão.
- **Combate e progressão** — A mana se regenera ao longo do tempo e pode ser obtida ao derrotar criaturas. Cada equipamento aceita até três runas de tiers diferentes.
- **Runas** — O altar de runas e as receitas de criação fazem parte do sistema de rituais.
- **Mundo e automação** — Inclui morganita, totem da ganância, funil a vácuo, melhorias para pistões próximos ao Hell Core e ovo dourado.
- **Sobrevivência** — Inclui ajustes de durabilidade e recuperação de flechas em criaturas compatíveis.

## Teste in-game

Execute `python tests/build_test.py` na raiz do projeto. O comando valida os packs, verifica os scripts, roda a suíte e confere o ZIP antes de substituir [teste.mcaddon](teste.mcaddon). Importe a versão gerada em um mundo de teste e siga a [rodada rápida](tests/AUDITORIA.md#rodada-rápida).

Para atualizar no mesmo mundo, importe diretamente o novo teste.mcaddon. Os UUIDs são preservados e a versão dos dois manifests aumenta. Confira uma única entrada ativa de cada tipo, com a mesma versão no nome do BP e do RP. Se houver duplicatas, feche o mundo e rode `python tests/check_world.py "<pasta do mundo>"` para comparar as listas e cópias locais com o ZIP. Esse diagnóstico é somente leitura.

## Golem de Sucata

Monte um T vertical de quatro **Blocos de Sucata**, com três blocos na horizontal e um embaixo do centro. Deixe ar sob os braços. Coloque uma abóbora esculpida por último, sobre o centro. Os dois eixos funcionam. O golem tem 60 pontos de vida e velocidade 0,32. Ele tende a ficar a até 12 blocos do ponto de montagem. Golens já existentes adotam a primeira posição carregada após a atualização.

Ele busca aliados em até 12 blocos. Cada conserto restaura até 15 pontos de vida ou raspa um estágio de oxidação de um Golem de Cobre sem cera. O Golem de Ferro ferido tem prioridade até durante conflitos. Fora disso, a Sucata foge de monstros e agressões, depois trata outras Sucatas e limpa o cobre. Atacá-la provoca os Golens de Ferro em até 16 blocos por até 15 segundos.

Quando está livre, tenta plantar flores ou cavar a cada 20 a 50 segundos. Deixe chão de terra ou grama e espaço livre em volta. Plantar depende de `mobGriefing` e cavar respeita `doMobLoot`. Cada escavação bem-sucedida traz um item, sem remover o chão.

| Grupo | Chance total | Itens com chances iguais no grupo |
|---|---:|---|
| Comum | 84% | Graveto, barra de cobre, ferro bruto, sílex, pena, sementes de trigo, batata, beterraba, bola de argila, agregado de resina |
| Raro | 14,4% | Quartzo, fragmento de ametista, pepita de ouro, pérola do End |
| Muito raro | 1,6% | Livro com encantamento aleatório, vagem de planta ancestral |

## Destilaria, Sal, Álcool e Molotov

Na bancada, cerque um vidro comum com oito blocos de cobre. Na Destilaria, coloque um frasco de água comum e uma cana-de-açúcar nas entradas à esquerda. Cada preparo leva 10 segundos com a região carregada. A chama acende na interface e o líquido âmbar borbulha sob a tampa de cobre. Retirar um ingrediente ou bloquear uma saída interrompe o preparo e reinicia a contagem, sem gasto. Retire um Álcool e um Sal à direita. A produção aguarda espaço nas duas saídas. O conteúdo fica no bloco ao fechar. Ingredientes incompatíveis e excedentes caem sobre a máquina.

- Use Sal em um Golem de Cobre sem cera para avançar um estágio de oxidação. Em Sobrevivência custa uma unidade. O último estágio pode virar estátua pelas regras do jogo.
- Beba o Álcool para receber Náusea e Lentidão por 8 segundos e Coragem por 60 segundos. O frasco volta vazio.
- Combine Álcool, Óleo e Linha sem ordem na bancada. O Molotov quebra no primeiro impacto e acende fogo na face da parede e no chão em um raio de dois blocos. O alvo direto queima por 6 segundos e criaturas a até 2,5 blocos por 4 segundos. Em paredes sem material inflamável o fogo pode apagar rapidamente. O fogo pode se espalhar conforme as regras do mundo.

## Uso das mecânicas na versão 9.32.0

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

- De pé, use o botão direito no centro ou no topo para abrir o inventário nativo de cinco espaços do funil de cobre, mesmo segurando um favo ou machado. Para quebrar de pé, mire com uma picareta. Um baú com o funil diretamente em cima pode ser aberto, inclusive nas variantes enceradas e oxidadas do funil. A colisão segue as paredes, o corpo e o bico do funil. A interação é diretamente com o bloco.
- A cada 8 ticks, recolhe uma unidade do recipiente inferior ou uma pilha solta na célula abaixo até o limite de uma posição livre ou parcial. Envia uma unidade por ciclo apenas para cima, inclusive para outro funil de cobre ativo. Sem destino ou com a saída cheia, continua armazenando até encher. Ao quebrar, libera o conteúdo. Pistões e britadeiras não deslocam o funil.
- Redstone externa pausa a entrada, a saída e a sucção. O inventário continua disponível. Encoste um Núcleo do Inferno em uma face para atrair itens em até 8 blocos até a boca inferior. O sinal 1 do próprio núcleo é ignorado. Para travar com um núcleo conectado, prefira uma alavanca ou um sinal maior que 1.
- As dez variantes guardam as pilhas no próprio bloco. Encerar, raspar ou oxidar esvazia os espaços antes da troca e restaura cada pilha na posição original.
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
- Os efeitos contínuos de vida extra, escudo, força e respiração duram 10 s e são renovados após 5 s de uso. Visão noturna dura 16 s para evitar a piscada ao renovar. O escudo usa o agachamento como sinal de defesa. O bônus vanilla de vida cresce de dois em dois corações. Com bônus ímpar, pode aparecer um coração vazio extra. O script limita a vida útil a cada 5 ticks.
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

Use Bedrock 1.26.50 ou superior com Recursos de Criador Futuros ativos, com suporte a `@minecraft/server` 2.6.0 e `@minecraft/server-ui` 2.0.0 com BP e RP da mesma versão. Os dois manifests declaram dependência recíproca e o RP é exclusivo do mundo, conforme as [orientações de integração da Microsoft](https://learn.microsoft.com/en-us/minecraft/creator/documents/practices/guidelinesforbuildingcooperativeaddons?view=minecraft-bedrock-stable). A tela do Bedrock controla a desativação. Veja os requisitos de [redstone](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/blockreference/examples/blockcomponents/minecraftblock_redstone_producer?view=minecraft-bedrock-stable) e [iluminação local](https://learn.microsoft.com/en-us/minecraft/creator/documents/vibrantvisuals/lightingcustomization?view=minecraft-bedrock-stable). Confira as dependências no [manifesto do BP](EB_behavior_pack/manifest.json) e a versão do [RP](EB_resource_pack/manifest.json). A compatibilidade com outros mods depende das versões usadas em conjunto.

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

## Referências de desenvolvimento

O [mapa de modelos e animações](MAPA_MOBS.md) registra a Britadeira, as duas fontes de Urgrath e os demais modelos previstos para integração futura.
