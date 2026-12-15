import { useState } from 'react';
import { Check, Copy, Download, Share2, X } from 'lucide-react';
import type { PonderingItem } from '../types/pondering';
import { getOrbThemeForItem } from '../utils/ponderEngine';

interface ShareModalProps {
  item: PonderingItem;
  totalItems: number;
  liquidGlassEnabled: boolean;
  onClose: () => void;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';

  for (const word of words) {
    const testLine = line ? `${line} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = testLine;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function ShareModal({
  item,
  totalItems,
  liquidGlassEnabled,
  onClose,
}: ShareModalProps) {
  const [copied, setCopied] = useState(false);
  const theme = getOrbThemeForItem(item.id);
  const shareText = `“${item.text}”\n\n— Orb of Perpetual Pondering (#${item.id})`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures.
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Orb of Perpetual Pondering',
          text: shareText,
        });
        return;
      } catch {
        // User cancelled or unsupported; fallback to copy.
      }
    }
    await handleCopy();
  };

  const handleDownloadCard = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bg = ctx.createLinearGradient(0, 0, 1080, 1080);
    bg.addColorStop(0, '#080b14');
    bg.addColorStop(1, '#12182b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, 1080);

    const glow = ctx.createRadialGradient(540, 320, 40, 540, 320, 460);
    glow.addColorStop(0, theme.glowRgba);
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1080, 1080);

    const orb = ctx.createRadialGradient(510, 225, 16, 540, 260, 88);
    orb.addColorStop(0, theme.orbCore);
    orb.addColorStop(0.45, theme.orbMid);
    orb.addColorStop(1, theme.orbEdge);
    ctx.beginPath();
    ctx.arc(540, 260, 82, 0, Math.PI * 2);
    ctx.fillStyle = orb;
    ctx.fill();

    ctx.fillStyle = theme.accentHex;
    ctx.font = '500 28px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${item.kind} · #${item.id} of ${totalItems}`, 540, 430);

    ctx.fillStyle = '#f4f2ee';
    ctx.font = '400 54px Georgia, serif';
    const lines = wrapCanvasText(ctx, `“${item.text}”`, 820);
    const lineHeight = 76;
    const startY = 560 - ((lines.length - 1) * lineHeight) / 2;
    lines.forEach((line, idx) => {
      ctx.fillText(line, 540, startY + idx * lineHeight);
    });

    ctx.fillStyle = 'rgba(244,242,238,0.52)';
    ctx.font = '500 26px "DM Sans", sans-serif';
    ctx.fillText('Orb of Perpetual Pondering', 540, 960);

    const link = document.createElement('a');
    link.download = `pondering-${item.id}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Share pondering card"
      onClick={onClose}
    >
      <div
        className={`w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl animate-sheet-up ${
          liquidGlassEnabled ? 'glass-panel' : 'matte-panel'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Share Pondering
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-900/5 dark:text-slate-400 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          className="relative overflow-hidden rounded-2xl px-6 py-10 text-center bg-[#080b14] text-[#f4f2ee]"
          style={{
            backgroundImage: `radial-gradient(circle at 50% 15%, ${theme.glowRgba} 0%, transparent 62%)`,
          }}
        >
          <div
            className="w-12 h-12 mx-auto mb-5 rounded-full"
            style={{
              background: `radial-gradient(circle at 36% 30%, ${theme.orbCore} 0%, ${theme.orbMid} 42%, ${theme.orbEdge} 100%)`,
              boxShadow: `0 0 24px ${theme.glowRgba}`,
            }}
            aria-hidden="true"
          />
          <p className="text-xs tracking-wide mb-3" style={{ color: theme.accentHex }}>
            {item.kind} · #{item.id} of {totalItems}
          </p>
          <p className="font-display text-lg leading-relaxed text-[#f4f2ee]">
            “{item.text}”
          </p>
          <p className="mt-6 text-[11px] text-white/45">
            Orb of Perpetual Pondering
          </p>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex flex-col items-center justify-center gap-1.5 min-h-[56px] rounded-xl border border-slate-900/10 dark:border-white/12 bg-slate-50 dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-slate-100 text-xs font-medium transition-colors cursor-pointer"
          >
            {copied ? (
              <Check className="w-4 h-4 text-emerald-500" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
            <span>{copied ? 'Copied' : 'Copy Text'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadCard}
            className="inline-flex flex-col items-center justify-center gap-1.5 min-h-[56px] rounded-xl border border-slate-900/10 dark:border-white/12 bg-slate-50 dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-slate-100 text-xs font-medium transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Save Card</span>
          </button>

          <button
            type="button"
            onClick={handleNativeShare}
            className="inline-flex flex-col items-center justify-center gap-1.5 min-h-[56px] rounded-xl bg-slate-900 text-white hover:bg-slate-800 dark:bg-[#f4f2ee] dark:text-[#080b14] dark:hover:bg-white text-xs font-medium transition-colors cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span>Share</span>
          </button>
        </div>
      </div>
    </div>
  );
}
