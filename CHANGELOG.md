# Changelog

Todas as mudanças notáveis do projeto **Anato Mapping** são documentadas neste arquivo seguindo o formato [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [1.0.1] - 2026-12-14

Unificação visual do isotipo do aplicativo entre a interface, favicon e binários/instaladores desktop.

### Alterado
- **Isotipo de alta resolução unificado (`src-tauri/icons/app-icon.svg`)**: criada matriz vetorial fiel ao símbolo oficial do aplicativo (Bastão de Asclépio em *squircle* grafite com anel e serpente esmeralda), usada para regenerar todos os ícones `.ico`, `.icns` e `.png` dos executáveis/instaladores Windows e Linux.
- **Ícone dentro do app e favicon**: atualizado [`AsclepiusLogo`](./src/app/AsclepiusLogo.tsx) e [`TopBar`](./src/app/TopBar.tsx) com tokens semânticos em `src/packages/design-tokens/` (em conformidade com a ADR-0009) e adicionado favicon `public/app-icon.png` em [`index.html`](./index.html).
- **Capturas de vitrine (`docs/screenshots/`)**: imagens da seção *Aparência do aplicativo* atualizadas no [README.md](./README.md).

## [1.0.0] - 2026-12-14

Primeira versão estável (**Modelagem 2**, schema `2.0.0`).

### Breaking Changes
- Substituição completa do modelo `category-tree` + `<imagem>.json` (`v1`) pela hierarquia anatômica estrita (`Sistema (2 níveis) → Região → Peça → Vista 1–256 → Pin`) com manifesto único `atlas.json` (`schemaVersion: "2.0.0"`).
- Remoção do suporte a arquivos `.svg` em todo o frontend e backend Rust (suportados apenas formatos raster `PNG`, `JPEG`, `WebP`, `AVIF`, `BMP` e `GIF`).

### Adicionado
- **Pasta de origem (`_pre-tratamento/`)**: quadrante inferior redimensionável na barra lateral esquerda com pré-visualização e *drag-and-drop* inteligente para `Sistema`, `Região` ou `Peça`.
- **Reutilização de Pins sem duplicação**: popover contextual com `"Novo pin"` e `"Reutilizar pin existente"` (filtros `"Desta peça"` e `"Todo o Atlas"`), além de campos opcionais (`Descrição`, `Etimologia`, `Sinônimos`).
- **Vocabulário anatômico controlado**: indexação automática com termos de sinônimos ocultos (exibição limpa sem parênteses) e busca unificada.
- **Histórico de Workspaces Recentes**: retomada automática no último `lastViewId`, remoção de entradas na tela inicial e navegação via `Arquivo → Menu Inicial`.
- **Exportação `.zip` pronta para o site**: gera pacote PKZIP 2.0 contendo `site-manifest.json`, `atlas.json` e `assets/` mantendo os arquivos originais intactos e excluindo `_pre-tratamento/`.
- **Qualidade, Acessibilidade & Segurança**: `<ConfirmDialog />` substituindo `window.confirm()`, CSP offline estrita no Tauri, `path_guard.rs`, Biome (`complexity <= 18`), `dependency-cruiser`, hooks `lefthook` e cobertura Vitest V8 em CI.

## [0.1.0] - 2025-11-21

- Versão inicial MVP com marcação em porcentagem, árvore de categorias customizáveis, modos Mapeamento/Visualização, tema dual e builds Linux/Windows.
