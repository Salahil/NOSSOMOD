# Modelos para a próxima etapa

Referências locais em `material - imagens base/`, na raiz do workspace. Os caminhos abaixo partem dessa pasta. O marco 8.28.0 inclui o inventário técnico. A partir da 8.29.0, a Britadeira usa cópias adaptadas no RP. A 8.30.0 integra Urgrath como Soldado de Cobre Ancião.

## Lua de Sangue

A 9.41.0 integra as duas distâncias, texturas e clipes de `bedrock-mobs/modelos/vulto_da_sombra`, `wendigo`, `mariposa_lanterna` e `coagulo`. Os IDs no pacote são `shadow_figure`, `wendigo`, `lantern_moth` e `clot`. O estado de alerta da mariposa seleciona a segunda textura. A arte do item vem de `totem-of-nightmares exemple.png`.

## Britadeira

A ferramenta é `bedrock-mobs/mobs/britadeira.py`. O autor descreve quebra em 3×3 e montou uma vitrine vertical fixa com caixa de colisão de 0,6 × 1,9 bloco. Essa medida é da entidade de teste. A 8.31.1 aplica escala 0,6048 diretamente aos cubos, pivôs e deslocamentos, com o centro do guidão em [0, 24, 0].

- Partir de `bedrock-mobs/modelos/britadeira/`. Manter o conjunto de geometria, pintura e sete clipes. O guidão é a referência para a empunhadura.
- A cópia equipada está em `EB_resource_pack/attachables/jackhammer.json` e usa os clipes derivados de `parado` e `britar`. Ajustar pivô e escala no conjunto acima de `root`, preservando as relações entre `tool`, `piston`, `motor` e `core`. Testar em primeira e terceira pessoa. O pistão compensa o deslocamento vertical do corpo para manter a ponta no chão.
- A vitrine usa `parado` e `andar` com a mesma pose. Para uso na mão, avaliar a sequência `dar_partida` → `ligada` → `britar` → `desligar` e o clipe `superaquecer`. As interações de demonstração e a quebra 3×3 descrita pelo autor não definem a mecânica final.
- `bloco_motor` tem modelo separado. Antes de usar, comparar com o Motor de Redstone já implementado.

## Golem Relojoeiro

A 9.37.0 usa as duas geometrias, três texturas e sete clipes de `bedrock-mobs/modelos/golem_relojoeiro`. A propriedade `enormousbedrock:clock_phase` seleciona o estado normal, acelerado ou oxidado. A lógica fica em `systems/world/clockmaker_golem.js` e `systems/world/clock_growth.js`.

## Golem de Magnetita

A 9.36.0 integra as duas geometrias, o atlas e as animações de `bedrock-mobs/modelos/golem_de_magnetita`. O script `systems/world/lodestone_golem.js` controla a área de simulação pela Script API, as poses e a desmontagem.

## Golem de Sino

A 9.35.0 integra `bedrock-mobs/modelos/golem_de_bau` como `enormousbedrock:chest_golem`. As duas geometrias, duas texturas e sete animações ficam no RP. O clipe `mostrar` mantém a tampa aberta até o sensor de contêiner liberar a pose. O script `systems/world/chest_golem.js` usa o inventário nativo da entidade.

A 9.34.0 integra `bedrock-mobs/modelos/golem_de_fornalha` como `enormousbedrock:furnace_golem`. A propriedade `enormousbedrock:lit` controla a textura e a visibilidade dos ossos de gelo. A montagem e os itens de interação ficam em `systems/world/furnace_golem.js`. O BP usa os componentes de voo, sensor e colisão do Ghast Feliz.

A 9.33.0 integra `bedrock-mobs/modelos/golem_de_sino` como `enormousbedrock:bell_golem`. O RP alterna as duas geometrias a 32 blocos. O script `systems/world/bell_golem.js` sincroniza as três batidas com o martelo aos 0,55, 1,15 e 1,75 segundos de `tocar`. O som vem de `block.bell.hit`. Montagem, origem e convocação dos Golens de Ferro são compartilhadas com `scrap_golem.js`.

## Golem de Sucata

A 8.32.0 integra `bedrock-mobs/modelos/golem_de_sucata` como `enormousbedrock:scrap_golem`. O RP usa a textura de 128×256, as duas geometrias com troca a 32 blocos e os cinco clipes. O script `systems/world/scrap_golem.js` usa consertar para cura e raspagem. O saque fica em `loot_tables/entities/eb_scrap_dig.json`.

## Guardiões do inventário

Na 8.31.0, `golem_de_lapide` e `golem_de_mausoleu` passam a `gravestone_golem` e `mausoleum_golem`. O RP preserva os dois modelos por distância, as duas texturas e os seis clipes de cada fonte. O Mausoléu recebeu também uma corrida derivada da caminhada. Os scripts de morte e evolução estão em `systems/world/totem_greed.js` e `systems/world/guardians.js`.

## Urgrath em duas fontes

