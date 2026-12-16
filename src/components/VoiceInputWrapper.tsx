import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Square, Volume2 } from 'lucide-react';
import { useLanguage } from '@/context/language-context';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export interface VoiceInputWrapperProps {
  value: string;
  onChange: (nextValue: string) => void;
  children: ReactNode;
  disabled?: boolean;
  /** Layout alignment for the compact Mic / Speaker controls relative to the field */
  align?: 'center' | 'top';
  /** Show text labels on larger screens or inside scenario cards */
  showLabels?: boolean;
  className?: string;
}

export function VoiceInputWrapper({
  value,
  onChange,
  children,
  disabled = false,
  align = 'center',
  showLabels = false,
  className = '',
}: VoiceInputWrapperProps) {
  const { lang, tr } = useLanguage();
  const speechLang = lang === 'hi' ? 'hi-IN' : 'en-IN';

  const recognitionCtor = getSpeechRecognitionCtor();
  const isSpeechSupported = Boolean(recognitionCtor);
  const isTtsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [speechError, setSpeechError] = useState('');
  const [speaking, setSpeaking] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);

  // Keep refs synchronized so finalized speech always appends to the latest field value
  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Clean up speech recognition & synthesis on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopDictation = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setListening(false);
    setInterimText('');
  };

  const toggleDictation = () => {
    if (disabled || !isSpeechSupported || !recognitionCtor) return;
    setSpeechError('');

    if (listening) {
      stopDictation();
      return;
    }

    // Stop any active audio playback before opening the microphone
    if (speaking && isTtsSupported) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }

    try {
      const recognition = new recognitionCtor();
      recognition.lang = speechLang;
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onstart = () => {
        setListening(true);
        setInterimText('');
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let finalizedChunk = '';
        let interimChunk = '';

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const res = event.results[i];
          const text = res[0]?.transcript || '';
          if (res.isFinal) {
            finalizedChunk += text;
          } else {
            interimChunk += text;
          }
        }

        setInterimText(interimChunk.trim());

        const cleanFinal = finalizedChunk.trim();
        if (cleanFinal) {
          const current = (valueRef.current || '').trimEnd();
          const separator = current.length > 0 ? ' ' : '';
          const updated = `${current}${separator}${cleanFinal}`;
          valueRef.current = updated;
          onChangeRef.current(updated);
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setSpeechError(
            tr(
              'Microphone permission denied. Allow mic access in browser settings.',
              'माइक्रोफ़ोन की अनुमति नहीं मिली। ब्राउज़र सेटिंग्स में अनुमति दें।'
            )
          );
        } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
          setSpeechError(
            tr(
              `Voice capture error (${event.error}). Try speaking again.`,
              `आवाज़ पहचान में त्रुटि (${event.error})। कृपया पुनः प्रयास करें।`
            )
          );
        }
        setListening(false);
        setInterimText('');
        recognitionRef.current = null;
      };

      recognition.onend = () => {
        setListening(false);
        setInterimText('');
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setSpeechError(
        tr(
          'Unable to start voice dictation in this browser.',
          'इस ब्राउज़र में वॉइस डिक्टेशन शुरू नहीं हो सका।'
        )
      );
      setListening(false);
    }
  };

  const toggleReadBack = () => {
    if (!isTtsSupported) return;

    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }

    const textToSpeak = (value || '').trim();
    if (!textToSpeak) return;

    if (listening) {
      stopDictation();
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(textToSpeak);
      utterance.lang = speechLang;
      utterance.rate = 0.96;

      // Pick matching en-IN or hi-IN voice if browser provides one
      const voices = window.speechSynthesis.getVoices();
      const matchedVoice =
        voices.find((v) => v.lang.toLowerCase() === speechLang.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(lang === 'hi' ? 'hi' : 'en-in'));
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }

      utterance.onstart = () => setSpeaking(true);
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);

      setSpeaking(true);
      window.speechSynthesis.speak(utterance);
    } catch {
      setSpeaking(false);
    }
  };

  const hasText = Boolean((value || '').trim());

  return (
    <div className={`space-y-1.5 ${className}`}>
      <div className={`flex gap-1.5 ${align === 'top' ? 'items-start' : 'items-center'}`}>
        <div className="min-w-0 flex-1">{children}</div>

        <div className={`flex shrink-0 items-center gap-1 ${align === 'top' ? 'pt-0.5' : ''}`}>
          {/* Dictate (Mic) button */}
          <button
            type="button"
            disabled={disabled || !isSpeechSupported}
            onClick={toggleDictation}
            title={
              !isSpeechSupported
                ? tr(
                    'Voice dictation is not supported in this browser (try Chrome or Edge)',
                    'इस ब्राउज़र में वॉइस डिक्टेशन उपलब्ध नहीं है (Chrome या Edge का उपयोग करें)'
                  )
                : listening
                  ? tr('Stop voice dictation', 'वॉइस डिक्टेशन रोकें')
                  : tr(
                      `Dictate in ${lang === 'hi' ? 'Hindi (hi-IN)' : 'English (en-IN)'}`,
                      `${lang === 'hi' ? 'हिन्दी (hi-IN)' : 'अंग्रेज़ी (en-IN)'} में बोलकर लिखें`
                    )
            }
            aria-label={listening ? tr('Stop dictation', 'डिक्टेशन रोकें') : tr('Dictate', 'बोलकर लिखें')}
            className={`inline-flex h-9 items-center justify-center gap-1 rounded-lg border px-2 text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
              listening
                ? 'border-red-500 bg-red-600 text-white shadow-sm'
                : 'border-[#DCE8DF] bg-[#F8F7F1] text-[#214C38] hover:border-[#8EAA91] hover:bg-[#E4F1E7]'
            }`}
          >
            {!isSpeechSupported ? (
              <MicOff className="h-3.5 w-3.5 shrink-0" />
            ) : listening ? (
              <span className="relative flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/70" />
                <Mic className="relative h-3.5 w-3.5" />
              </span>
            ) : (
              <Mic className="h-3.5 w-3.5 shrink-0" />
            )}
            {showLabels && (
              <span className="whitespace-nowrap">
                {listening ? tr('Listening…', 'सुन रहे हैं…') : tr('Dictate', 'बोलें')}
              </span>
            )}
          </button>

          {/* Read Back (Speaker / Stop) button */}
          <button
            type="button"
            disabled={!isTtsSupported || (!speaking && !hasText)}
            onClick={toggleReadBack}
            title={
              !isTtsSupported
                ? tr('Audio read-back is not supported in this browser', 'इस ब्राउज़र में ऑडियो रीड-बैक उपलब्ध नहीं है')
                : speaking
                  ? tr('Stop reading aloud', 'पढ़ना रोकें')
                  : hasText
                    ? tr('Read back current text aloud to verify', 'जांचने के लिए लिखा हुआ सुनें')
                    : tr('Enter or dictate text first to read back', 'सुनने के लिए पहले टेक्स्ट लिखें या बोलें')
            }
            aria-label={speaking ? tr('Stop read back', 'पढ़ना रोकें') : tr('Read back', 'सुनें')}
            className={`inline-flex h-9 items-center justify-center gap-1 rounded-lg border px-2 text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
              speaking
                ? 'border-[#214C38] bg-[#214C38] text-white'
                : 'border-[#DCE8DF] bg-white text-[#29332D] hover:border-[#8EAA91] hover:bg-[#E4F1E7]/60'
            }`}
          >
            {speaking ? (
              <Square className="h-3.5 w-3.5 shrink-0 fill-current" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#214C38]" />
            )}
            {showLabels && (
              <span className="whitespace-nowrap">
                {speaking ? tr('Stop', 'रोकें') : tr('Read Back', 'सुनें')}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Live Listening Indicator + Interim Transcript Preview (never duplicates finalized text) */}
      {listening && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50/80 px-2.5 py-1.5 text-[11px] text-red-900">
          <div className="flex min-w-0 items-center gap-2">
            <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-red-600" />
            <span className="truncate font-medium">
              {interimText
                ? `${tr('Hearing', 'सुना')}: "${interimText}"`
                : tr(
                    `Listening in ${lang === 'hi' ? 'Hindi (hi-IN)' : 'English (en-IN)'}… speak clearly`,
                    `${lang === 'hi' ? 'हिन्दी (hi-IN)' : 'अंग्रेज़ी (en-IN)'} में सुन रहे हैं… स्पष्ट बोलें`
                  )}
            </span>
          </div>
          <button
            type="button"
            onClick={stopDictation}
            className="shrink-0 rounded bg-red-700 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-red-800 cursor-pointer"
          >
            {tr('Stop', 'रोकें')}
          </button>
        </div>
      )}

      {speechError && <p className="text-[11px] font-medium text-amber-800">{speechError}</p>}
    </div>
  );
}
