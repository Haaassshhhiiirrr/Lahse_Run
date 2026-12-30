import { AudioFrame, MusicMood, MusicTrack, SongSection } from './types';

export const MAIN_THEME_URL = '/assets/aistudio/High_Rise_Drift_012d32ee.mp3';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface ImportedAnalysis {
  bpm: number;
  beatOffsetSec: number;
  confidence: number;
  hasReliableBeat: boolean;
  sections: SongSection[]; // 1-second resolution real song energy sections
  dropTimestamps: number[];
  mood: MusicMood;
}

function inferMoodFromTrack(
  genre: string,
  title: string,
  bpm: number,
  avgEnergy: number,
): MusicMood {
  const s = `${genre} ${title}`.toLowerCase();
  if (/phonk|drift|cowbell|memphis|trap/.test(s)) return 'phonk';
  if (/horror|dark|haunt|ghost|creep|shadow|nightmare|terror/.test(s)) return 'horror';
  if (/lo-fi|lofi|chill|ambient|calm|sleep|rain|study|dream/.test(s)) return 'lofi';
  if (/classical|piano|orchestra|violin|symphony|instrumental|acoustic|cello/.test(s)) {
    return 'classical';
  }
  if (/pop|dance|disco|funk|indie|rock|vocal/.test(s)) return 'pop';
  if (/edm|house|techno|trance|dubstep|electro|synth|rave|bass|club|cyber/.test(s)) {
    return 'edm';
  }
  if (bpm <= 92 && avgEnergy < 0.2) return 'lofi';
  if (bpm >= 134 && avgEnergy > 0.24) return 'edm';
  if (bpm >= 118 && bpm <= 136 && avgEnergy > 0.22) return 'pop';
  if (avgEnergy < 0.16) return 'classical';
  return 'edm';
}

/**
 * Analyses a decoded AudioBuffer using a bass-weighted onset-strength envelope,
 * autocorrelation BPM scoring, downbeat phase locking, and a 1-second energy
 * timeline for true drop and section detection.
 */
function analyseImportedAudio(buffer: AudioBuffer, fileName: string): ImportedAnalysis {
  const left = buffer.getChannelData(0);
  const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : null;
  const sampleRate = buffer.sampleRate;
  const duration = Math.max(1, buffer.duration);

  // Build 1-second RMS energy curve across the entire track for real drop/section tracking
  const secCount = Math.max(1, Math.ceil(duration));
  const secEnergy: number[] = [];
  for (let s = 0; s < secCount; s++) {
    const start = Math.floor(s * sampleRate);
    const end = Math.min(left.length, Math.floor((s + 1) * sampleRate));
    let sum = 0;
    const step = Math.max(1, Math.floor((end - start) / 2000));
    let count = 0;
    for (let i = start; i < end; i += step) {
      const sample = right ? (left[i] + right[i]) * 0.5 : left[i];
      sum += sample * sample;
      count += 1;
    }
    secEnergy.push(Math.sqrt(sum / Math.max(1, count)));
  }

  const sortedSec = [...secEnergy].sort((a, b) => a - b);
  const p25 = sortedSec[Math.floor(sortedSec.length * 0.25)] ?? 0.05;
  const p70 = sortedSec[Math.floor(sortedSec.length * 0.7)] ?? 0.2;
  const p85 = sortedSec[Math.floor(sortedSec.length * 0.85)] ?? 0.25;
  const maxSec = Math.max(0.05, sortedSec[sortedSec.length - 1] ?? 0.3);
  const avgEnergy = secEnergy.reduce((a, b) => a + b, 0) / Math.max(1, secEnergy.length);

  const sections: SongSection[] = [];
  const dropTimestamps: number[] = [];
  for (let s = 0; s < secCount; s++) {
    const e = secEnergy[s];
    const prevE = s > 0 ? secEnergy[s - 1] : e;
    const nextE = s < secCount - 1 ? secEnergy[s + 1] : e;
    const jump = e - prevE;
    if (s < Math.min(4, Math.floor(secCount * 0.08)) && e < p70) {
      sections.push('intro');
    } else if (e >= p85 || (e >= p70 && jump > maxSec * 0.12)) {
      sections.push('drop');
      if (s > 0 && sections[s - 1] !== 'drop') {
        dropTimestamps.push(s);
      }
    } else if (nextE >= p85 && e >= p25) {
      sections.push('buildup');
    } else if (e <= p25 * 1.15 && s > 4) {
      sections.push('breakdown');
    } else {
      sections.push('verse');
    }
  }

  // Onset envelope across up to 90 seconds starting from first audible moment
  const hopSec = 0.02; // 50 Hz onset envelope
  const hopSamples = Math.max(128, Math.floor(sampleRate * hopSec));
  const analysisStartSec = Math.max(
    0,
    secEnergy.findIndex((e) => e > maxSec * 0.12),
  );
  const analysisStartSample = Math.min(
    Math.floor(left.length * 0.5),
    Math.floor(analysisStartSec * sampleRate),
  );
  const maxFrames = Math.min(
    4500,
    Math.floor((left.length - analysisStartSample) / hopSamples),
  );

  if (maxFrames < 120) {
    return {
      bpm: 120,
      beatOffsetSec: 0,
      confidence: 0,
      hasReliableBeat: false,
      sections,
      dropTimestamps,
      mood: inferMoodFromTrack('', fileName, 120, avgEnergy),
    };
  }

  // Simple 1-pole lowpass (~180 Hz) to emphasize kick drum/bass transients over vocals
  const alpha = Math.min(1, (2 * Math.PI * 180) / sampleRate);
  let lp = 0;
  let prevEnergy = 0;
  const onset: number[] = [];

  for (let f = 0; f < maxFrames; f++) {
    const start = analysisStartSample + f * hopSamples;
    const end = Math.min(left.length, start + hopSamples);
    let bassSum = 0;
    for (let i = start; i < end; i++) {
      const sample = right ? (left[i] + right[i]) * 0.5 : left[i];
      lp += alpha * (sample - lp);
      bassSum += lp * lp;
    }
    const curE = Math.sqrt(bassSum / Math.max(1, end - start));
    const flux = Math.max(0, curE - prevEnergy);
    onset.push(flux);
    prevEnergy = curE;
  }

  // Normalize onset envelope
  const meanOnset = onset.reduce((a, b) => a + b, 0) / Math.max(1, onset.length);
  for (let i = 0; i < onset.length; i++) {
    onset[i] = Math.max(0, onset[i] - meanOnset * 0.65);
  }

  // Autocorrelation across BPM candidates 76..176
  let bestBpm = 120;
  let bestScore = 0;
  let sumScores = 0;
  let scoreCount = 0;
  const fps = 1 / hopSec; // ~50

  for (let bpm = 76; bpm <= 176; bpm++) {
    const lag = (60 / bpm) * fps;
    const lagInt = Math.round(lag);
    let acc = 0;
    const samples = onset.length - lagInt * 2;
    if (samples <= 30) continue;
    for (let i = 0; i < samples; i++) {
      acc += onset[i] * onset[i + lagInt];
      // Reinforce half-bar / 2-beat correlation for stability
      acc += 0.35 * onset[i] * onset[i + lagInt * 2];
    }
    // Slight preference for typical runner tempo range (96–146 BPM)
    const prior = bpm >= 96 && bpm <= 146 ? 1.08 : 0.96;
    const score = (acc / samples) * prior;
    sumScores += score;
    scoreCount += 1;
    if (score > bestScore) {
      bestScore = score;
      bestBpm = bpm;
    }
  }

  const avgScore = sumScores / Math.max(1, scoreCount);
  const rawConf = avgScore > 0 ? Math.min(1, (bestScore / avgScore - 1) / 1.4) : 0;

  // Phase alignment: scan candidate offsets within one beat period
  const beatDur = 60 / bestBpm;
  const beatFrames = beatDur * fps;
  let bestPhaseFrames = 0;
  let bestPhaseScore = 0;
  let meanPhaseScore = 0;
  const phaseSteps = Math.max(8, Math.round(beatFrames));
  for (let p = 0; p < phaseSteps; p++) {
    let pAcc = 0;
    let hits = 0;
    for (let t = p; t < onset.length; t += beatFrames) {
      const idx = Math.floor(t);
      if (idx >= 0 && idx < onset.length) {
        pAcc += onset[idx];
        hits += 1;
      }
    }
    const pAvg = pAcc / Math.max(1, hits);
    meanPhaseScore += pAvg;
    if (pAvg > bestPhaseScore) {
      bestPhaseScore = pAvg;
      bestPhaseFrames = p;
    }
  }
  meanPhaseScore /= phaseSteps;
  const phaseConf =
    meanPhaseScore > 0 ? Math.min(1, (bestPhaseScore / meanPhaseScore - 1) / 0.9) : 0;
  const confidence = Number(Math.max(0, Math.min(1, rawConf * 0.6 + phaseConf * 0.4)).toFixed(2));
  const rawOffsetSec = analysisStartSec + bestPhaseFrames * hopSec;
  const beatOffsetSec = Number((rawOffsetSec % beatDur).toFixed(3));

  return {
    bpm: Math.max(75, Math.min(176, bestBpm)),
    beatOffsetSec,
    confidence,
    hasReliableBeat: confidence >= 0.32,
    sections,
    dropTimestamps,
    mood: inferMoodFromTrack('', fileName, bestBpm, avgEnergy),
  };
}

