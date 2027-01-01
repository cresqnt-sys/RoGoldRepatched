#!/usr/bin/env node
import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { detectExtensionFolders } from "./detect.js";
import { BACKUP_SUFFIX, patchDirectory, restoreDirectory } from "./patch.js";

const useColor = Boolean(process.stdout.isTTY) && !("NO_COLOR" in process.env) && process.env.TERM !== "dumb";
const commandName = "RoGoldRepatched";

const colors = {
  bold: "1",
  dim: "2",
  green: "32",
  red: "31",
  cyan: "36",
};

function style(text, ...codes) {
  if (!useColor || codes.length === 0) return text;
  return `\x1b[${codes.join(";")}m${text}\x1b[0m`;
}

function parseArgs(argv) {
  const options = {
    help: false,
    detect: false,
    yes: false,
    dryRun: false,
    restore: false,
    target: null,
  };

  let positionalOnly = false;
  for (const arg of argv) {
    if (!positionalOnly && arg === "--") {
      positionalOnly = true;
      continue;
    }
    if (!positionalOnly && arg.startsWith("-")) {
      if (arg === "-h" || arg === "--help") {
        options.help = true;
      } else if (arg === "-d" || arg === "--detect") {
        options.detect = true;
      } else if (arg === "-y" || arg === "--yes") {
        options.yes = true;
      } else if (arg === "--dry-run") {
        options.dryRun = true;
      } else if (arg === "--restore") {
        options.restore = true;
      } else {
        throw new Error(`Unknown option: ${arg}`);
      }
      continue;
    }
    if (options.target !== null) {
      throw new Error(`Unexpected argument: ${arg}`);
    }
    options.target = arg;
  }

  return options;
}

function printHelp() {
  console.log(`${commandName} [path] [options]

  -d, --detect    List detected folders
  -y, --yes       Use first detected folder
      --dry-run   Check without writing
      --restore   Restore ${BACKUP_SUFFIX} backups
  -h, --help      Show help`);
}

