import type { AvailabilityFilter, Member } from '../types/member';

export interface AvailabilitySummaryData {
  available: number;
  unavailable: number;
  total: number;
  ratio: number;
  percentage: number;
}

/**
 * Counts strictly available members so the summary header always matches cards.
 */
export function countAvailableMembers(members: ReadonlyArray<Member>): number {
  let count = 0;
  for (const member of members) {
    if (member.available === true) {
      count += 1;
    }
  }
  return count;
}

/**
 * Computes consistent availability summary metrics.
 */
export function getAvailabilitySummary(members: ReadonlyArray<Member>): AvailabilitySummaryData {
  const total = members.length;
  const available = countAvailableMembers(members);
  const unavailable = total - available;
  const ratio = total === 0 ? 0 : available / total;
  return {
    available,
    unavailable,
    total,
    ratio,
    percentage: Math.round(ratio * 100),
  };
}

/**
 * Extracts sorted unique roles from the member directory for the role dropdown filter.
 */
export function getUniqueRoles(members: ReadonlyArray<Member>): string[] {
  const roles = new Set<string>();
  for (const member of members) {
    if (member.role.trim()) {
      roles.add(member.role.trim());
    }
  }
  return Array.from(roles).sort((a, b) => a.localeCompare(b));
}

/**
 * Filters members by availability status, exact role, and free-text search query.
 */
export function filterMembers(
  members: ReadonlyArray<Member>,
  statusFilter: AvailabilityFilter,
  roleFilter: string,
  searchQuery: string
): Member[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const normalizedRole = roleFilter.trim();

  return members.filter((member) => {
    if (statusFilter === 'available' && !member.available) {
      return false;
    }
    if (statusFilter === 'unavailable' && member.available) {
      return false;
    }
    if (normalizedRole && normalizedRole !== 'all' && member.role !== normalizedRole) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    const haystack = [
      member.name,
      member.role,
      member.department,
      member.location,
      member.email,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });
}

/**
 * Idempotently merges a server-confirmed member update into the current list.
 * Guards against stale out-of-order SSE events overwriting a newer timestamp.
 */
export function applyConfirmedMember(
  members: ReadonlyArray<Member>,
  incoming: Member
): Member[] {
  let found = false;
  const next = members.map((existing) => {
    if (existing.id !== incoming.id) {
      return existing;
    }
    found = true;
    const existingTime = Date.parse(existing.updatedAt);
    const incomingTime = Date.parse(incoming.updatedAt);
    if (
      Number.isFinite(existingTime) &&
      Number.isFinite(incomingTime) &&
      incomingTime < existingTime
    ) {
      return existing;
    }
    return incoming;
  });
  return found ? next : [...next, incoming].sort((a, b) => a.id - b.id);
}

/**
 * Generates clean 1-2 letter initials for image error fallbacks.
 */
export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) {
    return '?';
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Formats an ISO timestamp into a concise, human-friendly clock time or relative label.
 */
export function formatUpdatedTime(isoString: string, nowMs: number = Date.now()): string {
  const timestamp = Date.parse(isoString);
  if (!Number.isFinite(timestamp)) {
    return 'Unknown';
  }
  const diffSeconds = Math.floor((nowMs - timestamp) / 1000);
  if (diffSeconds < 10) {
    return 'Just now';
  }
  if (diffSeconds < 60) {
    return `${diffSeconds}s ago`;
  }
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  }
  const date = new Date(timestamp);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
