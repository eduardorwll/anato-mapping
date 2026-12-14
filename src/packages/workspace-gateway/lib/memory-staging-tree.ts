import {
  getImageExtension,
  getMimeTypeForFile,
} from "../../annotation-schema/formats";
import {
  STAGING_DIR_NAME,
  type StagingEntry,
} from "../../annotation-schema/index";

export function disambiguateRelPath(
  files: Map<string, File>,
  desiredRelPath: string,
): string {
  if (!files.has(desiredRelPath)) return desiredRelPath;
  const slash = desiredRelPath.lastIndexOf("/");
  const dir = slash >= 0 ? desiredRelPath.slice(0, slash + 1) : "";
  const base = slash >= 0 ? desiredRelPath.slice(slash + 1) : desiredRelPath;
  const dot = base.lastIndexOf(".");
  const stem = dot > 0 ? base.slice(0, dot) : base;
  const ext = dot > 0 ? base.slice(dot) : "";
  let idx = 2;
  while (files.has(`${dir}${stem}-${idx}${ext}`)) {
    idx += 1;
  }
  return `${dir}${stem}-${idx}${ext}`;
}

function sortStagingRecursive(list: StagingEntry[]): StagingEntry[] {
  return list
    .map((item) =>
      item.kind === "directory"
        ? { ...item, children: sortStagingRecursive(item.children) }
        : item,
    )
    .sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === "directory" ? -1 : 1;
      return a.name.localeCompare(b.name, undefined, {
        numeric: true,
        sensitivity: "base",
      });
    });
}

export function buildStagingTreeFromMap(
  files: Map<string, File>,
): StagingEntry[] {
  const prefix = `${STAGING_DIR_NAME}/`;
  const rootDirs = new Map<string, StagingEntry>();
  const rootItems: StagingEntry[] = [];

  const sortedPaths = Array.from(files.keys())
    .filter((p) => p.startsWith(prefix))
    .sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }),
    );

  const ensureDirNode = (dirRel: string, name: string): StagingEntry => {
    const existing = rootDirs.get(dirRel);
    if (existing) return existing;
    const node: StagingEntry = {
      id: dirRel,
      name,
      relativePath: dirRel,
      kind: "directory",
      mimeType: null,
      extension: null,
      children: [],
    };
    rootDirs.set(dirRel, node);
    const parentRel = dirRel.includes("/")
      ? dirRel.slice(0, dirRel.lastIndexOf("/"))
      : "";
    if (parentRel && parentRel !== STAGING_DIR_NAME) {
      const parentName = parentRel.split("/").pop() ?? parentRel;
      ensureDirNode(parentRel, parentName).children.push(node);
    } else {
      rootItems.push(node);
    }
    return node;
  };

  for (const relPath of sortedPaths) {
    const parts = relPath.slice(prefix.length).split("/").filter(Boolean);
    const fileName = parts[parts.length - 1];
    const file = files.get(relPath);
    if (!fileName || !file) continue;

    const entry: StagingEntry = {
      id: relPath,
      name: fileName,
      relativePath: relPath,
      kind: "file",
      mimeType: file.type || getMimeTypeForFile(fileName),
      extension: getImageExtension(fileName),
      children: [],
    };

    if (parts.length === 1) {
      rootItems.push(entry);
    } else {
      const dirRel = `${STAGING_DIR_NAME}/${parts.slice(0, -1).join("/")}`;
      const dirName = parts[parts.length - 2] ?? dirRel;
      ensureDirNode(dirRel, dirName).children.push(entry);
    }
  }

  return sortStagingRecursive(rootItems);
}
