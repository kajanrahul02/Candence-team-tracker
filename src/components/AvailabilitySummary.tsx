import { Radio, WifiOff } from 'lucide-react';
import type { ConnectionStatus } from '../types/member';
import type { AvailabilitySummaryData } from '../utils/availability';
import { formatUpdatedTime } from '../utils/availability';

interface AvailabilitySummaryProps {
  summary: AvailabilitySummaryData;
  connectionStatus: ConnectionStatus;
  connectedClients: number;
  lastSyncedAt: string | null;
  nowMs: number;
  isLoading: boolean;
}

export function AvailabilitySummary({
  summary,
  connectionStatus,
  connectedClients,
  lastSyncedAt,
  nowMs,
  isLoading,
}: AvailabilitySummaryProps) {
  const statusLabel =
    connectionStatus === 'live'
      ? 'Live updates active'
      : connectionStatus === 'reconnecting'
        ? 'Reconnecting to live sync'
        : 'Connecting to live sync';

  return (
    <section
      aria-labelledby="summary-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 sm:p-7"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1
            id="summary-heading"
            className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl text-balance"
          >
            Team Availability
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-500">
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              {connectionStatus === 'reconnecting' ? (
                <WifiOff className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
              ) : (
                <Radio
                  className={`h-3.5 w-3.5 ${
                    connectionStatus === 'live' ? 'text-emerald-600' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
              )}
              <span>{statusLabel}</span>
            </span>
            {connectedClients > 1 && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="tabular-nums">
                  {connectedClients} dashboards open
                </span>
              </>
            )}
            {lastSyncedAt && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="tabular-nums">
                  Updated {formatUpdatedTime(lastSyncedAt, nowMs).toLowerCase()}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Dominant availability count */}
        <div className="shrink-0 sm:text-right" data-testid="availability-summary">
          {isLoading ? (
            <div className="h-10 w-44 animate-pulse rounded-md bg-slate-200/80" />
          ) : (
            <div className="flex items-baseline gap-2 sm:justify-end">
              <span
                className="font-display font-bold tracking-tight text-emerald-700 tabular-nums text-4xl sm:text-5xl leading-none"
                data-testid="available-count"
              >
                {summary.available}
              </span>
              <span className="font-mono text-lg font-medium text-slate-400 tabular-nums sm:text-xl">
                / {summary.total}
              </span>
              <span className="ml-1 text-base font-medium text-slate-700">
                available
              </span>
            </div>
          )}
          {!isLoading && (
            <p className="mt-1.5 text-sm text-slate-500 tabular-nums">
              <span>{summary.available} available</span>
              <span aria-hidden="true" className="mx-2 text-slate-300">
                ·
              </span>
              <span>{summary.unavailable} unavailable</span>
              <span aria-hidden="true" className="mx-2 text-slate-300">
                ·
              </span>
              <span>{summary.percentage}% online</span>
            </p>
          )}
        </div>
      </div>

      {/* Compositor-only scaleX progress meter */}
      <div
        className="mt-6 h-2 w-full overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
        aria-label="Team availability ratio"
        aria-valuenow={summary.available}
        aria-valuemin={0}
        aria-valuemax={summary.total}
      >
        <div
          className="h-full w-full origin-left rounded-full bg-emerald-600 transition-transform duration-300 ease-out"
          style={{ transform: `scaleX(${isLoading ? 0 : summary.ratio})` }}
        />
      </div>
    </section>
  );
}
