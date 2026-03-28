import Database from 'better-sqlite3';
import path from 'path';
import { Session, Phrase, Translation, Paraphrase, Review, ExtractionResult, Evaluation, TrainingResult, Expression } from '@/types';

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!db) {
    const dbPath = path.join(process.cwd(), 'data', 'phrases.db');
    db = new Database(dbPath);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initializeTables(db);
  }
  return db;
}

function initializeTables(database: Database.Database): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT,
      source_text TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS phrases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER REFERENCES sessions(id),
      japanese TEXT NOT NULL,
      context TEXT,
      category TEXT,
      frequency INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS translations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phrase_id INTEGER REFERENCES phrases(id) ON DELETE CASCADE,
      english TEXT NOT NULL,
      pronunciation TEXT,
      register TEXT,
      usage_note TEXT,
      example_sentence TEXT
    );

    CREATE TABLE IF NOT EXISTS paraphrases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      translation_id INTEGER REFERENCES translations(id) ON DELETE CASCADE,
      english TEXT NOT NULL,
      pronunciation TEXT,
      nuance TEXT
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phrase_id INTEGER REFERENCES phrases(id) ON DELETE CASCADE,
      ease_factor REAL DEFAULT 2.5,
      interval INTEGER DEFAULT 0,
      repetitions INTEGER DEFAULT 0,
      next_review TEXT DEFAULT (date('now')),
      last_reviewed TEXT,
      retired INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS expression_bank (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER REFERENCES sessions(id),
      english TEXT NOT NULL,
      category TEXT NOT NULL,
      context_note TEXT NOT NULL,
      example_usage TEXT NOT NULL,
      frequency INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS training_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mode TEXT NOT NULL CHECK(mode IN ('dictation', 'shadowing')),
      target_sentence TEXT NOT NULL,
      user_input TEXT NOT NULL,
      accuracy_score REAL,
      overall_score REAL NOT NULL,
      scores_json TEXT NOT NULL,
      feedback TEXT NOT NULL,
      improvements TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS evaluations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      target_sentence TEXT NOT NULL,
      user_transcript TEXT NOT NULL,
      fluency_coherence REAL NOT NULL,
      lexical_resource REAL NOT NULL,
      grammatical_range REAL NOT NULL,
      pronunciation REAL NOT NULL,
      overall_score REAL NOT NULL,
      feedback TEXT NOT NULL,
      improvements TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  // Migration: add retired column if missing
  const hasRetired = database.prepare(
    "SELECT COUNT(*) as cnt FROM pragma_table_info('reviews') WHERE name = 'retired'"
  ).get() as { cnt: number };
  if (hasRetired.cnt === 0) {
    database.exec("ALTER TABLE reviews ADD COLUMN retired INTEGER DEFAULT 0");
  }

  // Migration: add pronunciation column if missing
  const hasPronunciation = database.prepare(
    "SELECT COUNT(*) as cnt FROM pragma_table_info('translations') WHERE name = 'pronunciation'"
  ).get() as { cnt: number };
  if (hasPronunciation.cnt === 0) {
    database.exec("ALTER TABLE translations ADD COLUMN pronunciation TEXT");
  }

  // Migration: add frequency column if missing
  const hasFrequency = database.prepare(
    "SELECT COUNT(*) as cnt FROM pragma_table_info('phrases') WHERE name = 'frequency'"
  ).get() as { cnt: number };
  if (hasFrequency.cnt === 0) {
    database.exec("ALTER TABLE phrases ADD COLUMN frequency INTEGER DEFAULT 1");
  }
}

export function createSession(title: string | null, sourceText: string): Session {
  const database = getDb();
  const stmt = database.prepare(
    'INSERT INTO sessions (title, source_text) VALUES (?, ?) RETURNING *'
  );
  return stmt.get(title, sourceText) as Session;
}

export function createPhrase(
  sessionId: number | null,
  japanese: string,
  context: string | null,
  category: string | null
): Phrase {
  const database = getDb();
  const stmt = database.prepare(
    'INSERT INTO phrases (session_id, japanese, context, category) VALUES (?, ?, ?, ?) RETURNING *'
  );
  return stmt.get(sessionId, japanese, context, category) as Phrase;
}

export function createTranslation(
  phraseId: number,
  english: string,
  pronunciation: string | null,
  register: string,
  usageNote: string | null,
  exampleSentence: string | null
): Translation {
  const database = getDb();
  const stmt = database.prepare(
    'INSERT INTO translations (phrase_id, english, pronunciation, register, usage_note, example_sentence) VALUES (?, ?, ?, ?, ?, ?) RETURNING *'
  );
  return stmt.get(phraseId, english, pronunciation, register, usageNote, exampleSentence) as Translation;
}

