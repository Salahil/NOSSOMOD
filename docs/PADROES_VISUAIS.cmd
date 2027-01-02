@echo off
@setlocal
@set "EB_GUIA=%~f0"
@powershell.exe -NoProfile -Command "Get-Content -LiteralPath $env:EB_GUIA -Encoding UTF8 | Select-Object -Skip 5"
@exit /b %errorlevel%
# Enormous Bedrock | Guia visual para criação de assets

Referência de produção do marco 10.53.0. Use este texto como contexto ao gerar conceitos, folhas de textura e modelos. As medidas são do projeto. Paletas e exemplos orientam a criação de peças novas.

## 1. Antes de desenhar

Identifique o tipo de saída. Um **conceito** mostra o volume em três quartos. Uma **textura** ocupa a grade plana que o jogo vai ler. Um **atlas UV** reúne recortes destinados a faces específicas da geometria. Se a solicitação pedir textura, entregue a arte plana, sem câmera em perspectiva, cenário, sombra projetada, legenda, marca ou moldura de apresentação.

Se houver modelo, mapa UV ou silhueta de referência, mantenha os limites, a orientação e as proporções fornecidas. Para uma nova criatura sem UV, faça primeiro vistas ortográficas alinhadas de frente, perfil e costas, todas na mesma escala e pose neutra. Espere a planificação do modelo antes de posicionar as ilhas no atlas definitivo.

## 2. Escala de entrega

| Destino | PNG final | Como construir |
| --- | --- | --- |
| Ícone de item | 32 × 32 | Fundo transparente, leitura clara na barra rápida |
| Face comum de bloco | 32 × 32 | Um quadrado por face, bordas compatíveis |
| Motor de Redstone | 32 × 32 por face | Frente, costas, lateral compartilhada, topo e base compartilhados |
| Forja, Destiladora e Cortador de Madeira | 64 × 64 por face ou quadro | Manter a grade da máquina existente |
| Animação de bloco | L × (L vezes o número de quadros) | Tira vertical de quadros quadrados, sem intervalo |
| Golem de Baú e Mariposa-Lanterna | 128 × 128 | Atlas do corpo completo |
| Golem de Sucata e Wendigo | 128 × 256 | Atlas vertical, proporção 1 para 2 |
| Rei Bigorna, Relojoeiro, Baleia das Nuvens e Coágulo Colossal | 256 × 256 | Atlas do corpo completo |
| Mineradora | 32 × 32 no inventário e 128 × 128 no modelo | Tratar ícone e objeto em mão como recursos distintos |

No modelo Bedrock, 16 unidades correspondem a um bloco. Uma face inteira de 32 pixels sobre 16 unidades fornece dois pixels por unidade. No atlas de entidade, leia texture_width, texture_height e as UVs de cada cubo. O tamanho total do atlas inclui peças e espaços livres, portanto não determina a resolução de uma face.

Se o gerador só entregar imagens grandes, peça ampliação inteira da grade final. Em uma face de 1024 × 1024 com grade lógica de 32 × 32, cada pixel desenhado ocupa 32 × 32 pixels uniformes. Em uma face lógica de 64 × 64, ocupa 16 × 16. Para arte já pixelada, preserve a grade com vizinho mais próximo. Confira o resultado em tamanho real.

## 3. Linguagem de forma e cor

- Construa a silhueta com cubos e prismas. Reserve diagonais em degraus para aros, dentes, pontas e cantos. Faça o objeto reconhecível primeiro pela forma, depois pelos detalhes.
- Agrupe os pixels em áreas legíveis. Use uma sombra profunda nas cavidades, um tom intermediário nas chapas e uma faixa clara curta nas arestas. Evite pontilhado uniforme, desfoque, contorno preto automático, reflexos fotográficos e luz pintada que atravessa várias peças.
- Dê função aos detalhes. Uma grade sugere entrada, o cristal indica energia, uma junta mostra onde o braço gira. Repita rebites com ritmo e deixe espaço de descanso entre eles.
- Diferencie materiais pelo contraste e pela cor. Ferro tem planos frios e quinas claras. Latão tem sombras marrons e brilho dourado. Cobre exposto mantém tons alaranjados onde há desgaste. Osso combina creme e sombra castanha.
- Preserve a identidade do mod com as texturas padrão do jogo. A leitura precisa funcionar sem um pacote externo e com emissão desligada.

### Amostras extraídas dos recursos do mod

| Família | Tons de referência | Aplicação |
| --- | --- | --- |
| Ferro do Rei Bigorna | #18181E #3A3634 #757470 #A09E99 | Fendas, carcaça, chapa, quina |
| Coração Maquinal | #261815 #624331 #C86924 #C5944D | Cavidade, bronze, calor, acabamento |
| Relojoeiro | #54261A #A25036 #D47E5A #EAA07A | Cobre em quatro valores |
| Wendigo | #110E0E #362D28 #705A3E #E4D8AA | Fundo escuro, couro, sombra do osso, osso |
| Mariposa-Lanterna | #412B34 #6E4A52 #BC9874 #F0DCB8 | Corpo, asas e áreas iluminadas |
| Baleia das Nuvens | #26326C #30468A #367A9E #ECF4FC | Azul profundo, transições e branco frio |

## 4. Blocos e máquinas

