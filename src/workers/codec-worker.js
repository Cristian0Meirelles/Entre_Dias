import { OggOpusDecoder } from 'ogg-opus-decoder';
import { OggVorbisDecoder } from '@wasm-audio-decoders/ogg-vorbis';
import { heicTo } from 'heic-to/next';

self.onmessage = async ({ data: { kind, blob } }) => {
  try {
    if (kind === 'heic') {
      const image = await heicTo({ blob, type: 'image/jpeg', quality: 0.88 });
      self.postMessage({ image });
      return;
    }
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const header = new TextDecoder().decode(bytes.subarray(0, 128));
    if (!header.startsWith('OggS')) throw Error('Formato de áudio não reconhecido.');
    const decoder = header.includes('OpusHead') ? new OggOpusDecoder() : new OggVorbisDecoder();
    try {
      await decoder.ready;
      const { channelData, samplesDecoded, sampleRate } = await decoder.decodeFile(bytes);
      if (!samplesDecoded || !channelData.length) throw Error('Áudio vazio ou corrompido.');
      if (samplesDecoded / sampleRate > 180) throw Error('Use um áudio de até 3 minutos.');
      const mono = new Float32Array(samplesDecoded);
      for (const channel of channelData) {
        for (let i = 0; i < samplesDecoded; i++) mono[i] += channel[i] / channelData.length;
      }
      self.postMessage({ mono, sampleRate }, [mono.buffer]);
    } finally {
      decoder.free();
    }
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
