import { describe, expect, it } from 'vitest';
import {
  SUBJECT_MAP,
  composeIenLessonQuery,
  gradeLabelAr,
  isIenUrl,
  parseIenLessonCode,
  semesterLabelAr,
  verifyDualSourceAgreement,
} from './ienCode';
import { findIenBookLesson } from './ienBookIndex';

describe('parseIenLessonCode (strict positional regex)', () => {
  it('parses the real textbook code accurately without mistaking prefix PE for the subject', () => {
    const raw = 'https://ien.edu.sa/qr/L-GE-PE-K05-SM1-math-CH2-L6';
    const info = parseIenLessonCode(raw);

    expect(info).not.toBeNull();
    expect(info!.code).toBe('L-GE-PE-K05-SM1-MATH-CH2-L6');
    expect(info!.gradeNumber).toBe(5);
    expect(gradeLabelAr(info!.gradeNumber)).toBe('الصف الخامس');
    expect(info!.semester).toBe(1);
    expect(semesterLabelAr(info!.semester)).toBe('الفصل الدراسي الأول');
    expect(info!.subjectCode).toBe('MATH');
    expect(info!.subjectName).toBe('الرياضيات');
    expect(info!.subjectName).not.toBe('التربية البدنية');
    expect(info!.chapter).toBe(2);
    expect(info!.lesson).toBe(6);
    expect(info!.unit).toBeNull();
    expect(composeIenLessonQuery(info!)).toBe('الرياضيات — الفصل الثاني، الدرس السادس');
  });

  it('handles lowercase/uppercase variants and different optional prefixes', () => {
    const noPrefix = parseIenLessonCode('ien.edu.sa/qr/k05-sm1-MATH-ch2-l6');
    expect(noPrefix).not.toBeNull();
    expect(noPrefix!.code).toBe('K05-SM1-MATH-CH2-L6');
    expect(noPrefix!.subjectName).toBe('الرياضيات');
    expect(noPrefix!.gradeNumber).toBe(5);
    expect(noPrefix!.semester).toBe(1);
    expect(noPrefix!.chapter).toBe(2);
    expect(noPrefix!.lesson).toBe(6);

    const multiPrefix = parseIenLessonCode('http://ien.edu.sa/qr/a-pe-xyz-k08-sm2-blng-ch3-l1');
    expect(multiPrefix).not.toBeNull();
    expect(multiPrefix!.code).toBe('A-PE-XYZ-K08-SM2-BLNG-CH3-L1');
    expect(multiPrefix!.gradeNumber).toBe(8);
    expect(multiPrefix!.semester).toBe(2);
    expect(multiPrefix!.subjectCode).toBe('BLNG');
    expect(multiPrefix!.subjectName).toBe('لغتي');
    expect(multiPrefix!.chapter).toBe(3);
    expect(multiPrefix!.lesson).toBe(1);

    const upperAll = parseIenLessonCode('HTTPS://IEN.EDU.SA/QR/L-GE-PE-K05-SM1-SCIN-CH4-L2');
    expect(upperAll).not.toBeNull();
    expect(upperAll!.subjectCode).toBe('SCIN');
    expect(upperAll!.subjectName).toBe('العلوم');
  });

  it('maps all required subject codes to their exact Arabic names', () => {
    const expected: Record<string, string> = {
      MATH: 'الرياضيات',
      BLNG: 'لغتي',
      ISLM: 'الدراسات الإسلامية',
      SCIN: 'العلوم',
      ENGL: 'اللغة الإنجليزية',
      QURN: 'القرآن الكريم',
      HDTH: 'الحديث',
      FQEH: 'الفقه',
      TWHD: 'التوحيد',
      SOC: 'الدراسات الاجتماعية',
      ART: 'التربية الفنية',
      PE: 'التربية البدنية',
      FML: 'التربية الأسرية',
      DIG: 'المهارات الرقمية',
    };

    for (const [code, arabicName] of Object.entries(expected)) {
      expect(SUBJECT_MAP[code]?.name).toBe(arabicName);
      const parsed = parseIenLessonCode(`https://ien.edu.sa/qr/L-GE-PE-K05-SM1-${code}-CH1-L1`);
      expect(parsed).not.toBeNull();
      expect(parsed!.subjectCode).toBe(code);
      expect(parsed!.subjectName).toBe(arabicName);
    }
  });

  it('displays unknown subject codes verbatim without guessing a name', () => {
    const info = parseIenLessonCode('https://ien.edu.sa/qr/L-GE-PE-K05-SM1-XYZZ-CH2-L6');
    expect(info).not.toBeNull();
    expect(info!.subjectCode).toBe('XYZZ');
    expect(info!.subjectName).toBeNull();
    expect(info!.subjectAppId).toBeNull();
    expect(composeIenLessonQuery(info!, 'الرياضيات')).toBe('XYZZ — الفصل الثاني، الدرس السادس');
  });

  it('rejects non-matching ien.edu.sa URLs instead of guessing coordinates', () => {
    const invalidUrls = [
      'https://ien.edu.sa/qr/L-GE-PE-K05-SM1-math-CH2-L6-EXTRA',
      'https://ien.edu.sa/qr/L-GE-PE-K05-SM1-math-U2-L6',
      'https://ien.edu.sa/qr/random-lesson-slug',
      'https://ien.edu.sa/lesson/12345',
    ];

    for (const url of invalidUrls) {
      expect(isIenUrl(url)).toBe(true);
      expect(parseIenLessonCode(url)).toBeNull();
    }

    expect(isIenUrl('https://example.com/qr/L-GE-PE-K05-SM1-math-CH2-L6')).toBe(false);
    expect(parseIenLessonCode('https://example.com/qr/L-GE-PE-K05-SM1-math-CH2-L6')).toBeNull();
  });
});

