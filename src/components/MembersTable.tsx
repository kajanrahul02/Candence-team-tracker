import { CheckCircle2, Loader2, MinusCircle } from 'lucide-react';
import type { Member } from '../types/member';
import { formatUpdatedTime } from '../utils/availability';

interface MembersTableProps {
  members: Member[];
  pendingTargets: Record<number, boolean>;
  rollbackShakeIds: Set<number>;
  nowMs: number;
  onToggle: (memberId: number, nextAvailable: boolean) => void;
}

export function MembersTable({
  members,
  pendingTargets,
  rollbackShakeIds,
  nowMs,
  onToggle,
}: MembersTableProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
              <th scope="col" className="w-16 px-4 py-3 font-mono">
                ID
              </th>
              <th scope="col" className="px-4 py-3">
                Member
              </th>
              <th scope="col" className="px-4 py-3">
                Role
              </th>
              <th scope="col" className="px-4 py-3">
                Location
              </th>
              <th scope="col" className="px-4 py-3">
                Status
              </th>
              <th scope="col" className="px-4 py-3">
                Updated
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                Toggle
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {members.map((member) => {
              const pendingTarget = pendingTargets[member.id];
              const isPending = pendingTarget !== undefined;
              const isAvailable = member.available;
              const knobRight = isPending ? pendingTarget : isAvailable;
              const isShaking = rollbackShakeIds.has(member.id);

              return (
                <tr
                  key={member.id}
                  data-testid={`member-row-${member.id}`}
                  data-available={String(isAvailable)}
                  className={`transition-colors duration-200 ${
                    isAvailable
                      ? 'bg-emerald-50/55 hover:bg-emerald-50/90'
                      : 'bg-white hover:bg-slate-50'
                  } ${isShaking ? 'animate-rollback-shake bg-red-50/50' : ''}`}
                >
                  <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                    {member.id}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{member.name}</div>
                    <div className="text-xs text-slate-500">{member.email}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{member.role}</td>
                  <td className="px-4 py-3 text-slate-600">{member.location}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1.5 text-sm font-medium ${
                        isAvailable ? 'text-emerald-800' : 'text-slate-600'
                      }`}
                    >
                      {isPending ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-500" aria-hidden="true" />
                          <span>Saving</span>
                        </>
                      ) : isAvailable ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                          <span>Available</span>
                        </>
                      ) : (
                        <>
                          <MinusCircle className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          <span>Unavailable</span>
                        </>
                      )}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                    {formatUpdatedTime(member.updatedAt, nowMs)}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isAvailable}
                      aria-busy={isPending}
                      aria-label={`Set ${member.name} as ${isAvailable ? 'unavailable' : 'available'}`}
                      disabled={isPending}
                      onClick={() => onToggle(member.id, !member.available)}
                      className="inline-flex min-h-[40px] items-center justify-end rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-wait cursor-pointer"
                    >
                      <span
                        aria-hidden="true"
                        className={`relative inline-flex h-6 w-11 items-center rounded-full p-0.5 transition-colors duration-200 ${
                          isPending
                            ? 'bg-slate-400'
                            : isAvailable
                              ? 'bg-emerald-600'
                              : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full bg-white shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                            knobRight ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        >
                          {isPending && (
                            <Loader2 className="h-3 w-3 animate-spin text-slate-600" />
                          )}
                        </span>
                      </span>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
