import { describe, expect, it, vi } from "vitest";
import { createBrowserWorkspaceGateway } from "../browser";
import { createTauriWorkspaceGateway, type TauriBridge } from "../tauri";

describe("workspace-gateway v2", () => {
  it("delegates staging, commit, recent history and zip export over Tauri IPC", async () => {
    const invoke = vi.fn(async (cmd: string) => {
      if (cmd === "open_or_init_workspace") {
        return {
          workspaceRoot: "/atlas",
          workspaceName: "atlas",
          manifestJson: null,
          staging: [],
        };
      }
      if (cmd === "commit_staging_to_view") {
        return {
          finalRelPath: "sistema-esqueletico/cabeca/cranio/foto.png",
          staging: [],
        };
      }
      if (cmd === "export_site_zip") {
        return {
          savedPath: "/exports/atlas-site.zip",
          fileCount: 3,
        };
      }
      if (cmd === "upsert_recent_workspace") {
        return [
          {
            workspaceRoot: "/atlas",
            workspaceName: "atlas",
            lastOpenedAt: "2026-12-14T15:00:00Z",
            lastViewId: "view-1",
            viewCount: 1,
            pinCount: 2,
          },
        ];
      }
      return [];
    }) as unknown as TauriBridge["invoke"];

    const bridge: TauriBridge = {
      invoke,
      open: vi.fn(async () => "/atlas") as unknown as TauriBridge["open"],
    };

    const gw = createTauriWorkspaceGateway(bridge);
    const opened = await gw.pickWorkspaceFolder();
    expect(opened?.workspaceName).toBe("atlas");

    const moved = await gw.commitStagingToView(
      "/atlas",
      "_pre-tratamento/foto.png",
      "sistema-esqueletico/cabeca/cranio/foto.png",
      "{}",
    );
    expect(moved.finalRelPath).toBe(
      "sistema-esqueletico/cabeca/cranio/foto.png",
    );

    const recent = await gw.recordRecentWorkspace({
      workspaceRoot: "/atlas",
      workspaceName: "atlas",
      lastOpenedAt: "2026-12-14T15:00:00Z",
      lastViewId: "view-1",
      viewCount: 1,
      pinCount: 2,
    });
    expect(recent[0]?.lastViewId).toBe("view-1");

    const exported = await gw.exportSiteBundleZip(
      "/atlas",
      "atlas-site.zip",
      "{}",
      "{}",
      ["sistema-esqueletico/cabeca/cranio/foto.png"],
    );
    expect(exported).toEqual({
      savedPath: "/exports/atlas-site.zip",
      fileCount: 3,
    });
  });

  it("simulates staging, recent history, and PKZIP export in browser memory", async () => {
    window.localStorage.clear();
    if (typeof URL.createObjectURL !== "function") {
      URL.createObjectURL = vi.fn(() => "blob:mock-url");
      URL.revokeObjectURL = vi.fn();
    }

    const gw = createBrowserWorkspaceGateway();
    const ws = await gw.openWorkspaceAtPath("browser://meu-atlas");
    expect(ws.workspaceName).toBe("meu-atlas");

    await gw.recordRecentWorkspace({
      workspaceRoot: ws.workspaceRoot,
      workspaceName: ws.workspaceName,
      lastOpenedAt: "2026-12-14T15:00:00Z",
      lastViewId: "view-1",
      viewCount: 1,
      pinCount: 0,
    });
    expect(await gw.loadRecentWorkspaces()).toHaveLength(1);
    expect(await gw.removeRecentWorkspace(ws.workspaceRoot)).toHaveLength(0);

    const file1 = new File([new Uint8Array([1, 2, 3])], "umero_10.png", {
      type: "image/png",
    });
    const file2 = new File([new Uint8Array([4, 5, 6])], "umero_2.jpg", {
      type: "image/jpeg",
    });

    const staging = await gw.ingestBrowserFiles(ws.workspaceRoot, [
      file1,
      file2,
    ]);
    expect(staging.map((e) => e.name)).toEqual(["umero_2.jpg", "umero_10.png"]);

    const promoted = await gw.commitStagingToView(
      ws.workspaceRoot,
      "_pre-tratamento/umero_2.jpg",
      "sistema-esqueletico/membro-superior/umero/umero_2.jpg",
      '{"schemaVersion":"2.0.0"}',
    );
    expect(promoted.staging.map((e) => e.name)).toEqual(["umero_10.png"]);

    // Browser File.arrayBuffer fallback if missing in older jsdom
    if (typeof file2.arrayBuffer !== "function") {
      Object.defineProperty(file2, "arrayBuffer", {
        value: async () => new Uint8Array([4, 5, 6]).buffer,
      });
    }

    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    const zipRes = await gw
      .exportSiteBundleZip(
        ws.workspaceRoot,
        "meu-atlas-site.zip",
        '{"schemaVersion":"2.0.0"}',
        '{"schemaVersion":"2.0.0"}',
        ["sistema-esqueletico/membro-superior/umero/umero_2.jpg"],
      )
      .finally(() => {
        anchorClickSpy.mockRestore();
      });
    expect(zipRes).toEqual({ savedPath: "meu-atlas-site.zip", fileCount: 3 });

    const loaded = await gw.loadImageByRelPath(
      ws.workspaceRoot,
      "sistema-esqueletico/membro-superior/umero/umero_2.jpg",
      "image/jpeg",
    );
    expect(typeof loaded.url).toBe("string");
    loaded.revoke();

    // Test nested folder ingestion + disambiguation + move + save + remove
    const nestedFile = new File([new Uint8Array([7, 8])], "umero_2.jpg", {
      type: "image/jpeg",
    });
    Object.defineProperty(nestedFile, "webkitRelativePath", {
      value: "lote/sub/umero_2.jpg",
    });
    const dupFile = new File([new Uint8Array([9, 10])], "umero_10.png", {
      type: "image/png",
    });
    await gw.ingestBrowserFiles(ws.workspaceRoot, [nestedFile, dupFile]);
    const tree = await gw.listStagingTree(ws.workspaceRoot);
    expect(tree.some((e) => e.kind === "directory" && e.name === "lote")).toBe(
      true,
    );

    const moved = await gw.moveHierarchyPath(
      ws.workspaceRoot,
      "sistema-esqueletico/membro-superior",
      "sistema-articular/membro-superior",
      '{"schemaVersion":"2.0.0"}',
    );
    expect(moved.finalRelPath).toBe("sistema-articular/membro-superior");

    await gw.saveManifest(
      ws.workspaceRoot,
      '{"schemaVersion":"2.0.0","ok":true}',
    );
    const reopened = await gw.openWorkspaceAtPath(ws.workspaceRoot);
    expect(reopened.manifestJson).toContain('"ok":true');

    await gw.removeWorkspacePath(
      ws.workspaceRoot,
      "sistema-articular/membro-superior",
      '{"schemaVersion":"2.0.0","cleaned":true}',
    );
    await expect(
      gw.loadImageByRelPath(
        ws.workspaceRoot,
        "sistema-articular/membro-superior/umero/umero_2.jpg",
        "image/jpeg",
      ),
    ).rejects.toThrow();
  });
});