describe('verifyDualSourceAgreement (pure dual-source verification)', () => {
  const validInput = {
    ienTitle: 'تقدير نواتج الضرب',
    ienSourceFromIenDomain: true,
    youtubeTitle: 'تقدير نواتج الضرب',
    youtubeOfficialChannel: true,
    youtubeMatchesSubject: true,
    youtubeMatchesGrade: true,
    youtubeHasConflictingCoords: false,
  };

  it('accepts an official title only when both sources agree strictly', () => {
    const res = verifyDualSourceAgreement(validInput);
    expect(res.agreed).toBe(true);
    expect(res.officialTitle).toBe('تقدير نواتج الضرب');
    expect(res.reason).toBe('agreed');
  });

  it('rejects when titles disagree between ien.edu.sa and YouTube', () => {
    const res = verifyDualSourceAgreement({
      ...validInput,
      ienTitle: 'جمع الكسور العشرية وطرحها',
      youtubeTitle: 'تقدير نواتج الضرب',
    });
    expect(res.agreed).toBe(false);
    expect(res.officialTitle).toBeNull();
    expect(res.reason).toBe('title_mismatch');
  });

  it('rejects when either source is missing or not official', () => {
    expect(
      verifyDualSourceAgreement({ ...validInput, ienTitle: null })
    ).toMatchObject({ agreed: false, officialTitle: null, reason: 'missing_ien_title' });

    expect(
      verifyDualSourceAgreement({ ...validInput, ienSourceFromIenDomain: false })
    ).toMatchObject({ agreed: false, officialTitle: null, reason: 'invalid_ien_source' });

    expect(
      verifyDualSourceAgreement({ ...validInput, youtubeTitle: null })
    ).toMatchObject({ agreed: false, officialTitle: null, reason: 'missing_youtube_title' });

    expect(
      verifyDualSourceAgreement({ ...validInput, youtubeOfficialChannel: false })
    ).toMatchObject({ agreed: false, officialTitle: null, reason: 'not_official_youtube_channel' });
  });

  it('rejects subject, grade, or coordinate mismatches', () => {
    expect(
      verifyDualSourceAgreement({ ...validInput, youtubeMatchesSubject: false })
    ).toMatchObject({ agreed: false, officialTitle: null, reason: 'youtube_subject_mismatch' });

    expect(
      verifyDualSourceAgreement({ ...validInput, youtubeMatchesGrade: false })
    ).toMatchObject({ agreed: false, officialTitle: null, reason: 'youtube_grade_mismatch' });

    expect(
      verifyDualSourceAgreement({ ...validInput, youtubeHasConflictingCoords: true })
    ).toMatchObject({ agreed: false, officialTitle: null, reason: 'youtube_coordinate_conflict' });
  });
});

describe('findIenBookLesson (documented official book index)', () => {
  it('matches the real code https://ien.edu.sa/qr/L-GE-PE-K05-SM1-math-CH2-L6 and returns verified title', () => {
    const entry = findIenBookLesson('https://ien.edu.sa/qr/L-GE-PE-K05-SM1-math-CH2-L6');
    expect(entry).not.toBeNull();
    expect(entry!.printed_title).toBe('جمع الكسور العشرية وطرحها');
    expect(entry!.printed_lesson).toBe('2-4');
    expect(entry!.start_page).toBe(59);
  });

  it('matches uppercase MATH variant https://ien.edu.sa/qr/L-GE-PE-K05-SM1-MATH-CH2-L6 case-insensitively', () => {
    const entry = findIenBookLesson('https://ien.edu.sa/qr/L-GE-PE-K05-SM1-MATH-CH2-L6');
    expect(entry).not.toBeNull();
    expect(entry!.printed_title).toBe('جمع الكسور العشرية وطرحها');
    expect(entry!.printed_lesson).toBe('2-4');
    expect(entry!.start_page).toBe(59);
  });

  it('returns null for an unindexed code https://ien.edu.sa/qr/L-GE-PE-K05-SM1-math-CH9-L1', () => {
    expect(findIenBookLesson('https://ien.edu.sa/qr/L-GE-PE-K05-SM1-math-CH9-L1')).toBeNull();
  });
});
