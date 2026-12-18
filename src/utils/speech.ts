// Specialized Bilingual Dual-Engine Speech System for «البروفيسور المُعلّم»
// Engineered to achieve 100% pronunciation accuracy, pedagogical warmth, and complete user control.

import { normalizeArabicForSpeech, splitTextIntoSentences } from './arabicSpeechNormalizer';

export type SpeechLanguage = 'ar-SA' | 'en-US';
export type AudioEngine = 'ai' | 'device' | 'auto';
export type VoiceGender = 'male' | 'female';

export interface SpeechState {
  isPlaying: boolean;
  isPaused: boolean;
  isLoadingAudio: boolean;
  currentLang: SpeechLanguage;
  voiceGender: VoiceGender;
  rate: number;
  engine: AudioEngine;
  activeEngine: 'ai' | 'device' | null;
  currentText: string;
  normalizedText: string;
  progress: number; // 0 to 100
  sentences: string[];
  currentSentenceIndex: number;
  activeSentence: string;
  errorMessage?: string | null;
}

// Convert 16-bit PCM (24kHz Mono) from Gemini TTS into a valid playable WAV Blob
export function pcmToWavBlob(
  pcmData: Uint8Array,
  sampleRate = 24000,
  numChannels = 1,
  bitsPerSample = 16
): Blob {
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmData.length;
  const headerSize = 44;
  const totalSize = headerSize + dataSize;
  const buffer = new ArrayBuffer(totalSize);
  const view = new DataView(buffer);

  function writeString(offset: number, str: string) {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  }

  // RIFF identifier
  writeString(0, 'RIFF');
  view.setUint32(4, totalSize - 8, true);
  writeString(8, 'WAVE');

  // fmt sub-chunk
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM format = 1
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);

  // data sub-chunk
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  // Copy PCM bytes into WAV body
  new Uint8Array(buffer, 44).set(pcmData);

  return new Blob([buffer], { type: 'audio/wav' });
}

export class ProfessorSpeaker {
  private static synth: SpeechSynthesis | null = typeof window !== 'undefined' ? window.speechSynthesis : null;
  private static currentAudioEl: HTMLAudioElement | null = null;
  private static currentBlobUrl: string | null = null;
  private static currentUtterance: SpeechSynthesisUtterance | null = null;
  private static currentText: string = '';
  private static normalizedText: string = '';
  private static currentLang: SpeechLanguage = 'ar-SA';
  private static voiceGender: VoiceGender = 'male';
  private static rate: number = 0.95; // Default to comfortable, pedagogical teacher pacing
  private static preferredEngine: AudioEngine = 'auto';
  private static activeEngine: 'ai' | 'device' | null = null;
  private static isLoadingAudio: boolean = false;
  private static progress: number = 0;
  private static sentences: string[] = [];
  private static currentSentenceIndex: number = 0;
  private static listeners: Set<(state: SpeechState) => void> = new Set();
  private static audioCache: Map<string, string> = new Map();

  static {
    // Restore persistent voice gender and speed preferences
    if (typeof window !== 'undefined') {
      try {
        const savedGender = localStorage.getItem('prof_voice_gender') as VoiceGender | null;
        if (savedGender === 'male' || savedGender === 'female') {
          this.voiceGender = savedGender;
        }
        const savedRate = localStorage.getItem('prof_speech_rate');
        if (savedRate) {
          const parsed = parseFloat(savedRate);
          if (!isNaN(parsed) && parsed >= 0.5 && parsed <= 2.0) {
            this.rate = parsed;
          }
        }
      } catch {
        // Safe fallback
      }

      if ('speechSynthesis' in window) {
        const loadVoices = () => {
          window.speechSynthesis.getVoices();
        };
        loadVoices();
        if (window.speechSynthesis.onvoiceschanged !== undefined) {
          window.speechSynthesis.onvoiceschanged = loadVoices;
        }
      }
    }
  }

  public static isSupported(): boolean {
    return true;
  }

  public static subscribe(listener: (state: SpeechState) => void): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private static notify() {
    const state = this.getState();
    this.listeners.forEach((listener) => {
      try {
        listener(state);
      } catch (err) {
        console.error('Speech listener error:', err);
      }
    });
  }

