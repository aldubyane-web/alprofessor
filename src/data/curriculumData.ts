import { GradeItem, SampleQuestion, StageKey, SubjectItem } from '../types';

export const STAGES_CONFIG: Record<StageKey, { name: string; subtitle: string; icon: string; gradesCount: string }> = {
  elementary: {
    name: 'المرحلة الابتدائية',
    subtitle: 'الصفوف الأول وحتى السادس الابتدائي (بنين وبنات)',
    icon: 'Sparkles',
    gradesCount: '6 صفوف دراسية',
  },
  middle: {
    name: 'المرحلة المتوسطة',
    subtitle: 'الصفوف الأول، الثاني، والثالث متوسط (بنين وبنات)',
    icon: 'GraduationCap',
    gradesCount: '3 صفوف دراسية',
  },
  high: {
    name: 'المرحلة الثانوية',
    subtitle: 'القسم العلمي والأدبي ومسارات التخصص (بنين وبنات)',
    icon: 'BookOpenCheck',
    gradesCount: 'القسم العلمي والأدبي',
  },
};

export interface KottbyBindingInfo {
  gradeKey: string;
  gradeDisplayName: string;
  path: string; // e.g. '/s1/'
  fullUrl: string; // e.g. 'https://www.kottby.net/s1/'
  stage: StageKey;
}

export const KOTTBY_OFFICIAL_BINDINGS: Record<string, KottbyBindingInfo> = {
  'الصف الأول الابتدائي': { gradeKey: 'elem_1', gradeDisplayName: 'الصف الأول ابتدائي', path: '/s1/', fullUrl: 'https://www.kottby.net/s1/', stage: 'elementary' },
  'الصف الثاني الابتدائي': { gradeKey: 'elem_2', gradeDisplayName: 'الصف الثاني ابتدائي', path: '/s2/', fullUrl: 'https://www.kottby.net/s2/', stage: 'elementary' },
  'الصف الثالث الابتدائي': { gradeKey: 'elem_3', gradeDisplayName: 'الصف الثالث ابتدائي', path: '/tnaf3/', fullUrl: 'https://www.kottby.net/tnaf3/', stage: 'elementary' },
  'الصف الرابع الابتدائي': { gradeKey: 'elem_4', gradeDisplayName: 'الصف الرابع ابتدائي', path: '/s4/', fullUrl: 'https://www.kottby.net/s4/', stage: 'elementary' },
  'الصف الخامس الابتدائي': { gradeKey: 'elem_5', gradeDisplayName: 'الصف الخامس ابتدائي', path: '/s5/', fullUrl: 'https://www.kottby.net/s5/', stage: 'elementary' },
  'الصف السادس الابتدائي': { gradeKey: 'elem_6', gradeDisplayName: 'الصف السادس ابتدائي', path: '/s6/', fullUrl: 'https://www.kottby.net/s6/', stage: 'elementary' },
  'الصف الأول متوسط': { gradeKey: 'mid_1', gradeDisplayName: 'الصف الأول متوسط', path: '/m1/', fullUrl: 'https://www.kottby.net/m1/', stage: 'middle' },
  'الصف الثاني متوسط': { gradeKey: 'mid_2', gradeDisplayName: 'الصف الثاني متوسط', path: '/m2/', fullUrl: 'https://www.kottby.net/m2/', stage: 'middle' },
  'الصف الثالث متوسط': { gradeKey: 'mid_3', gradeDisplayName: 'الصف الثالث متوسط', path: '/m3/', fullUrl: 'https://www.kottby.net/m3/', stage: 'middle' },
  'الأول ثانوي (السنة الأولى المشتركة)': { gradeKey: 'high_1', gradeDisplayName: 'الصف الأول ثانوي', path: '/t1/', fullUrl: 'https://www.kottby.net/t1/', stage: 'high' },
  'الصف الأول ثانوي': { gradeKey: 'high_1', gradeDisplayName: 'الصف الأول ثانوي', path: '/t1/', fullUrl: 'https://www.kottby.net/t1/', stage: 'high' },
  'الصف الثاني ثانوي': { gradeKey: 'high_2', gradeDisplayName: 'الصف الثاني ثانوي', path: '/t2/', fullUrl: 'https://www.kottby.net/t2/', stage: 'high' },
  'الثاني ثانوي — المسار العلمي (العام)': { gradeKey: 'high_2_sci_gen', gradeDisplayName: 'الصف الثاني ثانوي (علمي عام)', path: '/t2/', fullUrl: 'https://www.kottby.net/t2/', stage: 'high' },
  'الثاني ثانوي — مسار علوم الحاسب والهندسة': { gradeKey: 'high_2_sci_cs', gradeDisplayName: 'الصف الثاني ثانوي (حاسب وهندسة)', path: '/t2/', fullUrl: 'https://www.kottby.net/t2/', stage: 'high' },
  'الثاني ثانوي — مسار الصحة والحياة': { gradeKey: 'high_2_sci_health', gradeDisplayName: 'الصف الثاني ثانوي (صحة وحياة)', path: '/t2/', fullUrl: 'https://www.kottby.net/t2/', stage: 'high' },
  'الثاني ثانوي — المسار الأدبي (العلوم الإنسانية)': { gradeKey: 'high_2_lit_hum', gradeDisplayName: 'الصف الثاني ثانوي (أدبي)', path: '/t2/', fullUrl: 'https://www.kottby.net/t2/', stage: 'high' },
  'الثاني ثانوي — مسار إدارة الأعمال': { gradeKey: 'high_2_lit_biz', gradeDisplayName: 'الصف الثاني ثانوي (إدارة أعمال)', path: '/t2/', fullUrl: 'https://www.kottby.net/t2/', stage: 'high' },
  'الثاني ثانوي — المسار الشرعي': { gradeKey: 'high_2_lit_sharia', gradeDisplayName: 'الصف الثاني ثانوي (شرعي)', path: '/t2/', fullUrl: 'https://www.kottby.net/t2/', stage: 'high' },
  'الصف الثالث ثانوي': { gradeKey: 'high_3', gradeDisplayName: 'الصف الثالث ثانوي', path: '/t3/', fullUrl: 'https://www.kottby.net/t3/', stage: 'high' },
  'الثالث ثانوي — المسار العلمي (العام)': { gradeKey: 'high_3_sci_gen', gradeDisplayName: 'الصف الثالث ثانوي (علمي عام)', path: '/t3/', fullUrl: 'https://www.kottby.net/t3/', stage: 'high' },
  'الثالث ثانوي — مسار علوم الحاسب والهندسة': { gradeKey: 'high_3_sci_cs', gradeDisplayName: 'الصف الثالث ثانوي (حاسب وهندسة)', path: '/t3/', fullUrl: 'https://www.kottby.net/t3/', stage: 'high' },
  'الثالث ثانوي — مسار الصحة والحياة': { gradeKey: 'high_3_sci_health', gradeDisplayName: 'الصف الثالث ثانوي (صحة وحياة)', path: '/t3/', fullUrl: 'https://www.kottby.net/t3/', stage: 'high' },
  'الثالث ثانوي — المسار الأدبي (العلوم الإنسانية)': { gradeKey: 'high_3_lit_hum', gradeDisplayName: 'الصف الثالث ثانوي (أدبي)', path: '/t3/', fullUrl: 'https://www.kottby.net/t3/', stage: 'high' },
  'الثالث ثانوي — مسار إدارة الأعمال': { gradeKey: 'high_3_lit_biz', gradeDisplayName: 'الصف الثالث ثانوي (إدارة أعمال)', path: '/t3/', fullUrl: 'https://www.kottby.net/t3/', stage: 'high' },
  'الثالث ثانوي — المسار الشرعي': { gradeKey: 'high_3_lit_sharia', gradeDisplayName: 'الصف الثالث ثانوي (شرعي)', path: '/t3/', fullUrl: 'https://www.kottby.net/t3/', stage: 'high' },
};

