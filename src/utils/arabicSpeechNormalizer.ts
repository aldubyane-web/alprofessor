// Specialized Arabic Pedagogical Speech & Pronunciation Normalizer
// Designed specifically for the Saudi Curriculum to achieve 100% pronunciation accuracy
// for math formulas, numbers, fractions, units, and pedagogical pauses.

export function numberToArabicWords(num: number): string {
  if (isNaN(num)) return '';
  if (num === 0) return 'صفر';
  if (num < 0) return 'سالب ' + numberToArabicWords(Math.abs(num));

  const units = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة'];
  const teens = [
    'عشرة',
    'أحد عشر',
    'اثنا عشر',
    'ثلاثة عشر',
    'أربعة عشر',
    'خمسة عشر',
    'ستة عشر',
    'سبعة عشر',
    'ثمانية عشر',
    'تسعة عشر',
  ];
  const tens = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
  const hundreds = [
    '',
    'مئة',
    'مئتان',
    'ثلاثمئة',
    'أربعمئة',
    'خمسمئة',
    'ستمئة',
    'سبعمئة',
    'ثمانمئة',
    'تسعمئة',
  ];

  if (num < 10) return units[num];
  if (num < 20) return teens[num - 10];
  if (num < 100) {
    const u = num % 10;
    const t = Math.floor(num / 10);
    return u === 0 ? tens[t] : units[u] + ' و' + tens[t];
  }
  if (num < 1000) {
    const h = Math.floor(num / 100);
    const rem = num % 100;
    return rem === 0 ? hundreds[h] : hundreds[h] + ' و' + numberToArabicWords(rem);
  }
  if (num < 1000000) {
    const th = Math.floor(num / 1000);
    const rem = num % 1000;
    let thWord = '';
    if (th === 1) {
      thWord = 'ألف';
    } else if (th === 2) {
      thWord = 'ألفان';
    } else if (th <= 10) {
      thWord = numberToArabicWords(th) + ' آلاف';
    } else {
      thWord = numberToArabicWords(th) + ' ألفاً';
    }
    return rem === 0 ? thWord : thWord + ' و' + numberToArabicWords(rem);
  }

  return String(num);
}

// Convert fractions to standard Arabic phonetic names
export function fractionToArabic(numerator: number, denominator: number): string {
  if (denominator === 2 && numerator === 1) return 'نصف';
  if (denominator === 2 && numerator === 2) return 'واحد صحيح';
  if (denominator === 3 && numerator === 1) return 'ثلث';
  if (denominator === 3 && numerator === 2) return 'ثلثان';
  if (denominator === 4 && numerator === 1) return 'ربع';
  if (denominator === 4 && numerator === 2) return 'نصف';
  if (denominator === 4 && numerator === 3) return 'ثلاثة أرباع';
  if (denominator === 5 && numerator === 1) return 'خُمس';
  if (denominator === 5 && numerator === 2) return 'خُمسَان';
  if (denominator === 5 && numerator === 3) return 'ثلاثة أخماس';
  if (denominator === 5 && numerator === 4) return 'أربعة أخماس';
  if (denominator === 6 && numerator === 1) return 'سُدس';
  if (denominator === 6 && numerator === 5) return 'خمسة أسداس';
  if (denominator === 8 && numerator === 1) return 'ثُمن';
  if (denominator === 8 && numerator === 3) return 'ثلاثة أثمان';
  if (denominator === 8 && numerator === 5) return 'خمسة أثمان';
  if (denominator === 8 && numerator === 7) return 'سبعة أثمان';
  if (denominator === 10 && numerator === 1) return 'عُشر';

  const numWord = numberToArabicWords(numerator);
  const denWord = numberToArabicWords(denominator);
  return `${numWord} على ${denWord}`;
}

