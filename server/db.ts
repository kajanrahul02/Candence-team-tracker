import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { MemberRecord, MemberRow } from './types.ts';

const SEED_MEMBERS: ReadonlyArray<Omit<MemberRecord, 'id' | 'updatedAt'>> = [
  {
    name: 'Maya Lin',
    role: 'Staff Frontend Engineer',
    department: 'Product Engineering',
    location: 'San Francisco',
    timezone: 'PST (UTC-8)',
    email: 'maya.lin@cadenceteam.io',
    avatarUrl: '/src/assets/images/avatar_maya_lin_1797826567253.jpg',
    available: true,
  },
  {
    name: 'David Okafor',
    role: 'Backend Systems Lead',
    department: 'Core Infrastructure',
    location: 'London',
    timezone: 'GMT (UTC+0)',
    email: 'david.okafor@cadenceteam.io',
    avatarUrl: '/src/assets/images/avatar_david_okafor_1797826566438.jpg',
    available: true,
  },
  {
    name: 'Sofia Morales',
    role: 'Senior Product Designer',
    department: 'Design Systems',
    location: 'Madrid',
    timezone: 'CET (UTC+1)',
    email: 'sofia.morales@cadenceteam.io',
    avatarUrl: '/src/assets/images/avatar_sofia_morales_1797826565829.jpg',
    available: false,
  },
  {
    name: 'Arjun Patel',
    role: 'Cloud Platform Engineer',
    department: 'Core Infrastructure',
    location: 'Bengaluru',
    timezone: 'IST (UTC+5:30)',
    email: 'arjun.patel@cadenceteam.io',
    avatarUrl: '/src/assets/images/avatar_arjun_patel_1797826567231.jpg',
    available: true,
  },
  {
    name: 'Claire Beaumont',
    role: 'Engineering Manager',
    department: 'Product Engineering',
    location: 'Toronto',
    timezone: 'EST (UTC-5)',
    email: 'claire.beaumont@cadenceteam.io',
    avatarUrl: '/src/assets/images/avatar_claire_beaumont_1797826569268.jpg',
    available: true,
  },
  {
    name: 'Kenji Takahashi',
    role: 'QA Automation Lead',
    department: 'Release Quality',
    location: 'Tokyo',
    timezone: 'JST (UTC+9)',
    email: 'kenji.takahashi@cadenceteam.io',
    avatarUrl: '/src/assets/images/avatar_kenji_takahashi_1797826566141.jpg',
    available: false,
  },
];

function mapRowToMember(row: MemberRow): MemberRecord {
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    department: row.department,
    location: row.location,
    timezone: row.timezone,
    email: row.email,
    avatarUrl: row.avatar_url,
    available: row.available === 1,
    updatedAt: row.updated_at,
  };
}

export interface MembersRepository {
  listMembers: () => MemberRecord[];
  getMemberById: (id: number) => MemberRecord | null;
  updateAvailability: (id: number, available: boolean) => MemberRecord | null;
  countSummary: () => { availableCount: number; totalCount: number };
  close: () => void;
}

export function createMembersRepository(customDbPath?: string): MembersRepository {
  const defaultPath = path.resolve(process.cwd(), 'data', 'availability.db');
  const dbPath = customDbPath ?? process.env.SQLITE_DB_PATH ?? defaultPath;

  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      department TEXT NOT NULL,
      location TEXT NOT NULL,
      timezone TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      avatar_url TEXT NOT NULL,
      available INTEGER NOT NULL DEFAULT 0 CHECK (available IN (0, 1)),
      updated_at TEXT NOT NULL
    );
  `);

  const countStmt = db.prepare('SELECT COUNT(*) AS count FROM members');
  const countRow = countStmt.get() as { count: number };

  if (countRow.count === 0) {
    const now = new Date().toISOString();
    const insertStmt = db.prepare(`
      INSERT INTO members (name, role, department, location, timezone, email, avatar_url, available, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const member of SEED_MEMBERS) {
      insertStmt.run(
        member.name,
        member.role,
        member.department,
        member.location,
        member.timezone,
        member.email,
        member.avatarUrl,
        member.available ? 1 : 0,
        now
      );
    }
  }

  const selectAllStmt = db.prepare(`
    SELECT id, name, role, department, location, timezone, email, avatar_url, available, updated_at
    FROM members
    ORDER BY id ASC
  `);

  const selectByIdStmt = db.prepare(`
    SELECT id, name, role, department, location, timezone, email, avatar_url, available, updated_at
    FROM members
    WHERE id = ?
  `);

  const updateStmt = db.prepare(`
    UPDATE members
    SET available = ?, updated_at = ?
    WHERE id = ?
  `);

  const summaryStmt = db.prepare(`
    SELECT
      COUNT(*) AS totalCount,
      COALESCE(SUM(available), 0) AS availableCount
    FROM members
  `);

  return {
    listMembers(): MemberRecord[] {
      const rows = selectAllStmt.all() as unknown as MemberRow[];
      return rows.map(mapRowToMember);
    },

    getMemberById(id: number): MemberRecord | null {
      const row = selectByIdStmt.get(id) as unknown as MemberRow | undefined;
      return row ? mapRowToMember(row) : null;
    },

    updateAvailability(id: number, available: boolean): MemberRecord | null {
      const updatedAt = new Date().toISOString();
      const result = updateStmt.run(available ? 1 : 0, updatedAt, id);
      if (result.changes === 0) {
        return null;
      }
      const row = selectByIdStmt.get(id) as unknown as MemberRow | undefined;
      return row ? mapRowToMember(row) : null;
    },

    countSummary(): { availableCount: number; totalCount: number } {
      const row = summaryStmt.get() as { availableCount: number; totalCount: number };
      return {
        availableCount: Number(row.availableCount ?? 0),
        totalCount: Number(row.totalCount ?? 0),
      };
    },

    close(): void {
      db.close();
    },
  };
}
