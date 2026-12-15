/**
 * =========================================================================
 * UNIFIED HYBRID AUDIO ENGINE v5.0
 * =========================================================================
 * Merges v4-unified's 27 procedural SFX + Wheel Spinner + background.mp3
 * WITH MathForge 3D's 4 bundled WAV BGM tracks + WebAudio Synthwave/Boss BGM!
 * =========================================================================
 */

export type SpinSoundStyle = 'drumroll' | 'wheel' | 'gameshow' | 'mute';

export type BgmPreset =
  | 'default'
  | 'synth-garage'
  | 'synth-battle'
  | 'synth-boss'
  | '01-xuong-3d-khoi-dong.wav'
  | '02-dau-ai-kich-tinh.wav'
  | '03-boss-tang-bung-no.wav'
  | '04-chinh-phuc-hoang-kim.wav';

export const BUNDLED_MUSIC_TRACKS: Array<{ id: BgmPreset; label: string; url?: string }> = [
  { id: 'default', label: 'Nhạc nền TBS êm dịu (MP3)', url: './audio/background.mp3' },
  { id: '01-xuong-3d-khoi-dong.wav', label: '01 · Xưởng 3D Khởi Động (WAV)', url: './music/01-xuong-3d-khoi-dong.wav' },
  { id: '02-dau-ai-kich-tinh.wav', label: '02 · Đấu Ải Kịch Tính (WAV)', url: './music/02-dau-ai-kich-tinh.wav' },
  { id: '03-boss-tang-bung-no.wav', label: '03 · Boss Tầng Bùng Nổ (WAV)', url: './music/03-boss-tang-bung-no.wav' },
  { id: '04-chinh-phuc-hoang-kim.wav', label: '04 · Chinh Phục Hoàng Kim (WAV)', url: './music/04-chinh-phuc-hoang-kim.wav' },
  { id: 'synth-garage', label: 'Synthwave · Xưởng 3D (WebAudio)' },
  { id: 'synth-battle', label: 'Synthwave · Chiến Đấu (WebAudio)' },
  { id: 'synth-boss', label: 'Synthwave · Boss Khẩn Cấp (WebAudio)' },
];

export type SfxName =
  | 'click'
  | 'pop'
  | 'correct'
  | 'ok'
  | 'success'
  | 'wrong'
  | 'freeze'
  | 'whoosh'
  | 'step'
  | 'jump'
  | 'quack'
  | 'vroom'
  | 'drum'
  | 'dice'
  | 'tick'
  | 'count'
  | 'go'
  | 'win'
  | 'victory'
  | 'lose'
  | 'coin'
  | 'spin'
  | 'boom'
  | 'powerup'
  | 'streak'
  | 'bell'
  | 'comboUp'
  | 'snap'
  | 'bossWarning'
  | 'bossHit'
  | 'goldFanfare';