A entidade `enormousbedrock:ancient_copper_soldier` combina o BP e material do pacote independente com geometrias próxima e distante, textura e três clipes da coleção. O RP troca de modelo a 40 blocos. O quarto clipe, `slam`, acompanha o ataque retardado. As duas fontes não contêm áudio gravado. O rugido usa o efeito original `sounds/ancient_roar.ogg`. Passos, golpe, dano e morte usam sons do jogo.

| Recurso | Pacote independente | Coleção |
|---|---|---|
| Raiz | `Urgrath/` v1.0.0 | `bedrock-mobs/` v1.0.10 |
| Lógica | `BP/entities/urgrath.json` | `mobs/urgrath.py` e gerador |
| Cliente | `RP/entity/urgrath.entity.json` | gerado em `dist/RP/entity/` |
| Geometria | `RP/models/entity/urgrath.geo.json` | `modelos/urgrath/urgrath.geo.json` e variante `.longe.geo.json` |
| Textura | `RP/textures/entity/urgrath.png` | `modelos/urgrath/urgrath.png` |
| Clipes | `RP/animations/urgrath.animation.json` | `modelos/urgrath/urgrath.animation.json` |
| Raiz e rugido | `tudo`, `animation.urgrath.rugir` | `root`, `animation.urgrath.rugido` |

Ambos usam `geometry.urgrath`, 30 ossos, 117 cubos de perto, PNG 256×256, 300 de vida e colisão de 2,6 × 4,4. Os arquivos de geometria, animação e textura diferem. Selecionar um conjunto inteiro por vez para evitar colisões de IDs e erros de UV ou de esqueleto. A coleção traz também 63 cubos de longe e distância configurada em 40.

O pacote independente usa `urgrath:urgrath`, material `entity_emissive_alpha`, controlador padrão e rugido nos primeiros 3,2 s de vida. O BP permite vagar e olhar ao redor. Falta implementar o combate de chefe. A coleção oferece o rugido de 3,2 s por interação com um chifre de cabra. Priorizar a coleção para a integração visual e usar o pacote independente para comparar a renderização.

## Como ler a coleção

Foram conferidos 44 conjuntos e 284 clipes em `bedrock-mobs/modelos/`. Os ossos referenciados pelos clipes existem nas geometrias próximas e as dimensões dos PNGs correspondem às declarações. Os números de cubos contam as entradas de cada geometria. A verificação é estrutural. O comportamento e a aparência no jogo ainda precisam de teste.

- Em cada linha, use a pasta como nome `N`. A fonte é `mobs/N.py`. A exportação em `modelos/N/` inclui `N.geo.json`, `N.longe.geo.json`, `N.animation.json` e `N.png`. A pintura `blockbench/N_opaca.png` serve à edição. Para visualizar, abra `index.html` da coleção ou consulte `docs/imagens/N.png`.
- O gerador `build.py` reescreve `modelos/`. Executá-lo apenas em cópia de trabalho. Configurar `DONO` em `mobs/base.py` e conferir os IDs de geometria e animação. A pasta `dist/` está ausente na cópia examinada.
- Ao integrar uma entidade, conferir `dist/BP/entities/` e no RP os diretórios `entity/`, `models/entity/`, `animations/`, `animation_controllers/`, `render_controllers/`, `textures/`, `particles/` e `texts/`. Mesclar as entradas necessárias sem substituir manifests ou índices do projeto. Trocar as interações de demonstração pela lógica final.

## Golens

| Pasta | Ossos | Cubos perto / longe | PNG | Animações |
|---|---:|---:|---|---|
| `golem_de_sucata` | 18 | 70 / 39 | 128×256 | parado, andar, cavucar, plantar, consertar |
| `golem_de_fornalha` | 13 | 83 / 73 | 256×256 | parado, andar, pousado, abastecer, apagar, bufar |
| `golem_de_sino` | 11 | 52 / 37 | 128×256 | parado, andar, tocar, alerta, saudar |
| `golenzinho_corrompido` | 16 | 47 / 32 | 128×256 | parado, andar, gritar, escutar, tapa |
| `trio_parafuso` | 22 | 56 / 48 | 256×256 | parado, andar, montado, marchar, juntar, rodopio, separar, rolar |
| `golem_de_lapide` | 19 | 42 / 24 | 128×256 | parado, andar, emergir, devolver, proteger, descansar |
| `golem_de_mausoleu` | 19 | 55 / 37 | 256×256 | parado, andar, emergir, devolver, proteger, descansar |
| `golem_de_ametista` | 21 | 64 / 52 | 256×256 | parado, andar, cantar_ouro, cantar_diamante, cantar_esmeralda, afinar |
| `golem_de_magma` | 20 | 41 / 34 | 256×256 | parado, andar, congelado, trilha, erupcao, esfriar, esquentar |
| `golem_de_esponja` | 25 | 44 / 30 | 256×256 | parado, andar, cheio, arrastar, beber, esguichar, espremer |
| `golem_relojoeiro` | 27 | 61 / 51 | 256×256 | parado, andar, travado, acelerar, dar_corda, oxidar, encerar |
| `golem_de_magnetita` | 25 | 60 / 43 | 256×256 | parado, andar, heroi, campeao, reverencia, apontar, pensador, bailarina, continencia, receber, carregar |
| `golem_de_bau` | 11 | 36 / 24 | 128×128 | parado, andar, sentado, sentar, ficar_de_pe, mostrar, guardar_item |

