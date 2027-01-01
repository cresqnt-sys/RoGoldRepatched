import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readEntryText, readZip, writeEntryText, writeZip } from "../src/zip.js";

function entry(name, text) {
  return {
    name,
    flags: 0,
    method: 8,
    time: 0,
    date: 0,
    crc: 0,
    compressedData: Buffer.alloc(0),
    size: 0,
    externalAttributes: 0,
    buffer: Buffer.from(text, "utf8"),
    modified: true,
  };
}

test("reads and rewrites zip entries", () => {
  const dir = mkdtempSync(join(tmpdir(), "rogold-zip-"));
  try {
    const file = join(dir, "test.xpi");
    writeZip(file, [entry("manifest.json", "{}"), entry("src/main.js", "let value = 1;")]);

    const entries = readZip(file);
    assert.equal(entries.length, 2);
    const source = entries.find((item) => item.name === "src/main.js");
    assert.equal(readEntryText(source), "let value = 1;");
    writeEntryText(source, "let value = 2;");
    writeZip(file, entries);

    const reloaded = readZip(file);
    assert.equal(readEntryText(reloaded.find((item) => item.name === "src/main.js")), "let value = 2;");
    assert.equal(readEntryText(reloaded.find((item) => item.name === "manifest.json")), "{}");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
