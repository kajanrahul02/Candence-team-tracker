export interface Member {
  id: number;
  name: string;
  role: string;
  department: string;
  location: string;
  timezone: string;
  email: string;
  avatarUrl: string;
  available: boolean;
  updatedAt: string;
}

export type AvailabilityFilter = 'all' | 'available' | 'unavailable';
export type ViewMode = 'cards' | 'table';
export type ConnectionStatus = 'connecting' | 'live' | 'reconnecting';

export interface MemberErrorState {
  memberId: number;
  memberName: string;
  attemptedAvailable: boolean;
  message: string;
}