Para quatro recortes iguais, entregue uma faixa horizontal 4 para 1. No Motor a folha original mede 4096 × 1024. Da esquerda para a direita, coloque o visor frontal, a grade traseira, a lateral usada dos dois lados e a face usada em cima e embaixo. Sem espaçadores. Se a máquina tiver seis faces distintas, especifique a ordem antes de gerar. Em blocos repetíveis, compare duas peças lado a lado e uma pilha vertical.

**Motor aprovado.** A caixa externa mede 16 × 16 × 16. O corpo mede 15 × 15 × 15, com origem em (-7,5 / 0,5 / -7,5). O recuo de meia unidade deixa um pixel de relevo na grade de 32. Oito quinas de latão de 3,5 unidades completam o volume. A chapa usa o recorte central de 30 × 30 a partir de (1, 1). As quinas têm volume e UV próprios. Mantenha material sob a borda para evitar frestas pretas ou transparentes nos ângulos oblíquos.

Desligado e ligado compartilham geometria, contorno e UV. Mude só o indicador que transmite o estado. A frente aponta para o jogador ao colocar e a grade recebe redstone. Deixe os dois lados identificáveis mesmo à distância.

**Materiais.** Entregue a cor em PNG. Se houver material PBR no bloco, o mapa MERS usa a mesma largura, altura e orientação. Os canais lógicos são R para metalicidade, G para emissão, B para rugosidade e A para dispersão subsuperficial. No motor, o arquivo TGA de 32 bits grava bytes BGRA. O valor lógico (191, 0, 97, 0) passa a (191, 205, 97, 0) apenas no miolo aceso. O alfa do MERS tem finalidade diferente da transparência da arte. Vincule os dois arquivos no .texture_set.json.

**Animação.** Para 16 quadros de 64, entregue 64 × 1024 com o primeiro quadro no alto. Trave os rebites e a carcaça no mesmo pixel em todos os quadros. Mova a peça ativa. Defina o ritmo em flipbook_textures.json e confira a passagem do último quadro para o primeiro.

## 5. Itens

Use PNG RGBA com transparência real. Centralize a massa visual, preserve as extremidades e deixe uma pequena folga em volta da silhueta. Em ferramentas diagonais, separe cabo, cabeça e fio por valores de luz. Em totens e corações, escolha um único foco de cor. Verifique sobre inventário claro e escuro. Elimine halos brancos e sombras soltas.

Ao criar uma ferramenta 3D, reserve um pivô para a empunhadura. Confira a primeira pessoa, a terceira pessoa e o ícone separadamente. Se o objeto tapar o retículo, ajuste a posição em primeira pessoa antes de alterar sua escala no mundo.

## 6. Entidades e animações

- Separe tronco, cabeça, membros e apêndices móveis em ossos. Ponha o pivô na articulação real. A tampa do Baú gira na dobradiça, a asa da mariposa na raiz, a marreta acompanha a mão do Rei.
- Dê espessura às formas que precisam sobreviver à vista lateral. Use planos recortados para asas ou membranas quando apropriado. Evite superfícies coplanares que piscam ao mover a câmera.
- Preserve a orientação dos olhos, pés e mãos em todas as vistas. Deixe espaço para abrir mandíbulas, recolher asas e preparar golpes. Confira a posição dos pés no solo e o ponto de emissão de cada efeito.
- Em variantes de estado, mantenha UV e silhueta estáveis. Na mariposa em alerta, destaque a lanterna. No Rei em fúria, preserve as juntas e a leitura do rosto.
- A versão distante simplifica peças pequenas e conserva os ossos e pivôs usados pelas animações. Compare as duas versões na mesma pose. O jogador deve reconhecer o gesto durante a troca.

## 7. Pedidos prontos para adaptar

**Bloco** — Gere uma faixa 4 para 1 com quatro faces ortográficas quadradas de uma máquina de fundição. Cada face tem grade lógica de 32 × 32. Frente com visor de calor, traseira com grade, lateral de ferro e tampa rebitada. Alinhe as quinas de latão entre faces. Entregue a arte plana sem texto e sem espaços entre painéis.

**Item** — Gere um ícone de 32 × 32 em PNG transparente para um núcleo mecânico rachado. Silhueta compacta de ferro escuro, aro assimétrico de cobre e uma fenda âmbar. Use agrupamentos de pixels opacos e contraste suficiente para leitura em miniatura.

**Entidade** — Gere vistas ortográficas de frente, perfil e costas de um guardião de sucata original. Cabeça pequena, tronco largo, braços articulados e mãos pesadas. Alinhe os pés e a altura entre vistas. Separe visualmente juntas, rebites e placas. Use pose neutra e fundo uniforme. Esta entrega é uma folha de conceito para modelagem.

## 8. Conferência final

1. Compare a resolução do PNG com a grade solicitada e o atlas declarado no modelo.
2. Confira as faces em todas as rotações, inclusive topo e base, sem texto espelhado ou emendas visíveis.
3. Avalie o ícone em 32 × 32, a peça no mundo e a silhueta à distância.
4. Compare variantes sobrepostas. Só as partes previstas devem mudar.
5. Confira transparência, emissão, mapa MERS e alinhamento das animações.
6. Entregue o arquivo de produção separado da apresentação. Registre a ordem das faces e a escala usada.