export function getKottbyBindingForGrade(gradeName?: string): KottbyBindingInfo {
  if (!gradeName) {
    return {
      gradeKey: 'mid_2',
      gradeDisplayName: 'الصف الثاني متوسط',
      path: '/m2/',
      fullUrl: 'https://www.kottby.net/m2/',
      stage: 'middle',
    };
  }

  const trimmed = gradeName.trim();
  if (KOTTBY_OFFICIAL_BINDINGS[trimmed]) {
    return KOTTBY_OFFICIAL_BINDINGS[trimmed];
  }

  for (const [key, binding] of Object.entries(KOTTBY_OFFICIAL_BINDINGS)) {
    if (trimmed.includes(key) || key.includes(trimmed)) {
      return binding;
    }
  }

  if (trimmed.includes('أول ابتدائي') || trimmed.includes('1 ابتدائي') || trimmed.includes('١ ابتدائي')) {
    return KOTTBY_OFFICIAL_BINDINGS['الصف الأول الابتدائي'];
  }
  if (trimmed.includes('ثاني ابتدائي') || trimmed.includes('2 ابتدائي') || trimmed.includes('٢ ابتدائي')) {
    return KOTTBY_OFFICIAL_BINDINGS['الصف الثاني الابتدائي'];
  }
  if (trimmed.includes('ثالث ابتدائي') || trimmed.includes('3 ابتدائي') || trimmed.includes('٣ ابتدائي')) {
    return KOTTBY_OFFICIAL_BINDINGS['الصف الثالث الابتدائي'];
  }
  if (trimmed.includes('رابع ابتدائي') || trimmed.includes('4 ابتدائي') || trimmed.includes('٤ ابتدائي')) {
    return KOTTBY_OFFICIAL_BINDINGS['الصف الرابع الابتدائي'];
  }
  if (trimmed.includes('خامس ابتدائي') || trimmed.includes('5 ابتدائي') || trimmed.includes('٥ ابتدائي')) {
    return KOTTBY_OFFICIAL_BINDINGS['الصف الخامس الابتدائي'];
  }
  if (trimmed.includes('سادس ابتدائي') || trimmed.includes('6 ابتدائي') || trimmed.includes('٦ ابتدائي')) {
    return KOTTBY_OFFICIAL_BINDINGS['الصف السادس الابتدائي'];
  }
  if (trimmed.includes('أول متوسط') || trimmed.includes('1 متوسط')) {
    return KOTTBY_OFFICIAL_BINDINGS['الصف الأول متوسط'];
  }
  if (trimmed.includes('ثاني متوسط') || trimmed.includes('2 متوسط')) {
    return KOTTBY_OFFICIAL_BINDINGS['الصف الثاني متوسط'];
  }
  if (trimmed.includes('ثالث متوسط') || trimmed.includes('3 متوسط')) {
    return KOTTBY_OFFICIAL_BINDINGS['الصف الثالث متوسط'];
  }
  if (trimmed.includes('أول ثانوي') || trimmed.includes('1 ثانوي')) {
    return KOTTBY_OFFICIAL_BINDINGS['الصف الأول ثانوي'];
  }
  if (trimmed.includes('ثاني ثانوي') || trimmed.includes('2 ثانوي')) {
    return KOTTBY_OFFICIAL_BINDINGS['الصف الثاني ثانوي'];
  }
  if (trimmed.includes('ثالث ثانوي') || trimmed.includes('3 ثانوي')) {
    return KOTTBY_OFFICIAL_BINDINGS['الصف الثالث ثانوي'];
  }

  return {
    gradeKey: 'mid_2',
    gradeDisplayName: gradeName,
    path: '/m2/',
    fullUrl: 'https://www.kottby.net/m2/',
    stage: 'middle',
  };
}

