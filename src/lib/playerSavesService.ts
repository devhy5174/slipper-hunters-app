import { supabase } from './supabase';

const KEYS = {
  coins:    'hy-slipper-hunters-coins',
  records:  'hy-slipper-hunters-records-v1',
  ranking:  'hy-slipper-hunters-ranking-v1',
  growth:   'hy-slipper-hunters-growth-v1',
  progress: 'hy-slipper-hunters-progress-v1',
};

function readLocal() {
  const get = (key: string) => {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; }
    catch { return null; }
  };
  return {
    coins:    parseInt(localStorage.getItem(KEYS.coins) ?? '0', 10) || 0,
    records:  get(KEYS.records),
    ranking:  get(KEYS.ranking),
    growth:   get(KEYS.growth),
    progress: get(KEYS.progress),
  };
}

function writeLocal(data: {
  coins?: number; records?: unknown; ranking?: unknown; growth?: unknown; progress?: unknown;
}) {
  if (data.coins !== undefined) localStorage.setItem(KEYS.coins, String(data.coins));
  if (data.records)  localStorage.setItem(KEYS.records,  JSON.stringify(data.records));
  if (data.ranking)  localStorage.setItem(KEYS.ranking,  JSON.stringify(data.ranking));
  if (data.growth)   localStorage.setItem(KEYS.growth,   JSON.stringify(data.growth));
  if (data.progress) localStorage.setItem(KEYS.progress, JSON.stringify(data.progress));
}

// 로컬 → Supabase (실패 시 재시도 없음)
export async function uploadSaves(nickname: string): Promise<boolean> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) return false;

  const local = readLocal();
  const { error } = await supabase
    .from('player_saves')
    .upsert(
      {
        user_id:    session.user.id,
        nickname,
        coins:      local.coins,
        records:    local.records,
        ranking:    local.ranking,
        growth:     local.growth,
        progress:   local.progress,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );

  if (error) {
    console.error('[player_saves] 저장 실패:', {
      code: error.code, message: error.message, details: error.details, hint: error.hint,
    });
    return false;
  }
  return true;
}

// Supabase → 로컬 복원 (로그인 후 기기 복원용)
export async function downloadSaves(): Promise<boolean> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) return false;

  const { data, error } = await supabase
    .from('player_saves')
    .select('*')
    .eq('user_id', session.user.id)
    .maybeSingle();

  if (error) {
    console.error('[player_saves] 복원 실패:', {
      code: error.code, message: error.message, details: error.details,
    });
    return false;
  }
  if (!data) return false;

  writeLocal({ coins: data.coins, records: data.records, ranking: data.ranking, growth: data.growth, progress: data.progress });
  return true;
}
