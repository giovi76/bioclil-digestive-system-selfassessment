
export type PartId = 'esofago' | 'peristalsi' | 'enzimi' | 'intestino' | 'villi' | 'fegato' | 'cistifellea' | 'amilasi';

export interface DigestivePart {
  id: PartId;
  label: string;
  englishTerm: string;
}

export interface SelfAssessment {
  contentKnowledge: number;
  englishReading: number;
  englishWriting: number;
  englishListening: number;
  englishSpeaking: number;
}

export interface GameResult {
  score: number;
  total: number;
  answers: {
    part: string;
    isCorrect: boolean;
  }[];
}

export enum AppState {
  START,
  GUESSING,
  FEEDBACK,
  ASSESSMENT,
  SUMMARY
}
