export const MAX_MP3_BYTES = 15 * 1024 * 1024;
type UploadFile = { name: string; type: string; size: number; slice(start: number, end: number): Blob };
export type Mp3Validation = { valid: true; bytes: number } | { valid: false; reason: 'extension' | 'mime' | 'size' | 'content' | 'read' };

// A bounded signature/frame check, not a decoder or a replacement for server validation.
export async function validateMp3(file: UploadFile): Promise<Mp3Validation> {
  if (!/\.mp3$/i.test(file.name)) return { valid: false, reason: 'extension' };
  if (file.type && !['audio/mpeg', 'audio/mp3'].includes(file.type.toLowerCase())) return { valid: false, reason: 'mime' };
  if (!Number.isSafeInteger(file.size) || file.size < 4 || file.size > MAX_MP3_BYTES) return { valid: false, reason: 'size' };
  try {
    const header = new Uint8Array(await file.slice(0, 10).arrayBuffer());
    let offset = 0;
    if (header[0] === 73 && header[1] === 68 && header[2] === 51) {
      if (header.length < 10 || ![2, 3, 4].includes(header[3]) || header.slice(6, 10).some(value => value > 127)) return { valid: false, reason: 'content' };
      offset = 10 + header[6] * 2097152 + header[7] * 16384 + header[8] * 128 + header[9];
      if (header[3] === 4 && (header[5] & 16)) offset += 10;
    }
    const bytes = new Uint8Array(await file.slice(offset, offset + 2048).arrayBuffer());
    const frameLength = (index: number) => {
      const a = bytes[index], b = bytes[index + 1], c = bytes[index + 2];
      if (a !== 255 || (b & 224) !== 224 || ((b >> 1) & 3) !== 1) return 0; // Layer III only.
      const version = (b >> 3) & 3, bitrate = c >> 4, sample = (c >> 2) & 3;
      if (version === 1 || bitrate === 0 || bitrate === 15 || sample === 3) return 0;
      const rates = version === 3 ? [0,32,40,48,56,64,80,96,112,128,160,192,224,256,320] : [0,8,16,24,32,40,48,56,64,80,96,112,128,144,160];
      const hz = [44100,48000,32000][sample] / (version === 3 ? 1 : version === 2 ? 2 : 4);
      return Math.floor((version === 3 ? 144 : 72) * rates[bitrate] * 1000 / hz) + ((c >> 1) & 1);
    };
    const length = frameLength(0);
    if (!length || offset + length > file.size || (bytes.length >= length + 4 && !frameLength(length))) return { valid: false, reason: 'content' };
    return { valid: true, bytes: file.size };
  } catch { return { valid: false, reason: 'read' }; }
}
