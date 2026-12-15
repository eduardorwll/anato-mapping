# Estado Atual do Projeto — `anato-mapping`

- **Versão do App / Release:** `v1.0.1` (Modelagem 2, schema `2.0.0`)
- **Status Geral:** ✅ Pronto para produção / release `v1.0.1` (`2026-12-14`)

## 1. Arquitetura Implementada

- **Frontend (`src/app/` + `src/packages/`):** React 19, TypeScript estrito, Tailwind CSS v4, tokens semânticos (`design-tokens`), máquinas de estado explícitas (`atlas-state`), matemática de viewport (`viewport-math`), vocabulário anatômico sem parênteses visíveis com indexação de sinônimos (`anatomy-vocabulary`), schema `2.0.0` (`annotation-schema`), operações hierárquicas puras (`atlas-hierarchy`), canvas *zero-reflow* (`atlas-canvas`) e gateway de I/O (`workspace-gateway`).
- **Backend Nativo (`src-tauri/src/`):** Rust + Tauri v2 com comandos IPC para workspace, ingestão em `_pre-tratamento/`, movimentação transacional com rollback (`fs_tx.rs`), guarda anti path-traversal (`path_guard.rs`), histórico recente (`recent.rs`), exportação PKZIP 2.0 (`exporter.rs`) e compatibilidade Linux Wayland (`wayland.rs`).

## 2. Portões Automatizados e Cobertura Observada

- **Suíte Frontend (`npm run check`):**
  - `dependency-cruiser`: 116 módulos, 315 dependências analisadas, **0 violações** de fronteira.
  - `Biome` (`biome check src`): 104 arquivos verificados com complexidade cognitiva máxima `18`, **0 erros / 0 warnings**.
  - `TypeScript` (`tsc --noEmit`): **0 erros**.
  - `Vitest` (`vitest run --coverage`): **10 arquivos de teste / 42 testes passando**, cobertura V8:
    - **Statements:** `73.98%` (mínimo `70%`)
    - **Branches:** `65.82%` (mínimo `65%`)
    - **Functions:** `75.63%` (mínimo `70%`)
    - **Lines:** `77.04%` (mínimo `70%`)
- **Backend Rust (`src-tauri/`):** `cargo fmt --check`, `cargo test` e `cargo clippy --all-targets -- -D warnings` ativos no CI e pré-commit.
- **Segurança & Dependências:** CSP restritiva offline habilitada em `src-tauri/tauri.conf.json`, capabilities mínimas (`core:default`, `dialog:allow-open`) em `src-tauri/capabilities/default.json`, 13 comandos IPC estritos (removidos `read_atlas_manifest` e `write_json_file`), `.svg` removido dos formatos suportados, `window.confirm()` substituído por `<ConfirmDialog />`, `npm audit` com **0 vulnerabilidades** e `lefthook.yml` configurado para pré-commit (incluindo varredura de segredos).

## 3. Restrições e Próximos Marcos Naturais

- **Restrições conhecidas:** apenas formatos raster (`PNG`, `JPEG`, `WebP`, `AVIF`, `BMP`, `GIF`) são aceitos; o adaptador Web (`browser-adapter.ts`) mantém imagens apenas em memória durante a sessão de navegador (enquanto o app desktop Tauri persiste integralmente no disco).
- **Documentação relacionada:** [README.md](../README.md), [CONTRIBUTING.md](../CONTRIBUTING.md), [GLOSSARY.md](../GLOSSARY.md), [IPC_CONTRACT.md](./IPC_CONTRACT.md) e [ADRs](./adr/).
