import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  RecentWorkspaceEntry,
  StagingEntry,
} from "../packages/annotation-schema/index";
import type { WorkspaceGateway } from "../packages/workspace-gateway/index";
import { App } from "./App";

interface FakeGatewayControls {
  gateway: WorkspaceGateway;
  savedManifests: string[];
  committedMoves: Array<{ from: string; to: string }>;
  zipExports: Array<{
    workspaceRoot: string;
    suggestedZipName: string;
    siteManifestJson: string;
    atlasJson: string;
    viewRelPaths: string[];
  }>;
  setInitialRecent: (entries: RecentWorkspaceEntry[]) => void;
  setInitialManifest: (manifestJson: string | null) => void;
}

function createFakeGatewayV2(): FakeGatewayControls {
  const savedManifests: string[] = [];
  const committedMoves: Array<{ from: string; to: string }> = [];
  const zipExports: FakeGatewayControls["zipExports"] = [];
  let initialRecent: RecentWorkspaceEntry[] = [];
  let initialManifestJson: string | null = null;

  let staging: StagingEntry[] = [
    {
      id: "_pre-tratamento/cranio",
      name: "cranio",
      relativePath: "_pre-tratamento/cranio",
      kind: "directory",
      mimeType: null,
      extension: null,
      children: [
        {
          id: "_pre-tratamento/cranio/vista_1.webp",
          name: "vista_1.webp",
          relativePath: "_pre-tratamento/cranio/vista_1.webp",
          kind: "file",
          mimeType: "image/webp",
          extension: "webp",
          children: [],
        },
        {
          id: "_pre-tratamento/cranio/vista_2.png",
          name: "vista_2.png",
          relativePath: "_pre-tratamento/cranio/vista_2.png",
          kind: "file",
          mimeType: "image/png",
          extension: "png",
          children: [],
        },
      ],
    },
  ];

  const gateway: WorkspaceGateway = {
    runtime: "tauri",
    pickWorkspaceFolder: vi.fn(async () => ({
      workspaceRoot: "/atlas",
      workspaceName: "Atlas UFPel",
      manifestJson: initialManifestJson,
      staging,
    })),
    openWorkspaceAtPath: vi.fn(async (dirPath) => ({
      workspaceRoot: dirPath,
      workspaceName: dirPath === "/atlas-2" ? "Atlas Neuro" : "Atlas UFPel",
      manifestJson: initialManifestJson,
      staging,
    })),
    loadRecentWorkspaces: vi.fn(async () => [...initialRecent]),
    recordRecentWorkspace: vi.fn(async (entry) => {
      initialRecent = [
        entry,
        ...initialRecent.filter((e) => e.workspaceRoot !== entry.workspaceRoot),
      ];
      return [...initialRecent];
    }),
    removeRecentWorkspace: vi.fn(async (root) => {
      initialRecent = initialRecent.filter((e) => e.workspaceRoot !== root);
      return [...initialRecent];
    }),
    pickAndIngestFolder: vi.fn(async () => staging),
    pickAndIngestImages: vi.fn(async () => staging),
    ingestDroppedPaths: vi.fn(async () => staging),
    ingestBrowserFiles: vi.fn(async () => staging),
    listStagingTree: vi.fn(async () => staging),
    loadImageByRelPath: vi.fn(async (_root, relPath) => ({
      url: `blob:${relPath}`,
      revoke: vi.fn(),
    })),
    ensureHierarchyDir: vi.fn(async (_root, _dir, manifestJson) => {
      savedManifests.push(manifestJson);
    }),
    commitStagingToView: vi.fn(
      async (_root, stagingRelPath, targetRelPath, manifestJson) => {
        committedMoves.push({ from: stagingRelPath, to: targetRelPath });
        savedManifests.push(manifestJson);
        staging = staging
          .map((dir) => ({
            ...dir,
            children: dir.children.filter(
              (c) => c.relativePath !== stagingRelPath,
            ),
          }))
          .filter((dir) => dir.children.length > 0);
        return { finalRelPath: targetRelPath, staging };
      },
    ),
    moveHierarchyPath: vi.fn(async (_root, from, to, manifestJson) => {
      committedMoves.push({ from, to });
      savedManifests.push(manifestJson);
      return { finalRelPath: to };
    }),
    removeWorkspacePath: vi.fn(async (_root, _target, manifestJson) => {
      savedManifests.push(manifestJson);
    }),
    saveManifest: vi.fn(async (_root, manifestJson) => {
      savedManifests.push(manifestJson);
    }),
    exportSiteBundleZip: vi.fn(
      async (
        workspaceRoot,
        suggestedZipName,
        siteManifestJson,
        atlasJson,
        viewRelPaths,
      ) => {
        zipExports.push({
          workspaceRoot,
          suggestedZipName,
          siteManifestJson,
          atlasJson,
          viewRelPaths,
        });
        return {
          savedPath: `/exports/${suggestedZipName}`,
          fileCount: 2 + viewRelPaths.length,
        };
      },
    ),
  };

  return {
    gateway,
    savedManifests,
    committedMoves,
    zipExports,
    setInitialRecent: (entries) => {
      initialRecent = [...entries];
    },
    setInitialManifest: (manifestJson) => {
      initialManifestJson = manifestJson;
    },
  };
}

