import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { towers, heroes } from '../dist/game-data.mjs';
import { mapById, modes, notes } from '../dist/planner.mjs';

const client = new URL('../dist/',import.meta.url);
const types = {html:'text/html',css:'text/css',mjs:'text/javascript'};
const assets = {};
for (const name of (await readdir(client)).sort()) {
  const type = types[name.split('.').at(-1)];
  if (type) assets['/'+name] = [type+'; charset=utf-8',await readFile(new URL(name,client),'utf8')];
}
const game = {
  units:[...towers,...heroes.map(hero => ({...hero,category:'Hero'}))],
  maps:mapById, modes, notes
};
const root = resolve(process.argv[2] || '.');
const output = resolve(root,'dist/server');
await mkdir(output,{recursive:true});
await mkdir(resolve(root,'.openai'),{recursive:true});
const worker = await readFile(new URL('../worker/index.mjs',import.meta.url),'utf8');
const manifest = await readFile(new URL('../.openai/hosting.json',import.meta.url),'utf8');
await writeFile(resolve(output,'index.js'),
  'const ASSETS = '+JSON.stringify(assets)+';\nconst GAME = '+JSON.stringify(game)+';\n'+worker);
if (root !== resolve(new URL('..',import.meta.url).pathname)) {
  await writeFile(resolve(root,'.openai/hosting.json'),manifest);
}
