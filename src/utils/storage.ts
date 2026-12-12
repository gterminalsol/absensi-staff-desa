import { AttendanceRecord, LhkpEntry, User } from '../types';

const USERS_KEY = 'users';
const SESSION_KEY = 'sipresa_session_user_id';

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function ensureDefaultAdmin(): User[] {
  let users = getUsers();
  const hasAdmin = users.some((u) => u.username === '1111' && u.role === 'admin');
  if (!hasAdmin) {
    const adminUser: User = {
      id: 'admin_1111',
      nama: 'Administrator Desa',
      nipd: '-',
      jabatan: 'Administrator Sistem',
      desa: 'Sukamantri',
      kecamatan: 'Tamansari',
      kabupaten: 'Kabupaten Bogor',
      username: '1111',
      password: '1111',
      role: 'admin',
      createdAt: new Date().toISOString(),
    };
    users = [adminUser, ...users];
    saveUsers(users);
  }
  return users;
}

export function getUsers(): User[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveUsers(users: User[]): void {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

export function getStaffUsers(): User[] {
  return getUsers().filter((u) => u.role === 'staff');
}

export function createStaffUser(
  payload: Omit<User, 'id' | 'role' | 'createdAt'>
): { ok: true; user: User } | { ok: false; error: string } {
  const users = getUsers();
  const trimmedUsername = payload.username.trim();
  if (!trimmedUsername) {
    return { ok: false, error: 'Username / ID Login tidak boleh kosong.' };
  }
  if (users.some((u) => u.username.toLowerCase() === trimmedUsername.toLowerCase())) {
    return { ok: false, error: 'Username / ID Login sudah digunakan.' };
  }
  const newUser: User = {
    ...payload,
    id: generateId('staff'),
    username: trimmedUsername,
    role: 'staff',
    createdAt: new Date().toISOString(),
  };
  saveUsers([...users, newUser]);
  return { ok: true, user: newUser };
}

export function updateStaffUser(
  id: string,
  payload: Omit<User, 'id' | 'role' | 'createdAt'>
): { ok: true; user: User } | { ok: false; error: string } {
  const users = getUsers();
  const trimmedUsername = payload.username.trim();
  if (!trimmedUsername) {
    return { ok: false, error: 'Username / ID Login tidak boleh kosong.' };
  }
  const conflict = users.find(
    (u) => u.id !== id && u.username.toLowerCase() === trimmedUsername.toLowerCase()
  );
  if (conflict) {
    return { ok: false, error: 'Username / ID Login sudah digunakan oleh akun lain.' };
  }
  let updated: User | null = null;
  const nextUsers = users.map((u) => {
    if (u.id === id) {
      updated = {
        ...u,
        ...payload,
        username: trimmedUsername,
      };
      return updated;
    }
    return u;
  });
  if (!updated) return { ok: false, error: 'Data staff tidak ditemukan.' };
  saveUsers(nextUsers);
  return { ok: true, user: updated };
}

export function deleteStaffUser(id: string): void {
  const users = getUsers().filter((u) => u.id !== id);
  saveUsers(users);
  localStorage.removeItem(`attendance_${id}`);
  localStorage.removeItem(`lhkp_${id}`);
}

export function authenticateUser(username: string, password: string): User | null {
  const users = ensureDefaultAdmin();
  const u = users.find(
    (item) => item.username === username.trim() && item.password === password
  );
  return u || null;
}

export function getSessionUserId(): string | null {
  return localStorage.getItem(SESSION_KEY);
}

export function setSessionUserId(userId: string | null): void {
  if (userId) {
    localStorage.setItem(SESSION_KEY, userId);
  } else {
    localStorage.removeItem(SESSION_KEY);
  }
}

export function getAttendance(userId: string): AttendanceRecord[] {
  try {
    const raw = localStorage.getItem(`attendance_${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAttendance(userId: string, records: AttendanceRecord[]): void {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  localStorage.setItem(`attendance_${userId}`, JSON.stringify(sorted));
}

export function getLhkp(userId: string): LhkpEntry[] {
  try {
    const raw = localStorage.getItem(`lhkp_${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLhkp(userId: string, entries: LhkpEntry[]): void {
  const sorted = [...entries].sort((a, b) => {
    const cmp = a.date.localeCompare(b.date);
    return cmp !== 0 ? cmp : a.createdAt.localeCompare(b.createdAt);
  });
  localStorage.setItem(`lhkp_${userId}`, JSON.stringify(sorted));
}
