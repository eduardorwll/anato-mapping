<div align="center">

<img src="./src-tauri/icons/app-icon.png" alt="Anato Mapping — Rod of Asclepius Logo" width="96" height="96" />

# Anato Mapping

**Marcação anatômica offline e exportação JSON com coordenadas em porcentagem — Atlas Anatômico Digital (UFPel)**

<p>
  <a href="https://github.com/eduardorwll/anato-mapping/releases/latest">
    <img src="https://img.shields.io/github/v/release/eduardorwll/anato-mapping?style=for-the-badge&color=34B383&labelColor=16181A&label=Release" alt="Latest Release" />
  </a>
  <a href="https://github.com/eduardorwll/anato-mapping/actions/workflows/ci.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/eduardorwll/anato-mapping/ci.yml?style=for-the-badge&labelColor=16181A&label=CI" alt="CI Status" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/github/license/eduardorwll/anato-mapping?style=for-the-badge&color=34B383&labelColor=16181A&label=License" alt="MIT License" />
  </a>
  <img src="https://img.shields.io/badge/Plataformas-Linux%20%7C%20Windows-1F7A5A?style=for-the-badge&labelColor=16181A" alt="Linux and Windows" />
</p>

<p>
  <img src="https://img.shields.io/badge/Rust-16181A?style=for-the-badge&logo=rust&logoColor=F1F3F2" alt="Rust" />
  <img src="https://img.shields.io/badge/Tauri_v2-16181A?style=for-the-badge&logo=tauri&logoColor=24C8DB" alt="Tauri v2" />
  <img src="https://img.shields.io/badge/React_19-16181A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-16181A?style=for-the-badge&logo=typescript&logoColor=3178C6" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_v4-16181A?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Vite-16181A?style=for-the-badge&logo=vite&logoColor=A78BFA" alt="Vite" />
</p>

<p>
  <img src="https://img.shields.io/badge/Vitest-16181A?style=for-the-badge&logo=vitest&logoColor=6E9F18" alt="Vitest" />
  <img src="https://img.shields.io/badge/Testing_Library-16181A?style=for-the-badge&logo=testinglibrary&logoColor=E33332" alt="Testing Library" />
  <img src="https://img.shields.io/badge/Dependency_Cruiser-16181A?style=for-the-badge&color=34B383&labelColor=16181A" alt="dependency-cruiser" />
  <img src="https://img.shields.io/badge/GitHub_Actions-16181A?style=for-the-badge&logo=githubactions&logoColor=2088FF" alt="GitHub Actions" />
</p>

</div>

---

## Download Direto (`v1.0.0`)

