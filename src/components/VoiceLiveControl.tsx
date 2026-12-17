import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Pause,
  Play,
  Send,
  Sparkles,
  Square,
  Volume2,
  Waves,
} from 'lucide-react';
import {
  BrowserSpeechRecognition,
  GeminiVoiceId,
  LiveMessage,
  WindowWithSpeech,
} from '../types/shiper';
import {
  buildVietnameseSamplePhrase,
  GEMINI_VOICE_OPTIONS,
  getVoiceOption,
} from '../utils/geminiVoice';

interface VoiceLiveControlProps {
  selectedVoice: GeminiVoiceId;
  onSelectVoice: (voiceId: GeminiVoiceId) => void;
  bargeInEnabled: boolean;
  onToggleBargeIn: (enabled: boolean) => void;
  isSpeaking: boolean;
  isPaused: boolean;
  lastInterruptNote: string | null;
  onSpeakText: (text: string) => void;
  onPauseLive: () => void;
  onResumeLive: () => void;
  onStopLive: (reason?: 'user' | 'barge-in') => void;
  onUserCommand: (commandText: string) => void;
  liveMessages: LiveMessage[];
}

export const VoiceLiveControl: React.FC<VoiceLiveControlProps> = ({
  selectedVoice,
  onSelectVoice,
  bargeInEnabled,
  onToggleBargeIn,
  isSpeaking,
  isPaused,
  lastInterruptNote,
  onSpeakText,
  onPauseLive,
  onResumeLive,
  onStopLive,
  onUserCommand,
  liveMessages,
}) => {
  const [commandInput, setCommandInput] = useState('');
  const [micActive, setMicActive] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [micLevel, setMicLevel] = useState(0);

  const micStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterTimerRef = useRef<number | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const isSpeakingRef = useRef(isSpeaking);
  const isPausedRef = useRef(isPaused);
  const bargeInRef = useRef(bargeInEnabled);
  const lastBargeInTsRef = useRef<number>(0);

  useEffect(() => {
    isSpeakingRef.current = isSpeaking;
  }, [isSpeaking]);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    bargeInRef.current = bargeInEnabled;
  }, [bargeInEnabled]);

  const triggerBargeInIfNeeded = () => {
    if (!bargeInRef.current) return;
    if (!isSpeakingRef.current || isPausedRef.current) return;
    const now = Date.now();
    if (now - lastBargeInTsRef.current < 450) return;
    lastBargeInTsRef.current = now;
    onStopLive('barge-in');
  };

  const stopMicResources = () => {
    if (meterTimerRef.current !== null) {
      window.clearInterval(meterTimerRef.current);
      meterTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore abort error
      }
      recognitionRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((track) => track.stop());
      micStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    setMicLevel(0);
    setMicActive(false);
  };

  useEffect(() => {
    return () => {
      stopMicResources();
    };
  }, []);

  const toggleLiveMic = async () => {
    if (micActive) {
      stopMicResources();
      return;
    }
    setMicError(null);

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setMicError('Trình duyệt không hỗ trợ truy cập micro trực tiếp.');
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtx();
      audioCtxRef.current = audioCtx;

      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      meterTimerRef.current = window.setInterval(() => {
        analyser.getByteTimeDomainData(dataArray);
        let sumSquares = 0;
        for (let i = 0; i < dataArray.length; i += 1) {
          const centered = (dataArray[i] - 128) / 128;
          sumSquares += centered * centered;
        }
        const rms = Math.sqrt(sumSquares / dataArray.length);
        const normalized = Math.min(100, Math.round(rms * 420));
        setMicLevel(normalized);

        if (rms > 0.048) {
          triggerBargeInIfNeeded();
        }
      }, 110);

      const speechWin = window as WindowWithSpeech;
      const SpeechCtor = speechWin.SpeechRecognition ?? speechWin.webkitSpeechRecognition;
      if (SpeechCtor) {
        const rec = new SpeechCtor();
        rec.lang = 'vi-VN';
        rec.continuous = true;
        rec.interimResults = true;
        rec.onspeechstart = () => {
          triggerBargeInIfNeeded();
        };
        rec.onresult = (event) => {
          let transcript = '';
          let isFinal = false;
          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            transcript += event.results[i][0]?.transcript ?? '';
            if (event.results[i].isFinal) {
              isFinal = true;
            }
          }
          const clean = transcript.trim();
          if (clean) {
            triggerBargeInIfNeeded();
            setCommandInput(clean);
            if (isFinal) {
              onUserCommand(clean);
              setCommandInput('');
            }
          }
        };
        rec.onerror = () => {
          // keep volume monitor running even if SpeechRecognition ends
        };
        try {
          rec.start();
          recognitionRef.current = rec;
        } catch {
          // ignore recognition startup race
        }
      }

      setMicActive(true);
    } catch {
      stopMicResources();
      setMicError('Không thể mở micro. Vui lòng cấp quyền micro để dùng Nói để tạm dừng.');
    }
  };

  const handleCommandFocus = () => {
    triggerBargeInIfNeeded();
  };

  const handleCommandChange = (value: string) => {
    triggerBargeInIfNeeded();
    setCommandInput(value);
  };

  const handleSubmitCommand = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = commandInput.trim();
    if (!clean) return;
    onUserCommand(clean);
    setCommandInput('');
  };

  const activeVoiceMeta = getVoiceOption(selectedVoice);

  return (
    <section className="rounded-2xl border border-[#8bc53f]/25 bg-[#111a10] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#8bc53f]/15 pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#8bc53f]/15 text-[#8bc53f]">
            <Waves className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#eef5ea]">Giọng nói Gemini & Điều khiển Live</h2>
            <p className="text-xs text-[#9cb496]">
              Chọn chất giọng AI, tạm dừng câu trả lời hoặc nói/gõ để ngắt lời tức thì
            </p>
          </div>
        </div>

        <span
          className={`text-xs font-semibold ${
            isSpeaking
              ? isPaused
                ? 'text-[#f2c94c]'
                : 'text-[#8bc53f]'
              : 'text-[#9cb496]'
          }`}
        >
          {isSpeaking ? (isPaused ? 'Đã tạm dừng Live' : 'Đang phát giọng nói') : 'Live sẵn sàng'}
        </span>
      </div>

      {/* Voice selector grid */}
      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#9cb496]">
            Chất giọng Gemini Live
          </span>
          <button
            type="button"
            onClick={() => onSpeakText(buildVietnameseSamplePhrase(selectedVoice))}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#f2c94c]/40 bg-[#f2c94c]/10 px-3 py-1.5 text-xs font-semibold text-[#f2c94c] transition hover:bg-[#f2c94c]/20"
          >
            <Volume2 className="h-3.5 w-3.5" />
            Nghe thử giọng Việt
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {GEMINI_VOICE_OPTIONS.map((voice) => {
            const active = voice.id === selectedVoice;
            return (
              <button
                key={voice.id}
                type="button"
                onClick={() => onSelectVoice(voice.id)}
                className={`rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-[#8bc53f] bg-[#8bc53f]/15'
                    : 'border-white/10 bg-[#070b06]/70 hover:border-[#8bc53f]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#eef5ea]">{voice.label}</span>
                  <span
                    className={`text-xs font-semibold ${
                      active ? 'text-[#8bc53f]' : 'text-[#9cb496]'
                    }`}
                  >
                    {voice.styleTag}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#9cb496]">{voice.description}</p>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-[#7f977a] tabular-nums">
          Mặc định: <strong className="text-[#eef5ea]">{activeVoiceMeta.label}</strong> · Cao độ{' '}
          {activeVoiceMeta.pitch} · Tốc độ {activeVoiceMeta.rate}x
        </p>
      </div>

      {/* Live pause / resume & Barge-in switch */}
      <div className="mt-4 grid grid-cols-1 gap-3 border-t border-white/10 pt-3.5 sm:grid-cols-2">
        <div className="flex flex-wrap items-center gap-2">
          {isSpeaking && !isPaused ? (
            <button
              type="button"
              onClick={onPauseLive}
              className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#f2c94c] px-4 py-2 text-xs font-bold text-[#070b06] transition hover:brightness-105"
            >
              <Pause className="h-4 w-4" />
              Tạm dừng câu trả lời Live
            </button>
          ) : isSpeaking && isPaused ? (
            <button
              type="button"
              onClick={onResumeLive}
              className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#8bc53f] px-4 py-2 text-xs font-bold text-[#070b06] transition hover:brightness-105"
            >
              <Play className="h-4 w-4" />
              Tiếp tục Live
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onSpeakText(buildVietnameseSamplePhrase(selectedVoice))}
              className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#8bc53f]/40 bg-[#8bc53f]/15 px-4 py-2 text-xs font-bold text-[#8bc53f] transition hover:bg-[#8bc53f]/25"
            >
              <Sparkles className="h-4 w-4" />
              Phát chào mừng Live
            </button>
          )}

          {isSpeaking && (
            <button
              type="button"
              onClick={() => onStopLive('user')}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-300 transition hover:bg-red-500/20"
              title="Dừng hẳn câu đang đọc"
            >
              <Square className="h-3.5 w-3.5" />
              Dừng
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#070b06]/80 px-3.5 py-2">
          <div>
            <div className="text-xs font-bold text-[#eef5ea]">Nói để tạm dừng (Barge-in)</div>
            <div className="text-xs text-[#9cb496]">
              Tự ngắt giọng AI khi nói mic hoặc gõ lệnh
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={bargeInEnabled}
            aria-label="Bật tắt chế độ Nói để tạm dừng"
            onClick={() => onToggleBargeIn(!bargeInEnabled)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
              bargeInEnabled ? 'bg-[#8bc53f]' : 'bg-white/20'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-[#070b06] transition-transform ${
                bargeInEnabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>

      {lastInterruptNote && (
        <div className="mt-2.5 rounded-lg border border-[#f2c94c]/30 bg-[#f2c94c]/10 px-3 py-1.5 text-xs text-[#f2c94c]">
          {lastInterruptNote}
        </div>
      )}

      {/* Command box + Micro barge-in */}
      <form onSubmit={handleSubmitCommand} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <input
            type="text"
            value={commandInput}
            onFocus={handleCommandFocus}
            onChange={(e) => handleCommandChange(e.target.value)}
            placeholder="Gõ hoặc nói lệnh điều phối (VD: Ship 6km Phú Cường dễ vỡ)..."
            className="w-full rounded-xl border border-[#8bc53f]/30 bg-[#070b06] px-3.5 py-2.5 text-sm text-[#eef5ea] placeholder-[#687e64] focus:border-[#8bc53f] focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleLiveMic}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-2.5 text-xs font-bold tabular-nums transition ${
              micActive
                ? 'border-[#f2c94c] bg-[#f2c94c]/20 text-[#f2c94c]'
                : 'border-white/15 bg-[#070b06] text-[#eef5ea] hover:border-[#8bc53f]/50'
            }`}
          >
            {micActive ? <Mic className="h-4 w-4 animate-pulse" /> : <MicOff className="h-4 w-4" />}
            {micActive ? `Micro bật (${micLevel}%)` : 'Bật Micro'}
          </button>
          <button
            type="submit"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#8bc53f] px-4 py-2.5 text-xs font-extrabold text-[#070b06] transition hover:brightness-105"
          >
            <Send className="h-3.5 w-3.5" />
            Gửi Live
          </button>
        </div>
      </form>

      {micError && <p className="mt-2 text-xs text-red-400">{micError}</p>}

      {/* Compact Live Transcript */}
      {liveMessages.length > 0 && (
        <div className="mt-3 max-h-36 space-y-1.5 overflow-y-auto border-t border-white/10 pt-2.5">
          {liveMessages.slice(-4).map((msg) => (
            <div key={msg.id} className="text-xs leading-relaxed">
              <span
                className={`mr-1.5 font-bold ${
                  msg.role === 'user'
                    ? 'text-[#f2c94c]'
                    : msg.role === 'gemini'
                    ? 'text-[#8bc53f]'
                    : 'text-[#9cb496]'
                }`}
              >
                {msg.role === 'user' ? 'Bạn:' : msg.role === 'gemini' ? 'Gemini Live:' : 'Hệ thống:'}
              </span>
              <span className="text-[#dbe6d6]">{msg.text}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
