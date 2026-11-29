// Generator tuning values (R-16). Not YouTube rules; changes are reviewed against all fixtures.
export const PARAMS = Object.freeze({
  // R-1 topic segmentation
  windowMin: 10, // R-1 step 3: W = clamp(floor(T / (2 × cap)), 10, 80)
  windowMax: 80,
  smoothingWidth: 5, // R-1 step 6
  smoothingPasses: 2,
  spacingDivisor: 2, // R-1 step 9: spacingS = max(10, floor(lengthS / (2 × cap)))
  spacingFloorS: 10,
  // R-2 units
  pauseMs: 700, // pause that ends a caption phrase
  phraseWordCap: 15,
  shortCueMaxWords: 2, // short-cue attachment: ≤ 2 words at gap ≤ 0 ms
  shortCueMaxGapMs: 0,
  wordsPerTerminator: 50, // punctuated: ≥ 1 terminator per 50 words
  // R-3b chapter titles
  titleWindowWords: 40,
  titleWindowSegments: 5,
  titleRunMin: 2,
  titleRunMaxPunctuated: 8,
  titleRunMaxUnpunctuated: 5,
  titleMinDistinctContent: 2,
  // R-3d hashtags
  compoundMinCount: 3, // c ≥ 3
  compoundRareRatio: 2, // 2c ≥ b
  compoundCommonRatio: 4, // 4c ≥ a
  // R-3a / R-3c hook and summary
  hookOpeningMs: 60_000,
  hookUntimedFraction: 0.1, // max(3, ceil(10% of units))
  hookUntimedMinUnits: 3,
  hookSecondLineMaxWords: 15,
  eligibleMinWords: 4,
  eligibleMinContent: 3,
  summaryUnitsPerGroup: 8, // clamp(floor(n / 8), 2, 5)
  summaryMinGroups: 2,
  summaryMaxGroups: 5,
  // Score comparison
  roundDecimals: 9,
});
