import { useMemo, useState } from 'react';
import { Bookmark, Check, Copy, Download, Share2 } from 'lucide-react';
import type { PonderingItem } from '../types/pondering';
import { getOrbThemeForItem } from '../utils/ponderEngine';

interface SavedViewProps {
  items: readonly PonderingItem[];
  savedIds: readonly number[];
  liquidGlassEnabled: boolean;
  isDark: boolean;
  onToggleSave: (id: number) => void;
  onOpenShare: (item: PonderingItem) => void;
  onGoToPonder: () => void;
}

export function SavedView({
  items,
  savedIds,
  liquidGlassEnabled,
  isDark,
  onToggleSave,
  onOpenShare,
  onGoToPonder,
}: SavedViewProps) {
  const [copiedAll, setCopiedAll] = useState(false);

  const savedItems = useMemo(() => {
    const map = new Map(items.map((item) => [item.id, item]));
    return savedIds
      .map((id) => map.get(id))
      .filter((item): item is PonderingItem => Boolean(item));
  }, [items, savedIds]);

  const handleCopyAll = async () => {
    if (savedItems.length === 0) return;
    const text = savedItems
      .map((item) => `“${item.text}” (#${item.id})`)
      .join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 1800);
    } catch {
      // Ignore clipboard failure.
    }
  };

  const handleExportTxt = () => {
    if (savedItems.length === 0) return;
    const lines = [
      'Orb of Perpetual Pondering — Saved Collection',
      '='.repeat(46),
      '',
      ...savedItems.map(
        (item) => `#${item.id} · ${item.kind}\n“${item.text}”\n`
      ),
    ];
    const blob = new Blob([lines.join('\n')], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'saved-ponderings.txt';
    link.click();
    URL.revokeObjectURL(url);
  };

  const cardSurface = liquidGlassEnabled ? 'glass-panel' : 'matte-panel';
  const btnSurface = liquidGlassEnabled ? 'glass-pill-btn' : 'matte-btn';

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-4 sm:pt-8 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-normal text-slate-900 dark:text-[#f4f2ee]">
            Saved
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {savedItems.length} bookmarked{' '}
            {savedItems.length === 1 ? 'pondering' : 'ponderings'}
          </p>
        </div>

        {savedItems.length > 0 && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyAll}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 transition-all cursor-pointer ${btnSurface}`}
            >
              {copiedAll ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedAll ? 'Copied All' : 'Copy All'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportTxt}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 transition-all cursor-pointer ${btnSurface}`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
          </div>
        )}
      </div>

      {savedItems.length === 0 ? (
        <div className={`rounded-3xl px-6 py-20 text-center ${cardSurface}`}>
          <div className="w-12 h-12 rounded-2xl bg-slate-900/[0.05] dark:bg-white/[0.06] flex items-center justify-center mx-auto mb-4 text-slate-400">
            <Bookmark className="w-5 h-5" />
          </div>
          <h2 className="font-display text-2xl text-slate-900 dark:text-white mb-2">
            No saved ponderings yet
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto mb-6">
            Whenever a fun fact or quiet thought catches your eye, tap Save to keep it in your collection.
          </p>
          <button
            type="button"
            onClick={onGoToPonder}
            className="min-h-[44px] px-6 rounded-2xl bg-slate-900 text-white dark:bg-[#f4f2ee] dark:text-[#080b14] text-sm font-medium cursor-pointer"
          >
            Back to the Orb
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {savedItems.map((item) => {
            const theme = getOrbThemeForItem(item.id);
            return (
              <article
                key={item.id}
                className={`flex flex-col justify-between rounded-2xl p-6 ${cardSurface}`}
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-3">
                    <span
                      className="font-medium"
                      style={{
                        color: isDark ? theme.accentHex : theme.lightAccentHex,
                      }}
                    >
                      {item.kind}
                    </span>
                    <span className="font-mono tabular-nums text-[11px]">
                      #{String(item.id).padStart(3, '0')}
                    </span>
                  </div>
                  <p className="font-display text-lg leading-relaxed text-slate-900 dark:text-[#f4f2ee]">
                    {item.text}
                  </p>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-900/[0.06] dark:border-white/[0.08] flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenShare(item)}
                    aria-label={`Share pondering ${item.id}`}
                    className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleSave(item.id)}
                    aria-label={`Remove pondering ${item.id} from saved`}
                    className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-xl text-[#9b7420] dark:text-[#e6c47b] bg-[#e6c47b]/15 hover:bg-[#e6c47b]/25 transition-colors cursor-pointer"
                  >
                    <Bookmark className="w-4 h-4" fill="currentColor" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