class UnifiedAudioEngine {
  private ctx: AudioContext | null = null;
  private bgmAudio: HTMLAudioElement | null = null;
  private synthTimer: number | null = null;
  private synthStep = 0;
  public currentTrack: BgmPreset = 'default';
  public muted = false;
  public musicEnabled = false;
  public musicVolume = 0.35;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx?.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.14, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  play(name: SfxName): void {
    if (this.muted) return;
    switch (name) {
      case 'correct':
      case 'ok':
      case 'success':
        this.tone(523.25, 0.12, 'triangle', 0.16, 0);
        this.tone(659.25, 0.14, 'triangle', 0.16, 0.09);
        this.tone(783.99, 0.22, 'triangle', 0.18, 0.18);
        break;
      case 'wrong':
      case 'lose':
        this.tone(240, 0.18, 'sawtooth', 0.12, 0);
        this.tone(175, 0.28, 'sawtooth', 0.12, 0.14);
        break;
      case 'win':
      case 'victory':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.26, 'triangle', 0.18, i * 0.11));
        break;
      case 'goldFanfare':
        [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.2, i * 0.085));
        break;
      case 'bossWarning':
        this.tone(146.83, 0.25, 'sawtooth', 0.18, 0);
        this.tone(138.59, 0.25, 'sawtooth', 0.18, 0.26);
        this.tone(130.81, 0.4, 'sawtooth', 0.2, 0.52);
        break;
      case 'bossHit':
        this.tone(180, 0.12, 'square', 0.2, 0);
        this.tone(90, 0.24, 'sawtooth', 0.22, 0.06);
        break;
      case 'comboUp':
        [587.33, 739.99, 880, 1174.66].forEach((f, i) => this.tone(f, 0.11, 'sine', 0.15, i * 0.055));
        break;
      case 'snap':
        this.tone(840, 0.06, 'triangle', 0.16, 0);
        this.tone(1260, 0.09, 'sine', 0.14, 0.04);
        break;
      case 'bell':
        this.tone(880, 0.65, 'sine', 0.22, 0);
        this.tone(1320, 0.75, 'sine', 0.16, 0.06);
        break;
      case 'boom':
        this.tone(110, 0.28, 'sawtooth', 0.22, 0);
        this.tone(55, 0.35, 'square', 0.18, 0.05);
        break;
      case 'streak':
      case 'powerup':
      case 'coin':
        this.tone(660, 0.09, 'sine', 0.15, 0);
        this.tone(990, 0.18, 'sine', 0.16, 0.08);
        break;
      case 'tick':
      case 'count':
        this.tone(740, 0.05, 'square', 0.07, 0);
        break;
      case 'go':
        this.tone(987.77, 0.28, 'triangle', 0.18, 0);
        break;
      case 'spin':
      case 'dice':
      case 'step':
      case 'jump':
        this.tone(420 + Math.random() * 180, 0.07, 'triangle', 0.1, 0);
        break;
      case 'quack':
        this.tone(520, 0.09, 'sawtooth', 0.1, 0);
        this.tone(430, 0.11, 'sawtooth', 0.09, 0.08);
        break;
      case 'vroom':
        this.tone(130, 0.22, 'sawtooth', 0.11, 0);
        break;
      case 'drum':
        this.tone(95, 0.18, 'sine', 0.22, 0);
        break;
      case 'freeze':
        this.tone(1200, 0.12, 'sine', 0.1, 0);
        this.tone(900, 0.18, 'sine', 0.09, 0.09);
        break;
      default:
        this.tone(580, 0.045, 'sine', 0.08, 0);
        break;
    }
  }

  private stopSynth(): void {
    if (this.synthTimer !== null) {
      window.clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
  }

  private startSynth(mode: 'synth-garage' | 'synth-battle' | 'synth-boss'): void {
    this.stopSynth();
    if (typeof window === 'undefined' || this.muted) return;
    const patterns: Record<typeof mode, { ms: number; notes: number[]; wave: OscillatorType }> = {
      'synth-garage': { ms: 320, notes: [261.63, 329.63, 392.0, 523.25, 392.0, 329.63], wave: 'triangle' },
      'synth-battle': { ms: 185, notes: [220, 261.63, 329.63, 440, 392, 329.63, 293.66, 261.63], wave: 'sawtooth' },
      'synth-boss': { ms: 145, notes: [146.83, 174.61, 220, 146.83, 233.08, 220, 174.61, 164.81], wave: 'square' },
    };
    const cfg = patterns[mode];
    this.synthStep = 0;
    this.synthTimer = window.setInterval(() => {
      if (this.muted || !this.musicEnabled) return;
      const f = cfg.notes[this.synthStep % cfg.notes.length];
      this.tone(f, (cfg.ms / 1000) * 0.85, cfg.wave, 0.055 * this.musicVolume, 0);
      if (mode !== 'synth-garage' && this.synthStep % 4 === 0) {
        this.tone(68, 0.09, 'sine', 0.12 * this.musicVolume, 0);
      }
      this.synthStep++;
    }, cfg.ms);
  }

  stopMusic(): void {
    this.musicEnabled = false;
    this.stopSynth();
    if (this.bgmAudio) {
      this.bgmAudio.pause();
    }
  }

  playTrack(track: BgmPreset): void {
    this.currentTrack = track;
    this.musicEnabled = true;
    this.stopSynth();
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio = null;
    }
    if (typeof window === 'undefined' || this.muted) return;

    if (track.startsWith('synth-')) {
      this.startSynth(track as 'synth-garage' | 'synth-battle' | 'synth-boss');
      return;
    }
    const found = BUNDLED_MUSIC_TRACKS.find((t) => t.id === track);
    const url = found?.url || './audio/background.mp3';
    this.bgmAudio = new Audio(url);
    this.bgmAudio.loop = true;
    this.bgmAudio.volume = this.musicVolume;
    this.bgmAudio.play().catch(() => {});
  }

  toggleMusic(enable?: boolean, track?: BgmPreset): boolean {
    const next = enable !== undefined ? enable : !this.musicEnabled;
    if (track) this.currentTrack = track;
    if (next) {
      this.playTrack(this.currentTrack);
    } else {
      this.stopMusic();
    }
    return this.musicEnabled;
  }

  setVolume(vol: number) {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    if (this.bgmAudio) this.bgmAudio.volume = this.musicVolume;
  }

  playSpinTick(style: SpinSoundStyle, progress01: number, volume = 0.85): void {
    if (this.muted || style === 'mute' || volume <= 0.01) return;
    const p = Math.max(0, Math.min(1, progress01));
    const v = Math.max(0.02, Math.min(1, volume));
    if (style === 'drumroll') {
      const baseFreq = 115 + p * 95;
      this.tone(baseFreq, 0.065, 'triangle', 0.2 * v, 0);
      this.tone(baseFreq * 2.1, 0.035, 'sawtooth', 0.06 * v, 0.005);
    } else if (style === 'wheel') {
      const freq = 620 + p * 260;
      this.tone(freq, 0.038, 'triangle', 0.16 * v, 0);
      this.tone(freq * 1.5, 0.022, 'sine', 0.09 * v, 0.004);
    } else if (style === 'gameshow') {
      const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
      const idx = Math.min(scale.length - 1, Math.floor(p * scale.length));
      this.tone(scale[idx], 0.065, 'sine', 0.16 * v, 0);
      this.tone(scale[idx] * 2, 0.04, 'triangle', 0.06 * v, 0.01);
    }
  }

  playSpinWinner(style: SpinSoundStyle, volume = 0.9): void {
    if (this.muted || style === 'mute' || volume <= 0.01) return;
    const v = Math.max(0.05, Math.min(1, volume));
    if (style === 'drumroll') {
      [261.63, 329.63, 392.0, 523.25].forEach((f, i) => this.tone(f, 0.45, 'sawtooth', 0.09 * v, i * 0.04));
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.16 * v, 0.12 + i * 0.06));
    } else if (style === 'wheel') {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.tone(f, 0.3, 'sine', 0.18 * v, i * 0.075));
    } else if (style === 'gameshow') {
      this.tone(523.25, 0.12, 'triangle', 0.18 * v, 0);
      this.tone(659.25, 0.12, 'triangle', 0.18 * v, 0.09);
      this.tone(783.99, 0.14, 'triangle', 0.2 * v, 0.18);
      this.tone(1046.5, 0.55, 'triangle', 0.24 * v, 0.27);
      this.tone(1318.5, 0.55, 'sine', 0.16 * v, 0.29);
    }
  }
}

export const audioEngine = new UnifiedAudioEngine();