| Plataforma | Formato | Tamanho | Download |
|---|---|---:|---|
| **Windows (x64 — per-user, sem Admin)** | `.exe` (NSIS) | ~2.1 MB | [![Download Windows](https://img.shields.io/badge/Baixar_.exe-34B383?style=for-the-badge&logo=windows11&logoColor=16181A)](https://github.com/eduardorwll/anato-mapping/releases/download/v1.0.0/Anato.Mapping_1.0.0_x64-setup.exe) |
| **Linux (Debian / Ubuntu / Mint)** | `.deb` | ~3.1 MB | [![Download DEB](https://img.shields.io/badge/Baixar_.deb-34B383?style=for-the-badge&logo=debian&logoColor=16181A)](https://github.com/eduardorwll/anato-mapping/releases/download/v1.0.0/Anato.Mapping_1.0.0_amd64.deb) |
| **Linux (Universal — Arch / Ryoku / Fedora)** | `.AppImage` | ~77.9 MB | [![Download AppImage](https://img.shields.io/badge/Baixar_.AppImage-34B383?style=for-the-badge&logo=linux&logoColor=16181A)](https://github.com/eduardorwll/anato-mapping/releases/download/v1.0.0/Anato.Mapping_1.0.0_amd64.AppImage) |

> **Notas rápidas de instalação:**
> - **Windows:** por ser um executável sem certificado pago, o SmartScreen pode exibir um aviso na primeira abertura — clique em **Mais informações → Executar assim mesmo**. Não exige permissão de Administrador.
> - **Linux AppImage:** torne executável antes de abrir (`chmod +x Anato.Mapping_1.0.0_amd64.AppImage`).
> - Todas as versões: **[GitHub Releases](https://github.com/eduardorwll/anato-mapping/releases/latest)** · Histórico de mudanças: **[CHANGELOG.md](./CHANGELOG.md)**.

---

## Aparência do aplicativo

<div align="center">

**1. Tela inicial com histórico de workspaces recentes**
<br />
<img src="./docs/screenshots/01-tela-inicial-historico.png" alt="Tela inicial do Anato Mapping com histórico de workspaces recentes" width="100%" />

<br />

**2. Modo Mapeamento, Camadas (fundo Xadrez) e Pasta de origem**
<br />
<img src="./docs/screenshots/02-mapeamento-pulmoes-camadas.png" alt="Modo Mapeamento dos Pulmões com painel Camadas e Pasta de origem" width="100%" />

<br />

**3. Modo Visualização com recorte ampliado, etimologia e salto entre vistas**
<br />
<img src="./docs/screenshots/03-visualizacao-coracao.png" alt="Modo Visualização do Coração mostrando recorte ampliado e metadados do Arco da aorta" width="100%" />

<br />

<p>
  <a href="https://github.com/eduardorwll/anato-mapping/releases/download/v1.0.0/Anato.Mapping_1.0.0_demo-workspace.zip">
    <img src="https://img.shields.io/badge/Baixar_Demo_(.zip)-34B383?style=for-the-badge&logo=github&logoColor=16181A" alt="Baixar Workspace Demo (.zip)" />
  </a>
  <a href="./docs/DEMO_GUIDE.md">
    <img src="https://img.shields.io/badge/Como_Explorar_a_Demo-1F7A5A?style=for-the-badge&logo=markdown&logoColor=F1F3F2" alt="Como explorar a Demo" />
  </a>
</p>

<sub>Quer testar sem montar imagens do zero? Baixe o <strong>Workspace Demo</strong> (6 peças, 10 vistas, 33 pins anatômicos + 5 imagens em <code>Pasta de origem</code> baseados em <a href="https://smart.servier.com/">Servier Medical Art</a>, CC BY 4.0) e siga o <a href="./docs/DEMO_GUIDE.md">guia passo a passo de exploração</a>.</sub>

</div>

---

## Funcionalidades

- **100% offline / local & endurecido:** nenhuma imagem ou dado sai da máquina do curador; CSP restritiva offline em [tauri.conf.json](./src-tauri/tauri.conf.json), capabilities mínimas em [default.json](./src-tauri/capabilities/default.json) e guardas contra *path traversal* e nomes reservados Windows em [path_guard.rs](./src-tauri/src/path_guard.rs).
- **Múltiplos formatos raster:** `PNG`, `JPEG`, `WebP`, `AVIF`, `BMP` e `GIF` (`.svg` desabilitado por segurança contra XSS embutido).
- **Hierarquia Anatômica Estrita (Modelagem 2):** `Sistema (2 níveis)` → `Região` → `Peça` → `Vista (1–256 fotos)` → `Pin` (compartilhável entre vistas sem duplicação), indexada pelo vocabulário controlado sem parênteses visíveis e com busca unificada por sinônimos.
- **Pasta de origem & Histórico de Workspaces:** tela inicial com histórico de workspaces recentes (retomada automática em `lastViewId` e remoção) e barra lateral esquerda retrátil com quadrantes redimensionáveis (`Hierarquia do Atlas` + `Pasta de origem` com *drag-and-drop* inteligente).
- **Exportação `.zip` pronta para o site:** empacota `site-manifest.json` (`schemaVersion: "2.0.0"`), `atlas.json` e imagens vinculadas em arquivo `.zip` (PKZIP 2.0 Store) preservando os originais e excluindo `_pre-tratamento/`.
- **Canvas & UI Acessível:** zoom ancorado no cursor, pan (`Espaço + arrastar`), arraste de pins com persistência *debounced* e cache LRU de imagens, além de modal temático [`ConfirmDialog`](./src/app/ConfirmDialog.tsx) substituindo `window.confirm()`.
- **Tema Dual Modular:** alternância via botão deslizante entre **Escuro (Grafite)** e **Claro (Off-White)** com escala responsiva via tokens semânticos em `src/packages/design-tokens/`.

---

## Desenvolvimento e Compilação (Linux & Windows)

```bash
npm install
npx lefthook install   # ativa hooks pre-commit (Biome, cargo fmt, block de secrets)
npm run check          # dependency-cruiser + Biome + tsc + Vitest
npm run test:coverage  # testes + relatório V8 com thresholds mínimos
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo test --manifest-path src-tauri/Cargo.toml
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
npm run tauri:dev      # executa app desktop nativo
```

### Compilar executáveis locais

```bash
npm run build:linux    # gera .AppImage (e .deb/.rpm se disponíveis) com NO_STRIP=true
npm run build:windows  # no Windows gera NSIS .exe (PT-BR, per-user); no Linux usa cargo-xwin
```

Para cross-compilar Windows a partir do Linux (Arch/Ryoku), instale `nsis`, `lld`, `llvm`, o target `x86_64-pc-windows-msvc` e `cargo-xwin` — ou dispare a pipeline automática no GitHub Actions (`git tag vX.Y.Z && git push origin vX.Y.Z` ou `gh workflow run release.yml`).

---

## Compatibilidade Linux (Wayland / Hyprland) e Windows

- **Linux Wayland:** em [wayland.rs](./src-tauri/src/wayland.rs), `WEBKIT_DISABLE_DMABUF_RENDERER=1` é aplicado por padrão apenas quando não definido no ambiente, evitando tela branca ou erros de protocolo Wayland em compositores estritos (Hyprland/Sway) e drivers NVIDIA. Para testar DMA-BUF nativo: `WEBKIT_DISABLE_DMABUF_RENDERER=0 npm run tauri:dev`.
- **Windows:** o instalador NSIS instala no escopo `currentUser` (sem exigir permissão de Administrador em computadores de laboratório).

---

## Arquitetura e Documentação

- Glossário de domínio: [GLOSSARY.md](./GLOSSARY.md)
- Guia de contribuição e quality gates: [CONTRIBUTING.md](./CONTRIBUTING.md)
- Guia do workspace de demonstração: [docs/DEMO_GUIDE.md](./docs/DEMO_GUIDE.md)
- Registro de mudanças: [CHANGELOG.md](./CHANGELOG.md)
- Contrato IPC Tauri ↔ Frontend: [docs/IPC_CONTRACT.md](./docs/IPC_CONTRACT.md)
- Estado atual do projeto: [docs/PROJECT_STATUS.md](./docs/PROJECT_STATUS.md)
- Decisões arquiteturais (ADRs): [docs/adr/](./docs/adr/) (inclui [ADR-0015](./docs/adr/0015-quality-gates-security-and-srp.md))
- Deep modules & fronteiras (`dependency-cruiser`): [src/packages/README.md](./src/packages/README.md)

---

## Licença

Distribuído sob a licença **[MIT](./LICENSE)**.