export const GRADES_LIST: GradeItem[] = [
  // المرحلة الابتدائية (بنين وبنات) — منصة كتبي
  { id: 'elem_1', name: 'الصف الأول الابتدائي', stage: 'elementary', division: 'common', suggestedSubjects: ['arabic', 'math', 'science', 'islamic', 'english'], kottbyUrl: 'https://www.kottby.net/s1/' },
  { id: 'elem_2', name: 'الصف الثاني الابتدائي', stage: 'elementary', division: 'common', suggestedSubjects: ['arabic', 'math', 'science', 'islamic', 'english'], kottbyUrl: 'https://www.kottby.net/s2/' },
  { id: 'elem_3', name: 'الصف الثالث الابتدائي', stage: 'elementary', division: 'common', suggestedSubjects: ['arabic', 'math', 'science', 'islamic', 'english'], kottbyUrl: 'https://www.kottby.net/tnaf3/' },
  { id: 'elem_4', name: 'الصف الرابع الابتدائي', stage: 'elementary', division: 'common', suggestedSubjects: ['arabic', 'math', 'science', 'islamic', 'english', 'social', 'digital_skills'], kottbyUrl: 'https://www.kottby.net/s4/' },
  { id: 'elem_5', name: 'الصف الخامس الابتدائي', stage: 'elementary', division: 'common', suggestedSubjects: ['arabic', 'math', 'science', 'islamic', 'english', 'social', 'digital_skills'], kottbyUrl: 'https://www.kottby.net/s5/' },
  { id: 'elem_6', name: 'الصف السادس الابتدائي', stage: 'elementary', division: 'common', suggestedSubjects: ['arabic', 'math', 'science', 'islamic', 'english', 'social', 'digital_skills'], kottbyUrl: 'https://www.kottby.net/s6/' },

  // المرحلة المتوسطة (بنين وبنات) — منصة كتبي
  { id: 'mid_1', name: 'الصف الأول متوسط', stage: 'middle', division: 'common', suggestedSubjects: ['math', 'science', 'arabic', 'english', 'islamic', 'social', 'digital_skills', 'critical_thinking'], kottbyUrl: 'https://www.kottby.net/m1/' },
  { id: 'mid_2', name: 'الصف الثاني متوسط', stage: 'middle', division: 'common', suggestedSubjects: ['math', 'science', 'arabic', 'english', 'islamic', 'social', 'digital_skills', 'critical_thinking'], kottbyUrl: 'https://www.kottby.net/m2/' },
  { id: 'mid_3', name: 'الصف الثالث متوسط', stage: 'middle', division: 'common', suggestedSubjects: ['math', 'science', 'arabic', 'english', 'islamic', 'social', 'digital_skills', 'critical_thinking'], kottbyUrl: 'https://www.kottby.net/m3/' },

  // المرحلة الثانوية — السنة المشتركة والمسارات التخصصية — منصة كتبي
  { id: 'high_1', name: 'الأول ثانوي (السنة الأولى المشتركة)', stage: 'high', division: 'common', suggestedSubjects: ['math', 'physics', 'chemistry', 'biology', 'arabic', 'english', 'digital_skills', 'islamic', 'social', 'critical_thinking'], kottbyUrl: 'https://www.kottby.net/t1/' },

  // المرحلة الثانوية — القسم العلمي (المسارات العلمية)
  { id: 'high_2_sci_gen', name: 'الثاني ثانوي — المسار العلمي (العام)', stage: 'high', track: 'علمي عام', division: 'scientific', suggestedSubjects: ['math', 'physics', 'chemistry', 'biology', 'earth_space', 'english', 'arabic', 'digital_skills'], kottbyUrl: 'https://www.kottby.net/t2/' },
  { id: 'high_2_sci_cs', name: 'الثاني ثانوي — مسار علوم الحاسب والهندسة', stage: 'high', track: 'حاسب وهندسة', division: 'scientific', suggestedSubjects: ['math', 'physics', 'digital_skills', 'english', 'chemistry', 'critical_thinking'], kottbyUrl: 'https://www.kottby.net/t2/' },
  { id: 'high_2_sci_health', name: 'الثاني ثانوي — مسار الصحة والحياة', stage: 'high', track: 'صحة وحياة', division: 'scientific', suggestedSubjects: ['biology', 'chemistry', 'physics', 'math', 'english', 'earth_space'], kottbyUrl: 'https://www.kottby.net/t2/' },
  { id: 'high_3_sci_gen', name: 'الثالث ثانوي — المسار العلمي (العام)', stage: 'high', track: 'علمي عام', division: 'scientific', suggestedSubjects: ['math', 'physics', 'chemistry', 'biology', 'earth_space', 'english', 'arabic'], kottbyUrl: 'https://www.kottby.net/t3/' },
  { id: 'high_3_sci_cs', name: 'الثالث ثانوي — مسار علوم الحاسب والهندسة', stage: 'high', track: 'حاسب وهندسة', division: 'scientific', suggestedSubjects: ['math', 'physics', 'digital_skills', 'english'], kottbyUrl: 'https://www.kottby.net/t3/' },
  { id: 'high_3_sci_health', name: 'الثالث ثانوي — مسار الصحة والحياة', stage: 'high', track: 'صحة وحياة', division: 'scientific', suggestedSubjects: ['biology', 'chemistry', 'physics', 'english'], kottbyUrl: 'https://www.kottby.net/t3/' },

  // المرحلة الثانوية — القسم الأدبي (المسارات الإنسانية والشرعية وإدارة الأعمال)
  { id: 'high_2_lit_hum', name: 'الثاني ثانوي — المسار الأدبي (العلوم الإنسانية)', stage: 'high', track: 'أدبي وإنساني', division: 'literary', suggestedSubjects: ['arabic', 'literature', 'islamic', 'social', 'english', 'critical_thinking'], kottbyUrl: 'https://www.kottby.net/t2/' },
  { id: 'high_2_lit_biz', name: 'الثاني ثانوي — مسار إدارة الأعمال', stage: 'high', track: 'إدارة أعمال', division: 'literary', suggestedSubjects: ['business_admin', 'math', 'english', 'arabic', 'social', 'digital_skills', 'critical_thinking'], kottbyUrl: 'https://www.kottby.net/t2/' },
  { id: 'high_2_lit_sharia', name: 'الثاني ثانوي — المسار الشرعي', stage: 'high', track: 'شرعي', division: 'literary', suggestedSubjects: ['islamic', 'arabic', 'literature', 'law', 'social', 'english'], kottbyUrl: 'https://www.kottby.net/t2/' },
  { id: 'high_3_lit_hum', name: 'الثالث ثانوي — المسار الأدبي (العلوم الإنسانية)', stage: 'high', track: 'أدبي وإنساني', division: 'literary', suggestedSubjects: ['arabic', 'literature', 'islamic', 'social', 'english', 'critical_thinking'], kottbyUrl: 'https://www.kottby.net/t3/' },
  { id: 'high_3_lit_biz', name: 'الثالث ثانوي — مسار إدارة الأعمال', stage: 'high', track: 'إدارة أعمال', division: 'literary', suggestedSubjects: ['business_admin', 'law', 'english', 'arabic', 'social'], kottbyUrl: 'https://www.kottby.net/t3/' },
  { id: 'high_3_lit_sharia', name: 'الثالث ثانوي — المسار الشرعي', stage: 'high', track: 'شرعي', division: 'literary', suggestedSubjects: ['islamic', 'arabic', 'literature', 'law', 'social', 'english'], kottbyUrl: 'https://www.kottby.net/t3/' },
];