export function createParaphrase(
  translationId: number,
  english: string,
  pronunciation: string | null,
  nuance: string | null
): Paraphrase {
  const database = getDb();
  const stmt = database.prepare(
    'INSERT INTO paraphrases (translation_id, english, pronunciation, nuance) VALUES (?, ?, ?, ?) RETURNING *'
  );
  return stmt.get(translationId, english, pronunciation, nuance) as Paraphrase;
}

export function createReview(phraseId: number): Review {
  const database = getDb();
  const stmt = database.prepare(
    'INSERT INTO reviews (phrase_id) VALUES (?) RETURNING *'
  );
  return stmt.get(phraseId) as Review;
}

export function getPhrases(search?: string, category?: string): Phrase[] {
  const database = getDb();
  let query = 'SELECT * FROM phrases WHERE 1=1';
  const params: (string | number)[] = [];

  if (search) {
    query += ' AND (japanese LIKE ? OR context LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }
  if (category) {
    query += ' AND category = ?';
    params.push(category);
  }
  query += ' ORDER BY created_at DESC';

  const phrases = database.prepare(query).all(...params) as Phrase[];

  const translationsStmt = database.prepare(
    'SELECT * FROM translations WHERE phrase_id = ?'
  );
  const paraphrasesStmt = database.prepare(
    'SELECT * FROM paraphrases WHERE translation_id = ?'
  );
  return phrases.map((phrase) => {
    const translations = translationsStmt.all(phrase.id) as Translation[];
    return {
      ...phrase,
      translations: translations.map((t) => ({
        ...t,
        paraphrases: paraphrasesStmt.all(t.id) as Paraphrase[],
      })),
    };
  });
}

export function getPhraseById(id: number): Phrase | null {
  const database = getDb();
  const phrase = database.prepare('SELECT * FROM phrases WHERE id = ?').get(id) as Phrase | undefined;
  if (!phrase) return null;

  const translations = database
    .prepare('SELECT * FROM translations WHERE phrase_id = ?')
    .all(id) as Translation[];
  const review = database
    .prepare('SELECT * FROM reviews WHERE phrase_id = ?')
    .get(id) as Review | undefined;

  return { ...phrase, translations, review };
}

export function updatePhrase(
  id: number,
  data: Partial<Pick<Phrase, 'japanese' | 'context' | 'category'>>
): Phrase | null {
  const database = getDb();
  const fields = Object.keys(data)
    .map((key) => `${key} = ?`)
    .join(', ');
  const values = Object.values(data);

  if (fields.length === 0) return getPhraseById(id);

  database.prepare(`UPDATE phrases SET ${fields} WHERE id = ?`).run(...values, id);
  return getPhraseById(id);
}

export function deletePhrase(id: number): void {
  const database = getDb();
  database.prepare('DELETE FROM phrases WHERE id = ?').run(id);
}

export function getExistingJapanesePhrases(): string[] {
  const database = getDb();
  const rows = database.prepare('SELECT japanese FROM phrases ORDER BY id').all() as { japanese: string }[];
  return rows.map((r) => r.japanese);
}

export function incrementFrequency(japanesePhrases: string[]): void {
  if (japanesePhrases.length === 0) return;
  const database = getDb();
  const stmt = database.prepare('UPDATE phrases SET frequency = frequency + 1 WHERE japanese = ?');
  const transaction = database.transaction((phrases: string[]) => {
    for (const jp of phrases) {
      stmt.run(jp);
    }
  });
  transaction(japanesePhrases);
}

export function getDueReviews(): Phrase[] {
  const database = getDb();
  const reviews = database
    .prepare("SELECT phrase_id FROM reviews WHERE next_review <= date('now') AND retired = 0")
    .all() as { phrase_id: number }[];

  return reviews
    .map((r) => getPhraseById(r.phrase_id))
    .filter((p): p is Phrase => p !== null);
}

export function retirePhrase(phraseId: number): void {
  const database = getDb();
  database.prepare('UPDATE reviews SET retired = 1 WHERE phrase_id = ?').run(phraseId);
}

export function createEvaluation(
  targetSentence: string,
  userTranscript: string,
  fluencyCoherence: number,
  lexicalResource: number,
  grammaticalRange: number,
  pronunciation: number,
  overallScore: number,
  feedback: string,
  improvements: string
): Evaluation {
  const database = getDb();
  const stmt = database.prepare(
    `INSERT INTO evaluations (target_sentence, user_transcript, fluency_coherence, lexical_resource, grammatical_range, pronunciation, overall_score, feedback, improvements)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`
  );
  return stmt.get(targetSentence, userTranscript, fluencyCoherence, lexicalResource, grammaticalRange, pronunciation, overallScore, feedback, improvements) as Evaluation;
}

export function getEvaluations(limit = 50): Evaluation[] {
  const database = getDb();
  return database.prepare('SELECT * FROM evaluations ORDER BY created_at DESC LIMIT ?').all(limit) as Evaluation[];
}

export function getEvaluationStats(): {
  count: number;
  avgFluencyCoherence: number;
  avgLexicalResource: number;
  avgGrammaticalRange: number;
  avgPronunciation: number;
  avgOverall: number;
} {
  const database = getDb();
  const row = database.prepare(
    `SELECT COUNT(*) as count,
            AVG(fluency_coherence) as avgFC,
            AVG(lexical_resource) as avgLR,
            AVG(grammatical_range) as avgGR,
            AVG(pronunciation) as avgP,
            AVG(overall_score) as avgO
     FROM evaluations`
  ).get() as { count: number; avgFC: number | null; avgLR: number | null; avgGR: number | null; avgP: number | null; avgO: number | null };
  return {
    count: row.count,
    avgFluencyCoherence: +(row.avgFC ?? 0).toFixed(1),
    avgLexicalResource: +(row.avgLR ?? 0).toFixed(1),
    avgGrammaticalRange: +(row.avgGR ?? 0).toFixed(1),
    avgPronunciation: +(row.avgP ?? 0).toFixed(1),
    avgOverall: +(row.avgO ?? 0).toFixed(1),
  };
}

export function updateReview(
  phraseId: number,
  easeFactor: number,
  interval: number,
  repetitions: number,
  nextReview: string
): void {
  const database = getDb();
  database
    .prepare(
      `UPDATE reviews SET ease_factor = ?, interval = ?, repetitions = ?, next_review = ?, last_reviewed = date('now') WHERE phrase_id = ?`
    )
    .run(easeFactor, interval, repetitions, nextReview, phraseId);
}

export function createTrainingResult(
  mode: 'dictation' | 'shadowing',
  targetSentence: string,
  userInput: string,
  accuracyScore: number | null,
  overallScore: number,
  scoresJson: string,
  feedback: string,
  improvements: string
): TrainingResult {
  const database = getDb();
  const stmt = database.prepare(
    `INSERT INTO training_results (mode, target_sentence, user_input, accuracy_score, overall_score, scores_json, feedback, improvements)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`
  );
  return stmt.get(mode, targetSentence, userInput, accuracyScore, overallScore, scoresJson, feedback, improvements) as TrainingResult;
}

export function getTrainingResults(mode?: 'dictation' | 'shadowing', limit = 50): TrainingResult[] {
  const database = getDb();
  if (mode) {
    return database.prepare('SELECT * FROM training_results WHERE mode = ? ORDER BY created_at DESC LIMIT ?').all(mode, limit) as TrainingResult[];
  }
  return database.prepare('SELECT * FROM training_results ORDER BY created_at DESC LIMIT ?').all(limit) as TrainingResult[];
}

export function createExpressions(
  sessionId: number | null,
  expressions: { english: string; category: string; context_note: string; example_usage: string }[]
): void {
  const database = getDb();
  const insertStmt = database.prepare(
    'INSERT INTO expression_bank (session_id, english, category, context_note, example_usage) VALUES (?, ?, ?, ?, ?)'
  );
  const incrStmt = database.prepare(
    'UPDATE expression_bank SET frequency = frequency + 1 WHERE english = ? COLLATE NOCASE'
  );
  const existsStmt = database.prepare(
    'SELECT id FROM expression_bank WHERE english = ? COLLATE NOCASE LIMIT 1'
  );

  const transaction = database.transaction((items: typeof expressions) => {
    for (const expr of items) {
      const existing = existsStmt.get(expr.english) as { id: number } | undefined;
      if (existing) {
        incrStmt.run(expr.english);
      } else {
        insertStmt.run(sessionId, expr.english, expr.category, expr.context_note, expr.example_usage);
      }
    }
  });
  transaction(expressions);
}

export function getExpressions(limit = 200): Expression[] {
  const database = getDb();
  return database.prepare(
    'SELECT * FROM expression_bank ORDER BY frequency DESC, created_at DESC LIMIT ?'
  ).all(limit) as Expression[];
}
