# ADR-0015: Portões Automatizados (Biome/Lefthook/V8), Endurecimento de Segurança e Refatoração SRP

- **Status:** Accepted
- **Date:** 2026-12-14

## Context

Com a conclusão da Modelagem 2, a auditoria técnica do repositório identificou:
1. Ausência de linter/formatador estrito no frontend, hooks pré-commit e thresholds de cobertura em CI (`npm audit` apontando vulnerabilidades transitivas em `vitest` antigo).
2. `"csp": null` e permissões não usadas (`dialog:allow-ask`, `dialog:allow-confirm`) na configuração Tauri, além de suporte residual a `.svg` (vetor propenso a scripts embutidos) e uso de 5 chamadas síncronas a `window.confirm()`.
3. Hotspots monolíticos com múltiplas responsabilidades (`AtlasCanvas.tsx`, `useAtlasMutations.ts`, `App.tsx`, `HierarchyTree.tsx`, `TopBar.tsx`, `browser-adapter.ts`, `fs_tx.rs`) e lógica duplicada de redimensionamento por ponteiro e constantes dispersas.

## Decision

1. **Segurança & Configuração (`src-tauri/` + `formats`):**
   - Habilitar política CSP offline em `src-tauri/tauri.conf.json` e remover capabilities não usadas em `src-tauri/capabilities/default.json`.
   - Remover `.svg` completamente dos formatos suportados em TypeScript (`formats.ts`) e Rust (`formats.rs`).
   - Extrair validação de caminhos e nomes reservados Windows para `src-tauri/src/path_guard.rs` e centralizar chaves/limites da UI em `src/app/config/ui-config.ts`.
2. **Qualidade & CI (`biome.json`, `lefthook.yml`, `vitest.config.ts`, `ci.yml`):**
   - Atualizar `vitest` para `@latest` (zerando vulnerabilidades `npm audit`), adotar **Biome** (`organizeImports`, `noExcessiveCognitiveComplexity <= 18`, `noExplicitAny`, `useExhaustiveDependencies`), configurar hooks pré-commit com **Lefthook**, habilitar `coverage` V8 (`70%` lines/functions/statements, `65%` branches) e incluir `cargo fmt --check`, `npm audit` e `test:coverage` no CI.
3. **Refatoração SRP & UX de Confirmação:**
   - Substituir todas as chamadas a `window.confirm()` pelo hook/modal acessível `<ConfirmDialog />` (`useConfirmDialog.ts`).
   - Decompor `AtlasCanvas.tsx`, `useAtlasMutations.ts` (substituído por `runHierarchyTx.ts`, `useHierarchyMutations.ts`, `usePinMutations.ts`, `useCreationAndDrop.ts`), `App.tsx` (selectors, preferences, `CanvasStage`, lazy `CreationModal`), `HierarchyTree.tsx`, `TopBar.tsx`, `browser-adapter.ts` e unificar resize em `usePointerResize.ts`.

## Consequences

- Todas as métricas estáticas (`depcruise`, `biome check`, `tsc`, `cargo clippy -D warnings`, `cargo fmt --check`) e de cobertura/segurança passam a ser garantidas automaticamente em CI e no pre-commit.
- Os componentes principais permanecem enxutos (foco único, sem arquivos > ~350 linhas fora de suítes de teste e registro estático de vocabulário) com preservação integral das fronteiras `dependency-cruiser`.