  public static getState(): SpeechState {
    const isAudioPlaying = !!(this.currentAudioEl && !this.currentAudioEl.paused && !this.currentAudioEl.ended);
    const isSynthPlaying = !!(this.synth && this.synth.speaking && !this.synth.paused);
    const isAudioPaused = !!(
      this.currentAudioEl &&
      this.currentAudioEl.paused &&
      this.currentAudioEl.currentTime > 0 &&
      !this.currentAudioEl.ended
    );
    const isSynthPaused = !!(this.synth && this.synth.paused);

    const activeSentence =
      this.sentences.length > 0 && this.currentSentenceIndex < this.sentences.length
        ? this.sentences[this.currentSentenceIndex]
        : '';

    return {
      isPlaying: isAudioPlaying || isSynthPlaying,
      isPaused: isAudioPaused || isSynthPaused,
      isLoadingAudio: this.isLoadingAudio,
      currentLang: this.currentLang,
      voiceGender: this.voiceGender,
      rate: this.rate,
      engine: this.preferredEngine,
      activeEngine: this.activeEngine,
      currentText: this.currentText,
      normalizedText: this.normalizedText,
      progress: this.progress,
      sentences: this.sentences,
      currentSentenceIndex: this.currentSentenceIndex,
      activeSentence,
    };
  }

  public static setVoiceGender(newGender: VoiceGender) {
    if (this.voiceGender === newGender) return;
    this.voiceGender = newGender;
    try {
      localStorage.setItem('prof_voice_gender', newGender);
    } catch {
      // Ignore
    }

    // If currently playing, restart playback seamlessly with the newly selected voice
    if (this.getState().isPlaying) {
      const text = this.currentText;
      const lang = this.currentLang;
      this.stop();
      setTimeout(() => {
        this.speak(text, lang, this.rate, this.voiceGender);
      }, 50);
    } else {
      this.notify();
    }
  }

  public static getVoiceGender(): VoiceGender {
    return this.voiceGender;
  }

  public static setPreferredEngine(engine: AudioEngine) {
    this.preferredEngine = engine;
    this.notify();
  }

  public static setRate(newRate: number) {
    this.rate = Math.max(0.6, Math.min(2.0, newRate));
    try {
      localStorage.setItem('prof_speech_rate', String(this.rate));
    } catch {
      // Ignore
    }

    // Live update rate on active HTML Audio
    if (this.currentAudioEl) {
      this.currentAudioEl.playbackRate = this.rate;
    }

    // Live update on speech synthesis
    if (this.synth && this.synth.speaking) {
      const text = this.currentText;
      const lang = this.currentLang;
      const currentIdx = this.currentSentenceIndex;
      this.stop();
      setTimeout(() => {
        this.speak(text, lang, this.rate, this.voiceGender, currentIdx);
      }, 50);
    } else {
      this.notify();
    }
  }

  public static getRate(): number {
    return this.rate;
  }

  public static stop() {
    // 1. Stop audio element
    if (this.currentAudioEl) {
      this.currentAudioEl.pause();
      this.currentAudioEl.currentTime = 0;
      this.currentAudioEl = null;
    }

    // 2. Stop speech synthesis
    if (this.synth) {
      this.synth.cancel();
      this.currentUtterance = null;
    }

    this.isLoadingAudio = false;
    this.activeEngine = null;
    this.progress = 0;
    this.currentSentenceIndex = 0;
    this.notify();
  }

  public static pause() {
    if (this.currentAudioEl && !this.currentAudioEl.paused) {
      this.currentAudioEl.pause();
      this.notify();
    } else if (this.synth && this.synth.speaking && !this.synth.paused) {
      this.synth.pause();
      this.notify();
    }
  }

  public static resume() {
    if (this.currentAudioEl && this.currentAudioEl.paused) {
      this.currentAudioEl.play().catch(console.error);
      this.notify();
    } else if (this.synth && this.synth.paused) {
      this.synth.resume();
      this.notify();
    } else if (this.currentText) {
      this.speak(this.currentText, this.currentLang, this.rate, this.voiceGender, this.currentSentenceIndex);
    }
  }

  public static replay() {
    if (this.currentText) {
      const text = this.currentText;
      const lang = this.currentLang;
      const r = this.rate;
      const gender = this.voiceGender;
      this.stop();
      setTimeout(() => {
        this.speak(text, lang, r, gender, 0);
      }, 50);
    }
  }

  // Play a specific sentence from the read-along script
  public static playSentence(index: number) {
    if (index < 0 || index >= this.sentences.length) return;
    const targetSentence = this.sentences[index];
    this.currentSentenceIndex = index;

    // Use device synth for instant single-sentence spot-reading
    this.stop();
    this.activeEngine = 'device';
    this.speakSingleSentence(targetSentence, this.currentLang);
  }