## Chefes

| Pasta | Ossos | Cubos perto / longe | PNG | Animações |
|---|---:|---:|---|---|
| `phantom_boss` | 43 | 157 / 71 | 256×256 | parado, andar, mergulho, rugido, rajada, agarrar, morte |
| `verme_das_areias` | 17 | 119 / 59 | 256×256 | parado, andar, emergir, bote, cuspir, enterrar |
| `rei_bigorna` | 18 | 67 / 62 | 256×256 | parado, andar, martelada, atrair, crescer, morte |
| `rainha_esmeril` | 31 | 100 / 85 | 256×256 | parado, andar, caida, amolar, arrancar, feitico, rodopio, morte |
| `golem_de_obsidiana` | 27 | 66 / 52 | 128×512 | parado, andar, arremessar, esmagar, invocar, morte |
| `marionetista` | 46 | 106 / 69 | 256×256 | parado, andar, parado_um, andar_um, caido, golpe, cortar, cair, erguer, morte |
| `wendigo` | 36 | 91 / 65 | 128×256 | parado, andar, parado_de_quatro, andar_de_quatro, levantar, investida, bramido, garrada, morte |
| `urgrath` | 30 | 117 / 63 | 256×256 | parado, andar, rugido |

## Monstros

| Pasta | Ossos | Cubos perto / longe | PNG | Animações |
|---|---:|---:|---|---|
| `cavaleiro_vazio` | 20 | 52 / 46 | 128×256 | parado, andar, golpe, guarda, desmontar |
| `piglin_parrudo` | 18 | 55 / 47 | 128×512 | parado, furioso, andar, cascudo, barrigada, fincar_marco, tacada |
| `coagulo` | 25 | 48 / 35 | 256×256 | parado, andar, pulsar, pingar, cuspir_longe, morte |
| `vulto_da_sombra` | 24 | 28 / 24 | 128×256 | parado, andar, encarar, espiar, apontar, sorrir, sumir |
| `olho_guloso` | 34 | 62 / 55 | 256×256 | parado, andar, parado_cheio, andar_cheio, sugar, engolir, fechar, morte |
| `zumbi_primordial` | 26 | 73 / 64 | 128×256 | parado, andar, nascer, morder, escutar, grito, morte |
| `feiticeiro_pillager` | 27 | 62 / 56 | 256×256 | parado, andar, cajadada, rugir, beber_pocao, transformar |
| `besouro_assassino` | 30 | 78 / 59 | 256×256 | parado, andar, tesourada, zumbir, virar_pedra, cavucar_chao |

## Bichos e companheiros

| Pasta | Ossos | Cubos perto / longe | PNG | Animações |
|---|---:|---:|---|---|
| `caranguejo_bau` | 25 | 50 / 30 | 128×256 | parado, andar, abrir, esconder, beliscar |
| `mariposa_lanterna` | 12 | 33 / 22 | 128×128 | parado, andar, iluminar, avisar, rodear |
| `tatu_bigorna` | 14 | 36 / 34 | 128×256 | parado, andar, enrolar, martelar, farejar |
| `espantalho_vigia` | 11 | 32 / 19 | 128×256 | parado, andar, fincado, ceifar, espantar, fincar, acordar |
| `toupeira_mineira` | 14 | 37 / 23 | 128×128 | parado, andar, cavar, farejar, entregar |
| `sapo_boticario` | 16 | 25 / 20 | 128×128 | parado, andar, engolir, misturar, cuspir |
| `sentinela_real` | 23 | 75 / 60 | 128×256 | parado, andar, golpe, guarda, desmontar |
| `baleia_das_nuvens` | 25 | 93 / 76 | 256×256 | parado, andar, cantar, chover, jorrar, pousar |
| `leao_da_montanha` | 36 | 52 / 37 | 128×256 | parado, andar, espreitar, salto, rosnar, patada |
| `mercador_comprador` | 40 | 78 / 66 | 256×256 | parado, andar, avaliar, pesar, pagar, recusar |
| `caranguejo_eremita` | 31 | 58 / 47 | 256×256 | parado, andar, parado_capacete, andar_capacete, enterrado, mudar_de_casa, entregar_concha, entregar_capacete, desenterrar, recolher |

## Trem e máquinas

| Pasta | Ossos | Cubos perto / longe | PNG | Animações |
|---|---:|---:|---|---|
| `locomotiva` | 18 | 102 / 81 | 256×256 | parado, andar, apitar, alimentar, arrancar_trem, frear |
| `vagao_de_passageiros` | 11 | 74 / 58 | 256×256 | parado, andar, embarcar, acender, sacolejar, engatar |
| `britadeira` | 20 | 63 / 48 | 128×128 | parado, andar, ligada, dar_partida, britar, superaquecer, desligar |
| `bloco_motor` | 16 | 48 / 35 | 64×256 | parado, andar, ligado, ligar_motor, pulso, engasgar, desligar_motor |
