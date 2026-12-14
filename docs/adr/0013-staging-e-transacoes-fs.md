# ADR-0013: Diretório de Pré-Tratamento e Transações no Sistema de Arquivos

- **Status:** Accepted
- **Date:** 2026-12-14

## Context
Pastas ou imagens abertas pelo curador ainda não pertencem a uma Peça/Vista catalogada, e operações como mover Regiões, Peças ou Vistas exigem consistência entre as pastas físicas no disco e o manifesto `atlas.json`.

## Decision
1. Todo Workspace mantém um diretório dedicado `_pre-tratamento/`. Pastas e imagens selecionadas na tela inicial ou via menu `Arquivo` são ingeridas preservando subdiretórios relativos, exibidas no quadrante inferior da barra lateral esquerda e disponibilizadas para busca e arraste.
2. Quando uma foto do pré-tratamento vira Vista de uma Peça, ou quando uma Região/Peça/Vista é reparentada por Drag-and-Drop ou pelo Inspetor, o backend Rust (`src-tauri/src/fs_tx.rs`) executa a movimentação física dentro da raiz confinada do Workspace e grava `atlas.json` atomicamente (`.atlas.json.tmp` → `rename`), revertendo o movimento físico (rollback) caso a gravação do manifesto falhe.
3. No runtime navegador (`browser-adapter.ts`), o comportamento é simulado integralmente em memória para desenvolvimento e testes automatizados.
