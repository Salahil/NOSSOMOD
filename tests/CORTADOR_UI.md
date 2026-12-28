# Cortador de Madeira · 7.25.2

## Experimento no Minecraft para Windows 26.71

[Captura da bancada em funcionamento](cortador-26-71.png). Mundo local isolado em Sobrevivência com Recursos de Criador Futuros e multijogador desativado. Pacotes de desenvolvimento com UUIDs próprios e um script auxiliar para preparar a plataforma, o bloco e os itens. O script de corte e os controles de UI da última rodada são os da branch.

- Com a comparação do título, inclusive após trocar a chave por uma palavra sem pontuação, o cliente desenhou a grade genérica. Mantendo apenas a comparação de tamanho, o mesmo cliente abriu o painel de receitas à esquerda e a mochila à direita. Esse resultado não identifica o motivo interno da falha de comparação.
- O contêiner genérico da [Mojang](https://github.com/Mojang/bedrock-samples/blob/v1.26.70.3/resource_pack/ui/data_driven_container_screen.json) publica uma única coleção. O [cortador de pedra](https://github.com/Mojang/bedrock-samples/blob/v1.26.70.3/resource_pack/ui/stonecutter_screen.json) tem um controlador próprio. A bancada implementa os papéis dos espaços por script, com rejeição após o depósito. O layout aplica-se também a outros blocos personalizados de 20 espaços. É a única estação desse tamanho no projeto.
- A transferência direta deixou a barra desatualizada mesmo após esperar três ticks. Com addItem no inventário do jogador, o retorno apareceu sem novo clique. A limpeza da origem ocorre depois da inserção.
- Na rodada final, o log registrou devolução de sete barras de ferro da entrada e três toras da saída. Três toras de carvalho exibiram 17 cortes. Trocar tábuas por lajes na seleção, pegar oito lajes e fechar pelo X devolveu duas toras no mesmo segundo. Shift inseriu oito tábuas, com 13 cortes. Selecionar e fechar por Esc devolveu oito tábuas no mesmo segundo.

O cliente validado usava teclado, mouse e perfil Clássico. Pocket, controle, outros add-ons e interrupção abrupta continuam sem confirmação em jogo. Os testes anteriores abaixo detalham a investigação inicial.

## Histórico da 7.25.1

## O que a captura e o log permitem afirmar

A divisão vertical com inventário à esquerda e 9 + 9 + 2 células à direita corresponde a `pocket_panel` do contêiner genérico. O arquivo de UI encontrado na cópia instalada do RP 7.25.0 coincide com o do projeto. O log registra o BP 7.25.0 com Script API 2.12.0 e não informa para onde a madeira foi. A captura identifica o painel desenhado, sem revelar por que o cliente deixou de escolher a bancada.

Na versão 7.25.0 o código limpava uma célula de receita ocupada antes de chamar `addItem`. Uma falha nessa chamada podia deixar o item sem destino. Mesmo quando a devolução funcionava, a pilha saía imediatamente do espaço escolhido. Trata-se de um risco encontrado no código. Não há registro suficiente para reconstruir o que ocorreu com a pilha do teste.

## Revisão de material - bibliotecas externas/

| Projeto e revisão local | O que foi conferido | Utilidade para este caso |
| --- | --- | --- |
| better-forms · dc51372 | `Forms/ActionForm/index.ts` usa ActionFormData de @minecraft/server-ui. | Facilita formulários. A transferência entre a mochila e o bloco continuaria faltando. |
| go-mcbe-ui · 22266a3 | `mcbeui/controls/components/components.go` constrói InventoryScreenWithData com imagens e rótulos contendo SlotID e ItemID. | Pode gerar um esboço. Os controles desse exemplo exibem dados fornecidos pelo programa. |
| jsonforge · 78b786e | `src/core/addon/ScreenSerializer.ts` envolve controles em collection_panel e atribui collection_index aos botões. | Útil para editar e revisar o layout. O exemplo liga botões a uma coleção de formulário. Só o jogo testa o vínculo com container_items. |
| mcbe-ts-ui · 48dc515 | `src/types/vanilla-screens.ts` mapeia stonecutter_screen e stonecutter_screen_pocket aos namespaces vanilla. | Pode automatizar a geração de JSON e o registro das telas. O nome da tela não cria o controlador de receitas. |
| Minecraft-Bedrock-UI · dd7566c | Componentes Vue e ferramentas Vite do package.json. | Útil para uma maquete web. O RP usa JSON UI. |
| Ore-UI-Types.Libs · 29886c9 | Definições de tipos do ambiente Ore UI e configuração TypeScript. | Auxilia o editor ao escrever código para esse ambiente. O pacote não instala um runtime Ore UI no add-on. |

Nenhuma das seis cópias implementa a coleção `container_items` para o Cortador. Não foi necessário instalar código externo. Em `material - imagens base/`, as pastas de UI de AlylicaDungeons2.2, core-craft_v1.2.10 e ImprovisedGuns-v3-1-1 também não oferecem uma tela para esse contêiner. O formulário do Core Craft não resolve a movimentação de itens.

## Base e decisão

A amostra local em `material - minecraft base/bedrock-samples-main/` é da série 1.26.20. Ela contém o cortador de pedras e carece do arquivo de contêiner da série instalada 1.26.71. Comparei a [tela do contêiner](https://github.com/Mojang/bedrock-samples/blob/v1.26.70.3/resource_pack/ui/data_driven_container_screen.json), a [bancada de pedra](https://github.com/Mojang/bedrock-samples/blob/v1.26.70.3/resource_pack/ui/stonecutter_screen.json) e os [controles comuns](https://github.com/Mojang/bedrock-samples/blob/v1.26.70.3/resource_pack/ui/ui_common.json) da referência oficial 1.26.70.3.

A [Mojang alerta sobre a instabilidade dessa tela](https://www.minecraft.net/en-us/article/minecraft--bedrock-edition-26-70-changelog). A mesma versão oferece VirtualContainer em beta com exibição de baú. Isso ainda exigiria personalizar a interface e tratar as receitas. A estratégia de [modificações locais em JSON UI](https://wiki.bedrock.dev/json-ui/best-practices) mantém o seletor de perfil original. O RP insere a bancada no painel escolhido pelo jogo, verificando o tamanho e o título do bloco. A bancada tem namespace próprio e reaproveita os controles de inventário. Em Pocket, o tamanho deve ser avaliado no painel pai, pois o painel filho do jogador redefine o tamanho para 36.

A lógica de corte continua no script. Os índices 0 e 1 guardam entrada e saída. Os índices 2 a 19 recebem seletores técnicos. Se uma pilha chegar à célula errada, o script usa swapItems para encaminhá-la à entrada livre ou transferItem para devolvê-la. A reserva de um corte ainda depende da sessão em memória. Evite funis vanilla e interrupções forçadas durante a seleção.

## Diagnóstico no jogo

1. Abra o bloco sem madeira. Confira se há uma janela vazia à esquerda, entrada e saída acima da mochila à direita. Se aparecer a grade genérica de 20 espaços, feche e anote o perfil de interface.
2. No log de conteúdo, procure `[EB Cortador]`. A abertura confirma que o script recebeu a sessão. O total de cortes indica reconhecimento da entrada. Linhas de transferência mostram o índice de origem e o destino.
3. Se houver cortes no log sem ícones na tela, investigar a coleção de itens e a visibilidade. Se faltar a abertura, verificar os eventos do bloco antes de alterar texturas.
4. Passe pelos dois perfis e confira também Fornalha do Diabo, funil e triturador. O patch deve deixar os controles originais desses blocos intactos.

Os testes automatizados cobrem a estrutura do JSON e transações simuladas. Só o cliente Bedrock pode confirmar a montagem dos controles, o cursor e a sincronização das pilhas.