function stripQuotes(value) {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function validateTarget(raw) {
  const cleaned = stripQuotes(raw);
  if (!cleaned) {
    return { ok: false, error: "No path given." };
  }
  const target = resolve(cleaned);
  let stats = null;
  try {
    stats = statSync(target);
  } catch {
    stats = null;
  }
  if (stats?.isFile() && target.toLowerCase().endsWith(".xpi")) {
    return { ok: true, target };
  }
  if (!stats?.isDirectory()) {
    return { ok: false, error: `Not a directory: ${target}` };
  }
  if (!existsSync(resolve(target, "manifest.json"))) {
    return { ok: false, error: `No manifest.json in ${target}` };
  }
  return { ok: true, target };
}

function formatCandidate(candidate) {
  const parts = [];
  if (candidate.browser) {
    const details = [];
    if (candidate.profile) details.push(candidate.profile);
    if (candidate.isDefaultBrowser) details.push("default browser");
    parts.push(details.length > 0 ? `${candidate.browser} (${details.join(", ")})` : candidate.browser);
  } else {
    parts.push("Local folder");
  }
  const kindLabel = candidate.kind === "local" ? "unpacked" : candidate.kind;
  const versionLabel = candidate.version ? `${kindLabel} v${candidate.version}` : kindLabel;
  return `${parts.join(" ")} - ${versionLabel}`;
}

function printDetection(defaultBrowser, candidates) {
  const browserLabel = defaultBrowser ? defaultBrowser.name : "none";
  console.log(`${style("Browser:", colors.bold)} ${browserLabel}`);

  if (candidates.length === 0) {
    console.log("No RoGold folders found.");
    return;
  }

  console.log(style("\nFound:", colors.bold));
  candidates.forEach((candidate, index) => {
    const prefix = style(`${index + 1}.`, colors.cyan, colors.bold);
    console.log(`  ${prefix} ${formatCandidate(candidate)}`);
    console.log(`     ${style(candidate.path, colors.dim)}`);
  });
}

function countStatus(results, statuses) {
  return results.filter((result) => statuses.includes(result.status)).length;
}

function runPatch(rawPath, options) {
  const check = validateTarget(rawPath);
  if (!check.ok) {
    console.error(check.error);
    process.exitCode = 1;
    return;
  }

  const dryRun = options.dryRun === true;
  console.log(`\n${style(dryRun ? "Checking:" : "Patching:", colors.bold)} ${check.target}`);
  const results = patchDirectory(check.target, { dryRun });

  const changed = countStatus(results, ["patched", "would-patch"]);
  const failed = countStatus(results, ["missing-file", "pattern-not-found", "verify-failed"]);

  if (failed > 0) {
    console.error(style(`Failed (${failed}/${results.length}).`, colors.red));
    process.exitCode = 1;
  } else if (dryRun) {
    console.log(style(changed === 0 ? "Already patched." : "Would patch.", colors.cyan));
  } else if (changed === 0) {
    console.log(style("Already patched.", colors.cyan));
  } else {
    console.log(style("Patched.", colors.green));
    console.log(style(`Backups: *${BACKUP_SUFFIX} (--restore to undo)`, colors.dim));
  }
}

function runRestore(rawPath, options) {
  const check = validateTarget(rawPath);
  if (!check.ok) {
    console.error(check.error);
    process.exitCode = 1;
    return;
  }

  const dryRun = options.dryRun === true;
  console.log(`\n${style(dryRun ? "Checking:" : "Restoring:", colors.bold)} ${check.target}`);
  const results = restoreDirectory(check.target, { dryRun });

  const changed = countStatus(results, ["restored", "would-restore"]);
  if (dryRun) {
    console.log(style(changed === 0 ? "Nothing to restore." : "Would restore.", colors.cyan));
  } else if (changed === 0) {
    console.log(style("Nothing to restore.", colors.cyan));
  } else {
    console.log(style("Restored.", colors.green));
  }
}

function runTarget(target, options) {
  if (options.restore) runRestore(target, options);
  else runPatch(target, options);
}

async function ask(rl, prompt) {
  try {
    return await rl.question(prompt);
  } catch {
    return null;
  }
}

async function promptForPath(rl, prompt) {
  while (true) {
    const answer = await ask(rl, prompt);
    if (answer === null) return null;
    const trimmed = answer.trim();
    if (!trimmed || trimmed.toLowerCase() === "q" || trimmed.toLowerCase() === "quit") {
      return null;
    }
    const check = validateTarget(trimmed);
    if (check.ok) return check.target;
    console.error(style(check.error, colors.red));
  }
}

async function runAuto(options) {
  console.log(style(commandName, colors.bold));
  console.log("");
  const { defaultBrowser, candidates } = detectExtensionFolders();
  printDetection(defaultBrowser, candidates);

  if (options.detect) {
    if (candidates.length === 0) process.exitCode = 1;
    return;
  }

  if (options.yes) {
    if (candidates.length === 0) {
      console.error(`\nPass a path: ${commandName} <path>`);
      process.exitCode = 1;
      return;
    }
    runTarget(candidates[0].path, options);
    return;
  }

  if (!process.stdin.isTTY) {
    if (candidates.length === 1) {
      runTarget(candidates[0].path, options);
      return;
    }
    if (candidates.length > 1) {
      console.error("\nMultiple folders found. Pass a path or --yes.");
    } else {
      console.error(`\nPass a path: ${commandName} <path>`);
    }
    process.exitCode = 1;
    return;
  }

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const action = options.restore ? "Restore" : "Patch";
  try {
    console.log("");
    if (candidates.length === 0) {
      const target = await promptForPath(rl, "Path (Enter to quit): ");
      if (target) runTarget(target, options);
      return;
    }

    if (candidates.length === 1) {
      const answer = await ask(rl, `${action}? [Y/n]: `);
      if (answer === null) return;
      const choice = answer.trim().toLowerCase();
      if (choice === "" || choice === "y" || choice === "yes") {
        runTarget(candidates[0].path, options);
        return;
      }
      if (choice === "n" || choice === "no") {
        const custom = await promptForPath(rl, "Other path (Enter to quit): ");
        if (custom) runTarget(custom, options);
        return;
      }
      const check = validateTarget(answer);
      if (check.ok) {
        runTarget(check.target, options);
      } else {
        console.error(style(check.error, colors.red));
        process.exitCode = 1;
      }
      return;
    }

    while (true) {
      const answer = await ask(rl, `Select [1-${candidates.length}] (default 1, path, or q): `);
      if (answer === null) return;
      const trimmed = answer.trim();
      if (trimmed === "") {
        runTarget(candidates[0].path, options);
        return;
      }
      if (trimmed.toLowerCase() === "q" || trimmed.toLowerCase() === "quit") {
        return;
      }
      if (/^\d+$/.test(trimmed)) {
        const index = Number(trimmed) - 1;
        if (index >= 0 && index < candidates.length) {
          runTarget(candidates[index].path, options);
          return;
        }
        console.error(style(`Pick 1-${candidates.length}.`, colors.red));
        continue;
      }
      const check = validateTarget(trimmed);
      if (check.ok) {
        runTarget(check.target, options);
        return;
      }
      console.error(style(check.error, colors.red));
    }
  } finally {
    rl.close();
  }
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
    return;
  }

  if (options.help) {
    printHelp();
    return;
  }
  if (options.target !== null) {
    console.log(style(commandName, colors.bold));
    runTarget(options.target, options);
    return;
  }

  await runAuto(options);
}

main();
