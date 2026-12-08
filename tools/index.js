// Lets `node --test tools/` run every tools/*.test.mjs: Node 22 reads a folder given to --test as
// a module (this file), not as a folder of test files.
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

for (const f of fs.readdirSync(__dirname).filter((n) => n.endsWith('.test.mjs')).sort()) import(pathToFileURL(path.join(__dirname, f)).href);
