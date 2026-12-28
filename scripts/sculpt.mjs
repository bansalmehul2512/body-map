// Makes public/body.json, the 3D figure. Only needed after changing scripts/body.mjs.
import { writeFileSync } from 'node:fs';
import { MUSCLES, sculpt } from './body.mjs';

const { mesh, points, triangles } = sculpt();
const text = JSON.stringify({ muscles: MUSCLES, ...mesh });
writeFileSync(new URL('../public/body.json', import.meta.url), text);
console.log(`${points} points, ${triangles} triangles, ${Math.round(text.length / 1024)} KB`);
