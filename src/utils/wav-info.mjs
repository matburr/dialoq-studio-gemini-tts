export function parseWav(buffer) {
  if (buffer.length < 44 || buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('Choose a valid WAV file');
  }
  let offset = 12;
  let format = null;
  let dataBytes = null;
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString('ascii', offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (id === 'fmt ' && size >= 16 && start + 16 <= buffer.length) {
      format = {
        channels: buffer.readUInt16LE(start + 2),
        sampleRate: buffer.readUInt32LE(start + 4),
        bitsPerSample: buffer.readUInt16LE(start + 14),
      };
    } else if (id === 'data') {
      dataBytes = Math.min(size, buffer.length - start);
      break;
    }
    offset = start + size + (size % 2);
  }
  if (!format || dataBytes === null) throw new Error('The WAV file is missing audio data');
  if (!format.channels || !format.sampleRate || !format.bitsPerSample) throw new Error('The WAV file has an unsupported format');
  const bytesPerSecond = format.sampleRate * format.channels * (format.bitsPerSample / 8);
  return { ...format, durationMs: Math.round((dataBytes / bytesPerSecond) * 1000) };
}
