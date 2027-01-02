import { supabase } from './supabase';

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

// 닉네임 중복 확인 (normalized 기준 — DB 인덱스와 동일 로직)
export async function isNicknameAvailable(nickname: string, currentNickname?: string): Promise<boolean> {
  const norm = nickname.toLowerCase().replace(/\s+/g, '');
  if (currentNickname && currentNickname.toLowerCase().replace(/\s+/g, '') === norm) return true;
  const { data } = await supabase
    .from('ranking_entries')
    .select('nickname_norm')
    .eq('nickname_norm', norm)
    .limit(1);
  return !data || data.length === 0;
}

// 내 랭킹 조회 (세션 기반)
export async function fetchMyRanking(): Promise<RankingEntry | null> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) return null;
  const { data, error } = await supabase
    .from('ranking_entries')
    .select('*')
    .eq('user_id', session.user.id)
    .maybeSingle();
  if (error || !data) return null;
  return data as RankingEntry;
}

export async function getMyUserId(): Promise<string | null> {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.user?.id ?? null;
}

// 전체 랭킹 조회 (anon 포함 누구나)
export async function fetchRankings(limit = 100): Promise<RankingEntry[]> {
  const { data, error } = await supabase
    .from('ranking_entries')
    .select('*')
    .order('score', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('[ranking] 조회 실패:', error.message);
    return [];
  }
  return data as RankingEntry[];
}

// 점수 계산 (게임 JS와 동일 공식)
export function calcScore(kills: number, timeSec: number, bossKills: number): number {
  return kills * 10 + timeSec * 5 + bossKills * 500;
}

// 랭킹 등록/갱신 — auth.uid() 사용 (device ID 아님)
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
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) return { ok: false, isNewBest: false };

  const userId = session.user.id;
  const score = calcScore(params.kills, params.timeSec, params.bossKills);

  const { data: existing } = await supabase
    .from('ranking_entries')
    .select('score')
    .eq('user_id', userId)
    .maybeSingle();

  if (existing && existing.score >= score) return { ok: true, isNewBest: false };

  const { error } = await supabase
    .from('ranking_entries')
    .upsert(
      {
        user_id:    userId,
        nickname:   params.nickname,
        score,
        best: {
          job:       params.job,
          kills:     params.kills,
          level:     params.level,
          score,
          dungeon:   params.dungeon,
          timeSec:   params.timeSec,
          bossKills: params.bossKills,
          character: params.character,
          updatedAt: new Date().toISOString(),
        },
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );

  if (error) {
    // 23505 = unique constraint (닉네임 중복): 다른 세션이 같은 닉네임 선점 — 조용히 처리
    if (error.code === '23505') {
      console.warn('[ranking] 닉네임 중복으로 등록 건너뜀 (nickname_norm 충돌). Supabase에서 구 세션 행 삭제 필요.');
      return { ok: false, isNewBest: false };
    }
    console.error('[ranking] 등록 실패:', {
      code: error.code, message: error.message, details: error.details, hint: error.hint,
    });
    return { ok: false, isNewBest: false };
  }
  return { ok: true, isNewBest: true };
}
