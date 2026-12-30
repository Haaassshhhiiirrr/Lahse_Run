import { AudioFrame, MusicTrack, SongSection } from './types';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Estimates BPM from a decoded AudioBuffer by scanning energy peaks in 50ms windows.
 */
function estimateBpmFromBuffer(buffer: AudioBuffer): number {
  const channel = buffer.getChannelData(0);
  const sampleRate = buffer.sampleRate;
  const maxSamples = Math.min(channel.length, sampleRate * 45);
  const windowSize = Math.floor(sampleRate * 0.04);
  const energies: number[] = [];

  for (let i = 0; i < maxSamples; i += windowSize) {
    let sum = 0;
    const end = Math.min(i + windowSize, maxSamples);
    for (let j = i; j < end; j++) {
      const s = channel[j];
      sum += s * s;
    }
    energies.push(Math.sqrt(sum / Math.max(1, end - i)));
  }

  // Peak picking with local mean threshold
  const peaks: number[] = [];
  const look = 8;
  for (let i = look; i < energies.length - 1; i++) {
    let localAvg = 0;
    for (let k = i - look; k < i; k++) localAvg += energies[k];
    localAvg /= look;
    if (
      energies[i] > localAvg * 1.38 &&
      energies[i] > energies[i - 1] &&
      energies[i] >= energies[i + 1]
    ) {
      if (peaks.length === 0 || i - peaks[peaks.length - 1] >= 6) {
        peaks.push(i);
      }
    }
  }

  if (peaks.length < 4) return 120;

  const intervals: number[] = [];
  for (let i = 1; i < peaks.length; i++) {
    const dt = (peaks[i] - peaks[i - 1]) * 0.04;
    if (dt >= 0.3 && dt <= 0.85) {
      intervals.push(dt);
    }
  }
  if (intervals.length === 0) return 120;
  intervals.sort((a, b) => a - b);
  const medianDt = intervals[Math.floor(intervals.length / 2)];
  let bpm = Math.round(60 / medianDt);
  while (bpm < 88) bpm *= 2;
  while (bpm > 165) bpm = Math.round(bpm / 2);
  return Math.max(85, Math.min(168, bpm));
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

  // Imported file buffers
  private importedBuffers: Map<string, AudioBuffer> = new Map();
  private importedSource: AudioBufferSourceNode | null = null;
  private importedStartCtxTime = 0;
  private importedOffsetSec = 0;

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
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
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
  }

  public setLatencyOffsetMs(offsetMs: number): void {
    this.latencyOffsetMs = Math.max(-250, Math.min(250, offsetMs));
  }

  public async importAudioFile(file: File): Promise<{
    id: string;
    title: string;
    artist: string;
    durationSec: number;
    bpm: number;
    fileName: string;
  }> {
    const ctx = this.ensureContext();
    if (!ctx) throw new Error('Audio playback is unavailable in this browser.');
    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const id = `imp_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    this.importedBuffers.set(id, audioBuffer);
    const bpm = estimateBpmFromBuffer(audioBuffer);
    const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
    let artist = 'Local Library';
    let title = cleanName || 'Imported Track';
    if (cleanName.includes(' - ')) {
      const parts = cleanName.split(' - ');
      artist = parts[0].trim() || artist;
      title = parts.slice(1).join(' - ').trim() || title;
    }
    return {
      id,
      title,
      artist,
      durationSec: Math.round(audioBuffer.duration),
      bpm,
      fileName: file.name,
    };
  }

  public hasImportedBuffer(id: string): boolean {
    return this.importedBuffers.has(id);
  }

  public removeImportedBuffer(id: string): void {
    this.importedBuffers.delete(id);
    if (this.activeTrack?.id === id) {
      this.stopTrack();
    }
  }

  public startTrack(track: MusicTrack, options?: { preview?: boolean }): void {
    const ctx = this.ensureContext();
    this.stopTrack();
    this.activeTrack = track;
    this.isPreview = Boolean(options?.preview);
    this.isPlaying = true;
    this.isPaused = false;
    this.pausedElapsed = 0;
    this.lastReportedBeat = -1;
    this.currentStep = 0;
    this.synthBeatPulse = 0.8;

    if (!ctx || !this.masterMusic) return;

    const imported = this.importedBuffers.get(track.id);
    if (imported) {
      this.playImportedBuffer(ctx, imported, 0);
      this.songStartTime = ctx.currentTime;
      return;
    }

    this.songStartTime = ctx.currentTime;
    this.nextStepTime = ctx.currentTime + 0.05;
    this.schedulerId = window.setInterval(() => this.scheduleSynth(), 25);
  }

  private playImportedBuffer(
    ctx: AudioContext,
    buffer: AudioBuffer,
    offset: number,
  ): void {
    if (!this.masterMusic) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.connect(this.masterMusic);
    src.start(0, Math.max(0, offset % Math.max(0.1, buffer.duration)));
    this.importedSource = src;
    this.importedStartCtxTime = ctx.currentTime;
    this.importedOffsetSec = offset;
  }

  public pauseTrack(): void {
    if (!this.isPlaying || this.isPaused) return;
    this.isPaused = true;
    if (this.ctx) {
      this.pausedElapsed = Math.max(0, this.ctx.currentTime - this.songStartTime);
    }
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (this.importedSource) {
      try {
        this.importedSource.stop();
      } catch {
        // Already stopped
      }
      this.importedSource.disconnect();
      this.importedSource = null;
    }
  }

  public resumeTrack(): void {
    if (!this.isPlaying || !this.isPaused || !this.activeTrack) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.isPaused = false;
    this.songStartTime = ctx.currentTime - this.pausedElapsed;

    const imported = this.importedBuffers.get(this.activeTrack.id);
    if (imported) {
      this.playImportedBuffer(ctx, imported, this.pausedElapsed);
      return;
    }

    this.nextStepTime = ctx.currentTime + 0.04;
    this.schedulerId = window.setInterval(() => this.scheduleSynth(), 25);
  }

  public stopTrack(): void {
    this.isPlaying = false;
    this.isPaused = false;
    this.isPreview = false;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (this.importedSource) {
      try {
        this.importedSource.stop();
      } catch {
        // Ignore
      }
      this.importedSource.disconnect();
      this.importedSource = null;
    }
    this.lastReportedBeat = -1;
  }

  public getCurrentSongTime(): number {
    if (!this.isPlaying || !this.ctx) return 0;
    if (this.isPaused) return this.pausedElapsed;
    const offset = this.latencyOffsetMs / 1000;
    return Math.max(0, this.ctx.currentTime - this.songStartTime + offset);
  }

  public getTrackSection(measure: number, track: MusicTrack | null): SongSection {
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
    const bpm = track?.bpm ?? fallbackBpm;
    const songDuration = track?.durationSec ?? 150;
    const beatDur = 60 / bpm;

    const songTime = this.isPlaying
      ? this.getCurrentSongTime()
      : (performance.now() / 1000) % songDuration;
    const floatBeat = songTime / beatDur;
    const currentBeat = Math.floor(floatBeat);
    const beatPhase = floatBeat - currentBeat;
    const isNewBeat = this.isPlaying && !this.isPaused && currentBeat !== this.lastReportedBeat;
    if (isNewBeat) {
      this.lastReportedBeat = currentBeat;
      this.synthBeatPulse = 1.0;
    } else {
      this.synthBeatPulse = Math.max(0, this.synthBeatPulse - dt * 3.8);
    }

    const measure = Math.floor(currentBeat / 4);
    const section = this.getTrackSection(measure, track);

    let bass = 0;
    let mid = 0;
    let high = 0;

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
    }

    // Fallback rhythmic modulation when browser autoplay is still suspended
    const synthWave = Math.pow(Math.max(0, 1 - beatPhase * 2.2), 2);
    const sectionMult =
      section === 'drop' ? 1.0 : section === 'buildup' ? 0.8 : section === 'verse' ? 0.65 : 0.4;
    const targetBass = Math.max(bass, synthWave * 0.68 * sectionMult);
    const targetMid = Math.max(mid, (0.2 + synthWave * 0.4) * sectionMult);
    const targetHigh = Math.max(high, (0.15 + Math.abs(Math.sin(floatBeat * Math.PI)) * 0.3) * sectionMult);

    this.lastBass += (targetBass - this.lastBass) * Math.min(1, dt * 16);
    this.lastMid += (targetMid - this.lastMid) * Math.min(1, dt * 12);
    this.lastHigh += (targetHigh - this.lastHigh) * Math.min(1, dt * 14);

    const energy = Math.min(1, this.lastBass * 0.5 + this.lastMid * 0.3 + this.lastHigh * 0.2);

    return {
      bass: this.lastBass,
      mid: this.lastMid,
      high: this.lastHigh,
      energy,
      beatPulse: Math.max(this.synthBeatPulse, this.lastBass * 0.8),
      beatPhase,
      currentBeat,
      isNewBeat,
      section,
      songTime: songTime % Math.max(1, songDuration),
      songDuration,
      songProgress: (songTime % Math.max(1, songDuration)) / Math.max(1, songDuration),
      bpm,
      isPlaying: this.isPlaying && !this.isPaused,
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

  public dispose(): void {
    this.stopTrack();
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
  }
}
