# Enormous Bedrock

Enormous Bedrock é o add-on de Minecraft Bedrock Edition desenvolvido no projeto NOSSOMOD. Ele reúne ideias de combate, progressão, exploração e sobrevivência para jogar em conjunto com outros mods.

## Mecânicas

- **Combate e progressão** — A mana se regenera ao longo do tempo e pode ser obtida ao derrotar criaturas. Os sistemas de combate e efeitos passivos complementam a progressão.
- **Runas** — O altar de runas e as receitas de criação fazem parte do sistema de rituais.
- **Mundo e automação** — Inclui morganita, totem da ganância, funil a vácuo, melhorias para pistões próximos ao Hell Core e ovo dourado.
- **Sobrevivência** — Inclui ajustes de durabilidade e recuperação de flechas em criaturas compatíveis.

## Uso das mecânicas na versão 2.0.1

- **Núcleo do Inferno** — No Nether, cerque a lava com obsidiana chorona nos quatro lados e embaixo. Mantenha pelo menos seis blocos de areia ou terra das almas ao redor. Sacrifique cinco criaturas junto à lava. O ritual consome a lava, transforma o cálice em obsidiana comum e libera um núcleo. O script verifica os blocos próximos, sem exigir o bioma do vale.
- **Britadeira** — Encoste o núcleo em um pistão e ative a redstone. A expansão permite atingir um bloco na frente ou a dois blocos de distância. Para um pistão bloqueado, o script confere se ainda há energia após dois ticks e testa o bloco encostado.
- **Ovo dourado** — Interaja com uma criatura compatível ou um gerador identificável para obter o ovo de invocação correspondente. Se o tipo não puder ser lido, o gerador e o ovo são preservados. Ao colocar um gerador vazio, o jogo faz o desconto normal e o add-on tenta convertê-lo em gerador vanilla.
- **Elytra** — Com a runa de Feiticeiro, planar olhando para a frente ou para cima consome 0,2 de mana por impulso. A direção do olhar controla as componentes horizontal e vertical.
- **Fogo** — A armadura sem imunidade sofre desgaste enquanto o jogador queima. A runa de Nobre no peitoral compensa dano de fogo após o golpe e pode não evitar um golpe fatal.

## Estrutura

| Pasta | Conteúdo |
| --- | --- |
| [EB_behavior_pack](EB_behavior_pack/) | Comportamentos, scripts, itens, blocos, entidades e receitas |
| [EB_resource_pack](EB_resource_pack/) | Texturas, modelos, animações e sons |

Os scripts são carregados por [main.js](EB_behavior_pack/scripts/main.js). Os parâmetros de jogo ficam em [config.js](EB_behavior_pack/scripts/config.js).

## Compatibilidade

Use o BP e o RP da mesma versão. Confira as dependências no [manifesto do BP](EB_behavior_pack/manifest.json) e a versão do [RP](EB_resource_pack/manifest.json). A compatibilidade com outros mods depende das versões usadas em conjunto.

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