describe("App Modelagem 2 end-to-end flows", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.setAttribute("data-theme", "dark");
  });

  it("toggles Dark (Graphite) and Light (Off-White) themes and renders brand capsule without title text", async () => {
    const user = userEvent.setup();
    const { gateway } = createFakeGatewayV2();
    render(<App gateway={gateway} />);

    // Brand capsule has no "Anato Mapping" visible text & Home has no staging buttons
    const brandCapsule = screen.getByTestId("brand-capsule");
    expect(brandCapsule).toBeInTheDocument();
    expect(screen.queryByText("Anato Mapping")).not.toBeInTheDocument();
    expect(screen.queryByText(/Pré-tratamento/i)).not.toBeInTheDocument();

    const themeSwitch = screen.getByRole("switch", { name: "Tema" });
    expect(themeSwitch).toHaveAttribute("aria-checked", "true");
    await user.click(themeSwitch);
    expect(themeSwitch).toHaveAttribute("aria-checked", "false");
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  });

  it("shows workspace history on Home, restores lastViewId on reopen, removes entries, and navigates back via Menu Inicial", async () => {
    const user = userEvent.setup();
    const { gateway, setInitialRecent, setInitialManifest } =
      createFakeGatewayV2();

    setInitialManifest(
      JSON.stringify({
        schemaVersion: "2.0.0",
        workspaceName: "Atlas UFPel",
        regions: [
          {
            id: "reg-1",
            systemId: "sistema-esqueletico",
            name: "Cabeça",
            folderSlug: "cabeca",
          },
        ],
        specimens: [
          {
            id: "spec-1",
            regionId: "reg-1",
            name: "Crânio",
            folderSlug: "cranio",
          },
        ],
        views: [
          {
            id: "view-1",
            specimenId: "spec-1",
            viewTypeId: "vista-anterior",
            relativePath: "sistema-esqueletico/cabeca/cranio/v1.webp",
            imageFileName: "v1.webp",
            mimeType: "image/webp",
            width: 800,
            height: 600,
          },
          {
            id: "view-2",
            specimenId: "spec-1",
            viewTypeId: "vista-posterior",
            relativePath: "sistema-esqueletico/cabeca/cranio/v2.png",
            imageFileName: "v2.png",
            mimeType: "image/png",
            width: 800,
            height: 600,
          },
        ],
        pins: [],
        placements: [],
      }),
    );

    setInitialRecent([
      {
        workspaceRoot: "/atlas",
        workspaceName: "Atlas UFPel",
        lastOpenedAt: "2026-12-14T10:00:00.000Z",
        lastViewId: "view-2",
        viewCount: 2,
        pinCount: 0,
      },
      {
        workspaceRoot: "/atlas-old",
        workspaceName: "Atlas Antigo",
        lastOpenedAt: "2026-12-10T10:00:00.000Z",
        lastViewId: null,
        viewCount: 1,
        pinCount: 0,
      },
    ]);

    render(<App gateway={gateway} />);

    // Both recent items appear
    expect(await screen.findByText("Atlas UFPel")).toBeInTheDocument();
    expect(screen.getByText("Atlas Antigo")).toBeInTheDocument();

    // Remove the old entry from history
    await user.click(
      screen.getByRole("button", { name: "Remover Atlas Antigo do histórico" }),
    );
    await waitFor(() =>
      expect(screen.queryByText("Atlas Antigo")).not.toBeInTheDocument(),
    );

    // Reopen Atlas UFPel -> restores view-2 cleanly (v2.png)
    await user.click(screen.getByRole("button", { name: /^Atlas UFPel/i }));
    expect(await screen.findByAltText("v2.png")).toBeInTheDocument();

    // Return to Home via Arquivo -> Menu Inicial
    await user.click(screen.getByRole("button", { name: /Arquivo/i }));
    await user.click(screen.getByRole("button", { name: "Menu Inicial" }));

    expect(
      await screen.findByRole("button", { name: "Abrir / Criar Workspace" }),
    ).toBeInTheDocument();
  });

  it("supports floating resizable sidebar, Pasta de origem, parentheses-free canonical labels, and guided creation", async () => {
    const user = userEvent.setup();
    const { gateway, committedMoves } = createFakeGatewayV2();
    render(<App gateway={gateway} />);

    await user.click(
      screen.getByRole("button", { name: "Abrir / Criar Workspace" }),
    );
    const nav = await screen.findByTestId("toolbox-navigator");
    expect(nav).toHaveAttribute("data-expanded", "true");
    expect(screen.getByTestId("sidebar-workspace-name")).toHaveTextContent(
      "Atlas UFPel",
    );
    const hierarchyQuad = screen.getByTestId("quadrant-hierarchy");
    const creationActions = screen.getByTestId("sidebar-creation-actions");
    const stagingQuad = screen.getByTestId("quadrant-staging");
    expect(stagingQuad).toHaveAttribute("aria-label", "Pasta de origem");
    expect(screen.queryByText(/Caixa de Entrada/i)).not.toBeInTheDocument();
    expect(within(nav).queryByText(/\b\d+\s+pins\b/i)).not.toBeInTheDocument();

    // Order: hierarchy -> creation actions -> Pasta de origem
    expect(
      hierarchyQuad.compareDocumentPosition(creationActions) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      creationActions.compareDocumentPosition(stagingQuad) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    // Floating left toggle is NOT inside TopBar (<header>), IS inside left-panel-toggle-wrap
    const header = screen.getByRole("banner");
    const leftToggle = screen.getByTestId("left-sidebar-toggle");
    expect(header.contains(leftToggle)).toBe(false);
    expect(
      screen.getByTestId("left-panel-toggle-wrap").contains(leftToggle),
    ).toBe(true);

    // Toggle floating left sidebar collapse & reopen
    await user.click(leftToggle);
    expect(nav).toHaveAttribute("data-expanded", "false");
    await user.click(
      screen.getByRole("button", { name: /Abrir barra lateral/i }),
    );
    expect(nav).toHaveAttribute("data-expanded", "true");

    // Vertical & horizontal resizing of sidebar quadrants
    const verticalSplitter = screen.getByTestId("sidebar-vertical-splitter");
    const initialSplit = Number(verticalSplitter.getAttribute("aria-valuenow"));
    fireEvent.pointerDown(verticalSplitter, { clientY: 300 });
    fireEvent.pointerMove(window, { clientY: 220 });
    fireEvent.pointerUp(window);
    expect(Number(verticalSplitter.getAttribute("aria-valuenow"))).toBeLessThan(
      initialSplit,
    );

    const horizontalResizer = screen.getByTestId("sidebar-horizontal-resizer");
    const initialWidth = nav.style.width;
    fireEvent.pointerDown(horizontalResizer, { clientX: 352 });
    fireEvent.pointerMove(window, { clientX: 432 });
    fireEvent.pointerUp(window);
    expect(nav.style.width).not.toBe(initialWidth);
    expect(parseInt(nav.style.width, 10)).toBeGreaterThan(
      parseInt(initialWidth, 10),
    );

    // Guided "Adicionar vista" -> NO parentheses displayed in labels, aliases searchable
    await user.click(
      within(nav).getByRole("button", { name: "Adicionar vista" }),
    );
    const modal = await screen.findByTestId("creation-modal");

    await user.type(
      within(modal).getByLabelText("Buscar sistema"),
      "sistema reprodutor",
    );
    expect(
      within(modal).getByRole("button", {
        name: /Sistema genital › Masculino/i,
      }),
    ).toBeInTheDocument();
    expect(
      within(modal).queryByText(/Sistema genital.*\(/i),
    ).not.toBeInTheDocument();

    await user.clear(within(modal).getByLabelText("Buscar sistema"));
    await user.type(
      within(modal).getByLabelText("Buscar sistema"),
      "esqueletico",
    );
    await user.click(
      within(modal).getByRole("button", { name: "Sistema esquelético" }),
    );

    await user.type(
      within(modal).getByLabelText("Criar região rápida"),
      "Cabeça",
    );
    await user.click(
      within(modal).getByRole("button", { name: "Criar região" }),
    );
    await user.type(
      within(modal).getByLabelText("Criar peça rápida"),
      "Crânio",
    );
    await user.click(within(modal).getByRole("button", { name: "Criar peça" }));
    await user.click(within(modal).getByRole("button", { name: "Continuar" }));

    await user.type(
      within(modal).getByLabelText("Buscar tipo de vista"),
      "ventral",
    );
    expect(
      within(modal).queryByText(/Vista anterior\s*\(/i),
    ).not.toBeInTheDocument();
    await user.click(
      within(modal).getByRole("button", { name: "Vista anterior" }),
    );

    await user.click(
      within(modal).getByRole("button", { name: /vista_1\.webp/i }),
    );
    expect(
      within(modal).getByAltText("Pré-visualização da vista"),
    ).toBeInTheDocument();
    await user.click(
      within(modal).getByRole("button", { name: "Adicionar vista" }),
    );

    expect(committedMoves).toContainEqual({
      from: "_pre-tratamento/cranio/vista_1.webp",
      to: "sistema-esqueletico/cabeca/cranio/vista_1.webp",
    });
  });

  it("supports Pin creation with debounced save, real-time drag, Pin reuse, LRU caching, and global synonym search", async () => {
    const user = userEvent.setup();
    const { gateway, setInitialManifest } = createFakeGatewayV2();
    setInitialManifest(
      JSON.stringify({
        schemaVersion: "2.0.0",
        workspaceName: "Atlas UFPel",
        updatedAt: "2026-12-14T10:00:00.000Z",
        regions: [
          {
            id: "reg-1",
            systemId: "sistema-esqueletico",
            name: "Cabeça",
            folderSlug: "cabeca",
          },
        ],
        specimens: [
          {
            id: "spec-1",
            regionId: "reg-1",
            name: "Crânio",
            folderSlug: "cranio",
          },
        ],
        views: [
          {
            id: "view-1",
            specimenId: "spec-1",
            viewTypeId: "vista-anterior",
            relativePath: "sistema-esqueletico/cabeca/cranio/vista_1.webp",
            imageFileName: "vista_1.webp",
            mimeType: "image/webp",
            width: 800,
            height: 600,
          },
          {
            id: "view-2",
            specimenId: "spec-1",
            viewTypeId: "vista-posterior",
            relativePath: "sistema-esqueletico/cabeca/cranio/vista_2.png",
            imageFileName: "vista_2.png",
            mimeType: "image/png",
            width: 800,
            height: 600,
          },
        ],
        pins: [],
        placements: [],
      }),
    );
    render(<App gateway={gateway} />);

    await user.click(
      screen.getByRole("button", { name: "Abrir / Criar Workspace" }),
    );
    const img1 = await screen.findByAltText("vista_1.webp");
    vi.spyOn(img1, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 1000,
      height: 500,
      right: 1000,
      bottom: 500,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    fireEvent.click(img1, { clientX: 400, clientY: 200 });
    await user.click(screen.getByRole("button", { name: "Novo pin" }));
    await user.type(
      screen.getByLabelText("Nome do novo pin"),
      "Osso zigomático",
    );
    await user.click(screen.getByRole("button", { name: "Criar pin" }));

    const saveCountBeforeTyping = vi.mocked(gateway.saveManifest).mock.calls
      .length;
    const inspector = screen.getByTestId("authoring-inspector-card");
    await user.type(
      within(inspector).getByLabelText("Descrição do pin"),
      "Osso par da face",
    );
    await user.type(
      within(inspector).getByLabelText("Etimologia do pin"),
      "Grego zygoma",
    );
    await user.type(
      within(inspector).getByLabelText("Sinônimos do pin"),
      "Malar",
    );

    await act(async () => {
      await new Promise((r) => setTimeout(r, 380));
    });
    const saveCountAfterTyping = vi.mocked(gateway.saveManifest).mock.calls
      .length;
    expect(saveCountAfterTyping - saveCountBeforeTyping).toBeLessThanOrEqual(3);

    // Drag pin on canvas -> real-time X/Y update
    const canvas = screen.getByTestId("atlas-canvas");
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 1000,
      height: 500,
      right: 1000,
      bottom: 500,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    fireEvent.pointerDown(screen.getByTestId("canvas-pin-pl-1"), {
      button: 0,
      clientX: 400,
      clientY: 200,
    });
    fireEvent.pointerMove(canvas, { clientX: 600, clientY: 300 });
    fireEvent.pointerUp(canvas, { clientX: 600, clientY: 300 });
    expect(within(inspector).getByLabelText("Coordenada X")).toHaveValue(60);
    expect(within(inspector).getByLabelText("Coordenada Y")).toHaveValue(60);

    // Clean single-click toggle for right inspector panel
    await user.click(screen.getByTestId("right-panel-toggle"));
    expect(inspector).toHaveAttribute("data-expanded", "false");
    await user.click(screen.getByTestId("right-panel-toggle"));
    expect(inspector).toHaveAttribute("data-expanded", "true");

    // Switch to view-2 and back to view-1 -> LRU image cache avoids re-fetching vista_1.webp
    await user.click(screen.getByTestId("tree-view-view-2"));
    const img2 = await screen.findByAltText("vista_2.png");
    const loadCallsForView1Before = vi
      .mocked(gateway.loadImageByRelPath)
      .mock.calls.filter(
        ([, rel]) => rel === "sistema-esqueletico/cabeca/cranio/vista_1.webp",
      ).length;
    await user.click(screen.getByTestId("tree-view-view-1"));
    await screen.findByAltText("vista_1.webp");
    const loadCallsForView1After = vi
      .mocked(gateway.loadImageByRelPath)
      .mock.calls.filter(
        ([, rel]) => rel === "sistema-esqueletico/cabeca/cranio/vista_1.webp",
      ).length;
    expect(loadCallsForView1After).toBe(loadCallsForView1Before);

    await user.click(screen.getByTestId("tree-view-view-2"));
    await screen.findByAltText("vista_2.png");
    vi.spyOn(img2, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 1000,
      height: 500,
      right: 1000,
      bottom: 500,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    fireEvent.click(screen.getByAltText("vista_2.png"), {
      clientX: 250,
      clientY: 150,
    });
    await user.click(
      screen.getByRole("button", { name: /Reutilizar pin existente/i }),
    );
    await user.type(
      screen.getByLabelText("Buscar pin para reutilizar"),
      "Malar",
    );
    await user.click(screen.getByRole("button", { name: /Osso zigomático/i }));
    expect(screen.getByText(/Presente nas vistas \(2\)/i)).toBeInTheDocument();

    // Global search finds "sistema reprodutor" (parentheses hidden) & pin synonym "Malar"
    const globalSearch = screen.getByLabelText("Pesquisa global no Atlas");
    await user.type(globalSearch, "Malar");
    expect(screen.getByTestId("global-search-results")).toHaveTextContent(
      "Osso zigomático",
    );
    await user.clear(globalSearch);
    await user.type(globalSearch, "sistema reprodutor");
    const searchDropdown = screen.getByTestId("global-search-results");
    expect(searchDropdown).toHaveTextContent("Sistema genital");
    expect(searchDropdown).not.toHaveTextContent(/\(.*reprodutor.*\)/i);
  });

  it("exports site-ready .zip, renders Visualization Mode details, removes single placement, and reparents Region", async () => {
    const user = userEvent.setup();
    const {
      gateway,
      savedManifests,
      committedMoves,
      zipExports,
      setInitialManifest,
    } = createFakeGatewayV2();
    setInitialManifest(
      JSON.stringify({
        schemaVersion: "2.0.0",
        workspaceName: "Atlas UFPel",
        updatedAt: "2026-12-14T10:00:00.000Z",
        regions: [
          {
            id: "reg-1",
            systemId: "sistema-esqueletico",
            name: "Cabeça",
            folderSlug: "cabeca",
          },
        ],
        specimens: [
          {
            id: "spec-1",
            regionId: "reg-1",
            name: "Crânio",
            folderSlug: "cranio",
          },
        ],
        views: [
          {
            id: "view-1",
            specimenId: "spec-1",
            viewTypeId: "vista-anterior",
            relativePath: "sistema-esqueletico/cabeca/cranio/vista_1.webp",
            imageFileName: "vista_1.webp",
            mimeType: "image/webp",
            width: 800,
            height: 600,
          },
          {
            id: "view-2",
            specimenId: "spec-1",
            viewTypeId: "vista-posterior",
            relativePath: "sistema-esqueletico/cabeca/cranio/vista_2.png",
            imageFileName: "vista_2.png",
            mimeType: "image/png",
            width: 800,
            height: 600,
          },
        ],
        pins: [
          {
            id: "pin-1",
            name: "Osso zigomático",
            description: "Osso par da face",
            etymology: "Grego zygoma",
            synonyms: ["Malar"],
          },
        ],
        placements: [
          { id: "pl-1", pinId: "pin-1", viewId: "view-1", x: 60, y: 60 },
          { id: "pl-2", pinId: "pin-1", viewId: "view-2", x: 25, y: 30 },
        ],
      }),
    );
    render(<App gateway={gateway} />);

    await user.click(
      screen.getByRole("button", { name: "Abrir / Criar Workspace" }),
    );
    await screen.findByTestId("toolbox-navigator");

    // 0. Selecting specimen renders SpecimenInspector cleanly
    await user.click(
      within(screen.getByTestId("tree-specimen-spec-1")).getByRole("button", {
        name: "Crânio",
      }),
    );
    expect(screen.getByTestId("inspector-specimen-card")).toBeInTheDocument();

    // 1. Export site-ready .zip
    await user.click(screen.getByRole("button", { name: /Arquivo/i }));
    await user.click(
      screen.getByRole("button", { name: /Exportar \(\.zip\)/i }),
    );
    await waitFor(() => expect(zipExports).toHaveLength(1));
    const firstExport = zipExports[0];
    expect(firstExport).toBeDefined();
    if (!firstExport) return;
    expect(firstExport.viewRelPaths).toHaveLength(2);
    expect(JSON.parse(firstExport.siteManifestJson).schemaVersion).toBe(
      "2.0.0",
    );

    // 2. Select pin -> Visualization Mode shows details & shared view link
    await user.click(screen.getByTestId("tree-view-view-2"));
    await user.click(await screen.findByTestId("canvas-pin-pl-2"));
    await user.click(screen.getByRole("button", { name: "Visualização" }));
    const vizCard = screen.getByTestId("visualization-detail-card");
    expect(vizCard).toHaveTextContent("Grego zygoma");
    expect(vizCard).toHaveTextContent("Malar");
    expect(vizCard).toHaveTextContent(/Outras vistas com este pin \(1\)/i);

    // 3. Remove placement from view-2 -> pin stays globally with 1 remaining placement
    await user.click(screen.getByRole("button", { name: "Mapeamento" }));
    await user.click(
      screen.getByRole("button", { name: /Remover desta vista/i }),
    );
    await waitFor(() => expect(savedManifests.length).toBeGreaterThan(0));
    const lastSavedJson = savedManifests[savedManifests.length - 1];
    expect(lastSavedJson).toBeDefined();
    if (!lastSavedJson) return;
    const latestManifest = JSON.parse(lastSavedJson) as {
      pins: unknown[];
      placements: unknown[];
    };
    expect(latestManifest.pins).toHaveLength(1);
    expect(latestManifest.placements).toHaveLength(1);

    // 4. Drag-and-drop Region to another Leaf System preserves views & pins
    const regionRow = screen.getByTestId("tree-region-reg-1");
    const articularRow = screen.getByTestId("tree-system-sistema-articular");
    const dt = {
      effectAllowed: "move",
      setData: vi.fn(),
      types: [],
      files: [],
    };
    fireEvent.dragStart(regionRow, { dataTransfer: dt });
    fireEvent.dragOver(articularRow, { dataTransfer: dt });
    fireEvent.drop(articularRow, { dataTransfer: dt });

    await screen.findByText(/Região movida para outro sistema/i);
    expect(committedMoves).toContainEqual({
      from: "sistema-esqueletico/cabeca",
      to: "sistema-articular/cabeca",
    });
  });

  it("opens guided CreationModal when dropping a staging directory onto a Leaf System or staging file onto a Region", async () => {
    const user = userEvent.setup();
    const { gateway } = createFakeGatewayV2();
    render(<App gateway={gateway} />);

    await user.click(
      screen.getByRole("button", { name: "Abrir / Criar Workspace" }),
    );
    await screen.findByTestId("toolbox-navigator");

    const dt = {
      effectAllowed: "move",
      setData: vi.fn(),
      types: [],
      files: [],
    };

    // Drop staging directory directly onto leaf System "Sistema esquelético" -> opens CreationModal pre-selecting that System & first image
    const dirRow = screen.getByTestId("staging-dir-_pre-tratamento/cranio");
    const sysRow = screen.getByTestId("tree-system-sistema-esqueletico");
    fireEvent.dragStart(dirRow, { dataTransfer: dt });
    fireEvent.dragOver(sysRow, { dataTransfer: dt });
    fireEvent.drop(sysRow, { dataTransfer: dt });

    const modal = await screen.findByTestId("creation-modal");
    expect(modal).toHaveTextContent("Sistema esquelético");
    expect(
      within(modal).getByLabelText("Criar região rápida"),
    ).toBeInTheDocument();

    // Create Region "Tronco", close modal, and drop a staging file onto that Region
    await user.type(
      within(modal).getByLabelText("Criar região rápida"),
      "Tronco",
    );
    await user.click(
      within(modal).getByRole("button", { name: "Criar região" }),
    );
    await user.click(
      within(modal).getByRole("button", { name: "Fechar modal" }),
    );

    const fileRow = screen.getByTestId(
      "staging-file-_pre-tratamento/cranio/vista_2.png",
    );
    const regRow = await screen.findByTestId("tree-region-reg-1");
    fireEvent.dragStart(fileRow, { dataTransfer: dt });
    fireEvent.dragOver(regRow, { dataTransfer: dt });
    fireEvent.drop(regRow, { dataTransfer: dt });

    const modalFromReg = await screen.findByTestId("creation-modal");
    expect(modalFromReg).toHaveTextContent("Tronco");
    expect(
      within(modalFromReg).getByLabelText("Criar peça rápida"),
    ).toBeInTheDocument();
  });

  it("opens ConfirmDialog on destructive pin deletion and preserves or removes according to user choice", async () => {
    const user = userEvent.setup();
    const { gateway, savedManifests, setInitialManifest } =
      createFakeGatewayV2();
    const seededAtlas = {
      schemaVersion: "2.0.0",
      workspaceName: "Atlas_M2",
      updatedAt: "2026-01-01T00:00:00.000Z",
      regions: [
        {
          id: "reg-1",
          systemId: "sistema-esqueletico",
          name: "Cabeça",
          folderSlug: "cabeca",
        },
      ],
      specimens: [
        {
          id: "spec-1",
          regionId: "reg-1",
          name: "Crânio",
          folderSlug: "cranio",
        },
      ],
      views: [
        {
          id: "view-1",
          specimenId: "spec-1",
          viewTypeId: "vista-anterior",
          relativePath: "sistema-esqueletico/cabeca/cranio/vista_1.png",
          imageFileName: "vista_1.png",
          mimeType: "image/png",
          width: 800,
          height: 600,
        },
        {
          id: "view-2",
          specimenId: "spec-1",
          viewTypeId: "vista-posterior",
          relativePath: "sistema-esqueletico/cabeca/cranio/vista_2.png",
          imageFileName: "vista_2.png",
          mimeType: "image/png",
          width: 800,
          height: 600,
        },
      ],
      pins: [
        {
          id: "pin-1",
          name: "Côndilo occipital",
          description: "",
          etymology: "",
          synonyms: [],
        },
      ],
      placements: [
        {
          id: "pl-1",
          pinId: "pin-1",
          viewId: "view-1",
          x: 50,
          y: 50,
        },
        {
          id: "pl-2",
          pinId: "pin-1",
          viewId: "view-2",
          x: 40,
          y: 40,
        },
      ],
    };
    setInitialManifest(JSON.stringify(seededAtlas));
    render(<App gateway={gateway} />);

    await user.click(
      screen.getByRole("button", { name: "Abrir / Criar Workspace" }),
    );
    await screen.findByTestId("toolbox-navigator");

    const pinButton = await screen.findByTestId("canvas-pin-pl-1");
    await user.click(pinButton);

    const deletePinBtn = await screen.findByRole("button", {
      name: /Excluir de todas as vistas/i,
    });
    await user.click(deletePinBtn);

    const confirmDialog = await screen.findByTestId("confirm-dialog");
    expect(confirmDialog).toHaveTextContent("Côndilo occipital");

    // Cancel keeps the pin intact
    await user.click(
      within(confirmDialog).getByRole("button", { name: "Cancelar" }),
    );
    expect(screen.queryByTestId("confirm-dialog")).not.toBeInTheDocument();
    expect(screen.getByTestId("canvas-pin-pl-1")).toBeInTheDocument();

    // Confirm actually deletes the pin globally
    await user.click(deletePinBtn);
    const secondDialog = await screen.findByTestId("confirm-dialog");
    await user.click(
      within(secondDialog).getByRole("button", { name: /Excluir/i }),
    );

    await waitFor(() =>
      expect(screen.queryByTestId("canvas-pin-pl-1")).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(savedManifests.length).toBeGreaterThan(0));
    const latestJson = savedManifests[savedManifests.length - 1];
    expect(latestJson).toBeDefined();
    if (!latestJson) return;
    const latest = JSON.parse(latestJson) as {
      pins: unknown[];
      placements: unknown[];
    };
    expect(latest.pins).toHaveLength(0);
    expect(latest.placements).toHaveLength(0);
  });
});
