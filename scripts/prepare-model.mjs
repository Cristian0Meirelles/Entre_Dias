import { mkdir, writeFile, rename, stat, rm, copyFile } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import path from 'node:path';

export const model = 'onnx-community/whisper-tiny';
const revision = 'ff4177021cc41f7db950912b73ea4fdf7d01d8e7';
const files = [
  'config.json', 'generation_config.json', 'preprocessor_config.json',
  'tokenizer.json', 'tokenizer_config.json', 'onnx/encoder_model_quantized.onnx',
  'onnx/decoder_model_merged_quantized.onnx'
];
export const modelAssets = files.map(file => path.posix.join('models', model, file));

export async function prepareModel() {
  await Promise.all(files.map(async (file, index) => {
    const dest = modelAssets[index];
    const minimum = file.endsWith('.onnx') ? 1_000_000 : 2;
    if ((await stat(dest).catch(() => null))?.size >= minimum) return;
    await mkdir(path.dirname(dest), { recursive: true });
    const packaged = path.join('dist', dest);
    if ((await stat(packaged).catch(() => null))?.size >= minimum) {
      await copyFile(packaged, dest);
      return;
    }
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const url = `https://huggingface.co/${model}/resolve/${revision}/${file}`;
        const response = await fetch(url, { signal: AbortSignal.timeout(180_000) });
        if (!response.ok || !response.body) throw Error(`HTTP ${response.status}`);
        await pipeline(Readable.fromWeb(response.body), createWriteStream(dest + '.tmp'));
        if ((await stat(dest + '.tmp')).size < minimum) throw Error('Arquivo incompleto');
        await rename(dest + '.tmp', dest);
        return;
      } catch (error) {
        await rm(dest + '.tmp', { force: true });
        if (attempt === 3) throw new Error(`Falha ao preparar ${file}: ${error.message}`, { cause: error });
      }
    }
  }));
}
