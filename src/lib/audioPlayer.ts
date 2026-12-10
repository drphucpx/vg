import type { MusicTrack, PlayMode } from "@/types/lounge";

export interface AudioPlayerSnapshot {
  currentTrackIndex: number;
  currentTrack: MusicTrack | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  playMode: PlayMode;
  autoplayBlocked: boolean;
}

type Listener = (state: AudioPlayerSnapshot) => void;

/**
 * Advanced Lounge Audio Engine:
 * - Auto-plays from track 01 ascending (01 -> 02 -> 03 -> ... -> loop)
 * - Unlocks Chrome/Safari autoplay policies automatically on first pointer/key interaction
 * - Provides WebAudio AnalyserNode frequency spectrum for the 3D Audio Visualizer
 * - Supports Sync Party Mode seeking to exact synchronized second
 */
export class LoungeAudioEngine {
  private audio: HTMLAudioElement | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private sourceConnected = false;

  private tracks: MusicTrack[] = [];
  private currentIndex = 0;
  private isPlaying = false;
  private volume = 0.55;
  private playMode: PlayMode = "sequential";
  private autoplayBlocked = false;
  private unlockAttached = false;
  private listeners = new Set<Listener>();
  private onTrackAutoAdvance?: (track: MusicTrack) => void;

  constructor() {
    if (typeof window !== "undefined") {
      this.audio = new Audio();
      this.audio.crossOrigin = "anonymous";
      this.audio.preload = "auto";
      this.audio.volume = this.volume;

      this.audio.addEventListener("timeupdate", () => this.emit());
      this.audio.addEventListener("loadedmetadata", () => this.emit());
      this.audio.addEventListener("play", () => {
        this.isPlaying = true;
        this.autoplayBlocked = false;
        this.emit();
      });
      this.audio.addEventListener("pause", () => {
        this.isPlaying = false;
        this.emit();
      });
      this.audio.addEventListener("ended", () => {
        this.handleTrackEnded();
      });
    }
  }

  public setOnTrackAutoAdvance(cb: (track: MusicTrack) => void) {
    this.onTrackAutoAdvance = cb;
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getSnapshot(): AudioPlayerSnapshot {
    return {
      currentTrackIndex: this.currentIndex,
      currentTrack: this.tracks[this.currentIndex] ?? null,
      isPlaying: this.isPlaying,
      currentTime: this.audio?.currentTime ?? 0,
      duration:
        this.audio && Number.isFinite(this.audio.duration)
          ? this.audio.duration
          : 0,
      volume: this.volume,
      playMode: this.playMode,
      autoplayBlocked: this.autoplayBlocked,
    };
  }

  private emit() {
    const snap = this.getSnapshot();
    for (const l of this.listeners) l(snap);
  }

  private ensureAnalyser() {
    if (!this.audio || this.sourceConnected || typeof window === "undefined") {
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      this.audioCtx = new AudioCtx();
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 64;
      this.analyser.smoothingTimeConstant = 0.82;
      const src = this.audioCtx.createMediaElementSource(this.audio);
      src.connect(this.analyser);
      this.analyser.connect(this.audioCtx.destination);
      this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      this.sourceConnected = true;
    } catch {
      // Fallback visualizer handles non-analyser mode cleanly
    }
  }

  /**
   * Returns normalized frequency bins [0..1] for 3D Audio Visualizer
   */
  public getFrequencyBins(barCount = 24): number[] {
    if (this.analyser && this.freqData && this.isPlaying) {
      this.analyser.getByteFrequencyData(this.freqData);
      const out: number[] = [];
      let sum = 0;
      for (let i = 0; i < barCount; i++) {
        const idx = Math.floor((i / barCount) * this.freqData.length);
        const val = this.freqData[idx] / 255;
        sum += val;
        out.push(val);
      }
      if (sum > 0.05) return out;
    }

    // Gentle organic rhythmic fallback if playing without active WebAudio FFT or paused
    const t = typeof performance !== "undefined" ? performance.now() / 1000 : 0;
    const amp = this.isPlaying ? 0.55 : 0.08;
    const out: number[] = [];
    for (let i = 0; i < barCount; i++) {
      const wave =
        0.5 +
        0.3 * Math.sin(t * 3.2 + i * 0.45) +
        0.2 * Math.cos(t * 5.1 - i * 0.28);
      out.push(Math.max(0.05, Math.min(1, wave * amp)));
    }
    return out;
  }

  public setTracks(tracks: MusicTrack[], autoStart = true) {
    const prevId = this.tracks[this.currentIndex]?.id;
    this.tracks = tracks;

    if (tracks.length === 0) {
      this.currentIndex = 0;
      this.emit();
      return;
    }

    if (prevId) {
      const idx = tracks.findIndex((t) => t.id === prevId);
      this.currentIndex = idx >= 0 ? idx : 0;
    } else {
      // Start from track 01 (first in numerically sorted list)
      this.currentIndex = 0;
    }

    if (autoStart && this.audio && !this.audio.src) {
      this.loadAndPlay(this.currentIndex, 0);
    } else {
      this.emit();
    }
  }

  public async loadAndPlay(index: number, startAtSec = 0) {
    if (!this.audio || this.tracks.length === 0) return;
    const safeIdx = ((index % this.tracks.length) + this.tracks.length) % this.tracks.length;
    this.currentIndex = safeIdx;
    const track = this.tracks[safeIdx];

    if (!this.audio.src.endsWith(track.streamUrl)) {
      this.audio.src = track.streamUrl;
      this.audio.load();
    }

    if (startAtSec > 0) {
      try {
        this.audio.currentTime = startAtSec;
      } catch {
        const onLoaded = () => {
          if (this.audio) {
            this.audio.currentTime = Math.min(
              startAtSec,
              Math.max(0, (this.audio.duration || startAtSec) - 0.5)
            );
          }
          this.audio?.removeEventListener("loadedmetadata", onLoaded);
        };
        this.audio.addEventListener("loadedmetadata", onLoaded);
      }
    }

    await this.play();
  }

  public async play() {
    if (!this.audio) return;
    if (!this.audio.src && this.tracks.length > 0) {
      this.audio.src = this.tracks[this.currentIndex].streamUrl;
    }
    this.ensureAnalyser();
    if (this.audioCtx?.state === "suspended") {
      this.audioCtx.resume().catch(() => {});
    }
    try {
      await this.audio.play();
      this.autoplayBlocked = false;
      this.emit();
    } catch {
      this.autoplayBlocked = true;
      this.attachAutoplayUnlocker();
      this.emit();
    }
  }

  public pause() {
    this.audio?.pause();
    this.emit();
  }

  public togglePlay() {
    if (this.isPlaying) {
      this.pause();
    } else {
      this.play();
    }
  }

  public seek(sec: number) {
    if (!this.audio) return;
    const max = Number.isFinite(this.audio.duration) ? this.audio.duration : sec;
    this.audio.currentTime = Math.max(0, Math.min(sec, max));
    this.emit();
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.audio) this.audio.volume = this.volume;
    this.emit();
  }

