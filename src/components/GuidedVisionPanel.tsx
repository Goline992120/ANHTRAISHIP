import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Eye,
  ImagePlus,
  ScanLine,
  Volume2,
} from 'lucide-react';
import { auth } from '../firebase';
import { GoodsRiskLevel, VisionAnalysisResult } from '../types/shiper';
import { GOODS_RISK_CATALOG } from '../utils/pricing';

interface GuidedVisionPanelProps {
  detailedAudioEnabled: boolean;
  onToggleDetailedAudio: (enabled: boolean) => void;
  activeRiskLevel: GoodsRiskLevel;
  onApplyRiskLevel: (risk: GoodsRiskLevel) => void;
  onSpeakDescription: (text: string) => void;
}

export const GuidedVisionPanel: React.FC<GuidedVisionPanelProps> = ({
  detailedAudioEnabled,
  onToggleDetailedAudio,
  activeRiskLevel,
  onApplyRiskLevel,
  onSpeakDescription,
}) => {
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [visionError, setVisionError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [packageHint, setPackageHint] = useState('');
  const [analysis, setAnalysis] = useState<VisionAnalysisResult | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Trình duyệt không hỗ trợ Camera API. Bạn vẫn có thể tải ảnh từ máy.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => undefined);
        }
      }, 60);
    } catch {
      stopCamera();
      setCameraError('Không mở được camera. Hãy cấp quyền camera hoặc tải ảnh gói hàng từ máy.');
    }
  };

  const buildResultAndNotify = (
    riskLevel: GoodsRiskLevel,
    previewUrl: string,
    source: 'gemini' | 'manual',
    customSummary?: string,
    customDescription?: string,
    customWarnings?: string[]
  ) => {
    const meta = GOODS_RISK_CATALOG[riskLevel];
    const result: VisionAnalysisResult = {
      riskLevel,
      itemSummary:
        customSummary ?? `${meta.label}${packageHint.trim() ? ` — ${packageHint.trim()}` : ''}`,
      detailedDescription: customDescription ?? meta.audioGuideTemplate,
      safetyWarnings:
        customWarnings && customWarnings.length > 0 ? customWarnings : meta.safetyChecklist,
      source,
      analyzedAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      imagePreviewUrl: previewUrl,
    };
    setAnalysis(result);
    onApplyRiskLevel(riskLevel);

    if (detailedAudioEnabled) {
      const fullSpeech = `Kết quả soi hàng Guided Vision: ${result.itemSummary}. ${result.detailedDescription} Lưu ý an toàn: ${result.safetyWarnings.join(' ')}`;
      onSpeakDescription(fullSpeech);
    }
  };

  const inspectImageViaServer = async (dataUrl: string) => {
    setIsAnalyzing(true);
    setVisionError(null);

    try {
      const idToken = auth.currentUser ? await auth.currentUser.getIdToken() : '';
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (idToken) {
        headers.Authorization = `Bearer ${idToken}`;
      }

      const response = await fetch('/api/vision/analyze', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType: 'image/jpeg',
          packageHint: packageHint.trim().slice(0, 200),
        }),
      });

      const payload = (await response.json()) as {
        error?: string;
        riskLevel?: GoodsRiskLevel;
        itemSummary?: string;
        detailedDescription?: string;
        safetyWarnings?: string[];
      };

      if (!response.ok) {
        setVisionError(payload.error || 'Không thể phân tích hình ảnh gói hàng.');
        setAnalysis((prev) => ({
          riskLevel: prev?.riskLevel ?? activeRiskLevel,
          itemSummary: prev?.itemSummary ?? GOODS_RISK_CATALOG[activeRiskLevel].label,
          detailedDescription:
            prev?.detailedDescription ?? GOODS_RISK_CATALOG[activeRiskLevel].audioGuideTemplate,
          safetyWarnings:
            prev?.safetyWarnings ?? GOODS_RISK_CATALOG[activeRiskLevel].safetyChecklist,
          source: prev?.source ?? 'manual',
          analyzedAt: new Date().toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          imagePreviewUrl: dataUrl,
        }));
        return;
      }

      const validRisk: GoodsRiskLevel =
        payload.riskLevel === 'fragile' ||
        payload.riskLevel === 'hot_liquid' ||
        payload.riskLevel === 'bulky' ||
        payload.riskLevel === 'standard'
          ? payload.riskLevel
          : 'standard';

      buildResultAndNotify(
        validRisk,
        dataUrl,
        'gemini',
        payload.itemSummary,
        payload.detailedDescription,
        payload.safetyWarnings
      );
    } catch {
      setVisionError('Lỗi kết nối tới máy chủ phân tích Gemini Vision.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCaptureFrame = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const w = video.videoWidth || 640;
    const h = video.videoHeight || 480;
    canvas.width = 640;
    canvas.height = Math.max(360, Math.round((640 * h) / w));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    void inspectImageViaServer(dataUrl);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !canvasRef.current) return;
    const reader = new FileReader();
    reader.onload = () => {
      const resultUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!resultUrl) return;
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = 640;
        canvas.height = Math.max(360, Math.round((640 * img.height) / Math.max(1, img.width)));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressedUrl = canvas.toDataURL('image/jpeg', 0.85);
        void inspectImageViaServer(compressedUrl);
      };
      img.src = resultUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleManualRiskPick = (risk: GoodsRiskLevel) => {
    setVisionError(null);
    onApplyRiskLevel(risk);
    const meta = GOODS_RISK_CATALOG[risk];
    const updated: VisionAnalysisResult = {
      riskLevel: risk,
      itemSummary: `${meta.label}${packageHint.trim() ? ` — ${packageHint.trim()}` : ''}`,
      detailedDescription: meta.audioGuideTemplate,
      safetyWarnings: meta.safetyChecklist,
      source: 'manual',
      analyzedAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      imagePreviewUrl: analysis?.imagePreviewUrl,
    };
    setAnalysis(updated);
    if (detailedAudioEnabled) {
      onSpeakDescription(`${updated.itemSummary}. ${updated.detailedDescription}`);
    }
  };

  return (
    <section className="rounded-2xl border border-[#8bc53f]/25 bg-[#111a10] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#8bc53f]/15 pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f2c94c]/15 text-[#f2c94c]">
            <Eye className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#eef5ea]">Guided Vision — Soi hàng AI</h2>
            <p className="text-xs text-[#9cb496]">
              Soi camera hoặc tải ảnh gói hàng để phân loại rủi ro & nghe cảnh báo an toàn
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Volume2 className="h-4 w-4 text-[#f2c94c]" />
          <span className="text-xs font-semibold text-[#eef5ea]">Đọc mô tả chi tiết</span>
          <button
            type="button"
            role="switch"
            aria-checked={detailedAudioEnabled}
            aria-label="Bật tắt đọc mô tả chi tiết"
            onClick={() => onToggleDetailedAudio(!detailedAudioEnabled)}
            className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
              detailedAudioEnabled ? 'bg-[#8bc53f]' : 'bg-white/20'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-[#070b06] transition-transform ${
                detailedAudioEnabled ? 'translate-x-5.5' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Package Hint */}
      <div className="mt-4">
        <input
          type="text"
          value={packageHint}
          onChange={(e) => setPackageHint(e.target.value)}
          placeholder="Mô tả nhanh món hàng (VD: 2 ly trà sữa, bình gốm, thùng giấy 10kg)..."
          className="w-full rounded-xl border border-white/15 bg-[#070b06] px-3.5 py-2 text-xs text-[#eef5ea] placeholder-[#687e64] focus:border-[#8bc53f] focus:outline-none"
        />
      </div>

      {/* Camera / Upload buttons */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!cameraOpen ? (
          <button
            type="button"
            onClick={() => void startCamera()}
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-[#8bc53f] px-4 py-2 text-xs font-extrabold text-[#070b06] transition hover:brightness-105"
          >
            <Camera className="h-4 w-4" />
            Mở Camera Live
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={handleCaptureFrame}
              disabled={isAnalyzing}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-[#f2c94c] px-4 py-2 text-xs font-extrabold text-[#070b06] transition hover:brightness-105 disabled:opacity-60"
            >
              <ScanLine className="h-4 w-4" />
              {isAnalyzing ? 'Đang phân tích...' : 'Chụp khung hình & Soi hàng'}
            </button>
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-300 transition hover:bg-red-500/20"
            >
              <CameraOff className="h-4 w-4" />
              Tắt Camera
            </button>
          </>
        )}

        <button
          type="button"
          disabled={isAnalyzing}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-[#8bc53f]/40 bg-[#070b06] px-4 py-2 text-xs font-bold text-[#eef5ea] transition hover:border-[#8bc53f] disabled:opacity-60"
        >
          <ImagePlus className="h-4 w-4 text-[#8bc53f]" />
          {isAnalyzing ? 'Đang xử lý ảnh...' : 'Tải ảnh từ máy'}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileUpload}
          className="hidden"
        />
      </div>

      {cameraError && <p className="mt-2 text-xs text-red-400">{cameraError}</p>}
      {visionError && (
        <div className="mt-2.5 rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {visionError} Bạn vẫn có thể chọn trực tiếp nhóm hàng bên dưới để tính phí ship.
        </div>
      )}

      {/* Live video preview + Classification Result */}
      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="relative flex min-h-[190px] items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#070b06]">
          {cameraOpen ? (
            <video
              ref={videoRef}
              playsInline
              muted
              className="h-52 w-full object-cover"
            />
          ) : analysis?.imagePreviewUrl ? (
            <img
              src={analysis.imagePreviewUrl}
              alt="Ảnh kiện hàng đã chụp"
              referrerPolicy="no-referrer"
              className="h-52 w-full object-cover"
            />
          ) : (
            <div className="p-4 text-center">
              <Camera className="mx-auto h-8 w-8 text-[#52684e]" />
              <p className="mt-2 text-xs text-[#7f977a]">
                Chưa mở camera. Bấm &quot;Mở Camera Live&quot; hoặc tải ảnh hàng để AI nhận diện mức độ rủi ro.
              </p>
            </div>
          )}
        </div>

        {/* Classification Result */}
        <div className="flex flex-col justify-between rounded-xl bg-[#070b06]/85 p-3.5">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-[#9cb496]">
              <span className="font-semibold">Phân loại rủi ro hàng hóa</span>
              {analysis && (
                <span className="tabular-nums">
                  {analysis.source === 'gemini' ? 'Gemini Vision' : 'Chọn thủ công'} · {analysis.analyzedAt}
                </span>
              )}
            </div>

            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {(Object.keys(GOODS_RISK_CATALOG) as GoodsRiskLevel[]).map((riskKey) => {
                const meta = GOODS_RISK_CATALOG[riskKey];
                const selected = activeRiskLevel === riskKey;
                return (
                  <button
                    key={riskKey}
                    type="button"
                    onClick={() => handleManualRiskPick(riskKey)}
                    className={`rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition ${
                      selected
                        ? 'border-[#8bc53f] bg-[#8bc53f]/15 text-[#eef5ea]'
                        : 'border-white/10 bg-[#111a10] text-[#9cb496] hover:border-white/25'
                    }`}
                  >
                    <span
                      className="mr-1.5 inline-block h-2 w-2 rounded-full"
                      style={{ backgroundColor: meta.badgeColor }}
                    />
                    {meta.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-3 border-t border-white/10 pt-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#f2c94c]">
              {activeRiskLevel === 'standard' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#8bc53f]" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#f2c94c]" />
              )}
              <span>{analysis?.itemSummary ?? GOODS_RISK_CATALOG[activeRiskLevel].label}</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#cde0c8]">
              {analysis?.detailedDescription ?? GOODS_RISK_CATALOG[activeRiskLevel].audioGuideTemplate}
            </p>
            <ul className="mt-1.5 space-y-0.5 text-xs text-[#9cb496]">
              {(analysis?.safetyWarnings ?? GOODS_RISK_CATALOG[activeRiskLevel].safetyChecklist).map(
                (warn, idx) => (
                  <li key={idx}>• {warn}</li>
                )
              )}
            </ul>
          </div>
        </div>
      </div>

      <canvas ref={canvasRef} className="hidden" />
    </section>
  );
};
