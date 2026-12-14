# ADR-0014: Máquinas de Estado Explícitas (`atlas-state`) e UI Sem Controles Ocultos

- **Status:** Accepted
- **Date:** 2026-12-14

## Context
Estados booleanos dispersos e ações escondidas em hover ou setas colapsadas dificultavam o fluxo guiado de criação (`Sistema → Região → Peça → Vista`) e ocultavam operações essenciais de edição.

## Decision
1. Substituir estados implícitos por 5 Máquinas de Estado finitas puras e testáveis em `src/packages/atlas-state/`: `WorkspaceLifecycleFSM`, `InspectorSelectionFSM`, `CreationFlowFSM`, `DragMoveFSM` e `CanvasInteractionFSM`.
2. Todo objeto selecionado (`Sistema`, `Região`, `Peça`, `Vista`, `Pin`) exibe mandatoriamente todas as suas opções e campos relevantes no painel inspetor, sem controles ocultos ou setas colapsadas.
3. A barra lateral esquerda divide-se em dois quadrantes explícitos (Árvore do Atlas com botões descritivos `"Adicionar região"`, `"Adicionar peça"`, `"Adicionar vista"` acima + `_pre-tratamento/` indexável e arrastável abaixo).
4. Clicar no canvas abre popover com `"Novo pin"` e sub-opção `"Reutilizar pin existente"`; `Delete` remove somente a marcação da vista atual (oferecendo/removendo a definição quando última ocorrência), e o inspetor oferece botão explícito `"Excluir de todas as vistas"`.