  public setPlayMode(mode: PlayMode) {
    this.playMode = mode;
    this.emit();
  }

  public nextTrack(): MusicTrack | null {
    if (this.tracks.length === 0) return null;
    let nextIdx = (this.currentIndex + 1) % this.tracks.length;
    if (this.playMode === "shuffle" && this.tracks.length > 1) {
      do {
        nextIdx = Math.floor(Math.random() * this.tracks.length);
      } while (nextIdx === this.currentIndex);
    }
    this.loadAndPlay(nextIdx, 0);
    return this.tracks[nextIdx] ?? null;
  }

  public prevTrack(): MusicTrack | null {
    if (this.tracks.length === 0) return null;
    const prevIdx =
      (this.currentIndex - 1 + this.tracks.length) % this.tracks.length;
    this.loadAndPlay(prevIdx, 0);
    return this.tracks[prevIdx] ?? null;
  }

  public selectTrackById(trackId: string, startAtSec = 0, shouldPlay = true) {
    const idx = this.tracks.findIndex((t) => t.id === trackId);
    if (idx < 0) return;
    if (shouldPlay) {
      this.loadAndPlay(idx, startAtSec);
    } else if (this.audio) {
      this.currentIndex = idx;
      this.audio.src = this.tracks[idx].streamUrl;
      this.audio.currentTime = startAtSec;
      this.audio.pause();
      this.emit();
    }
  }

  public syncToPartyPosition(
    trackId: string,
    targetSec: number,
    shouldPlay: boolean
  ) {
    const current = this.tracks[this.currentIndex];
    if (!current || current.id !== trackId) {
      this.selectTrackById(trackId, targetSec, shouldPlay);
      return;
    }
    if (this.audio) {
      const drift = Math.abs(this.audio.currentTime - targetSec);
      if (drift > 1.2) {
        const dur = Number.isFinite(this.audio.duration) ? this.audio.duration : 0;
        const clamped = dur > 0 ? targetSec % dur : targetSec;
        this.audio.currentTime = Math.max(0, clamped);
      }
      if (shouldPlay && !this.isPlaying) {
        this.play();
      } else if (!shouldPlay && this.isPlaying) {
        this.pause();
      }
    }
  }

  private handleTrackEnded() {
    if (this.tracks.length === 0) return;
    if (this.playMode === "repeat_one") {
      this.loadAndPlay(this.currentIndex, 0);
      return;
    }
    const next = this.nextTrack();
    if (next && this.onTrackAutoAdvance) {
      this.onTrackAutoAdvance(next);
    }
  }

  private attachAutoplayUnlocker() {
    if (this.unlockAttached || typeof window === "undefined") return;
    this.unlockAttached = true;
    const unlock = () => {
      if (this.autoplayBlocked) {
        this.play();
      }
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      this.unlockAttached = false;
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
  }

  public dispose() {
    if (this.audio) {
      this.audio.pause();
      this.audio.src = "";
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
    }
  }
}
