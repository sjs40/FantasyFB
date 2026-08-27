export interface AppSettings {
  myTeamId: number;
  draftSlot: number;
  sortState: { key: string; direction: "asc" | "desc" };
  activeTab: string;
  pageSize: 25 | 50 | 100 | "all";
}

const STORAGE_KEY = "fantasyfb:settings";

export function getSettings(): Partial<AppSettings> {
  if (typeof window === "undefined") return {};
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed != null && typeof parsed === "object" ? parsed as Partial<AppSettings> : {};
  } catch {
    return {};
  }
}

export function updateSettings(patch: Partial<AppSettings>): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...getSettings(), ...patch }));
}
