import { cp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { modelAssets, prepareModel } from './prepare-model.mjs';

await Promise.all([prepareModel(), mkdir('dist', { recursive: true })]);
const vendor = {
  'pdf.min.mjs': 'node_modules/pdfjs-dist/legacy/build/pdf.min.mjs',
  'pdf.worker.min.mjs': 'node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs',
  'ort-wasm-simd-threaded.mjs': 'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs',
  'ort-wasm-simd-threaded.wasm': 'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm',
  'tesseract.min.js': 'node_modules/tesseract.js/dist/tesseract.min.js',
  'worker.min.js': 'node_modules/tesseract.js/dist/worker.min.js',
  'tesseract-core-lstm.wasm.js': 'node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js',
};
await rm('dist/vendor', { recursive: true, force: true });
await mkdir('dist/vendor', { recursive: true });
const artwork = (await readdir('assets', { withFileTypes: true }))
  .filter(entry => entry.isFile())
  .map(entry => entry.name);
const shell = ['index.html', 'design.css', 'manifest.webmanifest', 'app.js', 'sw.js', 'config.js', 'media.js'];
await Promise.all([
  ...shell.map(file => cp('src/' + file, 'dist/' + file)),
  ...artwork.map(file => cp('assets/' + file, 'dist/' + file)),
  cp('src/workers/whisper-worker.js', 'dist/whisper-worker.js'),
  ...Object.entries(vendor).map(([name, file]) => cp(file, 'dist/vendor/' + name)),
  cp('assets/ocr', 'dist/ocr', { recursive: true }),
  cp('models', 'dist/models', { recursive: true }),
  build({
    entryPoints: ['node_modules/@huggingface/transformers/dist/transformers.web.min.js'],
    bundle: true, minify: true, format: 'esm', target: 'safari16.4',
    alias: { 'onnxruntime-web': 'onnxruntime-web/wasm' },
    conditions: ['onnxruntime-web-use-extern-wasm'],
    outfile: 'dist/vendor/transformers.js'
  }),
  build({
    entryPoints: ['src/workers/codec-worker.js'], bundle: true, minify: true,
    format: 'esm', target: 'safari16.4', outfile: 'dist/vendor/codec-worker.js'
  }),
  build({
    entryPoints: ['src/workers/document-worker.js'], bundle: true, minify: true,
    format: 'esm', target: 'safari16.4', outfile: 'dist/vendor/document-worker.js'
  }),
  build({ entryPoints: ['src/intelligence.js'], bundle: true, minify: true, target: 'safari16.4', outfile: 'dist/intelligence.js' }),
  build({ entryPoints: ['src/cloud.js'], bundle: true, minify: true, target: 'safari16.4', outfile: 'dist/cloud.js' }),
]);
await writeFile('dist/media-assets.json', JSON.stringify([
  ...modelAssets, 'vendor/transformers.js', 'vendor/codec-worker.js', 'vendor/document-worker.js', ...Object.keys(vendor).map(name => 'vendor/' + name),
  'ocr/lang/por.traineddata.gz', 'ocr/lang/eng.traineddata.gz'
]));
