# Enormous Bedrock

## Escopo

Este repositório é o projeto. Desenvolva na main. A branch teste-de-implementação-claude guarda o backup dos patches de terceiros. Preserve-a e use ../testando-a-testa/ exclusivamente para trabalhar nesses patches. Confira a branch antes de editar. Evite trocar de branch com alterações pendentes.

## Implementação

- Use EB_behavior_pack/ (BP) e EB_resource_pack/ (RP). Confira manifests e dependências. Preserve IDs, namespace e compatibilidade com os mods envolvidos.
- Em scripts/main.js mantenha as importações. Coloque lógica em scripts/systems/ e confira scripts/config.js. Resolva recursos no RP.
- Para vanilla consulte ../material - minecraft base/. Para outros mods pesquise ../material - imagens base/ e informe se o mod estiver ausente.
- Confira o comportamento isolado e a interação com os mods envolvidos. Informe o que ainda depende de teste em jogo.

## Versionamento

Use [X, Y, Z] com três inteiros não negativos pequenos. Sincronize os headers e módulos do BP e RP e as dependências BP ↔ RP. Preserve UUIDs e versões da Script API. Aplique uma regra por entrega, salvo versão explicitamente solicitada.

- Commit de marco → [X+1, Y, 0]. Preserve Y e abra nova contagem pós-marco.
- Nova feature → [X, Y+1, 0]. Incremente o acumulado pós-marco.
- Qualquer outra alteração em qualquer arquivo, inclusive testes ou documentação → [X, Y, Z+1].

Registre versão, mudanças e total de features desde o último marco em [CHANGELOG.md](CHANGELOG.md). Valide com os comandos de [tests/AUDITORIA.md](tests/AUDITORIA.md) antes do commit.

## Entrega para teste in-game

A atualização normal é importar o novo teste.mcaddon no mesmo mundo, com UUIDs preservados e versão maior nos dois manifests. Não peça para remover versões anteriores nem recriar o mundo como pré-requisito.

Atualize também os nomes dos headers para `Enormous Bedrock BP vX.Y.Z` e `Enormous Bedrock RP vX.Y.Z`. Reserve a verificação da importação para relatos de conflito. Se o mundo tiver versões duplicadas, use `python tests/check_world.py "<pasta do mundo>"` para diagnóstico sem gravar. Diferencie o conteúdo do ZIP das versões ativas no jogo.

Antes de pedir teste ou reteste no Minecraft, execute `python tests/build_test.py` na raiz do projeto após a última edição. Se falhar, corrija e repita. Se houver bloqueio, avise que o arquivo anterior está desatualizado.

Na resposta, mesmo ultra-curta, inclua versão, link para o teste.mcaddon atualizado, resultado da validação e checklist visível com caixas `- [ ]`. Para cada caso afetado ou pendente, indique a ação e o resultado esperado. Use a rodada rápida de [tests/AUDITORIA.md](tests/AUDITORIA.md) como base. Um link sozinho é insuficiente. Mantenha em aberto o que depende do jogo.

## README na mesma entrega

Toda feature nova entra em [README.md](README.md). Ao adaptar uma existente, corrija a seção se mudar comportamento, uso, receita, configuração, requisitos ou compatibilidade. Explique o efeito e como usá-lo, incluindo dependências quando houver. Antes de concluir, compare o diff com a documentação. Refatoração sem impacto documentável dispensa edição. Os README internos dos packs são exemplos e não substituem o do projeto.
