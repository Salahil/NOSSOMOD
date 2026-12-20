# Enormous Bedrock

Enormous Bedrock é o add-on de Minecraft Bedrock Edition desenvolvido no projeto NOSSOMOD. Ele reúne ideias de combate, progressão, exploração e sobrevivência para jogar em conjunto com outros mods.

## Mecânicas

- **Combate e progressão** — A mana se regenera ao longo do tempo e pode ser obtida ao derrotar criaturas. Os sistemas de combate e efeitos passivos complementam a progressão.
- **Runas** — O altar de runas e as receitas de criação fazem parte do sistema de rituais.
- **Mundo e automação** — Inclui morganita, totem da ganância, funil a vácuo, melhorias para pistões próximos ao Hell Core e ovo dourado.
- **Sobrevivência** — Inclui ajustes de durabilidade e recuperação de flechas em criaturas compatíveis.

## Teste in-game

Execute `python tests/build_test.py` na raiz do projeto. O comando valida os packs, verifica os scripts, roda a suíte e confere o ZIP antes de substituir [teste.mcaddon](teste.mcaddon). Importe a versão gerada em um mundo de teste e siga a [rodada rápida](tests/AUDITORIA.md#rodada-rápida).

Para atualizar no mesmo mundo, importe diretamente o novo teste.mcaddon. Os UUIDs são preservados e a versão dos dois manifests aumenta. Confira uma única entrada ativa de cada tipo, com a mesma versão no nome do BP e do RP. Se houver duplicatas, feche o mundo e rode `python tests/check_world.py "<pasta do mundo>"` para comparar as listas e cópias locais com o ZIP. Esse diagnóstico é somente leitura.

## Uso das mecânicas na versão 3.2.0

- **Núcleo do Inferno** — No Nether, cerque a lava com obsidiana chorona nos quatro lados e embaixo. Mantenha pelo menos seis blocos de areia ou terra das almas ao redor. Sacrifique cinco criaturas junto à lava. As almas surgem sobre o cálice no sacrifício e nas batidas seguintes, cada vez mais rápidas. O ritual consome a lava, transforma o cálice em obsidiana comum e libera um núcleo após 40 ticks, em meio às chamas. Apague o fogo no fundo do cálice para recolher o item resistente ao fogo. O script verifica os blocos próximos, sem exigir o bioma do vale.
- **Luz e energia** — O núcleo emite luz 15, partículas de alma e redstone de intensidade 1 nas seis faces. O azul da iluminação local requer Vibrant Visuals. Uma mesa de encantamento acima dele vira altar de runas. Um funil encostado atrai itens próximos.
- **Altar de runas** — A transformação da mesa toca uma sequência de lamentos. A transformação é irreversível. Remover o núcleo, minerar o altar com qualquer ferramenta (inclusive Toque Suave) ou empurrá-lo com um pistão estilhaça a estação. Nenhuma dessas ações devolve a mesa ou o altar.
- **Runas** — Cada espaço comporta até quatro runas vazias ou uma única runa encantada.
- **Encantamento** — Encaixe uma runa vazia à esquerda e uma areia das almas à direita, em qualquer ordem. Clique no encaixe para devolver o ingrediente. Terra das almas serve no ritual do cálice, mas não no altar. Escolha uma das três ofertas de 5, 15 ou 30 níveis. O nome da runa só aparece depois da escolha, quando são consumidos os ingredientes e os níveis.
- **Interfaces** — A mochila ocupa três fileiras de nove espaços. A barra rápida fica separada na última fileira. A grade mostra o inventário ao abrir o formulário. Itens sem ícone mapeado usam um símbolo genérico. Clique em um ingrediente para pegar uma unidade e no encaixe realçado para colocá-la. Clicar na mochila durante a seleção devolve a unidade à origem. Fechar cancela sem cobrança. O formulário não recebe arraste contínuo. Onze blocos clássicos usam o renderizador de itens do jogo. Os demais ícones mapeados usam imagens. Quantidades e nomes ocupam campos separados. As telas usam recursos da amostra vanilla e [seleção por título de formulário](https://wiki.bedrock.dev/json-ui/modifying-server-forms). Sem os ingredientes, as três ofertas do altar ficam apagadas.
- **Bigorna rúnica** — Coloque uma bigorna diretamente sobre o núcleo. Quando surgirem as almas e as marcas roxas, interaja sem agachar. Encaixe o equipamento à esquerda e a runa no centro, em qualquer ordem. Clique no encaixe para desfazer a seleção. Apenas combinações compatíveis mostram um item à direita da seta. Clique nele para confirmar. Fechar a prévia preserva os itens. Para a elytra, escolha Feiticeiro. Também é possível soltar a runa e o equipamento no topo. A infusão consome uma runa, preserva o nome e a descrição anterior e recusa uma runa idêntica. A estação é indestrutível enquanto ativa e substitui a interface vanilla. Se perder o núcleo, volta a ser uma bigorna comum.
- **Britadeira** — O contato direto com o núcleo já ativa o pistão comum ou grudento. Deixe a frente livre ao montar. A máquina tritura blocos na frente da base ou do braço estendido, inclusive obsidiana e rocha matriz. Preserva inventários com conteúdo, núcleos, bigornas rúnicas e blocos sem item válido.
- **Mana** — O indicador aparece ao regenerar, ganhar ou gastar mana. Com o saldo parado, a barra fica livre para outras mensagens.
- **Ovo dourado** — Interaja com uma criatura ou use o ovo mirando nela a até cinco blocos. A captura troca uma unidade pelo ovo de invocação correspondente. Estrelas verdes sinalizam sucesso na captura ou extração.
- **Geradores** — Com o add-on ativo, use um ovo de invocação no gerador para registrar a espécie. Depois, use o ovo dourado para extrair um ovo e deixar o gerador vazio. A API 2.0.0 não informa a criatura de um gerador pré-configurado. Reconfigure esses geradores antes de extrair. Mudanças feitas por comandos ou editores externos podem deixar o registro desatualizado. A extração deixa um gerador vanilla vazio. Em sobrevivência com drops ativos, use uma picareta com Toque Suave para recolher qualquer gerador vanilla sem a criatura. Extraia a criatura antes de minerar para conservá-la. Geradores vazios antigos migram ao carregar ou colocar o bloco.
- **Elytra** — Equipe a elytra com a runa de Feiticeiro em sobrevivência ou aventura. Aperte pular duas vezes em até 7 ticks para iniciar ou encerrar o voo. Segure pular para subir e agachar para descer. Use os controles de movimento para voar no plano horizontal. Solte os controles para pairar. Ao agachar, a sustentação é interrompida até a queda ganhar velocidade. Soltar o comando retoma a sustentação. O voo filtra variações rápidas de velocidade ao pairar. Desça até o chão para pousar.
- **Duração do voo** — Pairar também custa mana. O custo padrão é 1 por segundo (0,25 a cada 5 ticks), ajustável em `CONFIG.mana.flightCost`. A regeneração passiva pausa durante o voo. Com 20 de mana são 20 segundos a 20 TPS sem ganhos extras. Ao descer nos últimos 2,5 blocos, o jogador recebe Queda Lenta. Na aproximação final, a sustentação termina para permitir o pouso. O efeito também protege a descida após o último débito, o desligamento manual ou a retirada da elytra no ar. A renovação termina ao pousar. O efeito residual do mod dura até 12 ticks. A proteção não permite continuar voando sem mana.
- **Inventário** — Núcleo do Inferno e Altar de Runas usam o modelo tridimensional do bloco como ícone.
- **Fogo** — A armadura sem imunidade sofre desgaste enquanto o jogador queima. A runa de Nobre no peitoral compensa dano de fogo após o golpe e pode não evitar um golpe fatal.

## Compatibilidade da bigorna

| Equipamento | Runas aceitas |
| --- | --- |
| Elytra | Feiticeiro |
| Capacete | Guerreiro, Imortal, Artífice, Feiticeiro |
| Peitoral | Guerreiro, Imortal, Nobre |
| Calças | Guerreiro, Imortal, Guardião |
| Botas | Guerreiro, Imortal, Nobre, Artífice, Imperador |
| Armas corpo a corpo e ferramentas de mão | Guerreiro, Artífice |

A mesma regra vale para o menu e para itens soltos. A runa Diabo ainda pode sair no altar, mas a infusão fica bloqueada enquanto não houver efeito implementado. Equipamentos de outros mods dependem da categoria de encantamento ou do identificador reconhecido.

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

Use Bedrock 1.21.120 ou superior com BP e RP da mesma versão. Os dois manifests declaram dependência recíproca e o RP é exclusivo do mundo, conforme as [orientações de integração da Microsoft](https://learn.microsoft.com/en-us/minecraft/creator/documents/practices/guidelinesforbuildingcooperativeaddons?view=minecraft-bedrock-stable). A tela do Bedrock controla a desativação. Veja os requisitos de [redstone](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/blockreference/examples/blockcomponents/minecraftblock_redstone_producer?view=minecraft-bedrock-stable) e [iluminação local](https://learn.microsoft.com/en-us/minecraft/creator/documents/vibrantvisuals/lightingcustomization?view=minecraft-bedrock-stable). Confira as dependências no [manifesto do BP](EB_behavior_pack/manifest.json) e a versão do [RP](EB_resource_pack/manifest.json). A compatibilidade com outros mods depende das versões usadas em conjunto.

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
