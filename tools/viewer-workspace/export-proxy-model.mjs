import ts from 'typescript';
import {readFileSync,writeFileSync} from 'node:fs';
const source=readFileSync('src/app/factory/model/viewer-workspace.ts','utf8');
writeFileSync('tools/viewer-workspace/proxy/viewer-workspace-model.cjs',ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText);
