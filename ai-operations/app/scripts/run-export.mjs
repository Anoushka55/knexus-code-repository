/**
 * Runs the compiled dataset exporter.
 *
 * The project is an ES module package, so the CommonJS output of
 * tsconfig.export.json needs its own package scope marker before Node will
 * load it. This keeps the export working with only the dependencies the
 * project already has.
 */
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const OUT = ".dataset-build";

writeFileSync(`${OUT}/package.json`, JSON.stringify({ type: "commonjs" }), "utf8");

const require = createRequire(import.meta.url);
require(`../${OUT}/scripts/export-dataset.js`);