// نماذج الحلول التفصيلية المعتمدة رسمياً في منصة كتبي kottby.net
export const KOTTBY_DETAILED_SOLUTIONS = [
  {
    id: 'sol_tsnef_1',
    lessonTitle: 'المقارنة والتصنيف',
    stage: 'elementary',
    grade: 'الصف الأول الابتدائي',
    subject: 'math',
    term: 'الفصل الأول',
    kottbyUrl: 'https://www.kottby.net/tsnef-1/',
    description: 'حل وشرح كتاب الرياضيات الفصل الأول — درس المقارنة والتصنيف وفق خاصية واحدة وخاصيتين',
    category: 'رياضيات — ابتدائي',
  },
  {
    id: 'sol_hta_1',
    lessonTitle: 'الأعداد حتى 5',
    stage: 'elementary',
    grade: 'الصف الأول الابتدائي',
    subject: 'math',
    term: 'الفصل الأول',
    kottbyUrl: 'https://www.kottby.net/hta-1/',
    description: 'حل وشرح وتمارين كتاب الرياضيات — الأعداد ١، ٢، ٣، ٤، ٥ وكتابتها وتمثيلها',
    category: 'رياضيات — ابتدائي',
  },
  {
    id: 'sol_nmd_1',
    lessonTitle: 'الموقع والنمط',
    stage: 'elementary',
    grade: 'الصف الأول الابتدائي',
    subject: 'math',
    term: 'الفصل الأول',
    kottbyUrl: 'https://www.kottby.net/nmd-1/',
    description: 'حل وشرح الفصل الثاني من كتاب الرياضيات — تحديد المواقع فوق وتحت والأنماط الهندسية',
    category: 'رياضيات — ابتدائي',
  },
  {
    id: 'sol_aladad_1',
    lessonTitle: 'الأعداد حتى 10',
    stage: 'elementary',
    grade: 'الصف الأول الابتدائي',
    subject: 'math',
    term: 'الفصل الأول',
    kottbyUrl: 'https://www.kottby.net/aladad-1/',
    description: 'حل وشرح وتمارين كتاب الرياضيات — قراءة الأعداد حتى ١٠ وكتابتها ومقارنتها وترتيبها',
    category: 'رياضيات — ابتدائي',
  },
  {
    id: 'sol_adad_1',
    lessonTitle: 'الأعداد حتى 20',
    stage: 'elementary',
    grade: 'الصف الأول الابتدائي',
    subject: 'math',
    term: 'الفصل الأول',
    kottbyUrl: 'https://www.kottby.net/adad-1/',
    description: 'حل وشرح وتمارين كتاب الرياضيات — الأعداد ١١ إلى ٢٠ والعشرات والآحاد ومقارنة الأعداد',
    category: 'رياضيات — ابتدائي',
  },
  {
    id: 'sol_addition_ch6',
    lessonTitle: 'درس الجمع (حل الفصل السادس)',
    stage: 'elementary',
    grade: 'الصف الأول الابتدائي',
    subject: 'math',
    term: 'الفصل الأول',
    kottbyUrl: 'https://www.kottby.net/%D8%AD%D9%84-%D8%A7%D9%84%D9%81%D8%B5%D9%84-%D8%A7%D9%84%D8%B3%D8%A7%D8%AF%D8%B3-%D8%B1%D9%8A%D8%A7%D8%B6%D9%8A%D8%A7%D8%AA-%D9%81%D9%A1/',
    description: 'حل الفصل السادس كاملاً في مادة الرياضيات — طرائق الجمع وجمل الجمع وحقائق الجمع حتى ١٠',
    category: 'رياضيات — ابتدائي',
  },
];

export interface KottbyDirectLesson {
  id: string;
  title: string;
  chapter: string;
  summary: string;
  defaultQuestion: string;
}

