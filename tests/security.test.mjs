import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { ZipArchive } from "archiver";
import { verifyPatchedDependencies, reviewAudit } from "../scripts/audit-security.mjs";

const require = createRequire(import.meta.url);

test(
  "Nitro glob and archive helpers still match and archive files with the security overrides",
  { timeout: 5000 },
  async () => {
    const directory = mkdtempSync(join(tmpdir(), "storefront-archive-"));
    const archive = new ZipArchive();
    try {
      mkdirSync(join(directory, "nested"));
      for (const path of ["first.txt", "nested/second.txt", "nested/skip.txt", "other.json"]) {
        writeFileSync(join(directory, path), "fixture");
      }
      const expected = ["first.txt", "nested/second.txt"];
      const matches = require("glob").globSync("**/*.txt", {
        cwd: directory,
        nodir: true,
        ignore: ["**/skip.txt"],
      });
      assert.deepEqual(matches.map((path) => path.replace(/\\/g, "/")).sort(), expected);
      const entries = [];
      archive.on("entry", (entry) => entries.push(entry.name));
      const ended = once(archive, "end");
      archive.resume();
      archive.glob("**/*.txt", { cwd: directory, ignore: ["**/skip.txt"] });
      await Promise.all([archive.finalize(), ended]);
      assert.deepEqual(entries.sort(), expected);
    } finally {
      archive.abort();
      rmSync(directory, { recursive: true, force: true });
    }
  },
);

test("node-pre-gyp can still create and extract a gzipped tarball with the tar override", async () => {
  const tar = createRequire(require.resolve("@mapbox/node-pre-gyp"))("tar");
  const directory = mkdtempSync(join(tmpdir(), "storefront-tar-"));
  try {
    const file = join(directory, "fixture.tar.gz");
    const cwd = join(directory, "output");
    mkdirSync(cwd);
    mkdirSync(join(directory, "package"));
    writeFileSync(join(directory, "package", "fixture.txt"), "fixture");
    await tar.create({ cwd: directory, file, gzip: true }, ["package"]);
    await tar.extract({ cwd, file, strip: 1 });
    assert.equal(readFileSync(join(cwd, "fixture.txt"), "utf8"), "fixture");
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("all lockfile copies contain the reviewed patches", () => {
  assert.doesNotThrow(() => verifyPatchedDependencies());
});
test("patch verification accepts LF and CRLF but rejects changed or missing source in every copy", () => {
  const directory = mkdtempSync(join(tmpdir(), "storefront-patch-"));
  const root = pathToFileURL(directory + sep);
  const source = "const depth = 128;\nthrow new SyntaxError();\n";
  const locations = ["node_modules/example", "node_modules/parent/node_modules/example"];
  const write = (path, content) => writeFileSync(new URL(path, root), content);
  try {
    mkdirSync(new URL("scripts/", root));
    write(
      "scripts/security-patches.json",
      JSON.stringify({
        example: {
          version: "1.0.0",
          files: { "index.js": createHash("sha256").update(source).digest("hex") },
        },
      }),
    );
    write(
      "package-lock.json",
      JSON.stringify({
        packages: Object.fromEntries(locations.map((path) => [path, { version: "1.0.0" }])),
      }),
    );
    for (const path of locations) {
      mkdirSync(new URL(`${path}/`, root), { recursive: true });
      write(`${path}/package.json`, JSON.stringify({ version: "1.0.0" }));
    }
    for (const content of [source, source.replace(/\n/g, "\r\n")]) {
      for (const path of locations) write(`${path}/index.js`, content);
      assert.doesNotThrow(() => verifyPatchedDependencies(root));
    }
    write(`${locations[1]}/index.js`, source.replace("128", "999"));
    assert.throws(() => verifyPatchedDependencies(root), /Missing or changed security patch/);
    rmSync(new URL(`${locations[1]}/index.js`, root));
    assert.throws(() => verifyPatchedDependencies(root), /ENOENT/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
test("audit review rejects unrelated or incomplete vulnerability reports", () => {
  const patches = verifyPatchedDependencies();
  assert.throws(() => reviewAudit({}, patches), /complete report/);
  assert.throws(
    () =>
      reviewAudit(
        { metadata: { vulnerabilities: {} }, vulnerabilities: { example: { via: ["missing"] } } },
        patches,
      ),
    /Unresolved/,
  );
  assert.throws(
    () =>
      reviewAudit(
        {
          metadata: { vulnerabilities: {} },
          vulnerabilities: {
            example: {
              via: [{ name: "example", url: "https://github.com/advisories/GHSA-new-unknown" }],
            },
          },
        },
        patches,
      ),
    /Unmitigated/,
  );
});
