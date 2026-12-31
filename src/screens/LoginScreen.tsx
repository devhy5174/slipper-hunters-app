import { useState } from 'react';
import type { NavigateFn, GoBackFn } from '../types';
import { signInAnonymously, signInWithKakao, signInWithGoogle } from '../lib/authService';

export default function LoginScreen({ navigate, goBack }: { navigate: NavigateFn; goBack?: GoBackFn }) {
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const handleKakao = async () => {
    try {
      setLoading(true);
      await signInWithKakao();
    } catch {
      setNotice('카카오 로그인에 실패했어. 다시 시도해봐.');
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    try {
      setLoading(true);
      await signInWithGoogle();
    } catch {
      setNotice('구글 로그인에 실패했어. 다시 시도해봐.');
      setLoading(false);
    }
  };

  const handleGuest = async () => {
    try {
      setLoading(true);
      await signInAnonymously(); // → SIGNED_IN → App이 nickname 확인 후 start 이동
    } catch {
      setNotice('게스트 시작에 실패했어. 다시 시도해봐.');
      setLoading(false);
    }
  };

  return (
    <div className="overlay" id="loginOverlay" role="dialog" aria-modal={true} aria-label="로그인">
      <button type="button" className="shop-nav-btn back login-back-btn" onClick={() => goBack ? goBack() : navigate('title')} aria-label="게임 인트로 화면으로 돌아가기">← 인트로</button>
      <span className="kicker"><span className="dot"></span>LOGIN</span>
      <h1><span className="hl">로그인</span>하기</h1>
      <p className="lede">
        <span className="lede-line">게스트로 놀아도 <b>랭킹 등록</b>은 할 수 있어.</span>
        <span className="lede-line">로그인은 기록을 <b>계정에 보관</b>하는 거야.</span>
      </p>
      <ul className="login-benefits">
        <li><span className="check" aria-hidden="true">✓</span><span>기기를 바꿔도 <b>코인·꾸미기·강화·최고기록</b>이 그대로 이어져</span></li>
        <li><span className="check" aria-hidden="true">✓</span><span>내 <b>닉네임이 계정에 고정</b>돼서 다른 기기에서도 같은 이름으로 랭킹에 올라가</span></li>
        <li><span className="check" aria-hidden="true">✓</span><span>브라우저 데이터를 지워도 로그인하면 <b>기록을 되찾을</b> 수 있어</span></li>
      </ul>
      <div className="login-btns">
        <button type="button" className="login-btn kakao" onClick={handleKakao} disabled={loading} aria-label="카카오로 로그인">
          <span className="login-circle">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 3C6.48 3 2 6.58 2 11c0 2.83 1.84 5.31 4.6 6.72-.2.74-.73 2.66-.83 3.07-.03.13.01.26.1.34.08.07.2.09.31.05.4-.16 4.71-3.11 5.44-3.6.13.01.26.02.38.02 5.52 0 10-3.58 10-8S17.52 3 12 3Z" fill="#191919"/>
            </svg>
          </span>
          <span>카카오</span>
        </button>
        <button type="button" className="login-btn google" onClick={handleGoogle} disabled={loading} aria-label="구글로 로그인">
          <span className="login-circle">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M23.5 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.4 3.62v3h3.87c2.26-2.09 3.58-5.16 3.58-8.81Z" fill="#4285F4"/>
              <path d="M12 24c3.24 0 5.96-1.07 7.94-2.92l-3.87-3c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.29v3.1A12 12 0 0 0 12 24Z" fill="#34A853"/>
              <path d="M5.27 14.27A7.2 7.2 0 0 1 4.89 12c0-.79.14-1.56.38-2.27V6.63H1.29a12 12 0 0 0 0 10.74l3.98-3.1Z" fill="#FBBC05"/>
              <path d="M12 4.77c1.76 0 3.35.61 4.6 1.8l3.42-3.42A11.98 11.98 0 0 0 12 0 12 12 0 0 0 1.29 6.63l3.98 3.1C6.22 6.88 8.87 4.77 12 4.77Z" fill="#EA4335"/>
            </svg>
          </span>
          <span>구글</span>
        </button>
      </div>
      {notice && <p className="login-notice" aria-live="polite">{notice}</p>}
      <button type="button" className="login-guest-btn" onClick={handleGuest} disabled={loading}>게스트로 먼저 놀기</button>
      <p className="login-guest-note">게스트 기록은 이 기기에만 남아. 나중에 카카오·구글 연동하면 기기 간 동기화가 돼.</p>
    </div>
  );
}
