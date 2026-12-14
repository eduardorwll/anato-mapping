# Contrato IPC — Tauri Backend ↔ Frontend Gateway

Este documento descreve a fronteira oficial entre o processo WebView (`src/packages/workspace-gateway/lib/tauri-adapter.ts`) e os comandos nativos Rust (`src-tauri/src/lib.rs`), bem como sua simulação em navegador (`src/packages/workspace-gateway/lib/browser-adapter.ts`).

## 1. Modelo de Segurança

- **CSP (`src-tauri/tauri.conf.json`):** `default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; connect-src 'self' ipc: http://ipc.localhost; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`.
- **Capabilities (`src-tauri/capabilities/default.json`):** princípio do menor privilégio com apenas `core:default` e `dialog:allow-open` (removidas `dialog:default`, `dialog:allow-save`, `dialog:allow-ask` e `dialog:allow-confirm`).
- **Confinamento de Caminho (`src-tauri/src/path_guard.rs`):** `safe_workspace_relpath(root, rel)` rejeita bytes nulos (`\0`), caminhos absolutos, prefixos Windows, segmentos `..`, nomes reservados do Windows (`CON`, `PRN`, `AUX`, `NUL`, `COM1–9`, `LPT1–9`) e fugas por symlinks fora de `workspace_root`.
- **Mídia Permitida (`src-tauri/src/formats.rs` & `src/packages/annotation-schema/lib/formats.ts`):** apenas imagens raster `png`, `jpg`, `jpeg`, `webp`, `avif`, `bmp`, `gif` (`.svg` explicitamente rejeitado).

## 2. Inventário de Comandos (`#[tauri::command]`) — 13 comandos ativos

| Comando | Entrada principal | Retorno | Módulo Rust |
|---|---|---|---|
| `open_or_init_workspace` | `dirPath: string` | `WorkspaceOpenResult` (`workspaceRoot`, `workspaceName`, `manifestJson`, `staging`) | `workspace.rs` |
| `ingest_to_staging` | `workspaceRoot`, `sourcePaths: string[]` | `StagingEntry[]` (árvore natural-sorted de `_pre-tratamento/`) | `staging.rs` |
| `list_staging_tree` | `workspaceRoot` | `StagingEntry[]` | `staging.rs` |
| `commit_staging_to_view` | `workspaceRoot`, `stagingRelPath`, `targetRelPath`, `manifestJson` | `CommitMoveResult` (`finalRelPath`, `staging`) | `fs_tx.rs` |
| `move_hierarchy_dir` | `workspaceRoot`, `fromRelPath`, `toRelPath`, `manifestJson` | `CommitMoveResult` | `fs_tx.rs` |
| `ensure_hierarchy_dir` | `workspaceRoot`, `dirRelPath`, `manifestJson` | `()` | `fs_tx.rs` |
| `remove_workspace_path` | `workspaceRoot`, `targetRelPath`, `manifestJson` | `()` | `fs_tx.rs` |
| `write_atlas_manifest` | `workspaceRoot`, `manifestJson` | `()` (escrita atômica temp+rename) | `workspace.rs` |
| `read_image_bytes` | `workspaceRoot`, `relPath` | Bytes binários via `tauri::ipc::Response` | `workspace.rs` |
| `load_recent_workspaces` | `(appConfigDir)` | `RecentWorkspaceEntry[]` | `recent.rs` |
| `upsert_recent_workspace` | `entry: RecentWorkspaceEntry` | `RecentWorkspaceEntry[]` (máx. 20 ordenados) | `recent.rs` |
| `remove_recent_workspace` | `workspaceRoot` | `RecentWorkspaceEntry[]` | `recent.rs` |
| `export_site_zip` | `workspaceRoot`, `outputDir`, `zipFileName`, `siteManifestJson`, `atlasJson`, `viewRelPaths` | `ExportZipResult` (`savedPath`, `fileCount`) | `exporter.rs` |

## 3. Garantias Transacionais & Fallback Browser

1. **Atomicidade (`fs_tx.rs`):** movimentações (`commit_staging_to_view`, `move_hierarchy_dir`) executam rollback físico automático do diretório/arquivo caso a persistência atômica de `atlas.json` falhe.
2. **Paridade Browser (`browser-adapter.ts`):** quando fora do runtime Tauri (ex.: web preview e suíte E2E Vitest/JSDOM), `WorkspaceGateway` emula `_pre-tratamento/`, histórico em `localStorage` (`anato-mapping-browser-ws::recent`), cache em memória e empacotamento PKZIP 2.0 via `zip-builder.ts`.
