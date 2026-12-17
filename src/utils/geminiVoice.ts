import { GeminiVoiceId, GeminiVoiceOption } from '../types/shiper';

export const VOICE_STORAGE_KEY = 'anhshipcute_gemini_voice_v2';
export const BARGE_IN_STORAGE_KEY = 'anhshipcute_barge_in_v2';
export const DETAILED_AUDIO_STORAGE_KEY = 'anhshipcute_detailed_audio_v2';

export const GEMINI_VOICE_OPTIONS: GeminiVoiceOption[] = [
  {
    id: 'Aoede',
    label: 'Aoede · Ấm áp',
    styleTag: 'Truyền cảm',
    description: 'Giọng tự nhiên, ấm áp và thân thiện với khách đặt ship tại Rạch Giá.',
    pitch: 1.05,
    rate: 0.98,
  },
  {
    id: 'Puck',
    label: 'Puck · Nhanh nhẹn',
    styleTag: 'Năng động',
    description: 'Nhịp độ nhanh gọn, bắt nhịp tốt trong khung giờ cao điểm.',
    pitch: 1.12,
    rate: 1.12,
  },
  {
    id: 'Charon',
    label: 'Charon · Trầm ấm',
    styleTag: 'Điềm tĩnh',
    description: 'Âm sắc trầm ổn, nhấn rõ các lưu ý an toàn hàng dễ vỡ & cồng kềnh.',
    pitch: 0.86,
    rate: 0.94,
  },
  {
    id: 'Kore',
    label: 'Kore · Rõ ràng',
    styleTag: 'Chuẩn xác',
    description: 'Phát âm tách bạch từng con số phí ship, tiền COD và địa chỉ giao.',
    pitch: 1.0,
    rate: 1.02,
  },
];

export function getVoiceOption(voiceId: GeminiVoiceId): GeminiVoiceOption {
  return GEMINI_VOICE_OPTIONS.find((item) => item.id === voiceId) ?? GEMINI_VOICE_OPTIONS[0];
}

export function loadSavedVoice(): GeminiVoiceId {
  try {
    const saved = window.localStorage.getItem(VOICE_STORAGE_KEY);
    if (saved === 'Aoede' || saved === 'Puck' || saved === 'Charon' || saved === 'Kore') {
      return saved;
    }
  } catch {
    // ignore storage access issues
  }
  return 'Aoede';
}

export function saveVoicePreference(voiceId: GeminiVoiceId): void {
  try {
    window.localStorage.setItem(VOICE_STORAGE_KEY, voiceId);
  } catch {
    // ignore storage access issues
  }
}

export function pickVietnameseSpeechVoice(voiceId: GeminiVoiceId): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null;
  }
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const viVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('vi'));
  const pool = viVoices.length > 0 ? viVoices : voices;

  if (voiceId === 'Charon') {
    return (
      pool.find((v) => /nam|male|minh|an/i.test(v.name)) ??
      pool[pool.length - 1] ??
      null
    );
  }
  if (voiceId === 'Aoede' || voiceId === 'Kore') {
    return (
      pool.find((v) => /nu|female|hoai|linh|mai|google tiếng việt/i.test(v.name)) ??
      pool[0] ??
      null
    );
  }
  return pool[0] ?? null;
}

export function buildVietnameseSamplePhrase(voiceId: GeminiVoiceId): string {
  switch (voiceId) {
    case 'Aoede':
      return 'Xin chào! Tổng đài ANHTRAISHIP Rạch Giá sẵn sàng nhận đơn từ 7 giờ sáng đến 12 giờ đêm và lái xe hộ 24 trên 7. Cần gì cũng ship tận nơi ạ!';
    case 'Puck':
      return 'Alo, ANHTRAISHIP nghe! Đơn nội ô dưới 3 ki-lô-mét 100 nghìn, trong 5 ki-lô-mét 120 nghìn đồng!';
    case 'Charon':
      return 'Đã kích hoạt chế độ kiểm tra hàng an toàn. Xin lưu ý bọc chống sốc cho hàng dễ vỡ và cố định hàng cồng kềnh.';
    case 'Kore':
      return 'Tổng quãng đường 5 ki-lô-mét nội ô, phí dịch vụ 120 nghìn đồng, cộng tiền thu hộ COD 150 nghìn, tổng thu 270 nghìn đồng.';
  }
}
