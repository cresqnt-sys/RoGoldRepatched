import { copyFileSync, existsSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { patches } from "./patches.js";
import { readEntryText, readZip, writeEntryText, writeZip } from "./zip.js";

export const BACKUP_SUFFIX = ".rogold-bak";

function resultFor(patch, status) {
  return { file: patch.file, status };
}

function escapeRegExp(text) {
  return text.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
}

function matchesWildcard(pattern, name) {
  return new RegExp(`^${pattern.split("*").map(escapeRegExp).join(".*")}$`).test(name);
}

function patternsFor(patch) {
  return Array.isArray(patch.file) ? patch.file : [patch.file];
}

function listMatching(target, pattern) {
  const slash = pattern.lastIndexOf("/");
  const folder = slash >= 0 ? pattern.slice(0, slash) : "";
  const filePattern = slash >= 0 ? pattern.slice(slash + 1) : pattern;
  return target
    .list(folder)
    .filter((name) => matchesWildcard(filePattern, name))
    .map((name) => (folder ? `${folder}/${name}` : name));
}

function isDirectory(target) {
  if (!target) return false;
  try {
    return statSync(target).isDirectory();
  } catch {
    return false;
  }
}

function isFile(target) {
  if (!target) return false;
  try {
    return statSync(target).isFile();
  } catch {
    return false;
  }
}

function profileDirForExtensionPath(extensionPath) {
  const parent = dirname(extensionPath);
  if (basename(parent).toLowerCase() !== "extensions") return null;
  const profileDir = dirname(parent);
  const markers = ["prefs.js", "extensions.json", "user.js"];
  return markers.some((name) => existsSync(join(profileDir, name))) ? profileDir : null;
}

function ensureSignaturePref(profileDir) {
  const userJsPath = join(profileDir, "user.js");
  const existing = existsSync(userJsPath) ? readFileSync(userJsPath, "utf8") : "";
  if (/xpinstall\.signatures\.required/.test(existing)) return;
  const line = 'user_pref("xpinstall.signatures.required", false);\n';
  const prefix = existing && !existing.endsWith("\n") ? `${existing}\n` : existing;
  writeFileSync(userJsPath, prefix + line, "utf8");
}

function directoryTarget(root) {
  const profileDir = profileDirForExtensionPath(root);
  return {
    isXpi: false,
    list(folder) {
      const dir = join(root, folder);
      if (!isDirectory(dir)) return [];
      try {
        return readdirSync(dir, { withFileTypes: true })
          .filter((entry) => entry.isFile())
          .map((entry) => entry.name);
      } catch {
        return [];
      }
    },
    has(file) {
      return existsSync(join(root, file));
    },
    read(file) {
      return readFileSync(join(root, file), "utf8");
    },
    write(file, content) {
      const filePath = join(root, file);
      const backupPath = filePath + BACKUP_SUFFIX;
      if (!existsSync(backupPath)) copyFileSync(filePath, backupPath);
      writeFileSync(filePath, content, "utf8");
    },
    enableUnsigned() {
      if (profileDir) ensureSignaturePref(profileDir);
    },
    flush() {},
  };
}

function xpiTarget(filePath) {
  const entries = readZip(filePath);
  const byName = new Map(entries.map((entry) => [entry.name, entry]));
  const profileDir = profileDirForExtensionPath(filePath);
  let dirty = false;

  return {
    isXpi: true,
    list(folder) {
      const prefix = folder ? `${folder}/` : "";
      const names = [];
      for (const name of byName.keys()) {
        if (!name.startsWith(prefix)) continue;
        const rest = name.slice(prefix.length);
        if (!rest || rest.includes("/")) continue;
        names.push(rest);
      }
      return names;
    },
    has(file) {
      return byName.has(file);
    },
    read(file) {
      return readEntryText(byName.get(file));
    },
    write(file, content) {
      writeEntryText(byName.get(file), content);
      dirty = true;
    },
    flush() {
      if (!dirty) return;
      const backupPath = filePath + BACKUP_SUFFIX;
      if (!existsSync(backupPath)) copyFileSync(filePath, backupPath);
      const kept = entries.filter((entry) => !entry.name.startsWith("META-INF/"));
      writeZip(filePath, kept);
      dirty = false;
    },
    enableUnsigned() {
      if (profileDir) ensureSignaturePref(profileDir);
    },
  };
}

function resolvePatch(target, entry, suffix = "") {
  const patterns = patternsFor(entry);
  for (const pattern of patterns) {
    const files = listMatching(target, pattern + suffix);
    for (const matched of files) {
      const source = target.read(matched);
      const file = suffix && matched.endsWith(suffix) ? matched.slice(0, -suffix.length) : matched;
      if (entry.chunkMarker) {
        if (!source.includes(entry.chunkMarker)) continue;
        return { ...entry, file, source };
      }
      if (pattern.includes("*") || patterns.length > 1) {
        if (isApplied(entry, source)) return { ...entry, file, source };
        entry.find.lastIndex = 0;
        if (entry.find.test(source)) return { ...entry, file, source };
      } else {
        return { ...entry, file, source };
      }
    }
  }
  return null;
}

function unresolvedStatus(target, entry) {
  if (entry.optional) return "skipped";
  const patterns = patternsFor(entry);
  if (patterns.length === 1 && !patterns[0].includes("*") && !target.has(patterns[0])) return "missing-file";
  return "pattern-not-found";
}

function isApplied(patch, source) {
  if (patch.applied instanceof RegExp) return patch.applied.test(source);
  return patch.applied(source);
}

function apply(source, patch) {
  return source.replace(patch.find, patch.replace);
}

export function patchDirectory(dir, options = {}) {
  const dryRun = options.dryRun === true;
  const target = isFile(dir) ? xpiTarget(dir) : directoryTarget(dir);
  const results = [];

  for (const entry of patches) {
    const patch = resolvePatch(target, entry);
    if (!patch) {
      results.push(resultFor(entry, unresolvedStatus(target, entry)));
      continue;
    }

    const source = patch.source;
    if (isApplied(patch, source)) {
      results.push(resultFor(patch, "already-patched"));
      continue;
    }

    patch.find.lastIndex = 0;
    if (!patch.find.test(source)) {
      results.push(resultFor(patch, "pattern-not-found"));
      continue;
    }

    const next = apply(source, patch);
    if (!isApplied(patch, next)) {
      results.push(resultFor(patch, "verify-failed"));
      continue;
    }

    if (dryRun) {
      results.push(resultFor(patch, "would-patch"));
      continue;
    }

    target.write(patch.file, next);
    results.push(resultFor(patch, "patched"));
  }

  if (!dryRun && target.isXpi) target.flush();
  if (!dryRun && results.some((result) => result.status === "patched" || result.status === "already-patched")) {
    target.enableUnsigned();
  }
  return results;
}

export function restoreDirectory(dir, options = {}) {
  const dryRun = options.dryRun === true;

  if (isFile(dir)) {
    const backupPath = dir + BACKUP_SUFFIX;
    if (!existsSync(backupPath)) return [{ file: basename(dir), status: "no-backup" }];
    if (!dryRun) {
      copyFileSync(backupPath, dir);
      unlinkSync(backupPath);
    }
    return [{ file: basename(dir), status: dryRun ? "would-restore" : "restored" }];
  }

  const target = directoryTarget(dir);
  const results = [];
  for (const entry of patches) {
    const patch = resolvePatch(target, entry, BACKUP_SUFFIX);
    if (!patch) {
      results.push(resultFor(entry, "no-backup"));
      continue;
    }
    const filePath = join(dir, patch.file);
    const backupPath = filePath + BACKUP_SUFFIX;
    if (!existsSync(backupPath)) {
      results.push(resultFor(patch, "no-backup"));
      continue;
    }

    if (!dryRun) {
      copyFileSync(backupPath, filePath);
      unlinkSync(backupPath);
    }
    results.push(resultFor(patch, dryRun ? "would-restore" : "restored"));
  }

  return results;
}