export const KOTTBY_CORE_LESSONS: Record<string, Record<string, KottbyDirectLesson[]>> = {
  elementary: {
    math: [
      { id: 'elem_m_1', title: 'المقارنة والتصنيف وفق خاصية واحدة وخاصيتين', chapter: 'الفصل الأول: المقارنة والتصنيف', summary: 'كتاب الرياضيات — درس المقارنة بحسب اللون والشكل والحجم', defaultQuestion: 'اشرح درس المقارنة والتصنيف وفق خاصية واحدة وخاصيتين من كتاب الرياضيات وحل أسئلة التمارين.' },
      { id: 'elem_m_2', title: 'الأعداد حتى 5 وتمثيلها وقراءتها', chapter: 'الفصل الأول: الأعداد', summary: 'كتاب الرياضيات — قراءة الأعداد ١، ٢، ٣، ٤، ٥ وكتابتها', defaultQuestion: 'اشرح درس الأعداد حتى 5 وكيف يمثل الطالب كل رقم بالأشكال والرسوم.' },
      { id: 'elem_m_3', title: 'طرائق الجمع وجمل الجمع وحقائق الجمع حتى 10', chapter: 'الفصل السادس: الجمع', summary: 'كتاب الرياضيات — طرائق الجمع واستخدام خط الأعداد', defaultQuestion: 'اشرح جمل الجمع وكيفية استخدام خط الأعداد في إيجاد ناتج الجمع وحل مسائل الفصل السادس.' },
      { id: 'elem_m_4', title: 'القيمة المنزلية للأعداد حتى 100 والآحاد والعشرات', chapter: 'الفصل التاسع: القيمة المنزلية', summary: 'كتاب الرياضيات — مفهوم الآحاد والعشرات وتفكيك الأعداد', defaultQuestion: 'اشرح درس القيمة المنزلية والآحاد والعشرات للأعداد حتى 100 مع خطوات الحل ونماذج التمارين.' },
    ],
    arabic: [
      { id: 'elem_a_1', title: 'أنواع الكلمة: الاسم والفعل والحرف', chapter: 'الوحدة الأولى: مهاراتي اللغوية', summary: 'كتاب لغتي الجميلة — التمييز بين الاسم والفعل والحرف', defaultQuestion: 'اشرح درس أنواع الكلمة في لغتي وبيّن علامات الاسم والفعل مع إعراب أمثلة من الكتاب.' },
      { id: 'elem_a_2', title: 'الجملة الاسمية والمبتدأ والخبر وكان وأخواتها', chapter: 'الوحدة الثانية: التراكيب النحوية', summary: 'كتاب لغتي — ركنا الجملة الاسمية وعلامات الرفع', defaultQuestion: 'اشرح درس المبتدأ والخبر وأثر دخول كان وأخواتها على الجملة الاسمية مع الإعراب النموذجي.' },
    ],
    science: [
      { id: 'elem_s_1', title: 'المخلوقات الحية وحاجاتها والنظام البيئي', chapter: 'الوحدة الأولى: المخلوقات الحية', summary: 'كتاب العلوم — حاجات الكائنات الحية والسلاسل والشبكات الغذائية', defaultQuestion: 'اشرح درس المخلوقات الحية والسلاسل الغذائية وبيّن دور كل كائن حي في التوازن البيئي.' },
      { id: 'elem_s_2', title: 'المادة وتغيراتها الفيزيائية والكيميائية', chapter: 'الوحدة الثالثة: المادة والطاقة', summary: 'كتاب العلوم — حالات المادة والفرق بين التغير الفيزيائي والكيميائي', defaultQuestion: 'اشرح الفرق بين التغير الفيزيائي والتغير الكيميائي مع أمثلة الكتاب المدرسي وتجارب الاستكشاف.' },
    ],
    english: [
      { id: 'elem_e_1', title: 'Greetings & Introductions', chapter: 'Unit 1', summary: 'We Can / Top Goal — Basic greetings', defaultQuestion: 'اشرح درس Greetings & Introductions مع أمثلة محادثة مبسطة.' },
      { id: 'elem_e_2', title: 'Pronouns & Verb to be (am / is / are)', chapter: 'Grammar', summary: 'We Can / Top Goal — Basic grammar', defaultQuestion: 'اشرح قاعدة am / is / are مع الضمائر وأمثلة محلولة.' },
    ],
  },
  middle: {
    math: [
      { id: 'mid_m_1', title: 'الأعداد الحقيقية ونظرية فيثاغورس وحساب الوتر', chapter: 'الفصل الثاني: الأعداد الحقيقية ونظرية فيثاغورس', summary: 'كتاب الرياضيات — نص نظرية فيثاغورس وتطبيقاتها في المثلث القائم', defaultQuestion: 'اشرح نظرية فيثاغورس بالتفصيل وكيفية إيجاد طول الوتر أو أحد ضلعي القائمة بالخطوات والقوانين.' },
      { id: 'mid_m_2', title: 'حل المعادلات الخطية ذات الخطوة الواحدة والخطوتين', chapter: 'الفصل الثالث: الجبر والمعادلات الخطية', summary: 'كتاب الرياضيات — خصائص المساواة وحل المعادلات الجبرية خطوة بخطوة', defaultQuestion: 'اشرح خطوات حل المعادلات الخطية ذات الخطوتين مع تطبيق خصائص الجمع والضرب في المساواة.' },
      { id: 'mid_m_3', title: 'النسبة والتناسب وحساب النسبة المئوية والتغير المئوي', chapter: 'الفصل الرابع: النسبة والتناسب', summary: 'كتاب الرياضيات — التناسب الطردي ومعدل الوحدة والزيادة والخصم', defaultQuestion: 'اشرح كيفية حساب التغير المئوي والربح والخصم باستخدام التناسب المئوي مع حل المسائل اللفظية.' },
      { id: 'mid_m_4', title: 'أنظمة المعادلات الخطية والحل بالتعويض والحذف', chapter: 'الفصل الخامس: أنظمة المعادلات', summary: 'كتاب الرياضيات — طرق حل نظام من معادلتين خطيتين جبرياً وبيانياً', defaultQuestion: 'اشرح طريقة حل نظام من معادلتين خطيتين بالتعويض وبالحذف خطوة بخطوة مع مسألة نموذجية.' },
    ],
    science: [
      { id: 'mid_s_1', title: 'الذرات والعناصر والجدول الدوري والروابط الكيميائية', chapter: 'الوحدة الثانية: طبيعة المادة', summary: 'كتاب العلوم — تركيب الذرة والبروتونات والنيوترونات والإلكترونات والجدول الدوري', defaultQuestion: 'اشرح تركيب الذرة وكيف تتوزع الإلكترونات في مستويات الطاقة مع توضيح الروابط الكيميائية.' },
      { id: 'mid_s_2', title: 'قوانين نيوتن في الحركة والقوة والتسارع', chapter: 'الوحدة الثالثة: القوة والحركة', summary: 'كتاب العلوم — قوانين نيوتن الثلاثة وحساب التسارع والقوة المحصلة', defaultQuestion: 'اشرح قوانين نيوتن الثلاثة في الحركة مع ذكر القوانين الرياضية وحساب التسارع والقوة.' },
      { id: 'mid_s_3', title: 'الخلية وعملياتها الحيوية والبناء الضوئي والتنفس الخلوي', chapter: 'الوحدة الأولى: دراسة الحياة', summary: 'كتاب العلوم — تركيب الخلية النباتية والحيوانية والبناء الضوئي', defaultQuestion: 'اشرح عمليتي البناء الضوئي والتنفس الخلوي في الخلية الحية والمعادلات الخاصة بهما.' },
    ],
    arabic: [
      { id: 'mid_a_1', title: 'المستثنى بـ (إلا، غير، سوى) وأحكام إعرابه', chapter: 'الوحدة النحوية: أساليب الاستثناء', summary: 'كتاب لغتي الخالدة — أركان الاستثناء وأحكام المستثنى التام والمفرغ', defaultQuestion: 'اشرح أسلوب الاستثناء وأحكام إعراب المستثنى بـ (إلا، غير، سوى) بالتفصيل مع شواهد الكتاب.' },
      { id: 'mid_a_2', title: 'اسم الفاعل واسم المفعول وصياغتهما وعملهما', chapter: 'الوحدة الصرفية: المشتقات', summary: 'كتاب لغتي الخالدة — صياغة المشتقات من الفعل الثلاثي وغير الثلاثي', defaultQuestion: 'اشرح صياغة اسم الفاعل واسم المفعول من الفعل الثلاثي وفوق الثلاثي مع أمثلة وتطبيقات الكتاب.' },
    ],
    english: [
      { id: 'mid_e_1', title: 'Simple Present vs Present Progressive', chapter: 'Super Goal — Grammar', summary: 'Super Goal — Present tenses', defaultQuestion: 'اشرح الفرق بين Simple Present و Present Progressive مع أمثلة محلولة.' },
      { id: 'mid_e_2', title: 'Simple Past (Regular & Irregular Verbs)', chapter: 'Super Goal — Grammar', summary: 'Super Goal — Past tense', defaultQuestion: 'اشرح قاعدة Simple Past للأفعال المنتظمة وغير المنتظمة مع أمثلة محلولة.' },
    ],
  },
  high: {
    math: [
      { id: 'high_m_1', title: 'التبرير والبرهان الرياضي وإثبات تطابق المثلثات', chapter: 'الفصل الأول: التبرير والبرهان', summary: 'كتاب الرياضيات 1 — التبرير الاستقرائي والاستنتاجي وبراهين التطابق SSS, SAS, ASA, AAS', defaultQuestion: 'اشرح حالات تطابق المثلثات الأربع وكيفية كتابة البرهان ذا العمودين بدقة من كتاب الرياضيات.' },
      { id: 'high_m_2', title: 'العلاقات والدوال الأسية واللوغاريتمية وحل المعادلات', chapter: 'الفصل الثاني: الدوال الأسية واللوغاريتمات', summary: 'كتاب الرياضيات 2 — خصائص اللوغاريتمات وحل المعادلات الأسية', defaultQuestion: 'اشرح خصائص اللوغاريتمات وكيفية حل المعادلات الأسية واللوغاريتمية بالخطوات والقوانين الرياضية.' },
      { id: 'high_m_3', title: 'المتطابقات المثلثية ومعادلاتها وقوانين جيب التمام', chapter: 'الفصل الثالث: حساب المثلثات', summary: 'كتاب الرياضيات 3 — متطابقات فيثاغورس ومجموع الزاويتين وضعف الزاوية', defaultQuestion: 'اشرح كيفية إثبات صحة المتطابقات المثلثية باستخدام متطابقات فيثاغورس ومتطابقات ضعف الزاوية.' },
      { id: 'high_m_4', title: 'مبادئ التفاضل والتكامل وإيجاد النهايات والمشتقة', chapter: 'الفصل الرابع: النهايات والاشتقاق', summary: 'كتاب الرياضيات 3 — حساب النهايات وقواعد الاشتقاق الأساسية والمماس', defaultQuestion: 'اشرح قواعد الاشتقاق الأساسية (مشتقة القوة، الثابت، المجموع، والضرب) مع مسائل تطبيقية.' },
    ],
    physics: [
      { id: 'high_p_1', title: 'معادلات الحركة بتسارع منتظم في خط مستقيم', chapter: 'الفصل الثالث: الحركة المتسارعة', summary: 'كتاب الفيزياء 1 — معادلات الحركة الخطية الثلاث وتطبيقاتها الحسابية', defaultQuestion: 'اشرح معادلات الحركة الخطية الثلاث بتسارع منتظم مع دلالات الرموز وحل مسألة حسابية مفصلة.' },
      { id: 'high_p_2', title: 'قوانين نيوتن وحساب القوة العمودية وقوة الاحتكاك', chapter: 'الفصل الرابع: القوى في بعد واحد', summary: 'كتاب الفيزياء 1 — القانون الثاني لنيوتن والجاذبية وقوى الاحتكاك السكوني والحركي', defaultQuestion: 'اشرح كيفية حساب قوة الاحتكاك والقوة المحصلة باستخدام قانون نيوتن الثاني ومخطط الجسم الحر.' },
      { id: 'high_p_3', title: 'الشغل والطاقة وقانون حفظ الطاقة الميكانيكية', chapter: 'الفصل الخامس: الطاقة وحفظها', summary: 'كتاب الفيزياء 2 — الشغل وطاقة الحركة وطاقة الوضع وحفظ الطاقة', defaultQuestion: 'اشرح قانون حفظ الطاقة الميكانيكية والعلاقة بين الشغل والتغير في طاقة الحركة.' },
    ],
    chemistry: [
      { id: 'high_c_1', title: 'الحسابات الكيميائية وحساب عدد المولات والكتلة المولية', chapter: 'الفصل الخامس: المول', summary: 'كتاب الكيمياء 1 — الكتلة والمول وقانون أفوجادرو والنسبة المئوية بالكتلة', defaultQuestion: 'اشرح بالتفصيل قانون حساب عدد المولات والكتلة المولية مع مسألة حسابية كاملة الخطوات.' },
      { id: 'high_c_2', title: 'الروابط الأيونية والتساهمية وتسمية المركبات الكيميائية', chapter: 'الفصل الرابع: الروابط الكيميائية', summary: 'كتاب الكيمياء 1 — الكهروسالبية وتكوين الرابطة التساهمية والأيونية وتراكيب لويس', defaultQuestion: 'اشرح الفرق بين الرابطة الأيونية والرابطة التساهمية وكيفية رسم تراكيب لويس لجزيئات المركبات.' },
    ],
    biology: [
      { id: 'high_b_1', title: 'تركيب الخلية والتنفس الخلوي ودورة كريبس', chapter: 'الفصل الثاني: الطاقة الخلوية', summary: 'كتاب الأحياء 1 — التحلل السكري ودورة كريبس وسلسلة نقل الإلكترون', defaultQuestion: 'اشرح مراحل التنفس الخلوي في الخلية الحية وإنتاج جزيئات ATP بالتفصيل.' },
      { id: 'high_b_2', title: 'الوراثة الجزيئية وتضاعف الحمض النووي DNA وتخليق البروتين', chapter: 'الفصل الثامن: الوراثة المعقدة والـ DNA', summary: 'كتاب الأحياء 2 — تضاعف DNA وبناء RNA وتخليق البروتينات في الخلية', defaultQuestion: 'اشرح خطوات تضاعف الـ DNA وترجمة الشفرة الوراثية لبناء البروتين في الخلية.' },
    ],
    english: [
      { id: 'high_e_1', title: 'Present Perfect vs Simple Past', chapter: 'Mega Goal — Grammar', summary: 'Mega Goal — Perfect & past tenses', defaultQuestion: 'اشرح الفرق بين Present Perfect و Simple Past مع استخدام since و for وأمثلة محلولة.' },
      { id: 'high_e_2', title: 'Passive Voice & Conditionals', chapter: 'Mega Goal — Grammar', summary: 'Mega Goal — Grammar structures', defaultQuestion: 'اشرح قاعدة Passive Voice (المبني للمجهول) مع أمثلة محلولة.' },
    ],
  },
};

