# Enormous Bedrock | Notas de produção

## Sons e ciclo de vida de entidades

- Separe passo, voz ambiente, preparação, impacto, dano recebido e morte. Registre cada evento no RP e verifique os nomes acionados pelo BP. Para áudio posicional, confira o OGG mono a curta e média distância. Use gravações autorizadas ou efeitos originais. Guarde os arquivos de trabalho fora dos packs.
- Ouça uma sequência de pelo menos seis passos em cada velocidade de jogo. A duração reproduzida é a duração do arquivo dividida pelo pitch. Se o passo durar mais que o intervalo entre contatos, encurte a cauda antes de aumentar volume ou frequência. Para rangido fatigante, reduza harmônicos agudos e preserve um impacto grave curto. Confira o conjunto com a voz e o golpe.
- Toque os passos quando houver deslocamento real. Suspenda-os durante ações imóveis e descarte posições antigas após teleporte. Use som na dimensão para ações compartilhadas e no jogador para avisos privados.
- Estruturas com chefe devem gravar a vida no NBT e identificar o ponto de origem. Inicialize a vida só no primeiro registro e teste o carregamento de uma luta já iniciada. Garanta um único chefe por centro ao conciliar geração e fallback.
- Trate cada ativação do ímã, escudo ou cura como um ciclo. Reinicie os contadores temporários na entrada e persista a fase já usada. Diferencie dois eventos de interação do mesmo item de duas unidades reais consumidas no mesmo tick.

## Reaproveitar clipes e sincronizar o jogo

- Antes de criar outra animação, inventarie os clipes existentes com identificador exato, duração, loop, ossos, pivôs, primeiro contato e pose final. Relacione cada ação pedida a um clipe. Preserve arquivos-fonte e deixe explícitos os clipes descartados pelo autor.
- Compare as versões próxima e distante do modelo. Confirme as chaves usadas pelas duas, a textura de cada estado e os nomes dos ossos. Com movimento sem animação, confira o vínculo entre client_entity, scripts.animate e o controlador ativo.
- Marque preparo, impacto e retorno em segundos e ticks. Ao retimar um clipe, ajuste também som, dano, lançamento e partículas. Um ataque com impacto em 1,1 s acerta no tick 22 a 20 TPS. Teste frente e lado nos quatro pontos cardeais. Trave o rumo durante a investida se a navegação estiver girando o corpo.
- Use um controlador de ação para impedir sobreposição entre ataques, crescimento e morte. Para uma morte longa com remoção manual, oculte a barra, suspenda a IA, bloqueie novos golpes, conclua o clipe e entregue o saque uma vez respeitando doMobLoot. Verifique efeitos de remover a entidade sobre XP, estatísticas e eventos de morte. Teste descarregar durante a animação.

## Distinguir tremor, desempenho e estado salvo

- Guarde uma cópia e anote coordenadas, dimensão, câmera, clima e packs antes de mudar o cenário. Compare parado e andando, com e sem o bloco, energizado e desligado, antes e depois de recarregar. Registre FPS, TPS e log separadamente. Quando apenas um save treme e ele já não existe, a causa permanece em aberto.
- Conte escritas de permutação, mudanças de geometria e volume consultado por jogador por intervalo. Mantenha a geometria fixa quando apenas o material muda. Agende a duração de uma pausa de redstone sem escrever fases visual e eletricamente idênticas.
- Ao investigar líquido invisível, compare as duas camadas do mcstructure e as cotas do terreno com a projeção. Teste depressões, baús e grades de forma independente. Evite substituir recipientes, fontes visíveis e construções do usuário. Versione migrações e só marque conclusão após carregar a área necessária.
- Para erros de entidade, isole ovo, comando, estrutura e recarga. Registre vida, fase, alvo e orientação antes e depois. Reproduza com os packs do projeto sozinhos antes de atribuir avisos de outros pacotes ao mod.

## Referência visual do Enormous Bedrock

Consulte [o guia visual](PADROES_VISUAIS.md) para medidas e paletas. Confirme o tamanho real da textura e do atlas antes de converter. Um ícone de 32 pixels pode coexistir com um modelo em mão de 128. Preserve atlas de entidades de 128 × 256 e 256 × 256 e as faces de máquinas de 64 quando o recurso as exigir. No Motor, use 32 por face, na ordem frente, costas, lateral, tampa. Uma unidade de modelo equivale a dois pixels dessa face. Verifique a emissão isolada e compare os pixels RGBA e os canais MERS após recompilar.