// Complete pedagogical normalizer for Arabic speech synthesis
export function normalizeArabicForSpeech(text: string): string {
  if (!text) return '';

  let s = text;

  // 1. Remove Markdown headers, bold, italics, code delimiters, citations
  s = s
    .replace(/```[\s\S]*?```/g, ' كود برمجي ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[*#_~[\](){}]/g, ' ')
    .replace(/https?:\/\/[^\s]+/g, '')
    .replace(/\|\s*[-:]+\s*\|/g, ' ')
    .replace(/\|/g, ' ، ');

  // 2. Normalize Hijri and Gregorian years
  // e.g. عام 1446هـ or 1446هـ -> عام ألف وأربعمئة وستة وأربعون هجرية
  s = s.replace(/(?:عام\s*)?(\d{3,4})\s*(?:هـ|هـ\b|هجرية)/g, (_, y) => {
    return 'عام ' + numberToArabicWords(parseInt(y, 10)) + ' هجرية';
  });
  s = s.replace(/(?:عام\s*)?(\d{4})\s*(?:م|م\b|ميلادية)/g, (_, y) => {
    return 'عام ' + numberToArabicWords(parseInt(y, 10)) + ' ميلادية';
  });

  // 3. Normalize LaTeX fractions: \frac{a}{b}
  s = s.replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, (_, a, b) => {
    const numA = parseInt(a.trim(), 10);
    const numB = parseInt(b.trim(), 10);
    if (!isNaN(numA) && !isNaN(numB)) {
      return fractionToArabic(numA, numB);
    }
    return `${a.trim()} على ${b.trim()}`;
  });

  // 4. Common standard textual fractions: 1/2, 3/4, etc.
  s = s.replace(/(\d+)\/(\d+)/g, (_, a, b) => {
    const numA = parseInt(a, 10);
    const numB = parseInt(b, 10);
    if (!isNaN(numA) && !isNaN(numB) && numB > 0) {
      return fractionToArabic(numA, numB);
    }
    return `${a} على ${b}`;
  });

  // 5. Decimal numbers: 3.5 -> ثلاثة فاصلة خمسة
  s = s.replace(/(\d+)\.(\d+)/g, (_, intPart, decPart) => {
    const w1 = numberToArabicWords(parseInt(intPart, 10));
    const w2 = numberToArabicWords(parseInt(decPart, 10));
    return `${w1} فاصلة ${w2}`;
  });

  // 6. Powers and Exponents: س² -> سين تربيع, س^2 -> سين تربيع, 5³ -> خمسة تكعيب
  s = s.replace(/([سصعنxyzabAB])\^2/gi, '$1 تربيع');
  s = s.replace(/([سصعنxyzabAB])\^3/gi, '$1 تكعيب');
  s = s.replace(/([سصعنxyzabAB])²/gi, '$1 تربيع');
  s = s.replace(/([سصعنxyzabAB])³/gi, '$1 تكعيب');
  s = s.replace(/(\d+)²/g, (_, d) => numberToArabicWords(parseInt(d, 10)) + ' تربيع');
  s = s.replace(/(\d+)³/g, (_, d) => numberToArabicWords(parseInt(d, 10)) + ' تكعيب');

  // 7. Math square roots: \sqrt{x} or √x
  s = s.replace(/\\sqrt\{([^}]+)\}/g, ' الجذر التربيعي لـ $1 ');
  s = s.replace(/√(\w+|\d+)/g, ' الجذر التربيعي لـ $1 ');

  // 8. Math Operators & Relations
  s = s.replace(/\\times|\\cdot|×/g, ' ضرب ');
  s = s.replace(/\\div|÷/g, ' تقسيم ');
  s = s.replace(/\\pm/g, ' زائد أو ناقص ');
  s = s.replace(/\\neq|≠/g, ' لا يساوي ');
  s = s.replace(/\\geq|≥/g, ' أكبر من أو يساوي ');
  s = s.replace(/\\leq|≤/g, ' أصغر من أو يساوي ');
  s = s.replace(/\\approx/g, ' تقريباً ');
  s = s.replace(/\\pi/g, ' باي ');
  s = s.replace(/\s*=\s*/g, ' يساوي ');
  s = s.replace(/\s*\+\s*/g, ' زائد ');
  // Match minus when preceded by space or start, and followed by space or digit
  s = s.replace(/(^|\s)-\s*(\d+)/g, (_, pre, d) => `${pre}سالب ${d}`);
  s = s.replace(/\s+-\s+/g, ' ناقص ');
  s = s.replace(/\s*>\s*/g, ' أكبر من ');
  s = s.replace(/\s*<\s*/g, ' أصغر من ');

  // 9. Percentage & Degree
  s = s.replace(/(\d+)\s*%/g, (_, d) => numberToArabicWords(parseInt(d, 10)) + ' بالمئة');
  s = s.replace(/%/g, ' بالمئة ');
  s = s.replace(/(\d+)\s*°(?:C|م)?/gi, (_, d) => numberToArabicWords(parseInt(d, 10)) + ' درجة مئوية');

  // 10. Educational Units of Measurement (المنهج السعودي)
  s = s.replace(/(\d+)\s*(?:سم²|cm²)/gi, (_, d) => numberToArabicWords(parseInt(d, 10)) + ' سنتيمتر مربع');
  s = s.replace(/(\d+)\s*(?:سم³|cm³)/gi, (_, d) => numberToArabicWords(parseInt(d, 10)) + ' سنتيمتر مكعب');
  s = s.replace(/(\d+)\s*(?:م²|m²)/gi, (_, d) => numberToArabicWords(parseInt(d, 10)) + ' متر مربع');
  s = s.replace(/(\d+)\s*(?:م³|m³)/gi, (_, d) => numberToArabicWords(parseInt(d, 10)) + ' متر مكعب');
  s = s.replace(/(\d+)\s*(?:سم|cm)\b/gi, (_, d) => numberToArabicWords(parseInt(d, 10)) + ' سنتيمتر');
  s = s.replace(/(\d+)\s*(?:ملم|mm)\b/gi, (_, d) => numberToArabicWords(parseInt(d, 10)) + ' مليمتر');
  s = s.replace(/(\d+)\s*(?:كم|km)\b/gi, (_, d) => numberToArabicWords(parseInt(d, 10)) + ' كيلومتر');
  s = s.replace(/(\d+)\s*(?:كجم|kg)\b/gi, (_, d) => numberToArabicWords(parseInt(d, 10)) + ' كيلوجرام');
  s = s.replace(/(\d+)\s*(?:جم|g)\b/gi, (_, d) => numberToArabicWords(parseInt(d, 10)) + ' جرام');
  s = s.replace(/(\d+)\s*(?:مل|ml)\b/gi, (_, d) => numberToArabicWords(parseInt(d, 10)) + ' مليلتر');
  s = s.replace(/(\d+)\s*(?:لتر|L)\b/gi, (_, d) => numberToArabicWords(parseInt(d, 10)) + ' لتر');
  s = s.replace(/(\d+)\s*(?:ثواني|ثانية|ث)\b/g, (_, d) => numberToArabicWords(parseInt(d, 10)) + ' ثوانٍ');
  s = s.replace(/(\d+)\s*(?:دقائق|دقيقة|د)\b/g, (_, d) => numberToArabicWords(parseInt(d, 10)) + ' دقيقة');
  s = s.replace(/(\d+)\s*(?:ساعات|ساعة)\b/g, (_, d) => numberToArabicWords(parseInt(d, 10)) + ' ساعة');

  // 11. Remaining isolated digits -> convert to Arabic words
  s = s.replace(/\b(\d+)\b/g, (match) => {
    const n = parseInt(match, 10);
    return isNaN(n) ? match : numberToArabicWords(n);
  });

  // 12. Arabic Math Variables Pronunciation
  s = s.replace(/\bس\b/g, 'المتغير سين');
  s = s.replace(/\bص\b/g, 'المتغير صاد');
  s = s.replace(/\bع\b/g, 'عين');
  s = s.replace(/\bن\b/g, 'نون');

  // 13. Punctuation and Pausing Rhythm for Teacher Tone
  // Ensure polite breaks after transition keywords
  s = s
    .replace(/(?:الخطوة الأولى|أولاً)[:：]?/g, 'الخطوة الأولى، ')
    .replace(/(?:الخطوة الثانية|ثانياً)[:：]?/g, 'الخطوة الثانية، ')
    .replace(/(?:الخطوة الثالثة|ثالثاً)[:：]?/g, 'الخطوة الثالثة، ')
    .replace(/(?:الخطوة الرابعة|رابعاً)[:：]?/g, 'الخطوة الرابعة، ')
    .replace(/(?:القانون المستخدم|القاعدة الرياضية)[:：]?/g, 'القانون المستخدم هو: ')
    .replace(/(?:النتيجة النهائية|الإجابة النهائية)[:：]?/g, 'والنتيجة النهائية هي: ')
    .replace(/(?:نصيحة البروفيسور|تذكر دائماً)[:：]?/g, 'ونصيحة المعلم لك: ');

  // 14. Clean multiple spaces, ensure smooth commas
  s = s
    .replace(/[،,]\s*[،,]+/g, '، ')
    .replace(/\s+([.،!؟:])/g, '$1 ')
    .replace(/\s+/g, ' ')
    .trim();

  return s;
}

// Split into natural breath sentences for paced reading and synchronized highlighting
export function splitTextIntoSentences(text: string): string[] {
  if (!text) return [];

  // Split on periods, Arabic commas, question marks, exclamation, and colons
  const rawParts = text.split(/(?<=[.!؟:\n])\s+|(?<=،\s+)/);

  const sentences: string[] = [];
  let buffer = '';

  for (const part of rawParts) {
    const trimmed = part.trim();
    if (!trimmed) continue;

    if (buffer.length + trimmed.length < 90 && !/[.!؟\n]/.test(buffer)) {
      buffer = buffer ? `${buffer} ${trimmed}` : trimmed;
    } else {
      if (buffer) sentences.push(buffer);
      buffer = trimmed;
    }
  }

  if (buffer) {
    sentences.push(buffer);
  }

  return sentences.length > 0 ? sentences : [text];
}
