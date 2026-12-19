// Local save: coins, owned skins, fragments, capsule pity, daily missions, records. Stored in
// localStorage (versioned, with a checksum so casual edits are detected and reset to defaults).
import { defaultOwned, skinKey, type GachaState } from '@shared/meta/gacha.ts';
import { dailyMissions, dayIndex, missionProgress, coinsFor, type MatchSummary, type Mission } from '@shared/meta/rewards.ts';

export interface Profile extends GachaState {
  v: number;
  coins: number;
  /** total coins ever earned (for stats) */
  earned: number;
  missions: { day: number; progress: Record<string, number>; claimed: string[] };
  stats: { matches: number; wins: number; kos: number; falls: number; dealt: number; byChar: Record<string, number>; bestSurvival: number; tourneyWins: number };
  flags: Record<string, boolean>;
  history: { at: number; rarity: string; skin: string }[];
}

const KEY = 'bf.profile.v1';
const fresh = (): Profile => ({
  v: 1, coins: 1500, earned: 0, seed: (Date.now() ^ 0x5bd1e995) >>> 0, pity: 0, owned: defaultOwned(), frags: 0, pulls: 0,
  missions: { day: dayIndex(), progress: {}, claimed: [] },
  stats: { matches: 0, wins: 0, kos: 0, falls: 0, dealt: 0, byChar: {}, bestSurvival: 0, tourneyWins: 0 },
  flags: {}, history: [],
});

function sum(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }

function load(): Profile {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const { d, c } = JSON.parse(raw) as { d: string; c: string };
      if (sum(d) === c) { const p = { ...fresh(), ...JSON.parse(d) } as Profile; for (const k of defaultOwned()) if (!p.owned.includes(k)) p.owned.push(k); return p; }
    }
  } catch { /* corrupted → fresh */ }
  return fresh();
}

export const profile: Profile = load();
if (new URLSearchParams(location.search).has('allskins')) {
  // QA / capture helper: every skin unlocked (not persisted)
  import('@shared/characters/index.ts').then(({ ROSTER }) => { for (const c of ROSTER) c.skins.forEach((_, i) => { const k = skinKey(c.id, i); if (!profile.owned.includes(k)) profile.owned.push(k); }); });
}

export function saveProfile() {
  if (new URLSearchParams(location.search).has('allskins')) return;
  try { const d = JSON.stringify(profile); localStorage.setItem(KEY, JSON.stringify({ d, c: sum(d) })); } catch { /* ignore */ }
}

export const isOwned = (char: string, index: number) => index === 0 || profile.owned.includes(skinKey(char, index));

export function todaysMissions(): Mission[] {
  const day = dayIndex();
  if (profile.missions.day !== day) { profile.missions = { day, progress: {}, claimed: [] }; saveProfile(); }
  return dailyMissions(day);
}

export interface Reward { coins: number; missions: { m: Mission; done: boolean; was: number; now: number }[] }

/** Apply a finished match to the profile. Returns what was earned (for the results screen). */
export function recordMatch(s: MatchSummary): Reward {
  const coins = coinsFor(s);
  profile.coins += coins; profile.earned += coins;
  if (s.mode !== 'training' && s.mode !== 'tutorial') {
    const st = profile.stats;
    st.matches++; if (s.won) st.wins++; st.kos += s.kos; st.falls += s.falls; st.dealt += s.dealt;
    st.byChar[s.char] = (st.byChar[s.char] ?? 0) + 1;
  }
  const ms = todaysMissions().map((m) => {
    const was = profile.missions.progress[m.id] ?? 0;
    const now = Math.min(m.goal, was + missionProgress(m, s));
    profile.missions.progress[m.id] = now;
    let done = false;
    if (now >= m.goal && !profile.missions.claimed.includes(m.id)) { profile.missions.claimed.push(m.id); profile.coins += m.reward; profile.earned += m.reward; done = true; }
    return { m, done, was, now };
  });
  saveProfile();
  return { coins, missions: ms };
}

export function addCoins(n: number) { profile.coins += n; profile.earned += n; saveProfile(); }
