# Compatibilidade do Enormous Bedrock 7.24.0

Inventário de 27/12/2026. As referências ficam em `material - imagens base/` na raiz do workspace. Cada pasta tem um arquivo de mesmo nome com extensão `.mcaddon`. A origem informada pelo responsável é CurseForge. O levantamento usou os manifests e arquivos locais. Nenhuma combinação foi aprovada em jogo ainda.

## Pacotes e versões

| Add-on e pasta | Namespace observado | @minecraft/server | @minecraft/server-ui | Estado |
| --- | --- | --- | --- | --- |
| Enormous Bedrock 7.24.0 | enormousbedrock | 2.6.0 | 2.0.0 | Base |
| Alylica’s Dungeons 2.2.0 · `AlylicaDungeons2.2` | dungeons e minecraft | 2.9.0 | 2.1.0 | Inspecionado |
| Core Craft 1.2.10 · `core-craft_v1.2.10` | cc | 2.7.0 | 2.0.0 | Inspecionado |
| Improvised Guns 3.1.1 · `ImprovisedGuns-v3-1-1` | rev | 2.11.0 | 2.0.0 | Inspecionado |

Improvised Guns traz 3.1.1 no nome comercial, mas ambos os headers registram [3, 1, 0]. Use os UUIDs abaixo para identificar a cópia.

Todos os três BPs declaram `scripts/main.js`. Verifique se o jogo instalado carrega as versões das APIs antes de atribuir uma falha à interação entre pacotes.

| Pasta interna | UUID do header |
| --- | --- |
| Alylica · BP | `2c5e0de8-0360-49ac-bfe5-339a2a0e62f2` |
| Alylica · RP | `ab296f68-bb16-4ede-a49c-d0ed99b5b87b` |
| Core Craft · BP_CCR_CCR | `d4ffea2a-7d37-4279-8986-3ec293263920` |
| Core Craft · RP_CCR_CCR | `5a8ed887-49fa-4b55-baa0-48aa1e05701c` |
| Improvised Guns · Improvised-Guns-BP | `46dc5749-39e0-4596-abe0-04521e3d01f9` |
| Improvised Guns · Improvised-Guns-RP | `c6ab170a-1a63-44e9-8830-80d31cf3494f` |

## Ordem de teste

Em mundo de teste, rode cada pacote isolado, depois junto do Enormous Bedrock. Inverta a prioridade do par e compare. Por fim, repita com os quatro ativos. Registre versão do jogo, experimentos, prioridade dos BPs e RPs, passos, resultado e trecho do log. Caminhos iguais indicam pontos de atenção. A confirmação depende do comportamento observado.

### 1. Alylica’s Dungeons

- [ ] Comparar `loot_tables/chests/pillager_outpost.json` e `woodland_mansion.json` nos dois BPs. Gerar baús novos em cada ordem e verificar se as duas listas de recompensas continuam acessíveis.
- [ ] Conferir saque de animais, captura com ovo e combate com runas. A referência também define conteúdo no namespace minecraft.
- [ ] Verificar as partículas de alma. O caminho `particles/soul.json` coincide, mas os IDs são `dungeons:soul` e `enormousbedrock:soul`.

### 2. Core Craft

- [ ] Conferir `ui/server_form.json` nos dois RPs. Abrir e fechar Cortador, bigorna, altar e menus do Core Craft. Confirmar título, botões, seleção, cancelamento e cobrança única.
- [ ] Testar luz local, animações dos blocos e barra de mana. Verificar entradas de atlas no log.
- [ ] Comparar as novas receitas de bancada e testar toras vanilla. Registrar à parte quais madeiras `cc:` precisam de suporte.

### 3. Improvised Guns

- [ ] Conferir ícones, sons e modelos equipados nas duas mãos. Os índices de textura e de som são compartilhados.
- [ ] Testar munição, recarga, dano, abates, ganho de mana e recuperação de flechas. Confirmar que projéteis do add-on não devolvem flechas indevidas.

## Histórico e manutenção

| Data | Jogo e versões | Ordem de BP/RP | Cenário | Resultado e evidência |
| --- | --- | --- | --- | --- |
| 27/12/2026 | Referências acima | Sem ativação | Inspeção de arquivos | Testes em jogo pendentes |

Para incluir outro add-on, registre as duas pastas, UUIDs de header, versões, namespaces, módulos e arquivos compartilhados. Repita os testes de cada par após atualizar uma versão. Preserve os originais. Patches de terceiros ficam exclusivamente em `testando-a-testa/`, conforme `.agents/PATCHES.md`.