  // Primary Speak method: Neural AI Model first + Seamless Instant Local Fallback
  public static async speak(
    text: string,
    lang: SpeechLanguage = 'ar-SA',
    rate?: number,
    voiceGender?: VoiceGender,
    startFromIndex = 0,
    onStart?: () => void,
    onEnd?: () => void,
    onError?: () => void
  ) {
    if (!text || !text.trim()) return;

    if (rate !== undefined) this.rate = rate;
    if (voiceGender !== undefined) this.voiceGender = voiceGender;
    this.currentLang = lang;
    this.currentText = text;

    // Clean and normalize text to achieve 100% Arabic phonetic precision
    const isArabic = !lang.startsWith('en');
    this.normalizedText = isArabic
      ? normalizeArabicForSpeech(text)
      : text
          .replace(/[#*`_~[\](){}]/g, ' ')
          .replace(/https?:\/\/[^\s]+/g, '')
          .replace(/\s+/g, ' ')
          .trim();

    this.sentences = isArabic
      ? splitTextIntoSentences(this.normalizedText)
      : this.normalizedText.split(/(?<=[.!?:\n])\s+/).filter((s) => s.trim().length > 0);

    this.currentSentenceIndex = Math.min(startFromIndex, Math.max(0, this.sentences.length - 1));

    this.stop();

    // Try AI Gemini Neural Voice if preferredEngine is 'ai' or 'auto'
    if (this.preferredEngine !== 'device') {
      this.isLoadingAudio = true;
      this.notify();

      try {
        const cacheKey = `${lang}_${this.voiceGender}_${this.normalizedText.slice(0, 800)}`;
        let blobUrl = this.audioCache.get(cacheKey);

        if (!blobUrl) {
          const res = await fetch('/api/professor/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: this.normalizedText.slice(0, 1200),
              lang: lang.startsWith('en') ? 'en' : 'ar',
              voiceGender: this.voiceGender,
            }),
          });

          if (res.ok) {
            const data = await res.json();
            if (data.success && data.audioBase64) {
              const binary = atob(data.audioBase64);
              const bytes = new Uint8Array(binary.length);
              for (let i = 0; i < binary.length; i++) {
                bytes[i] = binary.charCodeAt(i);
              }

              let audioBlob: Blob;
              if (data.mimeType && data.mimeType.includes('pcm')) {
                audioBlob = pcmToWavBlob(bytes, 24000, 1, 16);
              } else {
                audioBlob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
              }

              blobUrl = URL.createObjectURL(audioBlob);
              this.audioCache.set(cacheKey, blobUrl);
            }
          }
        }

        if (blobUrl) {
          this.isLoadingAudio = false;
          this.activeEngine = 'ai';
          this.playAudioBlobUrl(blobUrl, onStart, onEnd, onError);
          return;
        }
      } catch (err) {
        console.warn('AI TTS server notice, continuing seamlessly via browser synth:', err);
      }
    }

