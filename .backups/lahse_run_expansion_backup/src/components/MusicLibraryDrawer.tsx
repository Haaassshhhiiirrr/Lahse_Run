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
import { MusicTrack } from '../game/types';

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
  onImportFile: (file: File) => Promise<void>;
  onRemoveImported: (trackId: string) => void;
  onUpdateImportedBpm: (trackId: string, bpm: number) => void;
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
  onUpdateImportedBpm,
  onClose,
}: Props) {
  const [tab, setTab] = useState<LibraryTab>('all');
  const [genreFilter, setGenreFilter] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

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
    try {
      await onImportFile(file);
      setTab('imported');
    } catch {
      setImportError('Could not decode that audio file. Try MP3, WAV, or OGG.');
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = '';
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
            <div className="flex items-center gap-1 p-1 rounded-lg bg-white/5 overflow-x-auto">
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

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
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
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-xs text-slate-400 whitespace-nowrap">
                          Calibrate BPM
                        </span>
                        <input
                          type="range"
                          min={75}
                          max={175}
                          value={track.bpm}
                          onChange={(e) =>
                            onUpdateImportedBpm(track.id, Number(e.target.value))
                          }
                          className="lahse-range w-32"
                        />
                        <span className="text-xs font-mono tabular-nums text-amber-400">
                          {track.bpm}
                        </span>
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
