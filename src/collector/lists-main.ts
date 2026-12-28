import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { updateReadme, writeLists } from './lists.ts';
import { writePublicFiles } from './publish.ts';
import { readDataset } from './store.ts';

const { values } = parseArgs({ options: { out: { type: 'string', default: 'data' }, readme: { type: 'boolean', default: false } } });
const data = readDataset(values.out);
if (!data) throw new Error(`No data in ${values.out}. Run npm run data:pull or npm run collect first.`);
writePublicFiles(values.out, data.tools, new Date(data.generatedAt));
writeLists(values.out, data.tools, new Date(data.generatedAt));
if (values.readme) writeFileSync('README.md', updateReadme(readFileSync('README.md', 'utf8'), data.tools, data.generatedAt));
console.log(`Lists written for ${data.tools.length} tools${values.readme ? ', README updated' : ''}`);
