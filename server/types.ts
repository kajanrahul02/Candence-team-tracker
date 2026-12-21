export interface MemberRecord {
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

export interface MemberRow {
  id: number;
  name: string;
  role: string;
  department: string;
  location: string;
  timezone: string;
  email: string;
  avatar_url: string;
  available: number;
  updated_at: string;
}

export interface MemberUpdatedEvent {
  type: 'member:updated';
  member: MemberRecord;
  availableCount: number;
  totalCount: number;
}
