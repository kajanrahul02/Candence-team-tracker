import { ChevronDown, Search, X } from 'lucide-react';
import type { AvailabilityFilter } from '../types/member';

interface FilterToolbarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  roleFilter: string;
  onRoleFilterChange: (role: string) => void;
  availableRoles: string[];
  statusFilter: AvailabilityFilter;
  onStatusFilterChange: (status: AvailabilityFilter) => void;
  totalCount: number;
  availableCount: number;
  unavailableCount: number;
  filteredCount: number;
  onClearFilters: () => void;
}

export function FilterToolbar({
  searchQuery,
  onSearchChange,
  roleFilter,
  onRoleFilterChange,
  availableRoles,
  statusFilter,
  onStatusFilterChange,
  totalCount,
  availableCount,
  unavailableCount,
  filteredCount,
  onClearFilters,
}: FilterToolbarProps) {
  const hasActiveFilters =
    searchQuery.trim() !== '' || roleFilter !== 'all' || statusFilter !== 'all';

  return (
    <section aria-label="Filter team members" className="space-y-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Search & Role filter controls */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:flex-1 lg:min-w-0">
          <div className="relative flex-1 min-w-0">
            <label htmlFor="member-search" className="sr-only">
              Search team members by name, role, or location
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="member-search"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search by name, role, or location"
              className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-white pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search query"
                className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="relative sm:w-60 shrink-0">
            <label htmlFor="role-filter" className="sr-only">
              Filter by role
            </label>
            <select
              id="role-filter"
              value={roleFilter}
              onChange={(e) => onRoleFilterChange(e.target.value)}
              className="min-h-[44px] w-full appearance-none rounded-lg border border-slate-200 bg-white pl-3.5 pr-10 text-sm font-medium text-slate-800 transition-colors hover:border-slate-300 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 cursor-pointer"
            >
              <option value="all">All roles</option>
              {availableRoles.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Availability status segmented buttons */}
        <div
          role="group"
          aria-label="Filter by availability status"
          className="inline-flex w-full items-center gap-1 rounded-lg bg-slate-200/70 p-1 sm:w-auto shrink-0"
        >
          {(
            [
              { id: 'all', label: 'All', count: totalCount },
              { id: 'available', label: 'Available', count: availableCount },
              { id: 'unavailable', label: 'Unavailable', count: unavailableCount },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => onStatusFilterChange(tab.id)}
                className={`inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors cursor-pointer sm:flex-initial focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-mono text-xs tabular-nums ${
                    active ? 'text-slate-500' : 'text-slate-400'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quiet filter feedback line */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span className="tabular-nums">
            Showing {filteredCount} of {totalCount} team members
          </span>
          <button
            type="button"
            onClick={onClearFilters}
            className="font-medium text-emerald-700 hover:text-emerald-800 hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-sm"
          >
            Clear filters
          </button>
        </div>
      )}
    </section>
  );
}
