// Decimación con atributos UV del patrón Tripo (meshoptimizer JS).
// Uso: node patron-tripo-simplify.mjs <pos.f32> <uv.f32> <idx.u32> <salida.u32> <triangulos> <pesoUV>
// El paquete meshoptimizer se busca en CSN_MESHOPT_JS o en la ruta de trabajo.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [posFile, uvFile, idxFile, outFile, trisArg, weightArg] = process.argv.slice(2);
const pkg = process.env.CSN_MESHOPT_JS
  || path.join(process.env.HOME, 'workspace/csn-tripo-work/package/meshopt_simplifier.js');
const { MeshoptSimplifier } = await import(pathToFileURL(pkg).href);
await MeshoptSimplifier.ready;

function readTyped(file, Type) {
  const buf = fs.readFileSync(file);
  return new Type(buf.buffer, buf.byteOffset, buf.byteLength / Type.BYTES_PER_ELEMENT);
}
const positions = readTyped(posFile, Float32Array);
const uvs = readTyped(uvFile, Float32Array);
const indices = readTyped(idxFile, Uint32Array);
const target = Number(trisArg) * 3;
const weight = Number(weightArg || 2);
const [simplified, error] = MeshoptSimplifier.simplifyWithAttributes(
  indices, positions, 3, uvs, 2, [weight, weight], null, target, 1.0,
  ['RegularizeLight']);
fs.writeFileSync(outFile, Buffer.from(simplified.buffer, simplified.byteOffset, simplified.byteLength));
console.log(JSON.stringify({ tris: simplified.length / 3, error }));
