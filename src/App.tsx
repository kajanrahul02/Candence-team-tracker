import { useEffect, useMemo, useState } from 'react';
import { Users } from 'lucide-react';
import { AvailabilitySummary } from './components/AvailabilitySummary';
import { ErrorBanner } from './components/ErrorBanner';
import { FilterToolbar } from './components/FilterToolbar';
import { Header } from './components/Header';
import { MemberCard } from './components/MemberCard';
import { MembersTable } from './components/MembersTable';
import { SkeletonGrid } from './components/SkeletonGrid';
import { useMembersSync } from './hooks/useMembersSync';
import type { AvailabilityFilter, ViewMode } from './types/member';
import {
  filterMembers,
  getAvailabilitySummary,
  getUniqueRoles,
} from './utils/availability';

export default function App() {
  const {
    members,
    isLoading,
    isRefreshing,
    loadError,
    activeError,
    cardErrors,
    pendingTargets,
    rollbackShakeIds,
    recentlySyncedIds,
    connectionStatus,
    connectedClients,
    lastSyncedAt,
    refreshMembers,
    toggleAvailability,
    dismissActiveError,
    clearCardError,
    retryLastFailedToggle,
  } = useMembersSync();

  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<AvailabilityFilter>('all');
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Periodically update relative timestamps without faking any server state
  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  const summary = useMemo(() => getAvailabilitySummary(members), [members]);
  const availableRoles = useMemo(() => getUniqueRoles(members), [members]);
  const filteredMembers = useMemo(
    () => filterMembers(members, statusFilter, roleFilter, searchQuery),
    [members, statusFilter, roleFilter, searchQuery]
  );

  const handleClearFilters = () => {
    setSearchQuery('');
    setRoleFilter('all');
    setStatusFilter('all');
  };

  return (
    <div id="top" className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Header
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onRefresh={() => void refreshMembers()}
        isRefreshing={isRefreshing}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 space-y-6">
        {/* Dominant availability count & live connection summary */}
        <AvailabilitySummary
          summary={summary}
          connectionStatus={connectionStatus}
          connectedClients={connectedClients}
          lastSyncedAt={lastSyncedAt}
          nowMs={nowMs}
          isLoading={isLoading}
        />

        {/* Load failure banner */}
        {loadError && (
          <ErrorBanner
            title="Could not load team availability"
            message={loadError}
            onRetry={() => void refreshMembers()}
          />
        )}

        {/* Toggle save failure banner (reverted automatically) */}
        {activeError && (
          <ErrorBanner
            title={`Could not update ${activeError.memberName}`}
            message={`${activeError.message} The toggle was switched back to match the saved database state.`}
            onRetry={() => void retryLastFailedToggle()}
            onDismiss={dismissActiveError}
          />
        )}

        {/* Search, role dropdown, and status filter toolbar */}
        {!isLoading && members.length > 0 && (
          <FilterToolbar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            roleFilter={roleFilter}
            onRoleFilterChange={setRoleFilter}
            availableRoles={availableRoles}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            totalCount={summary.total}
            availableCount={summary.available}
            unavailableCount={summary.unavailable}
            filteredCount={filteredMembers.length}
            onClearFilters={handleClearFilters}
          />
        )}

        {/* Main members display */}
        {isLoading ? (
          <SkeletonGrid />
        ) : members.length === 0 && !loadError ? (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
            <Users className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
            <h2 className="mt-4 font-display text-lg font-semibold text-slate-900">
              No team members found
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Refresh to fetch team members from the database.
            </p>
            <button
              type="button"
              onClick={() => void refreshMembers()}
              className="mt-5 inline-flex min-h-[40px] items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Reload Members
            </button>
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
            <Users className="mx-auto h-9 w-9 text-slate-400" aria-hidden="true" />
            <h2 className="mt-3 font-display text-base font-semibold text-slate-900">
              No matching team members
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Try adjusting your search term, role selection, or availability filter.
            </p>
            <button
              type="button"
              onClick={handleClearFilters}
              className="mt-5 inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              Clear filters
            </button>
          </div>
        ) : viewMode === 'cards' ? (
          <section
            aria-label="Team member availability cards"
            data-testid="members-grid"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {filteredMembers.map((member) => (
              <MemberCard
                key={member.id}
                member={member}
                pendingTarget={pendingTargets[member.id]}
                isShaking={rollbackShakeIds.has(member.id)}
                isRecentlySynced={recentlySyncedIds.has(member.id)}
                inlineError={cardErrors[member.id]}
                nowMs={nowMs}
                onToggle={(id, next) => void toggleAvailability(id, next)}
                onRetry={(id, attempted) => void toggleAvailability(id, attempted)}
                onClearError={clearCardError}
              />
            ))}
          </section>
        ) : (
          <section aria-label="Team member database table">
            <MembersTable
              members={filteredMembers}
              pendingTargets={pendingTargets}
              rollbackShakeIds={rollbackShakeIds}
              nowMs={nowMs}
              onToggle={(id, next) => void toggleAvailability(id, next)}
            />
          </section>
        )}

        {/* Polite screen-reader announcement for live count changes */}
        <p className="sr-only" aria-live="polite">
          {summary.available} of {summary.total} team members are available.
        </p>
      </main>

      <footer className="mt-auto border-t border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>Cadence Team Availability Tracker</span>
          <span className="tabular-nums">
            Changes are saved to the database and synced across open dashboards.
          </span>
        </div>
      </footer>
    </div>
  );
}
