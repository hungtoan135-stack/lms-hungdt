import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Play, Square, Volume2, Video, Download } from 'lucide-react';
import { GarageCanvas } from './garage/GarageCanvas';
import { PART_KEYS, type MaterialTier, type PartKey, type VehicleModelType } from './core/schema';

interface MathForgeTrailerModalProps {
  modelType: VehicleModelType;
  modelName: string;
  paintColor: string;
  licensePlate: string;
  onClose: () => void;
}

const TRAILER_SCENES = [
  {
    title: 'Cảnh 1 · Bản Vẽ Khung Gầm Toàn Khối',
    subtitle: 'Bắt đầu từ bản vẽ 3D Wireframe — mỗi bài toán đúng là một mảnh ghép công nghệ thật.',
    narration: 'Chào mừng đến với Xưởng Toán học 3D MathForge. Mỗi cửa ải Toán học chính là bản vẽ chế tạo siêu phẩm của riêng bạn.',
    tiers: { chassis: 'steel', wheels: 'steel' } as Partial<Record<PartKey, MaterialTier>>,
    exploded: true,
    launchMode: false,
  },
  {
    title: 'Cảnh 2 · Nâng Cấp Hợp Kim Carbon Hiếm',
    subtitle: 'Đạt từ 85% trở lên mở khóa vật liệu Carbon và động cơ tăng áp.',
    narration: 'Vượt qua 85 phần trăm điểm số để rèn linh kiện Carbon hiếm, kết nối hình học không gian và giải tích trực quan.',
    tiers: { chassis: 'carbon', wheels: 'carbon', engine: 'carbon', body: 'carbon' } as Partial<Record<PartKey, MaterialTier>>,
    exploded: false,
    launchMode: false,
  },
  {
    title: 'Cảnh 3 · Chinh Phục Boss — Hoàng Kim Titanium',
    subtitle: 'Đạt 95–100% hạ Boss Tầng, dát vàng Hoàng Kim Titanium toàn xe!',
    narration: 'Đánh bại Boss Tầng với số điểm trên chín mươi lăm phần trăm để dát Hoàng Kim Titanium và mở khóa bộ cánh tăng tốc.',
    tiers: Object.fromEntries(PART_KEYS.map((k) => [k, 'gold' as MaterialTier])),
    exploded: false,
    launchMode: true,
  },
  {
    title: 'Cảnh 4 · Trưng Bày Bảo Tàng 7 Khối 6–12',
    subtitle: '42 Tầng Tri Thức · 7 Siêu Phẩm 3D · Đồng bộ cùng Hệ Sinh Thái Toán Học TBS v5.',
    narration: 'Bốn mươi hai tầng tri thức từ lớp sáu đến lớp mười hai. Hãy chinh phục Toán học và ghi tên lên Bảng Vàng trường Thanh Bình!',
    tiers: Object.fromEntries(PART_KEYS.map((k) => [k, 'gold' as MaterialTier])),
    exploded: true,
    launchMode: true,
  },
];

export const MathForgeTrailerModal: React.FC<MathForgeTrailerModalProps> = ({
  modelType,
  modelName,
  paintColor,
  licensePlate,
  onClose,
}) => {
  const [sceneIdx, setSceneIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [ttsOn, setTtsOn] = useState(true);
  const [recording, setRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const stageHostRef = useRef<HTMLDivElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (!playing) return;
    const t = window.setInterval(() => {
      setSceneIdx((i) => (i + 1) % TRAILER_SCENES.length);
    }, 5200);
    return () => window.clearInterval(t);
  }, [playing]);

  useEffect(() => {
    if (!ttsOn || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(TRAILER_SCENES[sceneIdx].narration);
      utt.lang = 'vi-VN';
      utt.rate = 1.04;
      window.speechSynthesis.speak(utt);
    } catch {
      // ignore TTS errors
    }
    return () => {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    };
  }, [sceneIdx, ttsOn]);

  const toggleRecordWebm = () => {
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }
    const canvas = stageHostRef.current?.querySelector('canvas');
    if (!canvas || typeof MediaRecorder === 'undefined') return;
    try {
      const stream = canvas.captureStream(30);
      const rec = new MediaRecorder(stream, { mimeType: 'video/webm' });
      chunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        setRecordedUrl(URL.createObjectURL(blob));
      };
      rec.start();
      recorderRef.current = rec;
      setRecording(true);
    } catch {
      setRecording(false);
    }
  };

  const scene = TRAILER_SCENES[sceneIdx];

  return createPortal(
    <div className="fixed inset-0 z-[9999] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6">
      <div className="bg-slate-900 text-white rounded-3xl max-w-4xl w-full overflow-hidden border border-cyan-500/40 shadow-2xl flex flex-col">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold text-cyan-400 uppercase tracking-wider">🎬 Cinematic 3D Trailer Studio</div>
            <div className="font-black text-base">{modelName}</div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setTtsOn((v) => !v)}
              className={`px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1 ${ttsOn ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-300'}`}
            >
              <Volume2 className="w-3.5 h-3.5" /> Thuyết minh Việt: {ttsOn ? 'Bật' : 'Tắt'}
            </button>
            <button
              type="button"
              onClick={toggleRecordWebm}
              className={`px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1 ${recording ? 'bg-rose-600 animate-pulse' : 'bg-indigo-600 hover:bg-indigo-700'}`}
            >
              <Video className="w-3.5 h-3.5" /> {recording ? 'Dừng ghi WebM' : 'Quay video .webm'}
            </button>
            {recordedUrl && (
              <a
                href={recordedUrl}
                download={`MathForge3D_${modelType}.webm`}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 font-bold inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> Tải .webm
              </a>
            )}
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div ref={stageHostRef} className="relative h-[420px] bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-900">
          <GarageCanvas
            modelType={modelType}
            paintColor={paintColor}
            licensePlate={licensePlate}
            assemblyTiers={scene.tiers}
            advancedModules={{ thrusters: scene.launchMode, halo: scene.launchMode, wingOverdrive: scene.launchMode }}
            exploded={scene.exploded}
            autoRotate
            launchMode={scene.launchMode}
          />
          <div className="absolute bottom-4 left-4 right-4 p-4 rounded-2xl bg-slate-950/75 backdrop-blur-md border border-white/15">
            <div className="text-xs font-black text-amber-300">{scene.title}</div>
            <div className="text-sm font-semibold text-slate-100 mt-0.5">{scene.subtitle}</div>
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-950 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex gap-1.5">
            {TRAILER_SCENES.map((s, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setSceneIdx(i)}
                className={`px-3 py-1.5 rounded-xl font-bold ${i === sceneIdx ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}
              >
                Cảnh {i + 1}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 font-bold inline-flex items-center gap-1"
          >
            {playing ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? 'Tạm dừng tự động' : 'Tiếp tục trình chiếu'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
