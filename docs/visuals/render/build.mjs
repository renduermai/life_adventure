
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve,join } from 'node:path';
import { plates } from '../sources/plates.mjs';
import { figure } from '../components/kit.mjs';

const css = await readFile(new URL('../styles/kit.css', import.meta.url), 'utf8');
const destination = resolve(process.argv[2]);
const requested = process.argv[3];
const items = requested ? [[requested, plates[requested]]] : Object.entries(plates);
if (items.some(([, plate]) => !plate)) throw new Error('Unknown plate: ' + requested);

await mkdir(destination, { recursive: true });
for (const [slug,[title,content]] of items) {
  await writeFile(join(destination, slug + '.html'), figure(title, content, css));
}
