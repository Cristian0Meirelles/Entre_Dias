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
const root = (await readdir('.')).filter(name => /\.(?:css|webmanifest|webp|svg|png|ico)$/.test(name));
const shell = [...root, 'index.html', 'app.js', 'sw.js', 'config.js', 'whisper-worker.js', 'media.js'];
await Promise.all([
  ...shell.map(file => cp(file, 'dist/' + file)),
  ...Object.entries(vendor).map(([name, file]) => cp(file, 'dist/vendor/' + name)),
  cp('ocr', 'dist/ocr', { recursive: true }),
  cp('models', 'dist/models', { recursive: true }),
  build({
    entryPoints: ['node_modules/@huggingface/transformers/dist/transformers.web.min.js'],
    bundle: true, minify: true, format: 'esm', target: 'safari16.4',
    alias: { 'onnxruntime-web': 'onnxruntime-web/wasm' },
    conditions: ['onnxruntime-web-use-extern-wasm'],
    outfile: 'dist/vendor/transformers.js'
  }),
  build({
    entryPoints: ['codec-worker.js'], bundle: true, minify: true,
    format: 'esm', target: 'safari16.4', outfile: 'dist/vendor/codec-worker.js'
  }),
  build({
    entryPoints: ['document-worker.js'], bundle: true, minify: true,
    format: 'esm', target: 'safari16.4', outfile: 'dist/vendor/document-worker.js'
  }),
  build({ entryPoints: ['cloud.js'], bundle: true, minify: true, target: 'safari16.4', outfile: 'dist/cloud.js' }),
]);
await writeFile('dist/media-assets.json', JSON.stringify([
  ...modelAssets, 'vendor/transformers.js', 'vendor/codec-worker.js', 'vendor/document-worker.js', ...Object.keys(vendor).map(name => 'vendor/' + name),
  'ocr/lang/por.traineddata.gz', 'ocr/lang/eng.traineddata.gz'
]));
