export function accountsEnabled() {
  const mode = process.env.SANTA_ACCOUNTS;
  return mode === "pilot" || mode === "on";
}

export function accountHomeEnabled() {
  return process.env.SANTA_ACCOUNTS === "on";
}

export const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export const ACCOUNT_TOKEN = /^[A-Za-z0-9_-]{43}$/;

export function organizerPath(id: string) {
  return `/evenements/${id}/organisation`;
}

export function giftPath(id: string) {
  return `/evenements/${id}/cadeau`;
}

export function safeReturn(value: unknown): string {
  if (typeof value !== "string") return "/mes-secret-santa";
  if (value === "/nouveau" || /^\/evenements\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\/(?:organisation|cadeau(?:\/pere-noel|\/tire-au-sort)?)$/i.test(value)) return value;
  return "/mes-secret-santa";
}

export function loginPath(next: string) {
  return `/connexion?next=${encodeURIComponent(safeReturn(next))}`;
}
