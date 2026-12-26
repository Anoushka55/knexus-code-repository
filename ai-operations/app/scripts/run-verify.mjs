/**
 * Runs the compiled CMDB verification script.
 *
 * Mirrors run-export.mjs: the project is an ES module package, so the
 * CommonJS output of tsconfig.export.json needs its own package scope
 * marker before Node will load it.
 */
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const OUT = ".dataset-build";

writeFileSync(`${OUT}/package.json`, JSON.stringify({ type: "commonjs" }), "utf8");

const require = createRequire(import.meta.url);
require(`../${OUT}/scripts/verify-model.js`);
