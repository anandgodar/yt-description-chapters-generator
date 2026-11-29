// English word lists (plan.md "English word lists"). Comparison keys only (NFC, ’/‘ -> ', lower case).
// Applied ONLY when the Transcript language is English (FR-007b). A unit test compares these with plan.md.

export const STOPWORDS_A: readonly string[] = Object.freeze([
  "a", "about", "above", "after", "again", "against", "all", "almost", "also", "although",
  "always", "am", "among", "an", "and", "another", "any", "anyone", "anything", "are", "aren't",
  "around", "as", "at", "away", "back", "be", "because", "been", "before", "being", "below",
  "between", "both", "but", "by", "can", "can't", "cannot", "could", "couldn't", "did", "didn't",
  "do", "does", "doesn't", "doing", "don't", "done", "down", "during", "each", "either", "else",
  "enough", "even", "ever", "every", "everything", "few", "for", "from", "further", "had",
  "hadn't", "has", "hasn't", "have", "haven't", "having", "he", "he'd", "he'll", "he's", "her",
  "here", "here's", "hers", "herself", "him", "himself", "his", "how", "how's", "however", "i",
  "i'd", "i'll", "i'm", "i've", "if", "in", "into", "is", "isn't", "it", "it'd", "it'll", "it's",
  "its", "itself", "just", "least", "less", "let's", "many", "may", "me", "might", "mine", "more",
  "most", "much", "must", "mustn't", "my", "myself", "neither", "never", "no", "nor", "not",
  "nothing", "now", "of", "off", "often", "on", "once", "only", "onto", "or", "other", "others",
  "otherwise", "our", "ours", "ourselves", "out", "over", "own", "per", "perhaps", "quite",
  "rather", "same", "shall", "shan't", "she", "she'd", "she'll", "she's", "should", "shouldn't",
  "since", "so", "some", "someone", "something", "sometimes", "somewhat", "still", "such", "than",
  "that", "that'd", "that'll", "that's", "the", "their", "theirs", "them", "themselves", "then",
  "there", "there'd", "there'll", "there's", "these", "they", "they'd", "they'll", "they're",
  "they've", "this", "those", "though", "through", "thus", "till", "to", "together", "too",
  "toward", "towards", "under", "unless", "until", "up", "upon", "us", "very", "via", "was",
  "wasn't", "we", "we'd", "we'll", "we're", "we've", "were", "weren't", "what", "what'll",
  "what's", "whatever", "when", "when's", "where", "where's", "whether", "which", "while", "who",
  "who'd", "who'll", "who's", "whoever", "whole", "whom", "whose", "why", "why's", "will", "with",
  "within", "without", "won't", "would", "wouldn't", "yet", "you", "you'd", "you'll", "you're",
  "you've", "your", "yours", "yourself", "yourselves",
]);

export const STOPWORDS_B: readonly string[] = Object.freeze([
  "actually", "ah", "alright", "anyway", "anyways", "basically", "bit", "come", "comes", "coming",
  "came", "dunno", "eh", "er", "erm", "get", "gets", "getting", "go", "goes", "going", "gone",
  "gonna", "got", "gotta", "gotten", "guess", "guys", "hey", "hi", "hello", "hmm", "honestly",
  "kind", "kinda", "know", "knows", "knew", "let", "lets", "like", "literally", "look", "looked",
  "looking", "looks", "lot", "lots", "made", "make", "makes", "making", "maybe", "mean", "means",
  "meant", "mhm", "mm", "need", "needs", "nope", "oh", "ok", "okay", "ooh", "pretty", "put",
  "puts", "really", "right", "said", "say", "says", "see", "seen", "seriously", "sort", "sorta",
  "stuff", "sure", "take", "takes", "taking", "thing", "things", "think", "thinking", "thinks",
  "thought", "took", "totally", "tried", "try", "trying", "uh", "uhm", "um", "use", "used", "uses",
  "using", "wanna", "want", "wanted", "wants", "way", "ways", "well", "went", "yeah", "yep", "yes",
  "yup",
]);

export const NUMBER_WORDS: readonly string[] = Object.freeze([
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven",
  "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen",
  "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety", "hundred",
  "hundreds", "thousand", "thousands", "million", "millions", "billion", "billions", "first",
  "second", "third", "fourth", "fifth", "half", "once", "twice", "dozen",
]);

export const FILLER_WORDS: readonly string[] = Object.freeze([
  "um", "uh", "uhm", "erm", "ah", "hmm", "mm", "mhm",
]);

export const FILLER_PHRASES: readonly string[] = Object.freeze([
  "you know",
]);

export const ABBREVIATIONS: readonly string[] = Object.freeze([
  "mr", "mrs", "ms", "dr", "prof", "sr", "jr", "st", "vs", "etc", "e.g", "i.e",
]);

/** Union of stopword groups A, B and C. */
export const STOPWORDS: ReadonlySet<string> = new Set([...STOPWORDS_A, ...STOPWORDS_B, ...NUMBER_WORDS]);
export const NUMBER_WORD_SET: ReadonlySet<string> = new Set(NUMBER_WORDS);
export const FILLER_WORD_SET: ReadonlySet<string> = new Set(FILLER_WORDS);
export const ABBREVIATION_SET: ReadonlySet<string> = new Set(ABBREVIATIONS);
