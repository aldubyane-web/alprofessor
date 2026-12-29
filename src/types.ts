export type StageKey = 'elementary' | 'middle' | 'high';
export type GenderKey = 'boy' | 'girl';
export type TermKey = 'الفصل الأول' | 'الفصل الثاني' | 'الفصل الثالث';
export type HighSchoolDivision = 'all' | 'scientific' | 'literary';

export interface SubjectItem {
  id: string;
  name: string;
  englishName: string;
  iconName: string;
  color: string;
  stages: StageKey[];
  description: string;
  specialtyType: 'math_physics' | 'bio_science' | 'english' | 'arabic' | 'general';
  division?: 'scientific' | 'literary' | 'common';
}

export interface KottbyLessonSolution {
  id: string;
  lessonTitle: string;
  stage: StageKey;
  grade: string;
  subject: string;
  term: string;
  kottbyUrl: string;
  description: string;
  category: string;
}

export interface GradeItem {
  id: string;
  name: string;
  stage: StageKey;
  track?: string;
  division?: 'scientific' | 'literary' | 'common';
  suggestedSubjects: string[];
  kottbyUrl: string;
}

export interface StepItem {
  stepNumber: number;
  title: string;
  explanation: string;
  mathOrCode?: string;
  whyThisStep?: string;
}

export interface KeyTerm {
  term: string;
  simpleMeaning: string;
  englishOrPronunciation?: string;
}

export interface PracticeQuestion {
  question: string;
  options: string[];
  correctOptionIndex: number;
  explanation: string;
}

export interface SecondarySourceReference {
  sourceName: string;
  sourceUrl: string;
  description: string;
  category: string;
}

export interface KtbbyReference {
  sourceName: string;
  sourceUrl: string;
  officialBookTitle: string;
  curriculumStandard: string;
  unitChapter?: string;
  lessonTitle?: string;
  pageNumber?: string | number;
  verifiedSummary?: string;
  searchQuery?: string;
}

export interface ExtractedImageMetadata {
  stage: StageKey;
  grade: string;
  division: string;
  subject: string;
  term: string;
  pageNumber?: string | number;
  unitNumber?: string;
  unitTitle?: string;
  bookSeries?: string;
  isUnitPrintedClearly?: boolean;
  isBookSeriesPrintedClearly?: boolean;
  detectedTitle: string;
  extractedQuestion?: string;
  givenData?: string[];
  requiredObjective?: string;
  directAnswer?: string;
  confidence?: string;
  confidencePercent?: number;
  needsConfirmation?: boolean;
  needsFirstPagePhoto?: boolean;
  confirmationMessage?: string;
  kottbyMatchingEvidence?: string;
  suggestedKtbbyUrl?: string;
  secondarySourceUrl?: string;
  isManuallyEdited?: boolean;
}

export interface IllustrativeExample {
  title: string;
  exampleProblem: string;
  workedSolution: string;
  teacherNotes?: string;
}

export interface ExplanationContent {
  detectedTitle: string;
  subjectIdentified?: string;
  gradeIdentified?: string;
  stageIdentified?: StageKey;
  divisionIdentified?: string;
  termIdentified?: string;
  unitChapter?: string;
  pageNumber?: string | number;
  extractedQuestion: string;
  givenData?: string[];
  requiredObjective?: string;
  directAnswer?: string;
  reasonForAnswer?: string;
  professorGreeting: string;
  conceptDefinition?: string;
  conceptExplanation: string;
  detailedLessonExplanation?: string;
  rulesAndFormulas?: string[];
  stepByStepSolution: StepItem[];
  illustrativeExamples?: IllustrativeExample[];
  lessonSummary?: string; // ٥. الخلاصة — في النهاية فقط ملخص قصير
  finalAnswer: string;
  howWeReachedResult: string;
  realWorldConnection?: string;
  commonMistakes?: string[];
  keyTermsSimplified?: KeyTerm[];
  professorTip: string;
  practiceQuestion: PracticeQuestion;
  audioScript?: string;
  subjectCorrectedFromPhoto?: boolean;
  subjectCorrectionNote?: string;
  ktbbyReference?: KtbbyReference;
  secondarySource?: SecondarySourceReference;
}

/**
 * First-class record of a textbook barcode scan of a Saudi «عين» (IEN)
 * lesson QR code. Kept on the explanation itself so the official lesson
 * link (and its video) stays attached to the result board — and to the
 * saved explanation — instead of living only in a transient toast.
 */
export interface IenScanInfo {
  /** The exact scanned IEN lesson URL from the textbook QR code. */
  scannedUrl: string;
  /** The dash-code found in the URL (e.g. L-GE-PE-K05-SM1-ISLM-U2-CH6-L2). */
  code: string;
  /** Arabic subject name decoded from the code, when known. */
  subjectName?: string;
  /** Grade label decoded from the code («الصف الخامس»). */
  gradeLabel?: string;
  /** Semester label decoded from the code («الفصل الدراسي الأول»). */
  semesterLabel?: string;
  /** Coordinates line: «الدراسات الإسلامية — الوحدة الثانية، الفصل السادس، الدرس الثاني». */
  coordinatesText: string;
  /** Official lesson title as shown on منصة عين, from the grounded lookup. */
  officialTitle?: string;
  /** True only when officialTitle was actually verified via the lookup. */
  titleVerified: boolean;
  /** Official «دروس عين» YouTube watch URL, when one was found. */
  youtubeUrl?: string;
  /** YouTube video id extracted from youtubeUrl, for the embed player. */
  youtubeVideoId?: string;
  /**
   * True when youtubeUrl is a video from the official «عين دروس» channel
   * itself (as opposed to a best-match third-party upload).
   */
  officialVideo?: boolean;
  /** YouTube search URL fallback for this exact lesson. */
  youtubeSearchUrl: string;
}

export interface ProfessorExplanation extends ExplanationContent {
  id: string;
  timestamp: number;
  imagePreview?: string;
  ienScan?: IenScanInfo;
  stage: StageKey;
  grade: string;
  subject: string;
  division?: string;
  gender: GenderKey;
  mode?: string;
  isManualOverride?: boolean;
  englishExplanation?: ExplanationContent;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'professor';
  text: string;
  timestamp: number;
}

export interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty?: 'سهل' | 'متوسط' | 'متقدم';
  hint?: string;
}

export interface QuizData {
  quizTitle: string;
  questions: QuizQuestion[];
}

export interface Flashcard {
  front: string;
  back: string;
  tag: string;
}

export interface SampleQuestion {
  id: string;
  title: string;
  stage: StageKey;
  grade: string;
  subject: string;
  text: string;
  category: string;
  imageThumbnail?: string;
}