    // Fallback directly to High-Quality Browser SpeechSynthesis
    this.isLoadingAudio = false;
    this.activeEngine = 'device';
    this.speakViaBrowserSynth(this.sentences, lang, this.currentSentenceIndex, onStart, onEnd, onError);
  }

  // Play audio element from Blob URL with real-time sentence progress synchronization
  private static playAudioBlobUrl(
    blobUrl: string,
    onStart?: () => void,
    onEnd?: () => void,
    onError?: () => void
  ) {
    this.currentBlobUrl = blobUrl;
    const audio = new Audio(blobUrl);
    this.currentAudioEl = audio;
    audio.playbackRate = this.rate;

    audio.onplay = () => {
      this.notify();
      if (onStart) onStart();
    };

    audio.ontimeupdate = () => {
      if (audio.duration) {
        const fraction = audio.currentTime / audio.duration;
        this.progress = fraction * 100;

        // Synchronize active sentence index with audio playback duration
        if (this.sentences.length > 0) {
          const calculatedIndex = Math.min(
            this.sentences.length - 1,
            Math.floor(fraction * this.sentences.length)
          );
          if (calculatedIndex !== this.currentSentenceIndex) {
            this.currentSentenceIndex = calculatedIndex;
          }
        }
        this.notify();
      }
    };

    audio.onended = () => {
      this.currentAudioEl = null;
      this.activeEngine = null;
      this.progress = 100;
      this.currentSentenceIndex = Math.max(0, this.sentences.length - 1);
      this.notify();
      if (onEnd) onEnd();
    };

    audio.onerror = (e) => {
      console.warn('Audio playback error, falling back to local speech engine:', e);
      this.currentAudioEl = null;
      this.activeEngine = 'device';
      this.speakViaBrowserSynth(this.sentences, this.currentLang, this.currentSentenceIndex, onStart, onEnd, onError);
    };

    audio.play().catch((err) => {
      console.warn('Audio play restricted or interrupted:', err);
      this.currentAudioEl = null;
      this.activeEngine = 'device';
      this.speakViaBrowserSynth(this.sentences, this.currentLang, this.currentSentenceIndex, onStart, onEnd, onError);
    });

    this.notify();
  }

  // Helper to pick the best matching browser voice according to target language and gender
  private static selectBrowserVoice(lang: SpeechLanguage, gender: VoiceGender): SpeechSynthesisVoice | null {
    if (!this.synth) return null;
    const voices = this.synth.getVoices();
    if (!voices || voices.length === 0) return null;

    if (lang === 'ar-SA') {
      const arabicVoices = voices.filter((v) => v.lang.startsWith('ar'));

      if (gender === 'female') {
        // Preferred female Arabic voices
        const femaleVoice = arabicVoices.find(
          (v) =>
            v.name.toLowerCase().includes('laila') ||
            v.name.toLowerCase().includes('salma') ||
            v.name.toLowerCase().includes('zeina') ||
            v.name.toLowerCase().includes('fatima') ||
            v.name.toLowerCase().includes('hoda') ||
            v.name.toLowerCase().includes('noura') ||
            v.name.toLowerCase().includes('maryam') ||
            v.name.toLowerCase().includes('female')
        );
        if (femaleVoice) return femaleVoice;
      } else {
        // Preferred male Arabic voices
        const maleVoice = arabicVoices.find(
          (v) =>
            v.name.toLowerCase().includes('maged') ||
            v.name.toLowerCase().includes('tarik') ||
            v.name.toLowerCase().includes('naayf') ||
            v.name.toLowerCase().includes('shakir') ||
            v.name.toLowerCase().includes('hamad') ||
            v.name.toLowerCase().includes('saudi') ||
            v.name.toLowerCase().includes('male')
        );
        if (maleVoice) return maleVoice;
      }

      // Default to any available Arabic voice
      return arabicVoices[0] || null;
    } else {
      // English voices
      const englishVoices = voices.filter((v) => v.lang.startsWith('en'));

      if (gender === 'female') {
        const femaleVoice = englishVoices.find(
          (v) =>
            v.name.toLowerCase().includes('samantha') ||
            v.name.toLowerCase().includes('zira') ||
            v.name.toLowerCase().includes('jenny') ||
            v.name.toLowerCase().includes('female')
        );
        if (femaleVoice) return femaleVoice;
      } else {
        const maleVoice = englishVoices.find(
          (v) =>
            v.name.toLowerCase().includes('daniel') ||
            v.name.toLowerCase().includes('guy') ||
            v.name.toLowerCase().includes('david') ||
            v.name.toLowerCase().includes('male')
        );
        if (maleVoice) return maleVoice;
      }

      return englishVoices[0] || null;
    }
  }

  // Play a single sentence spot-check
  private static speakSingleSentence(sentenceText: string, lang: SpeechLanguage) {
    if (!this.synth) return;
    const utterance = new SpeechSynthesisUtterance(sentenceText);
    utterance.lang = lang;
    utterance.rate = this.rate;
    utterance.pitch = 1.0;

    const voice = this.selectBrowserVoice(lang, this.voiceGender);
    if (voice) utterance.voice = voice;

    utterance.onend = () => {
      this.currentUtterance = null;
      this.activeEngine = null;
      this.notify();
    };

    this.currentUtterance = utterance;
    this.synth.speak(utterance);
    this.notify();
  }

  // Speak via Browser Web Speech Synthesis with natural pauses and sentence progression
  private static speakViaBrowserSynth(
    sentenceList: string[],
    lang: SpeechLanguage,
    startIndex = 0,
    onStart?: () => void,
    onEnd?: () => void,
    onError?: () => void
  ) {
    if (!this.synth) {
      if (onError) onError();
      return;
    }

    const sentences = sentenceList.length > 0 ? sentenceList : [this.normalizedText];
    this.currentSentenceIndex = startIndex;

    const speakNextChunk = () => {
      if (this.currentSentenceIndex >= sentences.length) {
        this.currentUtterance = null;
        this.activeEngine = null;
        this.progress = 100;
        this.notify();
        if (onEnd) onEnd();
        return;
      }

      const chunk = sentences[this.currentSentenceIndex];
      const utterance = new SpeechSynthesisUtterance(chunk);
      utterance.lang = lang;
      utterance.rate = this.rate;
      utterance.pitch = 1.0;

      const voice = this.selectBrowserVoice(lang, this.voiceGender);
      if (voice) utterance.voice = voice;

      utterance.onstart = () => {
        if (this.currentSentenceIndex === startIndex && onStart) {
          onStart();
        }
        this.progress = (this.currentSentenceIndex / sentences.length) * 100;
        this.notify();
      };

      utterance.onend = () => {
        this.currentSentenceIndex++;
        // Short natural breath pause between sentences (120ms)
        setTimeout(() => {
          if (this.activeEngine === 'device') {
            speakNextChunk();
          }
        }, 120);
      };

      utterance.onerror = (e) => {
        if (e.error !== 'canceled' && e.error !== 'interrupted') {
          console.warn('Speech utterance error:', e);
          if (onError) onError();
        }
        this.currentUtterance = null;
        this.notify();
      };

      this.currentUtterance = utterance;
      this.synth!.speak(utterance);
      this.notify();
    };

    speakNextChunk();
  }
}