export function getKottbyLessonsForSelection(stage: StageKey, subjectId: string): KottbyDirectLesson[] {
  const stageLessons = KOTTBY_CORE_LESSONS[stage];
  if (stageLessons && stageLessons[subjectId]) {
    return stageLessons[subjectId];
  }
  return [];
}

export const SUBJECTS_LIST: SubjectItem[] = [
  {
    id: 'math',
    name: 'الرياضيات',
    englishName: 'Mathematics',
    iconName: 'Calculator',
    color: 'from-blue-600 to-indigo-700',
    stages: ['elementary', 'middle', 'high'],
    description: 'الجبر، الهندسة، التفاضل والتكامل، الإحصاء، وحل المسائل خطوة بخطوة',
    specialtyType: 'math_physics',
    division: 'scientific',
  },
  {
    id: 'physics',
    name: 'الفيزياء',
    englishName: 'Physics',
    iconName: 'Atom',
    color: 'from-purple-600 to-violet-800',
    stages: ['high'],
    description: 'الميكانيكا، الحركة، القوى، الكهرباء، المغناطيسية، والفيزياء الحديثة',
    specialtyType: 'math_physics',
    division: 'scientific',
  },
  {
    id: 'chemistry',
    name: 'الكيمياء',
    englishName: 'Chemistry',
    iconName: 'FlaskConical',
    color: 'from-amber-600 to-orange-700',
    stages: ['high'],
    description: 'المعادلات الكيميائية، المولات، الروابط، الكيمياء العضوية والحرارية',
    specialtyType: 'bio_science',
    division: 'scientific',
  },
  {
    id: 'biology',
    name: 'الأحياء',
    englishName: 'Biology',
    iconName: 'Dna',
    color: 'from-emerald-600 to-teal-700',
    stages: ['high'],
    description: 'الخلية، الوراثة، علم البيئة، أجهزة جسم الإنسان، والتصنيف الحيوي',
    specialtyType: 'bio_science',
    division: 'scientific',
  },
  {
    id: 'earth_space',
    name: 'علوم الأرض والفضاء',
    englishName: 'Earth & Space Sciences',
    iconName: 'Globe2',
    color: 'from-sky-600 to-blue-800',
    stages: ['high'],
    description: 'الجيولوجيا، النظام الشمسي، الفضاء، والظواهر المناخية',
    specialtyType: 'bio_science',
    division: 'scientific',
  },
  {
    id: 'science',
    name: 'العلوم العامة',
    englishName: 'General Science',
    iconName: 'Microscope',
    color: 'from-teal-600 to-emerald-700',
    stages: ['elementary', 'middle'],
    description: 'علوم الأرض، المادة وتغيراتها، الفضاء، الكائنات الحية، والظواهر الطبيعية',
    specialtyType: 'bio_science',
    division: 'common',
  },
  {
    id: 'english',
    name: 'اللغة الإنجليزية',
    englishName: 'English (Mega / Super Goal)',
    iconName: 'Languages',
    color: 'from-rose-600 to-pink-700',
    stages: ['elementary', 'middle', 'high'],
    description: 'Grammar, Vocabulary, Reading, Pronunciation & Translation rules',
    specialtyType: 'english',
    division: 'common',
  },
  {
    id: 'arabic',
    name: 'اللغة العربية (لغتي / الكفايات)',
    englishName: 'Arabic Language (Grammar & Skills)',
    iconName: 'BookOpen',
    color: 'from-emerald-700 to-green-800',
    stages: ['elementary', 'middle', 'high'],
    description: 'النحو والإعراب، الصرف، الإملاء، وتحليل الجمل والنصوص',
    specialtyType: 'arabic',
    division: 'common',
  },
  {
    id: 'literature',
    name: 'الدراسات الأدبية والبلاغة والنقد',
    englishName: 'Arabic Literature & Rhetoric',
    iconName: 'BookOpenCheck',
    color: 'from-amber-800 to-yellow-900',
    stages: ['high'],
    description: 'الشعر والنثر العربي، الصور البيانية، المحسنات البديعية، والنقد الأدبي',
    specialtyType: 'arabic',
    division: 'literary',
  },
  {
    id: 'islamic',
    name: 'الدراسات الإسلامية',
    englishName: 'Islamic Studies',
    iconName: 'Moon',
    color: 'from-amber-700 to-yellow-800',
    stages: ['elementary', 'middle', 'high'],
    description: 'القرآن الكريم وتفسيره، التوحيد، الفقه والسلوك، والحديث الشريف',
    specialtyType: 'general',
    division: 'common',
  },
  {
    id: 'law',
    name: 'مبادئ القانون والأنظمة',
    englishName: 'Principles of Law & Regulations',
    iconName: 'BookOpen',
    color: 'from-stone-700 to-neutral-900',
    stages: ['high'],
    description: 'الأنظمة السعودية، الحقوق والواجبات، والعقود واللوائح التنظيمية',
    specialtyType: 'general',
    division: 'literary',
  },
  {
    id: 'business_admin',
    name: 'مبادئ الإدارة والأعمال والمالية',
    englishName: 'Business Administration & Finance',
    iconName: 'Calculator',
    color: 'from-blue-700 to-slate-800',
    stages: ['high'],
    description: 'التخطيط الإداري، المحاسبة، التسويق، وإدارة المشاريع والاستثمار',
    specialtyType: 'general',
    division: 'literary',
  },
  {
    id: 'social',
    name: 'الدراسات الاجتماعية والمواطنة',
    englishName: 'Social & National Studies',
    iconName: 'Globe2',
    color: 'from-cyan-600 to-sky-800',
    stages: ['elementary', 'middle', 'high'],
    description: 'تاريخ المملكة وجغرافيتها، رؤية السعودية 2030، والمواطنة الصالحة',
    specialtyType: 'general',
    division: 'common',
  },
  {
    id: 'digital_skills',
    name: 'المهارات والتقنية الرقمية',
    englishName: 'Digital & Computing Skills',
    iconName: 'Code',
    color: 'from-indigo-600 to-blue-800',
    stages: ['elementary', 'middle', 'high'],
    description: 'البرمجة بلغة بايثون، الخوارزميات، الذكاء الاصطناعي، والأمن السيبراني',
    specialtyType: 'general',
    division: 'common',
  },
  {
    id: 'critical_thinking',
    name: 'التفكير الناقد',
    englishName: 'Critical Thinking',
    iconName: 'BrainCircuit',
    color: 'from-fuchsia-600 to-purple-800',
    stages: ['middle', 'high'],
    description: 'الاستدلال المنطقي، التمييز بين الحقائق والآراء، وفنون الإقناع والحوار',
    specialtyType: 'general',
    division: 'common',
  },
];

