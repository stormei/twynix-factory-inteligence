import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as prettier from 'prettier';
import { changedFiles, parseBase } from './git-files.mjs';

export async function checkFormatting(files, cwd = process.cwd()) {
  const failures = [];
  let checked = 0;
  for (const file of files) {
    const path = resolve(cwd, file);
    const info = await prettier.getFileInfo(path, { ignorePath: resolve(cwd, '.prettierignore') });
    if (info.ignored || !info.inferredParser) continue;
    let source;
    try {
      source = await readFile(path, 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') continue; // A subsequent local deletion has no content to format.
      throw error;
    }
    const config = (await prettier.resolveConfig(path)) ?? {};
    checked++;
    if (!(await prettier.check(source, { ...config, filepath: path }))) failures.push(file);
  }
  return { checked, failures };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const result = await checkFormatting(changedFiles({ base: parseBase(process.argv.slice(2)) }));
    console.log(`Formatting: ${result.checked} changed files checked.`);
    for (const file of result.failures) console.error(`Formatting required: ${file}`);
    if (result.failures.length) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
