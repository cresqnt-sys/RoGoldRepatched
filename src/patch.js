import { copyFileSync, existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { patches } from "./patches.js";

export const BACKUP_SUFFIX = ".rogold-bak";

function resultFor(patch, status) {
  return { file: patch.file, status };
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
  const results = [];

  for (const patch of patches) {
    const filePath = join(dir, patch.file);
    if (!existsSync(filePath)) {
      results.push(resultFor(patch, "missing-file"));
      continue;
    }

    const source = readFileSync(filePath, "utf8");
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

    const backupPath = filePath + BACKUP_SUFFIX;
    if (!existsSync(backupPath)) copyFileSync(filePath, backupPath);
    writeFileSync(filePath, next, "utf8");
    results.push(resultFor(patch, "patched"));
  }

  return results;
}

export function restoreDirectory(dir, options = {}) {
  const dryRun = options.dryRun === true;
  const results = [];

  for (const patch of patches) {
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
