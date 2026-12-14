# Guia de Contribuição — `anato-mapping`

Este documento resume o fluxo de desenvolvimento, os portões automatizados de qualidade e as regras arquiteturais do projeto.

## 1. Ambiente e Setup Local

```bash
npm install
npx lefthook install
```

Requisitos adicionais para o backend nativo:
- **Rust toolchain estável** com `rustfmt` e `clippy`.
- Dependências de sistema do Tauri v2 (WebKitGTK no Linux / WebView2 no Windows).

## 2. Comandos de Verificação

| Comando | Finalidade |
|---|---|
| `npm run check` | Executa `lint:boundaries` (`dependency-cruiser`), `lint` (`biome check src`), `typecheck` (`tsc --noEmit`) e `test` (`vitest run`). |
| `npm run test:coverage` | Executa Vitest com cobertura V8 e valida os thresholds mínimos (`70%` linhas, `70%` funções, `70%` declarações, `65%` branches). |
| `npm run lint` / `npm run lint:fix` | Verifica ou aplica formatação/lint do Biome em `src/`. |
| `npm run build` | Gera bundle de produção Vite com *code-splitting* (`react-vendor`, `icons-vendor`, chunks lazy). |
| `cargo fmt --manifest-path src-tauri/Cargo.toml -- --check` | Garante formatação padrão Rust. |
| `cargo test --manifest-path src-tauri/Cargo.toml` | Executa a suíte de testes unitários Rust. |
| `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings` | Lint estrito sem warnings no backend Tauri. |

## 3. Hooks Pré-Commit (`lefthook.yml`)

Ao executar `git commit`, o Lefthook roda automaticamente em paralelo nos arquivos em stage:
- **Biome** (`npx biome check --no-errors-on-unmatched --files-ignore-unknown=true --staged`)
- **Rustfmt** (`cargo fmt --manifest-path src-tauri/Cargo.toml -- --check` para `.rs`)
- **Proteção contra segredos** (`detect-secrets` simples contra chaves/tokens comuns em arquivos modificados)

## 4. Regras Arquiteturais e de Segurança

1. **Fronteiras de pacotes (`.dependency-cruiser.cjs`):** `src/app/` e outros pacotes devem importar apenas os pontos de entrada públicos (`index.ts`, `formats.ts`, `tauri.ts`, `browser.ts`) dos pacotes em `src/packages/`.
2. **Responsabilidade Única (SRP) & Complexidade:** funções e componentes não devem exceder complexidade cognitiva `18` (validado pelo Biome em `biome.json`). Extraia seletores puros, hooks específicos ou subcomponentes em `src/app/{hooks,navigator,inspector,creation,topbar}/`.
3. **Sem `window.confirm()` / `alert()` nativos:** use `useConfirmDialog()` + `<ConfirmDialog />` (`src/app/ConfirmDialog.tsx`) para qualquer ação destrutiva.
4. **Sem suporte a `.svg`:** apenas formatos raster (`PNG`, `JPEG`, `WebP`, `AVIF`, `BMP`, `GIF`) são permitidos por razões de segurança (XSS/scripts embutidos) e consistência entre TypeScript e Rust.
5. **Tokens de UI & Sem Hex Bruto (ADR-0008 / ADR-0009):** consuma exclusivamente tokens CSS de `src/packages/design-tokens/` e centralize chaves de armazenamento/limites em `src/app/config/ui-config.ts`.

## 5. Checklist de PR / ADR

- Ao introduzir ou alterar fronteiras entre pacotes, comandos IPC ou políticas de segurança, crie ou atualize uma ADR em `docs/adr/` a partir de `docs/adr/0000-template.md`.
- Toda alteração deve manter `npm run check`, `npm run test:coverage`, `npm audit`, `npm run build` e os 3 comandos `cargo` (`fmt --check`, `test`, `clippy`) 100% verdes.
