import { supabase } from './supabase';
import type { User } from '@supabase/supabase-js';

export type AuthEvent = 'INITIAL_SESSION' | 'SIGNED_IN' | 'SIGNED_OUT';

// 익명 세션 생성 (게스트 플레이)
export async function signInAnonymously() {
  const { error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
}

export async function signInWithKakao() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'kakao',
    options: { redirectTo: window.location.origin },
  });
  if (error) throw error;
}

export async function signInWithGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  });
  if (error) throw error;
}

// 익명 유저 → OAuth 연동 (user_id 유지, 새 계정 아님)
export async function linkWithKakao() {
  const { error } = await supabase.auth.linkIdentity({
    provider: 'kakao',
    options: { redirectTo: window.location.origin },
  });
  if (error) throw error;
}

export async function linkWithGoogle() {
  const { error } = await supabase.auth.linkIdentity({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  });
  if (error) throw error;
}

// OAuth 로그인 사용자만 호출 — 익명 게스트는 절대 호출하지 말 것
export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function getUser(): Promise<User | null> {
  const { data } = await supabase.auth.getUser();
  return data.user;
}

export function onAuthChange(callback: (event: AuthEvent, user: User | null) => void) {
  const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
      callback(event as AuthEvent, session?.user ?? null);
    }
    // TOKEN_REFRESHED 무시 — 탭 전환 시 화면 초기화 방지
  });
  return () => subscription.unsubscribe();
}
