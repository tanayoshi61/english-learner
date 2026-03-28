export interface Session {
  id: number;
  title: string | null;
  source_text: string;
  created_at: string;
}

export interface Phrase {
  id: number;
  session_id: number | null;
  japanese: string;
  context: string | null;
  category: string | null;
  frequency: number;
  created_at: string;
  translations?: Translation[];
  review?: Review;
}

export interface Translation {
  id: number;
  phrase_id: number;
  english: string;
  pronunciation: string | null;
  register: 'formal' | 'neutral' | 'casual';
  usage_note: string | null;
  example_sentence: string | null;
  paraphrases?: Paraphrase[];
}

export interface Paraphrase {
  id: number;
  translation_id: number;
  english: string;
  pronunciation: string | null;
  nuance: string | null;
}

export interface Review {
  id: number;
  phrase_id: number;
  ease_factor: number;
  interval: number;
  repetitions: number;
  next_review: string;
  last_reviewed: string | null;
}

export interface ExtractionResult {
  japanese: string;
  context: string;
  category: string;
  translations: {
    english: string;
    pronunciation: string;
    register: 'formal' | 'neutral' | 'casual';
    usage_note: string;
    example_sentence: string;
    paraphrases: { english: string; pronunciation: string; nuance: string }[];
  }[];
}

export type SRSRating = 'again' | 'hard' | 'good' | 'easy' | 'retire';

export interface Drill {
  word: string;
  ipa: string;
  issue: string;
  tip: string;
  practice_phrase: string;
}

export interface Evaluation {
  id: number;
  target_sentence: string;
  user_transcript: string;
  fluency_coherence: number;
  lexical_resource: number;
  grammatical_range: number;
  pronunciation: number;
  overall_score: number;
  feedback: string;
  improvements: string;
  drills?: Drill[];
  created_at: string;
}

// Expression Bank — vocabulary & collocations learned from imported texts

export interface Expression {
  id: number;
  session_id: number | null;
  english: string;
  category: 'collocation' | 'idiom' | 'discourse_marker' | 'hedge' | 'phrasal_verb' | 'domain_term';
  context_note: string;
  example_usage: string;
  frequency: number;
  created_at: string;
}

// Training (Dictation & Shadowing)

export interface DiffWord {
  type: 'correct' | 'missing' | 'wrong' | 'extra';
  word: string;
  expected?: string; // for 'wrong' type — the correct word
}

export interface DictationEvaluation {
  accuracy_score: number;
  listening_comprehension: number;
  vocabulary_recognition: number;
  grammar_accuracy: number;
  overall_score: number;
  mishearing_patterns: { heard: string; actual: string; explanation: string }[];
  feedback: string;
  improvements: string;
}

export interface ShadowingEvaluation {
  reproduction_accuracy: number;
  fluency: number;
  pronunciation: number;
  rhythm_timing: number;
  overall_score: number;
  feedback: string;
  improvements: string;
  drills: Drill[];
}

export interface TrainingResult {
  id: number;
  mode: 'dictation' | 'shadowing';
  target_sentence: string;
  user_input: string;
  accuracy_score: number | null;
  overall_score: number;
  scores_json: string;
  feedback: string;
  improvements: string;
  created_at: string;
}
