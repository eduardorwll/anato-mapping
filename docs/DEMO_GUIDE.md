# Guia do Workspace de Demonstração (`v1.0.0`)

Este guia mostra como abrir e explorar todas as funcionalidades do **Anato Mapping** usando o workspace anatômico de demonstração baseado em ilustrações do **[Servier Medical Art](https://smart.servier.com/)** (CC BY 4.0).

---

## 1. Pré-requisitos e Download

1. Instale ou abra o **Anato Mapping (`v1.0.0`)** a partir da [página da Release `v1.0.0`](https://github.com/eduardorwll/anato-mapping/releases/tag/v1.0.0) (`.exe` para Windows, `.deb` ou `.AppImage` para Linux).
2. Baixe o pacote do workspace demo:
   **[Baixar `Anato.Mapping_1.0.0_demo-workspace.zip`](https://github.com/eduardorwll/anato-mapping/releases/download/v1.0.0/Anato.Mapping_1.0.0_demo-workspace.zip)**
3. Extraia o arquivo `.zip` em qualquer pasta do seu computador (ele criará o diretório `Anato-Mapping-Demo-Workspace/`).

> **Estrutura incluída no workspace:**
> - **5 sistemas folha** (`Sistema esquelético`, `Sistema cardiovascular`, `Sistema nervoso central`, `Sistema respiratório`, `Sistema urinário`)
> - **6 regiões**, **6 peças**, **10 vistas catalogadas** (`Coração`, `Crânio`, `Coluna vertebral`, `Cérebro`, `Pulmões`, `Rim`)
> - **33 pins anatômicos únicos** com descrição, etimologia e sinônimos (**47 marcações** com pins compartilhados entre vistas)
> - **5 imagens em `_pre-tratamento/` (`Pasta de origem`)** prontas para você praticar o fluxo de catalogação (`femur_anterior.png`, `estomago_anterior.png`, `estomago_corte.png`, `rim_externo.png`, `cranio_base.png`)

---

## 2. Como abrir no aplicativo

1. Na tela inicial do **Anato Mapping**, clique em **`Abrir / Criar Workspace`**.
2. Selecione a pasta extraída **`Anato-Mapping-Demo-Workspace`** (onde está o arquivo `atlas.json`).
3. Após carregar, feche e reabra o aplicativo ou use **`Arquivo → Menu Inicial`** para observar o histórico de **Workspaces recentes** funcionando com retomada automática na última vista aberta.

---

## 3. Roteiro sugerido de exploração

### A. Navegação Hierárquica (`Sistema → Região → Peça → Vista`)
- No quadrante superior da barra lateral esquerda, expanda **`Sistema cardiovascular → Tórax → Coração`** ou **`Sistema esquelético → Cabeça → Crânio`** e alterne entre as vistas.
- Teste arrastar uma linha de **Região**, **Peça** ou **Vista** para outro diretório pai válido (por exemplo, arrastar uma Vista para outra Peça) para ver a validação de destino e a atualização física dos diretórios mantendo pins e metadados intactos.

### B. Reutilização de Pins sem Duplicação
- Selecione o pin **`#1 Arco da aorta`** no `Coração (Vista anterior)` ou **`Osso zigomático`** no `Crânio (Vista anterior)`.
- Observe no inspetor direito a seção **`Presente nas vistas (2)`**, permitindo saltar diretamente para outra vista em que a mesma estrutura foi marcada.
- Clique em qualquer região vazia de **`Crânio · Vista lateral`** e escolha **`Reutilizar pin existente`**: filtre entre **`Desta peça`** e **`Todo o Atlas`**, ou digite **`Malar`** para encontrar **`Osso zigomático`** pelo sinônimo.

### C. Catalogação a partir da `Pasta de origem` (`_pre-tratamento/`)
- No quadrante inferior da barra lateral esquerda (**`Pasta de origem`**), clique em **`estomago_anterior.png`** ou **`femur_anterior.png`** para pré-visualizar a imagem no canvas antes de catalogar.
- **Arraste e solte** qualquer imagem ou subpasta da **`Pasta de origem`** sobre um **Sistema folha**, **Região** ou **Peça** (ou clique no botão **`Adicionar vista`**) para abrir o modal guiado com busca de nomenclatura em `Vistas.md` e movimentação automática para a pasta definitiva da peça.

### D. Vocabulário Limpo, Sinônimos Ocultos e Busca Global
- Na barra de pesquisa superior (`Buscar pins, sinônimos, vistas, sistemas...`), digite **`sistema reprodutor`**: observe que a busca encontra **`Sistema genital`** pelos sinônimos indexados internamente sem exibir texto entre parênteses nos rótulos.
- Pesquise por **`Malar`** ou **`Cajado da aorta`** para localizar os pins correspondentes e saltar diretamente para a vista marcada.

### E. Modo Visualização, Camadas e Exportação `.zip`
- Alterne o seletor superior para **`Visualização`**: clique em qualquer pin para abrir o cartão HUD com **recorte ampliado**, descrição, etimologia, sinônimos e atalho para outras vistas compartilhadas.
- Abra **`Camadas`** (canto inferior esquerdo do canvas) para ligar/desligar **Rótulos**, **Números** e alternar fundos (**Tema**, **Escuro**, **Xadrez**, **Claro**), além do switch de **Tema Escuro/Claro** no canto superior direito.
- Em **`Arquivo → Exportar (.zip)`**, escolha uma pasta de destino para gerar o pacote pronto para o site (`site-manifest.json`, `atlas.json` e `assets/...`), mantendo `_pre-tratamento/` fora do pacote e os originais intactos.

---

## 4. Créditos das Ilustrações

As ilustrações anatômicas incluídas nesta demonstração são de **[Servier Medical Art](https://smart.servier.com/)**, licenciadas sob **[Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/)**.
