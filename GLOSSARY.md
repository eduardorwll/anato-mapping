# Glossário de Domínio — `anato-mapping` (Modelagem 2)

Vocabulário ubíquo do projeto **Atlas Anatômico Digital (UFPel)** para a ferramenta de curadoria e visualização anatômica. Todos os módulos, specs, comandos Rust, contratos JSON e testes devem usar estes termos exatos.

| Termo | Definição | Evitar |
|---|---|---|
| **Workspace** | Pasta raiz no disco contendo o `Atlas Manifest` (`atlas.json`), o diretório `_pre-tratamento/` e a árvore física `Sistema/Região/Peça/`. | projeto, sessão |
| **Atlas Manifest (`atlas.json`)** | Arquivo JSON UTF-8 LF (`schemaVersion: "2.0.0"`) na raiz do Workspace, fonte única de verdade (SSOT) para Regiões, Peças, Vistas, `PinDefinition`s e `PinPlacement`s. | config, export file |
| **System (`Sistema`)** | Nó do vocabulário controlado em 2 níveis derivado de `docs/obsidian/Vocabulário/Sistemas.md`. Regiões são criadas exclusivamente sob sistemas folha (`isLeaf: true`). | categoria, grupo |
| **Region (`Região`)** | Subdivisão anatômica criada pelo usuário dentro de um Sistema folha, correspondendo a uma pasta física sob o Sistema. | pasta, tag |
| **Specimen (`Peça`)** | Peça anatômica criada pelo usuário dentro de uma Região, contendo de `1` a `256` Vistas em sua pasta física. | amostra, item |
| **View (`Vista`)** | Uma `Specimen Image` associada a uma nomenclatura controlada de `docs/obsidian/Vocabulário/Vistas.md` e localizada em `Sistema/Região/Peça/<arquivo>`. | foto avulsa, slide |
| **Specimen Image** | Qualquer arquivo de imagem anatômica raster suportado (`PNG`, `JPEG`, `WebP`, `AVIF`, `BMP`, `GIF`). `.svg` é explicitamente rejeitado por segurança. | foto, png, asset, svg |
| **PinDefinition** | Entidade anatômica compartilhável em todo o Workspace: `Nome` (único campo obrigatório), `Descrição`, `Etimologia` e `Sinônimos` (opcionais, nesta ordem). | dot, ponto |
| **PinPlacement** | Ocorrência espacial de uma `PinDefinition` em uma `View` específica (`(viewId, pinId)` único), com coordenadas percentuais `(x, y)` em `[0.00, 100.00]`. | duplicata de pin |
| **Staging Area (`Pasta de origem` / `_pre-tratamento/`)** | Diretório interno do Workspace onde pastas ou fotos abertas são ingeridas e indexadas no quadrante inferior **`Pasta de origem`** antes de serem movidas para uma `Specimen` como `View`. | lixeira, temp, pré-tratamento |
| **ConfirmDialog** | Diálogo modal temático e acessível (`role="alertdialog"`) em `src/app/ConfirmDialog.tsx` usado no lugar de `window.confirm()` para ações destrutivas (exclusão de regiões, peças, vistas e pins). | window.confirm, alert nativo |
| **Canvas Viewport** | Estado de câmera pan/zoom (`scale`, `offsetX`, `offsetY`) que projeta eventos de ponteiro entre pixels da tela e coordenadas percentuais da imagem. | stage, board |
| **Authoring Mode** | Modo curador (`Mapeamento`) para estruturar Sistemas/Regiões/Peças/Vistas, triar `_pre-tratamento/` e criar, reutilizar, mover ou editar Pins. | modo admin |
| **Visualization Mode** | Modo leitura (`Visualização`) em HUD flutuante para pré-visualização como Atlas: hover tooltip, cartão com recorte ampliado, etimologia/sinônimos e salto entre vistas compartilhadas. | visão aluno |