export class LahseAudioEngine {
  private ctx: AudioContext | null = null;
  private masterMusic: GainNode | null = null;
  private masterSfx: GainNode | null = null;
  private masterAmbient: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(256));
  private noiseBuffer: AudioBuffer | null = null;

  private musicVolume = 0.72;
  private sfxVolume = 0.68;
  private ambientVolume = 0.45;
  private latencyOffsetMs = 0;

  private activeTrack: MusicTrack | null = null;
  private isPlaying = false;
  private isPaused = false;
  private isPreview = false;

  // Imported file buffers & analyzed timelines
  private importedBuffers: Map<string, AudioBuffer> = new Map();
  private importedAnalyses: Map<string, ImportedAnalysis> = new Map();
  private importedSource: AudioBufferSourceNode | null = null;
  private importedStartCtxTime = 0;
  private importedOffsetSec = 0;
  private activePlaybackToken = 0;

  // Synth scheduler state
  private schedulerId: number | null = null;
  private nextStepTime = 0;
  private currentStep = 0;
  private songStartTime = 0;
  private pausedElapsed = 0;
  private lastReportedBeat = -1;
  private synthBeatPulse = 0;
  private lastBass = 0;
  private lastMid = 0;
  private lastHigh = 0;
  private recentBassAvg = 0.2;
  private beatStrength = 0.7;
  private isDropMoment = false;
  private lastDropTriggerTime = -999;

  // Persistent single-instance Main Menu Jazz-Rock Theme
  private menuThemeEl: HTMLAudioElement | null = null;
  private menuThemeSource: MediaElementAudioSourceNode | null = null;
  private menuThemeGain: GainNode | null = null;
  private menuThemeDesired = false;
  private menuThemeUnavailable = false;
  private menuThemeFadeLevel = 0; // 0..1 envelope multiplied by musicVolume
  private menuThemeFadeTimer: number | null = null;
  private menuThemePauseOnFadeComplete = false;
  private menuThemeBoundErrorHandler: (() => void) | null = null;
  private menuThemeBoundCanPlayHandler: (() => void) | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterMusic = this.ctx.createGain();
      this.masterSfx = this.ctx.createGain();
      this.masterAmbient = this.ctx.createGain();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.72;
      this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.masterMusic.gain.value = this.musicVolume;
      this.masterSfx.gain.value = this.sfxVolume;
      this.masterAmbient.gain.value = this.ambientVolume;

      this.masterMusic.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
      this.masterSfx.connect(this.ctx.destination);
      this.masterAmbient.connect(this.ctx.destination);

      // Build reusable noise buffer for snares/hats/swooshes
      const sampleRate = this.ctx.sampleRate;
      const len = sampleRate * 1.0;
      this.noiseBuffer = this.ctx.createBuffer(1, len, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().then(() => {
        this.attachMenuThemeGraphIfReady();
        if (this.menuThemeDesired) {
          this.tryStartMenuElement(true);
        }
      }).catch(() => undefined);
    } else if (this.ctx.state === 'running') {
      this.attachMenuThemeGraphIfReady();
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'running') {
      this.attachMenuThemeGraphIfReady();
    }
    if (this.menuThemeDesired) {
      this.tryStartMenuElement(false);
    }
  }

  public setVolumes(music: number, sfx: number, ambient: number): void {
    this.musicVolume = Math.max(0, Math.min(1, music));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    this.ambientVolume = Math.max(0, Math.min(1, ambient));
    if (this.masterMusic && this.ctx) {
      this.masterMusic.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.04);
    }
    if (this.masterSfx && this.ctx) {
      this.masterSfx.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.04);
    }
    if (this.masterAmbient && this.ctx) {
      this.masterAmbient.gain.setTargetAtTime(
        this.ambientVolume,
        this.ctx.currentTime,
        0.04,
      );
    }
    this.applyMenuThemeGain();
  }

  // --- Official Jazz-Rock Main Theme (single persistent looping instance) ---

  private ensureMenuThemeElement(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (this.menuThemeUnavailable) return null;
    if (this.menuThemeEl) return this.menuThemeEl;

    const el = new Audio(MAIN_THEME_URL);
    el.loop = true;
    el.preload = 'auto';
    el.volume = 0;
    el.setAttribute('playsinline', '');

    const onError = () => {
      this.menuThemeUnavailable = true;
      this.clearMenuThemeFade();
      this.menuThemeFadeLevel = 0;
      this.menuThemePauseOnFadeComplete = false;
    };
    const onCanPlay = () => {
      if (this.menuThemeDesired && el.paused && !this.menuThemeUnavailable) {
        this.tryStartMenuElement(false);
      }
    };
    this.menuThemeBoundErrorHandler = onError;
    this.menuThemeBoundCanPlayHandler = onCanPlay;
    el.addEventListener('error', onError);
    el.addEventListener('canplay', onCanPlay);

    this.menuThemeEl = el;
    this.attachMenuThemeGraphIfReady();
    return el;
  }

  private attachMenuThemeGraphIfReady(): void {
    if (!this.ctx || !this.menuThemeEl || this.menuThemeSource) return;
    if (this.ctx.state !== 'running') return;
    try {
      const source = this.ctx.createMediaElementSource(this.menuThemeEl);
      const gain = this.ctx.createGain();
      gain.gain.value = this.getEffectiveMenuThemeVolume();
      source.connect(gain);
      gain.connect(this.ctx.destination);
      // With Web Audio GainNode controlling level, keep element at 1.0 (works cleanly on iOS Safari too)
      this.menuThemeEl.volume = 1;
      this.menuThemeSource = source;
      this.menuThemeGain = gain;
    } catch {
      // Fallback: continue controlling level via HTMLAudioElement.volume directly
      this.menuThemeSource = null;
      this.menuThemeGain = null;
      this.applyMenuThemeGain();
    }
  }

  private getEffectiveMenuThemeVolume(): number {
    return Math.max(0, Math.min(1, this.musicVolume * this.menuThemeFadeLevel));
  }

  private applyMenuThemeGain(): void {
    const level = this.getEffectiveMenuThemeVolume();
    if (this.menuThemeGain && this.ctx) {
      try {
        this.menuThemeGain.gain.setTargetAtTime(level, this.ctx.currentTime, 0.02);
      } catch {
        this.menuThemeGain.gain.value = level;
      }
      if (this.menuThemeEl) {
        this.menuThemeEl.volume = 1;
      }
    } else if (this.menuThemeEl) {
      this.menuThemeEl.volume = level;
    }
  }

  private clearMenuThemeFade(): void {
    if (this.menuThemeFadeTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.menuThemeFadeTimer);
      this.menuThemeFadeTimer = null;
    }
  }

  private fadeMenuThemeTo(target: number, durationSec: number, pauseAtZero = false): void {
    const clampedTarget = Math.max(0, Math.min(1, target));
    this.clearMenuThemeFade();
    this.menuThemePauseOnFadeComplete = pauseAtZero && clampedTarget === 0;

    if (durationSec <= 0.02 || typeof window === 'undefined') {
      this.menuThemeFadeLevel = clampedTarget;
      this.applyMenuThemeGain();
      if (this.menuThemePauseOnFadeComplete && this.menuThemeEl && !this.menuThemeEl.paused) {
        this.menuThemeEl.pause();
      }
      this.menuThemePauseOnFadeComplete = false;
      return;
    }

    const startLevel = this.menuThemeFadeLevel;
    const delta = clampedTarget - startLevel;
    if (Math.abs(delta) < 0.002) {
      this.menuThemeFadeLevel = clampedTarget;
      this.applyMenuThemeGain();
      if (this.menuThemePauseOnFadeComplete && this.menuThemeEl && !this.menuThemeEl.paused) {
        this.menuThemeEl.pause();
      }
      this.menuThemePauseOnFadeComplete = false;
      return;
    }

    const startMs = performance.now();
    const durationMs = durationSec * 1000;
    this.menuThemeFadeTimer = window.setInterval(() => {
      const t = Math.min(1, (performance.now() - startMs) / durationMs);
      // Smooth ease-in-out curve for pleasant musical crossfades
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      this.menuThemeFadeLevel = startLevel + delta * eased;
      this.applyMenuThemeGain();
      if (t >= 1) {
        this.clearMenuThemeFade();
        this.menuThemeFadeLevel = clampedTarget;
        this.applyMenuThemeGain();
        if (this.menuThemePauseOnFadeComplete && this.menuThemeEl && !this.menuThemeEl.paused) {
          this.menuThemeEl.pause();
        }
        this.menuThemePauseOnFadeComplete = false;
      }
    }, 30);
  }

  private tryStartMenuElement(allowWhenAlreadyPlaying: boolean, fadeInSec = 1.4): void {
    const el = this.ensureMenuThemeElement();
    if (!el || this.menuThemeUnavailable || !this.menuThemeDesired) return;
    if (!el.paused && !allowWhenAlreadyPlaying) {
      // Already playing seamlessly — just ensure gain is up if fading wasn't already heading to 1
      if (this.menuThemeFadeLevel < 0.99 && this.menuThemeFadeTimer === null) {
        this.fadeMenuThemeTo(1, fadeInSec, false);
      }
      return;
    }
    if (el.paused) {
      this.applyMenuThemeGain();
      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (!this.menuThemeDesired) {
              this.fadeMenuThemeTo(0, 0.5, true);
              return;
            }
            this.attachMenuThemeGraphIfReady();
            this.fadeMenuThemeTo(1, fadeInSec, false);
          })
          .catch(() => {
            // Browser autoplay policy blocked playback; will retry on first user gesture
          });
      } else {
        this.fadeMenuThemeTo(1, fadeInSec, false);
      }
    }
  }

  /**
   * Begins (or smoothly resumes without restarting) the official jazz-rock main theme
   * for menus, selection screens, store, settings, and paused overlays.
   */
  public startMenuTheme(fadeInSec = 1.4): void {
    if (this.menuThemeUnavailable) return;
    this.menuThemeDesired = true;
    this.menuThemePauseOnFadeComplete = false;
    const el = this.ensureMenuThemeElement();
    if (!el) return;

    this.attachMenuThemeGraphIfReady();
    if (!el.paused) {
      // Already playing — never restart; just smoothly fade back up if ducked/fading out
      this.fadeMenuThemeTo(1, fadeInSec, false);
      return;
    }
    this.tryStartMenuElement(false, fadeInSec);
  }

  public fadeInMenuTheme(durationSec = 1.3): void {
    this.startMenuTheme(durationSec);
  }

  public fadeOutMenuTheme(durationSec = 1.2, pauseAfter = true): void {
    this.menuThemeDesired = false;
    if (!this.menuThemeEl) return;
    this.fadeMenuThemeTo(0, durationSec, pauseAfter);
  }

  public isMenuThemePlaying(): boolean {
    return Boolean(this.menuThemeEl && !this.menuThemeEl.paused && this.menuThemeFadeLevel > 0.01);
  }

  public setLatencyOffsetMs(offsetMs: number): void {
    this.latencyOffsetMs = Math.max(-250, Math.min(250, offsetMs));
  }

  public async importAudioFile(
    file: File,
    onProgress?: (pct: number, label: string) => void,
  ): Promise<{
    id: string;
    title: string;
    artist: string;
    durationSec: number;
    bpm: number;
    beatOffsetSec: number;
    beatConfidence: number;
    hasReliableBeat: boolean;
    mood: MusicMood;
    dropTimestamps: number[];
    fileName: string;
  }> {
    const ctx = this.ensureContext();
    if (!ctx) throw new Error('Audio playback is unavailable in this browser.');
    onProgress?.(18, 'Reading audio file...');
    const arrayBuffer = await file.arrayBuffer();
    onProgress?.(52, 'Decoding audio waveform...');
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    onProgress?.(82, 'Detecting beats, phase & drops...');
    const id = `imp_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const analysis = analyseImportedAudio(audioBuffer, file.name);
    this.importedBuffers.set(id, audioBuffer);
    this.importedAnalyses.set(id, analysis);
    const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
    let artist = 'Local Library';
    let title = cleanName || 'Imported Track';
    if (cleanName.includes(' - ')) {
      const parts = cleanName.split(' - ');
      artist = parts[0].trim() || artist;
      title = parts.slice(1).join(' - ').trim() || title;
    }
    const inferredMood = inferMoodFromTrack('', title, analysis.bpm, 0.22);
    const mood = analysis.mood === 'edm' ? inferredMood : analysis.mood;
    onProgress?.(100, 'Ready');
    return {
      id,
      title,
      artist,
      durationSec: Math.max(1, Math.round(audioBuffer.duration)),
      bpm: analysis.bpm,
      beatOffsetSec: analysis.beatOffsetSec,
      beatConfidence: analysis.confidence,
      hasReliableBeat: analysis.hasReliableBeat,
      mood,
      dropTimestamps: analysis.dropTimestamps,
      fileName: file.name,
    };
  }

  public updateTrackSync(
    trackId: string,
    patch: { bpm?: number; beatOffsetSec?: number; mood?: MusicMood },
  ): void {
    if (this.activeTrack && this.activeTrack.id === trackId) {
      this.activeTrack = {
        ...this.activeTrack,
        ...(patch.bpm !== undefined ? { bpm: patch.bpm } : {}),
        ...(patch.beatOffsetSec !== undefined
          ? { beatOffsetSec: patch.beatOffsetSec }
          : {}),
        ...(patch.mood !== undefined ? { mood: patch.mood } : {}),
      };
      this.lastReportedBeat = -1;
    }
    const analysis = this.importedAnalyses.get(trackId);
    if (analysis) {
      if (patch.bpm !== undefined) analysis.bpm = patch.bpm;
      if (patch.beatOffsetSec !== undefined) analysis.beatOffsetSec = patch.beatOffsetSec;
      if (patch.mood !== undefined) analysis.mood = patch.mood;
    }
  }

  public hasImportedBuffer(id: string): boolean {
    return this.importedBuffers.has(id);
  }

  public removeImportedBuffer(id: string): void {
    this.importedBuffers.delete(id);
    this.importedAnalyses.delete(id);
    if (this.activeTrack?.id === id) {
      this.stopTrack();
    }
  }

  private getOutputLatencySec(): number {
    if (!this.ctx) return 0;
    const anyCtx = this.ctx as AudioContext & { outputLatency?: number; baseLatency?: number };
    const out = typeof anyCtx.outputLatency === 'number' ? anyCtx.outputLatency : 0;
    const base = typeof anyCtx.baseLatency === 'number' ? anyCtx.baseLatency : 0;
    return Math.min(0.25, Math.max(0, out || base));
  }

  public async ensureAudioReady(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }
    return ctx.state === 'running';
  }

  public startTrack(track: MusicTrack, options?: { preview?: boolean; startOffsetSec?: number }): void {
    const ctx = this.ensureContext();
    this.stopTrackInternal();
    this.activePlaybackToken += 1;
    this.activeTrack = track;
    this.isPreview = Boolean(options?.preview);
    this.isPlaying = true;
    this.isPaused = false;
    const startOffset = Math.max(0, options?.startOffsetSec ?? 0);
    this.pausedElapsed = startOffset;
    this.lastReportedBeat = -1;
    this.currentStep = 0;
    this.synthBeatPulse = 0.75;
    this.lastDropTriggerTime = -999;

    // Fade out main menu theme smoothly so it never plays over gameplay or track preview
    this.fadeOutMenuTheme(this.isPreview ? 0.55 : 1.25, true);

    if (!ctx || !this.masterMusic) return;

    // Smoothly bring in gameplay/preview music level for a clean crossfade
    try {
      const now = ctx.currentTime;
      this.masterMusic.gain.cancelScheduledValues(now);
      this.masterMusic.gain.setValueAtTime(Math.min(this.musicVolume, 0.001), now);
      this.masterMusic.gain.linearRampToValueAtTime(
        this.musicVolume,
        now + (this.isPreview ? 0.25 : 0.45),
      );
    } catch {
      this.masterMusic.gain.value = this.musicVolume;
    }

    const imported = this.importedBuffers.get(track.id);
    if (imported) {
      if (ctx.state === 'suspended') {
        void ctx.resume().then(() => {
          if (this.isPlaying && !this.isPaused && this.activeTrack?.id === track.id) {
            this.playImportedBuffer(ctx, imported, startOffset);
          }
        }).catch(() => undefined);
      } else {
        this.playImportedBuffer(ctx, imported, startOffset);
      }
      this.songStartTime = ctx.currentTime - startOffset;
      return;
    }

    this.songStartTime = ctx.currentTime - startOffset;
    this.nextStepTime = ctx.currentTime + 0.05;
    this.schedulerId = window.setInterval(() => this.scheduleSynth(), 25);
  }

  private playImportedBuffer(
    ctx: AudioContext,
    buffer: AudioBuffer,
    offset: number,
  ): void {
    if (!this.masterMusic) return;
    if (this.importedSource) {
      try {
        this.importedSource.onended = null;
        this.importedSource.stop();
        this.importedSource.disconnect();
      } catch {
        // Ignore
      }
      this.importedSource = null;
    }
    const token = this.activePlaybackToken;
    const wrappedOffset = ((offset % buffer.duration) + buffer.duration) % Math.max(0.1, buffer.duration);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.loopStart = 0;
    src.loopEnd = buffer.duration;
    src.connect(this.masterMusic);
    const scheduleAt = ctx.currentTime + 0.015;
    src.start(scheduleAt, wrappedOffset);
    src.onended = () => {
      if (token !== this.activePlaybackToken) return;
      // Ignore stops caused by pause/stop
    };
    this.importedSource = src;
    this.importedStartCtxTime = scheduleAt;
    this.importedOffsetSec = wrappedOffset;
  }

  public pauseTrack(): void {
    if (!this.isPlaying || this.isPaused) return;
    const rawPos = this.getRawSongTimeSec();
    this.isPaused = true;
    this.pausedElapsed = rawPos;
    this.activePlaybackToken += 1;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (this.importedSource) {
      try {
        this.importedSource.onended = null;
        this.importedSource.stop();
      } catch {
        // Already stopped
      }
      this.importedSource.disconnect();
      this.importedSource = null;
    }
    // Fade the main menu theme back in smoothly during pause/gameover overlays
    this.fadeInMenuTheme(1.2);
  }

  public resumeTrack(): void {
    if (!this.isPlaying || !this.isPaused || !this.activeTrack) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.isPaused = false;
    this.activePlaybackToken += 1;

    // Fade out main theme and gently fade gameplay music back in from saved position
    this.fadeOutMenuTheme(0.95, true);
    if (this.masterMusic) {
      try {
        const now = ctx.currentTime;
        this.masterMusic.gain.cancelScheduledValues(now);
        this.masterMusic.gain.setValueAtTime(Math.min(this.musicVolume, 0.001), now);
        this.masterMusic.gain.linearRampToValueAtTime(this.musicVolume, now + 0.35);
      } catch {
        this.masterMusic.gain.value = this.musicVolume;
      }
    }

    const imported = this.importedBuffers.get(this.activeTrack.id);
    if (imported) {
      const wrapped =
        ((this.pausedElapsed % imported.duration) + imported.duration) %
        Math.max(0.1, imported.duration);
      this.pausedElapsed = wrapped;
      this.songStartTime = ctx.currentTime - wrapped;
      this.playImportedBuffer(ctx, imported, wrapped);
      return;
    }

    this.songStartTime = ctx.currentTime - this.pausedElapsed;
    this.nextStepTime = ctx.currentTime + 0.04;
    this.schedulerId = window.setInterval(() => this.scheduleSynth(), 25);
  }

  private stopTrackInternal(): void {
    this.isPlaying = false;
    this.isPaused = false;
    this.isPreview = false;
    this.activePlaybackToken += 1;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (this.importedSource) {
      try {
        this.importedSource.onended = null;
        this.importedSource.stop();
      } catch {
        // Ignore
      }
      this.importedSource.disconnect();
      this.importedSource = null;
    }
    this.lastReportedBeat = -1;
    this.pausedElapsed = 0;
  }

  public stopTrack(options?: { resumeMenuTheme?: boolean }): void {
    this.stopTrackInternal();
    if (options?.resumeMenuTheme !== false) {
      this.fadeInMenuTheme(1.35);
    }
  }

  private getRawSongTimeSec(): number {
    if (!this.isPlaying || !this.ctx) return 0;
    if (this.isPaused) return this.pausedElapsed;
    const latency = this.getOutputLatencySec();
    const imported = this.activeTrack ? this.importedBuffers.get(this.activeTrack.id) : undefined;
    if (imported && this.importedSource) {
      const elapsed = Math.max(0, this.ctx.currentTime - this.importedStartCtxTime - latency);
      return (this.importedOffsetSec + elapsed) % Math.max(0.1, imported.duration);
    }
    return Math.max(0, this.ctx.currentTime - this.songStartTime - latency);
  }

  public getCurrentSongTime(): number {
    const raw = this.getRawSongTimeSec();
    const globalOffset = this.latencyOffsetMs / 1000;
    return Math.max(0, raw + globalOffset);
  }

  public getTrackSection(measure: number, track: MusicTrack | null, songTimeSec = 0): SongSection {
    if (track?.isImported) {
      const analysis = this.importedAnalyses.get(track.id);
      if (analysis && analysis.sections.length > 0) {
        const idx = Math.floor(songTimeSec) % analysis.sections.length;
        return analysis.sections[idx] ?? 'verse';
      }
    }
    const s = track?.synth;
    const cycleLen = s
      ? s.dropMeasureStart + s.buildupLength + s.dropLength + 4
      : 16;
    const m = measure % cycleLen;
    if (!s) {
      if (m < 2) return 'intro';
      if (m < 6) return 'verse';
      if (m < 8) return 'buildup';
      if (m < 14) return 'drop';
      return 'breakdown';
    }
    if (m < 2) return 'intro';
    if (m < s.dropMeasureStart) return 'verse';
    if (m < s.dropMeasureStart + s.buildupLength) return 'buildup';
    if (m < s.dropMeasureStart + s.buildupLength + s.dropLength) return 'drop';
    return 'breakdown';
  }

  public getIsPreviewPlaying(trackId: string): boolean {
    return (
      this.isPlaying &&
      !this.isPaused &&
      this.isPreview &&
      this.activeTrack?.id === trackId
    );
  }

  private scheduleSynth(): void {
    if (!this.ctx || !this.masterMusic || !this.activeTrack?.synth || this.isPaused) {
      return;
    }
    const lookahead = 0.12;
    const track = this.activeTrack;
    const synth = track.synth!;
    const stepDuration = 60 / track.bpm / 4; // 16th note

    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      const stepInBar = this.currentStep % 16;
      const measure = Math.floor(this.currentStep / 16);
      const section = this.getTrackSection(measure, track);
      const time = this.nextStepTime;
      const chord = synth.chordIntervals[measure % synth.chordIntervals.length];

      // Kick
      const shouldKick =
        section === 'drop'
          ? synth.kickPattern[stepInBar] === 1
          : section === 'verse'
            ? synth.kickPattern[stepInBar] === 1
            : section === 'buildup'
              ? stepInBar % 4 === 0 || (measure % 2 === 1 && stepInBar % 2 === 0)
              : section === 'intro'
                ? stepInBar === 0 || stepInBar === 8
                : stepInBar === 0;

      if (shouldKick) {
        this.triggerKick(time, section === 'drop' ? 0.92 : 0.68);
      }

      // Snare / clap
      if (
        (section === 'verse' || section === 'drop') &&
        synth.snarePattern[stepInBar] === 1
      ) {
        this.triggerSnare(time, section === 'drop' ? 0.42 : 0.28);
      } else if (section === 'buildup' && stepInBar % 2 === 0) {
        this.triggerSnare(time, 0.18 + (stepInBar / 16) * 0.22);
      }

      // Hi-hat
      if (section !== 'breakdown' && synth.hatPattern[stepInBar] === 1) {
        this.triggerHat(time, section === 'drop' ? 0.15 : 0.085);
      }

      // Bassline
      const bassDegree = synth.bassPattern[stepInBar];
      if (bassDegree >= 0 && section !== 'intro' && section !== 'breakdown') {
        const midi = synth.rootMidi - 12 + synth.scale[bassDegree % synth.scale.length];
        this.triggerBass(
          time,
          midiToFreq(midi),
          stepDuration * (section === 'drop' ? 1.55 : 1.1),
          synth.waveformBass,
          section === 'drop' ? 0.36 : 0.24,
        );
      }

      // Pad chord on beat 1 of each bar
      if (stepInBar === 0) {
        const padGain =
          section === 'drop' ? 0.13 : section === 'breakdown' ? 0.11 : 0.085;
        this.triggerChord(time, synth.rootMidi + 12, chord, stepDuration * 15, padGain);
      }

      // Lead arpeggio
      if (section === 'drop' || section === 'buildup' || section === 'verse') {
        const arpStep = synth.arpPattern[stepInBar];
        const octaveOffset = section === 'drop' ? 24 : 12;
        const shouldArp =
          section === 'drop' ||
          (section === 'buildup' && stepInBar % 2 === 0) ||
          (section === 'verse' && stepInBar % 4 === 0);
        if (shouldArp) {
          const midi =
            synth.rootMidi + octaveOffset + synth.scale[arpStep % synth.scale.length];
          this.triggerLead(
            time,
            midiToFreq(midi),
            stepDuration * (section === 'drop' ? 1.25 : 1.8),
            synth.waveformLead,
            section === 'drop' ? 0.14 : 0.08,
          );
        }
      }

      this.currentStep += 1;
      this.nextStepTime += stepDuration;
    }
  }

  private triggerKick(time: number, gainPeak: number): void {
    if (!this.ctx || !this.masterMusic) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.12);
    gain.gain.setValueAtTime(gainPeak, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
    osc.connect(gain);
    gain.connect(this.masterMusic);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  private triggerSnare(time: number, gainPeak: number): void {
    if (!this.ctx || !this.masterMusic || !this.noiseBuffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1200, time);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterMusic);
    noise.start(time);
    noise.stop(time + 0.12);
  }

  private triggerHat(time: number, gainPeak: number): void {
    if (!this.ctx || !this.masterMusic || !this.noiseBuffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6500, time);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterMusic);
    noise.start(time);
    noise.stop(time + 0.05);
  }

  private triggerBass(
    time: number,
    freq: number,
    dur: number,
    type: OscillatorType,
    gainPeak: number,
  ): void {
    if (!this.ctx || !this.masterMusic) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, time);
    filter.frequency.exponentialRampToValueAtTime(180, time + dur);
    gain.gain.setValueAtTime(gainPeak, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterMusic);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private triggerChord(
    time: number,
    rootMidi: number,
    intervals: number[],
    dur: number,
    gainPeak: number,
  ): void {
    if (!this.ctx || !this.masterMusic) return;
    const perNote = gainPeak / Math.max(1, intervals.length);
    for (const iv of intervals) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(rootMidi + iv), time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, time);
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(perNote, time + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterMusic);
      osc.start(time);
      osc.stop(time + dur + 0.05);
    }
  }

  private triggerLead(
    time: number,
    freq: number,
    dur: number,
    type: OscillatorType,
    gainPeak: number,
  ): void {
    if (!this.ctx || !this.masterMusic) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, time);
    filter.frequency.exponentialRampToValueAtTime(550, time + dur);
    gain.gain.setValueAtTime(gainPeak, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterMusic);
    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  public sampleFrame(dt: number, fallbackBpm = 120): AudioFrame {
    const track = this.activeTrack;
    const imported = track ? this.importedBuffers.get(track.id) : undefined;
    const bpm = Math.max(60, Math.min(200, track?.bpm ?? fallbackBpm));
    const songDuration = imported ? imported.duration : track?.durationSec ?? 150;
    const beatDur = 60 / bpm;

    // Account for real playback position + global latency offset + per-track downbeat offset
    const rawSongTime = this.isPlaying
      ? this.getCurrentSongTime()
      : (performance.now() / 1000) % Math.max(1, songDuration);
    const beatOffsetSec = track?.beatOffsetSec ?? 0;
    const alignedTime = Math.max(0, rawSongTime - beatOffsetSec);
    const floatBeat = alignedTime / beatDur;
    const currentBeat = Math.floor(floatBeat);
    const beatPhase = floatBeat - currentBeat;

    let bass = 0;
    let mid = 0;
    let high = 0;
    let realAudioEnergy = false;

    if (this.analyser && this.isPlaying && !this.isPaused) {
      this.analyser.getByteFrequencyData(this.freqData);
      let bSum = 0;
      let mSum = 0;
      let hSum = 0;
      for (let i = 0; i < 8; i++) bSum += this.freqData[i];
      for (let i = 8; i < 36; i++) mSum += this.freqData[i];
      for (let i = 36; i < 96; i++) hSum += this.freqData[i];
      bass = bSum / (8 * 255);
      mid = mSum / (28 * 255);
      high = hSum / (60 * 255);
      realAudioEnergy = bass + mid + high > 0.04;
    }

    const measure = Math.floor(Math.max(0, currentBeat) / 4);
    const section = this.getTrackSection(measure, track, rawSongTime);

    // Measure bass transient jump so stronger beats hit harder than soft beats
    const bassJump = Math.max(0, bass - this.recentBassAvg);
    this.recentBassAvg += (bass - this.recentBassAvg) * Math.min(1, dt * 3.5);
    const isNewBeat =
      this.isPlaying && !this.isPaused && currentBeat !== this.lastReportedBeat;

    if (isNewBeat) {
      this.lastReportedBeat = currentBeat;
      if (realAudioEnergy && track?.isImported) {
        this.beatStrength = Math.max(0.25, Math.min(1.2, bass * 1.15 + bassJump * 2.2));
      } else {
        this.beatStrength =
          section === 'drop' ? 1.0 : section === 'buildup' ? 0.78 : section === 'verse' ? 0.62 : 0.4;
      }
      this.synthBeatPulse = this.beatStrength;
    } else {
      this.synthBeatPulse = Math.max(0, this.synthBeatPulse - dt * 3.8);
    }

    // Detect sharp live bass drop moment on imported music
    this.isDropMoment = false;
    if (
      this.isPlaying &&
      !this.isPaused &&
      track?.isImported &&
      bassJump > 0.24 &&
      bass > 0.48 &&
      rawSongTime - this.lastDropTriggerTime > 6
    ) {
      this.isDropMoment = true;
      this.lastDropTriggerTime = rawSongTime;
    }

    // For imported songs with live FFT signal, prioritize REAL audio energy over synthetic pulse!
    const synthWave = Math.pow(Math.max(0, 1 - beatPhase * 2.2), 2);
    const sectionMult =
      section === 'drop' ? 1.0 : section === 'buildup' ? 0.8 : section === 'verse' ? 0.65 : 0.4;
    const useSynthFallback = !track?.isImported || !realAudioEnergy;
    const targetBass = useSynthFallback
      ? Math.max(bass, synthWave * 0.68 * sectionMult)
      : bass;
    const targetMid = useSynthFallback
      ? Math.max(mid, (0.2 + synthWave * 0.4) * sectionMult)
      : mid;
    const targetHigh = useSynthFallback
      ? Math.max(high, (0.15 + Math.abs(Math.sin(floatBeat * Math.PI)) * 0.3) * sectionMult)
      : high;

    this.lastBass += (targetBass - this.lastBass) * Math.min(1, dt * 18);
    this.lastMid += (targetMid - this.lastMid) * Math.min(1, dt * 14);
    this.lastHigh += (targetHigh - this.lastHigh) * Math.min(1, dt * 16);

    const energy = Math.min(1, this.lastBass * 0.5 + this.lastMid * 0.3 + this.lastHigh * 0.2);
    const mood: MusicMood =
      track?.mood ??
      inferMoodFromTrack(track?.genre ?? '', track?.title ?? '', bpm, energy);

    return {
      bass: this.lastBass,
      mid: this.lastMid,
      high: this.lastHigh,
      energy,
      beatPulse: Math.max(this.synthBeatPulse, this.lastBass * 0.85),
      beatPhase,
      currentBeat,
      isNewBeat,
      section,
      songTime: rawSongTime % Math.max(1, songDuration),
      songDuration,
      songProgress: (rawSongTime % Math.max(1, songDuration)) / Math.max(1, songDuration),
      bpm,
      isPlaying: this.isPlaying && !this.isPaused,
      mood,
      beatStrength: this.beatStrength,
      isDropMoment: this.isDropMoment,
    };
  }

  // --- Procedural SFX ---

  public playUiClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(760, t + 0.045);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(gain);
    gain.connect(this.masterSfx);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  public playLaneSwap(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.06);
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(gain);
    gain.connect(this.masterSfx);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  public playJump(isDouble = false): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isDouble ? 290 : 190, t);
    osc.frequency.exponentialRampToValueAtTime(isDouble ? 690 : 490, t + 0.14);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain);
    gain.connect(this.masterSfx);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  public playSlide(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterSfx || !this.noiseBuffer || this.sfxVolume <= 0.01) return;
    const t = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, t);
    filter.frequency.exponentialRampToValueAtTime(340, t + 0.2);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterSfx);
    noise.start(t);
    noise.stop(t + 0.24);
  }

  public playCoin(streak = 0): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const t = ctx.currentTime;
    const semi = Math.min(12, streak % 8);
    const base = 780 * Math.pow(2, semi / 12);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.setValueAtTime(base * 1.25, t + 0.045);
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain);
    gain.connect(this.masterSfx);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  public playNote(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const t = ctx.currentTime;
    const freqs = [587.33, 880, 1174.66];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + idx * 0.03);
      gain.gain.setValueAtTime(0.14, t + idx * 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.03 + 0.24);
      osc.connect(gain);
      gain.connect(this.masterSfx!);
      osc.start(t + idx * 0.03);
      osc.stop(t + idx * 0.03 + 0.26);
    });
  }

  public playPowerUp(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const t = ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, t);
      osc.frequency.setValueAtTime(f, t + i * 0.045);
      gain.gain.setValueAtTime(0.11, t + i * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.045 + 0.28);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterSfx!);
      osc.start(t + i * 0.045);
      osc.stop(t + i * 0.045 + 0.3);
    });
  }

  public playRhythmHit(tier: 'PERFECT' | 'GREAT' | 'GOOD'): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const t = ctx.currentTime;
    const f = tier === 'PERFECT' ? 1046.5 : tier === 'GREAT' ? 880 : 659.25;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, t);
    osc.frequency.exponentialRampToValueAtTime(f * 1.15, t + 0.08);
    gain.gain.setValueAtTime(tier === 'PERFECT' ? 0.22 : 0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(gain);
    gain.connect(this.masterSfx);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  public playShieldBreak(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.28);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(gain);
    gain.connect(this.masterSfx);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  public playCrash(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.32);
    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    osc.connect(gain);
    gain.connect(this.masterSfx);
    osc.start(t);
    osc.stop(t + 0.38);

    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, t);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.26, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.masterSfx);
      noise.start(t);
      noise.stop(t + 0.28);
    }
  }

  public playMysteryReveal(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const t = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    chord.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + i * 0.06);
      gain.gain.setValueAtTime(0.16, t + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.06 + 0.45);
      osc.connect(gain);
      gain.connect(this.masterSfx!);
      osc.start(t + i * 0.06);
      osc.stop(t + i * 0.06 + 0.48);
    });
  }

  public playMysteryCategorySound(
    category: 'coins' | 'cosmetic' | 'hoverboard' | 'character' | 'relic',
    relicSetId?: 'celestial' | 'void',
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const t = ctx.currentTime;
    const playTone = (
      freq: number,
      delay: number,
      dur: number,
      type: OscillatorType,
      vol: number,
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t + delay);
      gain.gain.setValueAtTime(vol, t + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, t + delay + dur);
      osc.connect(gain);
      gain.connect(this.masterSfx!);
      osc.start(t + delay);
      osc.stop(t + delay + dur + 0.04);
    };

    if (category === 'coins') {
      [880, 1174.66, 1567.98].forEach((f, i) => playTone(f, i * 0.05, 0.24, 'sine', 0.14));
    } else if (category === 'cosmetic') {
      [659.25, 830.61, 987.77, 1318.5].forEach((f, i) => playTone(f, i * 0.06, 0.34, 'triangle', 0.14));
    } else if (category === 'hoverboard') {
      [293.66, 440, 587.33, 880].forEach((f, i) => playTone(f, i * 0.07, 0.42, 'sawtooth', 0.08));
    } else if (category === 'character') {
      [261.63, 329.63, 392, 523.25, 659.25, 783.99].forEach((f, i) =>
        playTone(f, i * 0.06, 0.55, 'triangle', 0.15),
      );
    } else if (relicSetId === 'void') {
      // Deep ominous obsidian void resonance
      [110, 164.81, 207.65, 293.66, 415.3].forEach((f, i) =>
        playTone(f, i * 0.08, 0.72, i < 2 ? 'sawtooth' : 'triangle', i < 2 ? 0.09 : 0.14),
      );
    } else {
      // Celestial starlight shimmer chord
      [587.33, 739.99, 880, 1174.66, 1479.98, 1760].forEach((f, i) =>
        playTone(f, i * 0.065, 0.68, 'sine', 0.13),
      );
    }
  }

  public playZiplineAttach(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.exponentialRampToValueAtTime(2400, t + 0.22);
    osc.frequency.setValueAtTime(260, t);
    osc.frequency.exponentialRampToValueAtTime(760, t + 0.22);
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterSfx);
    osc.start(t);
    osc.stop(t + 0.28);
  }

  public playSpringLaunch(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(840, t + 0.24);
    gain.gain.setValueAtTime(0.24, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(gain);
    gain.connect(this.masterSfx);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  public playLand(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.11);
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(gain);
    gain.connect(this.masterSfx);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  public playHoverboardActivate(rarity = 'Common'): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const t = ctx.currentTime;
    const pitchMult =
      rarity === 'Mythic' ? 1.35 : rarity === 'Legendary' ? 1.22 : rarity === 'Epic' ? 1.12 : 1.0;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520 * pitchMult, t);
    filter.frequency.exponentialRampToValueAtTime(2200 * pitchMult, t + 0.25);
    osc.frequency.setValueAtTime(160 * pitchMult, t);
    osc.frequency.exponentialRampToValueAtTime(520 * pitchMult, t + 0.25);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterSfx);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  public playHoverboardBreak(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(70, t + 0.34);
    gain.gain.setValueAtTime(0.24, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    osc.connect(gain);
    gain.connect(this.masterSfx);
    osc.start(t);
    osc.stop(t + 0.38);

    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600, t);
      filter.frequency.exponentialRampToValueAtTime(300, t + 0.28);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.22, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.masterSfx);
      noise.start(t);
      noise.stop(t + 0.32);
    }
  }

  public playTimeFreeze(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const t = ctx.currentTime;
    [1318.5, 987.77, 783.99, 523.25].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t + i * 0.04);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, t + i * 0.04 + 0.55);
      gain.gain.setValueAtTime(0.14, t + i * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.04 + 0.6);
      osc.connect(gain);
      gain.connect(this.masterSfx!);
      osc.start(t + i * 0.04);
      osc.stop(t + i * 0.04 + 0.62);
    });
  }

  public playVoidPhase(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.exponentialRampToValueAtTime(160, t + 0.5);
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(64, t + 0.55);
    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterSfx);
    osc.start(t);
    osc.stop(t + 0.62);
  }

  public playShieldPulse(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(960, t + 0.22);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(gain);
    gain.connect(this.masterSfx);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  public playHeadstartLaunch(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, t);
    filter.frequency.exponentialRampToValueAtTime(3200, t + 0.55);
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(480, t + 0.55);
    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterSfx);
    osc.start(t);
    osc.stop(t + 0.65);
  }

  public dispose(): void {
    this.stopTrackInternal();
    this.menuThemeDesired = false;
    this.clearMenuThemeFade();
    if (this.menuThemeEl) {
      if (this.menuThemeBoundErrorHandler) {
        this.menuThemeEl.removeEventListener('error', this.menuThemeBoundErrorHandler);
      }
      if (this.menuThemeBoundCanPlayHandler) {
        this.menuThemeEl.removeEventListener('canplay', this.menuThemeBoundCanPlayHandler);
      }
      try {
        this.menuThemeEl.pause();
        this.menuThemeEl.removeAttribute('src');
        this.menuThemeEl.load();
      } catch {
        // Ignore cleanup errors
      }
      this.menuThemeEl = null;
    }
    if (this.menuThemeSource) {
      try {
        this.menuThemeSource.disconnect();
      } catch {
        // Ignore
      }
      this.menuThemeSource = null;
    }
    if (this.menuThemeGain) {
      try {
        this.menuThemeGain.disconnect();
      } catch {
        // Ignore
      }
      this.menuThemeGain = null;
    }
    this.menuThemeBoundErrorHandler = null;
    this.menuThemeBoundCanPlayHandler = null;
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
  }
}
