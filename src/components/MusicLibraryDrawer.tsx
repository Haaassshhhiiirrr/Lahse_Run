import { useMemo, useRef, useState } from 'react';
import {
  Check,
  Heart,
  Lock,
  Pause,
  Play,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ENVIRONMENT_MAP } from '../game/catalog';
import { MusicMood, MusicTrack } from '../game/types';

interface Props {
  tracks: MusicTrack[];
  selectedTrackId: string;
  unlockedTracks: string[];
  favorites: string[];
  recentlyPlayed: string[];
  coins: number;
  previewTrackId: string | null;
  onSelectTrack: (track: MusicTrack) => void;
  onUnlockTrack: (track: MusicTrack) => void;
  onToggleFavorite: (trackId: string) => void;
  onTogglePreview: (track: MusicTrack) => void;
  onImportFile: (
    file: File,
    onProgress?: (pct: number, label: string) => void,
  ) => Promise<void>;
  onRemoveImported: (trackId: string) => void;
  onUpdateImportedSync: (
    trackId: string,
    patch: { bpm?: number; beatOffsetSec?: number; mood?: MusicMood },
  ) => void;
  onClose: () => void;
}

type LibraryTab = 'all' | 'official' | 'original' | 'favorites' | 'recent' | 'imported';

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function MusicLibraryDrawer({
  tracks,
  selectedTrackId,
  unlockedTracks,
  favorites,
  recentlyPlayed,
  coins,
  previewTrackId,
  onSelectTrack,
  onUnlockTrack,
  onToggleFavorite,
  onTogglePreview,
  onImportFile,
  onRemoveImported,
  onUpdateImportedSync,
  onClose,
}: Props) {
  const [tab, setTab] = useState<LibraryTab>('all');
  const [genreFilter, setGenreFilter] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [importStage, setImportStage] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const tapTimesRef = useRef<number[]>([]);

  const genres = useMemo(() => {
    const set = new Set<string>(['All']);
    tracks.forEach((t) => set.add(t.genre));
    return Array.from(set);
  }, [tracks]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tracks.filter((t) => {
      if (tab === 'official' && t.category !== 'official') return false;
      if (tab === 'original' && t.category !== 'original') return false;
      if (tab === 'imported' && !t.isImported) return false;
      if (tab === 'favorites' && !favorites.includes(t.id)) return false;
      if (tab === 'recent' && !recentlyPlayed.includes(t.id)) return false;
      if (genreFilter !== 'All' && t.genre !== genreFilter) return false;
      if (
        q &&
        !t.title.toLowerCase().includes(q) &&
        !t.artist.toLowerCase().includes(q) &&
        !t.genre.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [tracks, tab, genreFilter, query, favorites, recentlyPlayed]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setImporting(true);
    setImportProgress(5);
    setImportStage('Preparing audio...');
    try {
      await onImportFile(file, (pct, label) => {
        setImportProgress(pct);
        setImportStage(label);
      });
      setTab('imported');
    } catch {
      setImportError('Could not decode that audio file. Try MP3, WAV, or OGG.');
    } finally {
      setImporting(false);
      setImportProgress(0);
      setImportStage('');
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleTapTempo = (trackId: string) => {
    const now = performance.now();
    const taps = tapTimesRef.current.filter((t) => now - t < 2400);
    taps.push(now);
    tapTimesRef.current = taps.slice(-8);
    if (taps.length >= 2) {
      let sum = 0;
      for (let i = 1; i < taps.length; i++) sum += taps[i] - taps[i - 1];
      const avgMs = sum / (taps.length - 1);
      const bpm = Math.max(70, Math.min(180, Math.round(60000 / avgMs)));
      onUpdateImportedSync(trackId, { bpm });
    }
  };

  const tabs: { id: LibraryTab; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'official', label: 'Official' },
    { id: 'original', label: 'Original' },
    { id: 'favorites', label: 'Favorites' },
    { id: 'recent', label: 'Recent' },
    { id: 'imported', label: 'Imported' },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/55">
      <div className="hud-panel w-full max-w-4xl max-h-[86vh] rounded-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-white">
              Music Library
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Every track shapes the world lighting, speed, and beat patterns
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={fileRef}
              type="file"
              accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/*"
              className="hidden"
              onChange={handleFileChange}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={importing}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Upload className="w-3.5 h-3.5" />
              {importing ? 'Analyzing...' : 'Import Audio'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close music library"
              className="p-2 rounded-lg hover:bg-white/10 text-slate-300 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Filter bar */}
        <div className="px-6 py-3 border-b border-white/10 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-white/5 overflow-x-auto hud-scroll-x">
              {tabs.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tab === item.id
                      ? 'bg-white text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title, artist, genre..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/70"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto hud-scroll-x pb-0.5">
            {genres.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGenreFilter(g)}
                className={`px-2.5 py-1 rounded text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  genreFilter === g
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          {importing && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-cyan-300 tabular-nums">
                <span>{importStage || 'Analyzing audio...'}</span>
                <span>{importProgress}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-cyan-400 origin-left transition-transform duration-150"
                  style={{ transform: `scaleX(${Math.max(0.05, importProgress / 100)})` }}
                />
              </div>
            </div>
          )}

          {importError && (
            <p className="text-xs text-rose-400">{importError}</p>
          )}
        </div>

        {/* Track list */}
        <div className="flex-1 overflow-y-auto hud-scroll px-6 py-4 space-y-2.5">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              {tab === 'imported'
                ? 'No imported tracks yet. Click Import Audio to add local MP3, WAV, or OGG files. Files stay strictly on your device.'
                : 'No tracks match your current filter.'}
            </div>
          ) : (
            filtered.map((track) => {
              const isUnlocked = track.isImported || unlockedTracks.includes(track.id);
              const isSelected = selectedTrackId === track.id;
              const isFav = favorites.includes(track.id);
              const isPreviewing = previewTrackId === track.id;
              const env = ENVIRONMENT_MAP[track.environmentId];

              return (
                <div
                  key={track.id}
                  className={`flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-xl border transition-colors ${
                    isSelected
                      ? 'bg-white/10 border-amber-400/60'
                      : 'bg-white/[0.03] border-white/[0.07] hover:bg-white/[0.06]'
                  }`}
                >
                  {/* Procedural Cover Art */}
                  <div
                    className="relative w-12 h-12 rounded-lg shrink-0 flex items-center justify-center overflow-hidden"
                    style={{
                      background: `linear-gradient(135deg, ${track.accentFrom}, ${track.accentTo})`,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => onTogglePreview(track)}
                      aria-label={isPreviewing ? `Pause ${track.title}` : `Preview ${track.title}`}
                      className="w-8 h-8 rounded-full bg-black/45 hover:bg-black/65 text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      {isPreviewing ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5 ml-0.5" />
                      )}
                    </button>
                  </div>

                  {/* Metadata (zero-pill unboxed typography) */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <h3 className="text-sm font-semibold text-white truncate">
                        {track.title}
                      </h3>
                      <span className="text-xs text-slate-400 truncate">
                        {track.artist}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-xs text-slate-400 tabular-nums">
                      <span>{track.genre}</span>
                      <span aria-hidden="true">·</span>
                      <span>{track.bpm} BPM</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDuration(track.durationSec)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{track.difficulty}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-300">{env.name}</span>
                    </div>
                    {track.isImported && (
                      <div className="mt-2.5 pt-2 border-t border-white/10 space-y-2">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                          <span
                            className={`text-[11px] font-medium ${
                              track.hasReliableBeat
                                ? 'text-emerald-300'
                                : 'text-amber-300'
                            }`}
                          >
                            {track.hasReliableBeat
                              ? `Beat detected (${Math.round((track.beatConfidence ?? 0.5) * 100)}%)`
                              : 'Uncertain beat — adjust BPM & offset'}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleTapTempo(track.id)}
                            className="px-2 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 text-[11px] font-medium cursor-pointer"
                          >
                            Tap Tempo
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                          <label className="flex items-center gap-2 text-[11px] text-slate-300">
                            <span className="w-10">BPM</span>
                            <input
                              type="range"
                              min={70}
                              max={180}
                              value={track.bpm}
                              onChange={(e) =>
                                onUpdateImportedSync(track.id, {
                                  bpm: Number(e.target.value),
                                })
                              }
                              className="lahse-range w-24"
                            />
                            <span className="font-mono tabular-nums text-amber-400 w-7">
                              {track.bpm}
                            </span>
                          </label>

                          <label className="flex items-center gap-2 text-[11px] text-slate-300">
                            <span className="w-11">Offset</span>
                            <input
                              type="range"
                              min={-500}
                              max={500}
                              step={10}
                              value={Math.round((track.beatOffsetSec ?? 0) * 1000)}
                              onChange={(e) =>
                                onUpdateImportedSync(track.id, {
                                  beatOffsetSec: Number(e.target.value) / 1000,
                                })
                              }
                              className="lahse-range w-24"
                            />
                            <span className="font-mono tabular-nums text-cyan-300 w-12">
                              {Math.round((track.beatOffsetSec ?? 0) * 1000)}ms
                            </span>
                          </label>

                          <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                            <span>Mood</span>
                            <select
                              value={track.mood ?? 'edm'}
                              onChange={(e) =>
                                onUpdateImportedSync(track.id, {
                                  mood: e.target.value as MusicMood,
                                })
                              }
                              className="bg-slate-900 border border-white/15 rounded px-2 py-0.5 text-[11px] text-white cursor-pointer"
                            >
                              <option value="edm">EDM</option>
                              <option value="phonk">Phonk</option>
                              <option value="pop">Pop</option>
                              <option value="classical">Classical</option>
                              <option value="lofi">Lo-fi</option>
                              <option value="horror">Horror</option>
                            </select>
                          </label>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(track.id)}
                      aria-label={isFav ? 'Remove from favorites' : 'Add to favorites'}
                      className={`p-2 rounded-lg transition-colors cursor-pointer ${
                        isFav
                          ? 'text-rose-400 bg-rose-500/15'
                          : 'text-slate-400 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                    </button>

                    {track.isImported && (
                      <button
                        type="button"
                        onClick={() => onRemoveImported(track.id)}
                        aria-label="Remove imported track"
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}

                    {isUnlocked ? (
                      <button
                        type="button"
                        onClick={() => onSelectTrack(track)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                            : 'bg-white text-slate-950 hover:bg-slate-200'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" />}
                        {isSelected ? 'Active' : 'Select'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onUnlockTrack(track)}
                        disabled={coins < track.unlockCost}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-300 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed tabular-nums"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        {track.unlockCost}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