export const SAMPLE_QUESTIONS: SampleQuestion[] = [
  {
    id: 'sample_math_pythagoras',
    title: 'رياضيات — تطبيق نظرية فيثاغورس (الثاني متوسط)',
    stage: 'middle',
    grade: 'الصف الثاني متوسط',
    subject: 'math',
    category: 'الرياضيات',
    text: 'في المثلث القائم الزاوية، إذا كان طول أحد ضلعي القائمة ٦ سم وطول الضلع الآخر ٨ سم، فما هو طول الوتر؟ وضّح القانون والخطوات بالتفصيل.',
  },
  {
    id: 'sample_physics_motion',
    title: 'فيزياء — حساب التسارع والسرعة النهائية (القسم العلمي — ثانوي)',
    stage: 'high',
    grade: 'الثاني ثانوي — المسار العلمي (العام)',
    subject: 'physics',
    category: 'الفيزياء (القسم العلمي)',
    text: 'انطلقت سيارة من السكون بتسارع منتظم مقداره 3 m/s² لمدة 6 ثوانٍ. احسب السرعة النهائية للسيارة والمسافة المقطوعة خلال هذه الفترة مع ذكر القوانين المستخدمة.',
  },
  {
    id: 'sample_chem_moles',
    title: 'كيمياء — حساب عدد المولات والكتلة المولية (القسم العلمي)',
    stage: 'high',
    grade: 'الأول ثانوي (السنة الأولى المشتركة)',
    subject: 'chemistry',
    category: 'الكيمياء (القسم العلمي)',
    text: 'احسب عدد مولات 88 جرام من غاز ثاني أكسيد الكربون (CO2)، علماً بأن الكتل الذرية: C = 12 g/mol, O = 16 g/mol.',
  },
  {
    id: 'sample_bio_photosynthesis',
    title: 'أحياء/علوم — عملية البناء الضوئي في النباتات',
    stage: 'middle',
    grade: 'الصف الثاني متوسط',
    subject: 'science',
    category: 'العلوم والأحياء',
    text: 'اشرح باختصار كيف يصنع النبات غذاءه من خلال عملية البناء الضوئي؟ وما هي المواد الداخلة والناتجة؟ واربط ذلك بأهمية التشجير والغطاء النباتي في مبادرة السعودية الخضراء.',
  },
  {
    id: 'sample_arabic_grammar',
    title: 'لغة عربية — إعراب كان وأخواتها وجمل المبتدأ والخبر',
    stage: 'elementary',
    grade: 'الصف الخامس الابتدائي',
    subject: 'arabic',
    category: 'اللغة العربية (نحو وإعراب)',
    text: 'أعرب الجملة التالية إعراباً تاماً: "أصبحَ الطالبُ مجتهداً في دروسِهِ"، مع بيان أثر دخول (أصبح) على المبتدأ والخبر.',
  },
  {
    id: 'sample_literature_rhetoric',
    title: 'دراسات أدبية وبلاغة — الاستعارة المكنية والتشبيه البليغ (القسم الأدبي)',
    stage: 'high',
    grade: 'الثاني ثانوي — المسار الأدبي (العلوم الإنسانية)',
    subject: 'literature',
    category: 'الدراسات الأدبية (القسم الأدبي)',
    text: 'وضّح نوع الصورة البيانية وسر جمالها في قول الشاعر: "وإذا العنايةُ لاحظتكَ عيونُها ... نمْ فالمخاوفُ كلّهنّ أمانُ"، مع التفريق بين الاستعارة والتشبيه.',
  },
  {
    id: 'sample_english_grammar',
    title: 'English — Present Perfect vs Simple Past (Mega Goal 2)',
    stage: 'high',
    grade: 'الثاني ثانوي — المسار العلمي (العام)',
    subject: 'english',
    category: 'اللغة الإنجليزية',
    text: 'Explain the difference between "I have visited Riyadh" and "I visited Riyadh last year". What is the grammar rule, meaning, correct pronunciation, and how do we use since/for?',
  },
  {
    id: 'sample_business_admin',
    title: 'إدارة الأعمال والمالية — مفهوم دراسة الجدوى وتكلفة الفرصة البديلة (القسم الأدبي)',
    stage: 'high',
    grade: 'الثاني ثانوي — مسار إدارة الأعمال',
    subject: 'business_admin',
    category: 'إدارة الأعمال (القسم الأدبي)',
    text: 'ما هو مفهوم تكلفة الفرصة البديلة (Opportunity Cost) في إدارة الأعمال والمشاريع الاستثمارية؟ اذكر مثالاً تطبيقياً من بيئة الأعمال في المملكة.',
  },
];
