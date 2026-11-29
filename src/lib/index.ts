// Public API of src/lib (contracts/lib-api.md). The UI imports only from here.
export * from './types';
export { RULES, chapterCap } from './rules';
export { utf8ByteLength, charCount, graphemePosition } from './text/count';
export { checkInputSize, checkFileEncoding } from './parse/detect';
export { parseTranscript } from './parse/index';
export { parseDuration, formatTimestamp, parseTimestamp } from './parse/timestamp';
export { buildUnits } from './generate/units';
export { checkGrounding } from './ground/grounding';
export { validateTitle } from './validate/title';
export { generateDraft } from './generate/index';
export { segmentTopics } from './generate/topics';
export { evaluateCopyTargets } from './copy/evaluate';
export { validateChapters } from './validate/chapters';
export { copyConfirmation } from './validate/messages';
export { detectFormat } from './parse/detect';
export { normalizeInput } from './text/normalize';
