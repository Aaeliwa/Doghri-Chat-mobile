// Staff who can open Doghri Chat (same list as the Kotlin app).
export interface User {
  id: number;
  name: string;
}

export const USERS: User[] = [
  { id: 6648, name: 'Mostafa Mansy' },
  { id: 7048, name: 'Mohamed Badran' },
  { id: 8452, name: 'Mohamed Asab' },
  { id: 10002, name: 'Ahmed Gaber' },
  { id: 10503, name: 'Hossam Azzam' },
  { id: 10504, name: 'Mahmoud Basyouni' },
  { id: 10505, name: 'Ahmed Zyada' },
  { id: 10507, name: 'Ramadan Hassan' },
  { id: 10508, name: 'Mohamed El-Adl' },
  { id: 10509, name: 'Saeed Atef' },
  { id: 10510, name: 'Hani El-Aryan' },
  { id: 10512, name: 'Mohamed Maher' },
  { id: 10735, name: 'Ahmed Ageina' },
  { id: 10737, name: 'Mahmoud Sawaq' },
  { id: 10739, name: 'Abdel Aziz' },
  { id: 10740, name: 'Eliwa' },
  { id: 10741, name: 'Ahmed Gamal' },
  { id: 10742, name: 'Mahmoud Salem' },
  { id: 10743, name: 'Karim Khidr' },
  { id: 10744, name: 'Tarek' },
  { id: 10796, name: 'Ahmed Fathallah' },
  { id: 10837, name: 'Mohamed Reda' },
  { id: 10910, name: 'Mohamed Azzam' },
];

export const findUser = (id: number): User | undefined => USERS.find((u) => u.id === id);

// Same rule as the Kotlin app: "<ID>+<first letter of first name>" or "<ID>+<first name>",
// letter case ignored. (Kept for compatibility; this is a convenience gate, not real security.)
export function checkPassword(user: User, password: string): boolean {
  const first = user.name.trim().split(/\s+/)[0] ?? '';
  const input = password.trim().toLowerCase();
  const short = `${user.id}+${first.charAt(0)}`.toLowerCase();
  const full = `${user.id}+${first}`.toLowerCase();
  return input === short || input === full;
}

export type LoginResult = { ok: true; user: User } | { ok: false; error: string };

export function attemptLogin(idText: string, password: string): LoginResult {
  const idStr = idText.trim();
  if (!idStr || !password.trim()) return { ok: false, error: 'Please enter both Payroll ID and password' };
  if (!/^\d+$/.test(idStr)) return { ok: false, error: 'Invalid Payroll ID format' };
  const user = findUser(parseInt(idStr, 10));
  if (!user || !checkPassword(user, password)) return { ok: false, error: 'Invalid ID or password' };
  return { ok: true, user };
}
