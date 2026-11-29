// R-9: check size before reading, UTF-16 check on the first 512 bytes, then strict UTF-8 decode.
import { checkFileEncoding, checkInputSize, type ParseError } from '../../lib/index';

export async function readTranscriptFile(file: File): Promise<{ text: string } | { error: ParseError }> {
  const tooLarge = checkInputSize(file.size);
  if (tooLarge) return { error: tooLarge };
  const head = new Uint8Array(await file.slice(0, 512).arrayBuffer());
  const utf16 = checkFileEncoding(head);
  if (utf16) return { error: utf16 };
  const buffer = await file.arrayBuffer();
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(buffer) };
  } catch {
    return { error: { code: 'not-text', line: null, message: 'Could not read the transcript: this is not a text transcript. Load an SRT, WebVTT or plain-text file.' } };
  }
}
