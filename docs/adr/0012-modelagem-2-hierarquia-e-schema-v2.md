# ADR-0012: Modelagem 2 — Hierarquia Controlada, Schema `v2.0.0` e Reuso de Pins

- **Status:** Accepted (supersedes ADR-0005, ADR-0006)
- **Date:** 2026-12-14

## Context
A v1.0.0 organizava cada imagem isoladamente com um `<stem>.json` irmão e uma árvore livre de categorias. Isso impedia agrupar múltiplas vistas de uma mesma peça anatômica (`1..256` fotos) e duplicava descrições de uma mesma estrutura anatômica quando marcada em vistas distintas.

## Decision
1. Adotar hierarquia estrita em 4 níveis + marcações: **Sistema (2 níveis fechados de `Sistemas.md`) → Região (usuário) → Peça (usuário) → Vistas (`1..256`, vocabulário fechado de `Vistas.md`) → Pins**.
2. Centralizar o estado relacional em um único `atlas.json` (`schemaVersion: "2.0.0"`, UTF-8 LF) na raiz do Workspace, pareado com pastas reais `Sistema/Região/Peça/<foto>`. Quebra limpa sem migrador legado v1.
3. Separar `PinDefinition` (`name` obrigatório; `description`, `etymology`, `synonyms` opcionais nesta ordem) de `PinPlacement` (`(viewId, pinId)` único por vista, coordenadas percentuais `[0.00, 100.00]`), permitindo reutilização de pins em todo o Workspace.
4. Indexar termos entre parênteses (`;`) de `Sistemas.md` e `Vistas.md` conforme `Indexação.md` em todos os seletores e na pesquisa global.
