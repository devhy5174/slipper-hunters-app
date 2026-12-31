import { supabase } from './supabase';

const DEVICE_ID_KEY = 'hy-slipper-hunters-device-id';

// 기기 고유 ID — 로그인 전까지 익명 유저 식별용
export function getDeviceId(): string {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

export interface RankingEntry {
  user_id: string;
  nickname: string;
  score: number;
  best: {
    job: string;
    kills: number;
    level: number;
    score: number;
    dungeon: string;
    timeSec: number;
    bossKills: number;
    character: string;
    updatedAt: string;
  };
  updated_at: string;
}

// 전체 랭킹 조회
export async function fetchRankings(limit = 100): Promise<RankingEntry[]> {
  const { data, error } = await supabase
    .from('ranking_entries')
    .select('*')
    .order('score', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('랭킹 조회 실패:', error.message);
    return [];
  }
  return data as RankingEntry[];
}

// 내 랭킹 조회
export async function fetchMyRanking(userId: string): Promise<RankingEntry | null> {
  const { data, error } = await supabase
    .from('ranking_entries')
    .select('*')
    .eq('user_id', userId)
    .single();

  if (error) return null;
  return data as RankingEntry;
}

// 점수 계산 (게임 JS와 동일한 공식)
export function calcScore(kills: number, timeSec: number, bossKills: number): number {
  return kills * 10 + timeSec * 5 + bossKills * 500;
}

// 랭킹 등록/갱신 (더 높은 점수일 때만)
export async function submitRanking(params: {
  nickname: string;
  kills: number;
  timeSec: number;
  bossKills: number;
  level: number;
  job: string;
  dungeon: string;
  character: string;
}): Promise<{ ok: boolean; isNewBest: boolean }> {
  const userId = getDeviceId();
  const score = calcScore(params.kills, params.timeSec, params.bossKills);

  // 기존 기록 확인
  const existing = await fetchMyRanking(userId);
  if (existing && existing.score >= score) {
    return { ok: true, isNewBest: false };
  }

  const entry = {
    user_id: userId,
    nickname: params.nickname,
    score,
    best: {
      job: params.job,
      kills: params.kills,
      level: params.level,
      score,
      dungeon: params.dungeon,
      timeSec: params.timeSec,
      bossKills: params.bossKills,
      character: params.character,
      updatedAt: new Date().toISOString(),
    },
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase
    .from('ranking_entries')
    .upsert(entry, { onConflict: 'user_id' });

  if (error) {
    console.error('랭킹 등록 실패:', error.message);
    return { ok: false, isNewBest: false };
  }

  return { ok: true, isNewBest: true };
}
