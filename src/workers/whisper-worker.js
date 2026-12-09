import { pipeline, env } from './vendor/transformers.js';

env.localModelPath = new URL('./models/', self.location.href).href;
env.allowLocalModels = true;
env.allowRemoteModels = false;
env.useBrowserCache = false;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = new URL('./vendor/', self.location.href).href;

let model;
self.onmessage = async ({ data: samples }) => {
  try {
    self.postMessage({ type: 'loading' });
    model ??= await pipeline('automatic-speech-recognition', 'onnx-community/whisper-tiny', {
      device: 'wasm',
      dtype: 'q8'
    });
    self.postMessage({ type: 'running' });
    const result = await model(samples, {
      language: 'portuguese',
      task: 'transcribe',
      chunk_length_s: 25,
      stride_length_s: 4,
      no_repeat_ngram_size: 3,
      max_new_tokens: Math.ceil(16 + 6 * Math.min(25, samples.length / 16000))
    });
    self.postMessage({ type: 'done', text: result.text });
  } catch (error) {
    self.postMessage({ type: 'error', message: String(error.message || error) });
  }
};
