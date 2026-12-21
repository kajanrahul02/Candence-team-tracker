import { useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, MinusCircle, RotateCcw } from 'lucide-react';
import type { Member } from '../types/member';
import { formatUpdatedTime, getInitials } from '../utils/availability';

interface MemberCardProps {
  member: Member;
  pendingTarget: boolean | undefined;
  isShaking: boolean;
  isRecentlySynced: boolean;
  inlineError: string | undefined;
  nowMs: number;
  onToggle: (memberId: number, nextAvailable: boolean) => void;
  onRetry: (memberId: number, attempted: boolean) => void;
  onClearError: (memberId: number) => void;
}

export function MemberCard({
  member,
  pendingTarget,
  isShaking,
  isRecentlySynced,
  inlineError,
  nowMs,
  onToggle,
  onRetry,
  onClearError,
}: MemberCardProps) {
  const [imageFailed, setImageFailed] = useState(false);

  const isPending = pendingTarget !== undefined;
  // Strictly reflect confirmed server state for the card color and aria-checked
  const isAvailable = member.available;
  // Visually nudge knob toward pending target while confirming, otherwise strictly server state
  const knobPositionRight = isPending ? pendingTarget : isAvailable;

  const cardToneClass = isAvailable
    ? 'bg-emerald-50/90 border-emerald-200 hover:border-emerald-300'
    : 'bg-slate-100 border-slate-200 hover:border-slate-300';

  const statusTextClass = isAvailable ? 'text-emerald-800' : 'text-slate-600';
  const nameClass = isAvailable ? 'text-emerald-950' : 'text-slate-900';
  const roleClass = isAvailable ? 'text-emerald-900/80' : 'text-slate-600';
  const metaClass = isAvailable ? 'text-emerald-900/65' : 'text-slate-500';
  const dividerClass = isAvailable ? 'border-emerald-200/80' : 'border-slate-200/90';

  const toggleTrackClass = isPending
    ? 'bg-slate-400'
    : isAvailable
      ? 'bg-emerald-600 hover:bg-emerald-700'
      : 'bg-slate-300 hover:bg-slate-400';

  const handleSwitchClick = () => {
    if (isPending) return;
    onToggle(member.id, !member.available);
  };

  return (
    <article
      data-testid={`member-card-${member.id}`}
      data-available={String(isAvailable)}
      className={`group flex flex-col justify-between rounded-xl border p-5 transition-colors duration-200 ${cardToneClass} ${
        isRecentlySynced ? 'animate-remote-sync' : ''
      } ${isShaking ? 'animate-rollback-shake border-red-300' : ''}`}
    >
      {/* Top section: portrait + identity */}
      <div className="flex items-start gap-4">
        <div
          className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-full ring-2 transition-colors duration-200 ${
            isAvailable ? 'ring-emerald-300/80 bg-emerald-200/60' : 'ring-slate-300/80 bg-slate-200'
          }`}
        >
          {!imageFailed && member.avatarUrl ? (
            <img
              src={member.avatarUrl}
              alt={`${member.name}, ${member.role}`}
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              className={`h-full w-full object-cover object-top transition-all duration-200 ${
                isAvailable ? 'grayscale-0 opacity-100' : 'grayscale-[45%] opacity-85'
              }`}
            />
          ) : (
            <div
              aria-hidden="true"
              className={`flex h-full w-full items-center justify-center font-display text-base font-semibold ${
                isAvailable ? 'text-emerald-900' : 'text-slate-600'
              }`}
            >
              {getInitials(member.name)}
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h2 className={`font-display truncate text-base font-semibold leading-snug ${nameClass}`}>
            {member.name}
          </h2>
          <p className={`mt-0.5 truncate text-sm font-medium ${roleClass}`}>
            {member.role}
          </p>
          <p className={`mt-1.5 truncate text-xs ${metaClass}`}>
            <span>{member.department}</span>
            <span aria-hidden="true" className="mx-1.5 opacity-60">
              ·
            </span>
            <span>{member.location}</span>
          </p>
        </div>
      </div>

      {/* Footer divider: explicit text status + accessible switch */}
      <div
        className={`mt-5 flex items-center justify-between gap-3 border-t pt-4 transition-colors duration-200 ${dividerClass}`}
      >
        <div className="min-w-0">
          <div className={`flex items-center gap-1.5 text-sm font-semibold ${statusTextClass}`}>
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-slate-600" aria-hidden="true" />
                <span className="text-slate-700">Saving...</span>
              </>
            ) : isAvailable ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                <span>Available</span>
              </>
            ) : (
              <>
                <MinusCircle className="h-4 w-4 text-slate-500" aria-hidden="true" />
                <span>Unavailable</span>
              </>
            )}
          </div>
          {inlineError ? (
            <div className="mt-0.5 flex items-center gap-2 text-xs text-red-700">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate font-medium">Save failed — reverted</span>
              <button
                type="button"
                onClick={() => onRetry(member.id, !member.available)}
                className="inline-flex shrink-0 items-center gap-0.5 font-semibold underline decoration-red-400 underline-offset-2 hover:text-red-900 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 rounded-sm"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Retry
              </button>
              <button
                type="button"
                onClick={() => onClearError(member.id)}
                className="sr-only"
              >
                Dismiss
              </button>
            </div>
          ) : (
            <p className={`mt-0.5 text-xs tabular-nums ${metaClass}`}>
              {isRecentlySynced
                ? 'Synced just now'
                : `Updated ${formatUpdatedTime(member.updatedAt, nowMs).toLowerCase()}`}
            </p>
          )}
        </div>

        {/* Accessible 44px touch-target switch wrapper */}
        <button
          type="button"
          role="switch"
          aria-checked={isAvailable}
          aria-busy={isPending}
          aria-label={`Set ${member.name} as ${isAvailable ? 'unavailable' : 'available'}`}
          disabled={isPending}
          onClick={handleSwitchClick}
          className="inline-flex min-h-[44px] min-w-[56px] shrink-0 items-center justify-end rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-wait cursor-pointer"
        >
          <span
            aria-hidden="true"
            className={`relative inline-flex h-7 w-12 items-center rounded-full p-0.5 transition-colors duration-200 ${toggleTrackClass}`}
          >
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                knobPositionRight ? 'translate-x-5' : 'translate-x-0'
              }`}
            >
              {isPending && (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-600" />
              )}
            </span>
          </span>
        </button>
      </div>
    </article>
  );
}
