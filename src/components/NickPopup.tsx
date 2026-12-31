import { useState } from 'react';
import { checkNickname, saveNickname, setNickLastChanged, getSavedNickname } from '../lib/nicknameRules';
import { isNicknameAvailable } from '../lib/rankingService';

interface Props {
  mode?: 'initial' | 'change';
  onConfirm: (nickname: string) => void;
  onCancel: () => void;
}

export default function NickPopup({ mode = 'initial', onConfirm, onCancel }: Props) {
  const [value, setValue] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const isChange = mode === 'change';
  const currentNick = getSavedNickname();

  const handleConfirm = async () => {
    const result = checkNickname(value);
    if (!result.ok) { setMsg(result.msg); return; }

    setLoading(true);
    setMsg('확인 중...');

    const available = await isNicknameAvailable(result.name, isChange ? currentNick : undefined);
    if (!available) {
      setMsg('이미 다른 사람이 쓰는 닉네임이야. 다른 이름으로 해봐.');
      setLoading(false);
      return;
    }

    saveNickname(result.name);
    if (isChange) setNickLastChanged();
    setLoading(false);
    onConfirm(result.name);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleConfirm();
    if (e.key === 'Escape') onCancel();
  };

  return (
    <div className="nick-popup" role="dialog" aria-modal={true} aria-labelledby="nickPopupTitle">
      <div className="nick-popup-card">
        <h2 id="nickPopupTitle">{isChange ? '닉네임 변경' : '닉네임 정하기'}</h2>
        <p className="nick-popup-sub">
          {isChange
            ? `현재: ${currentNick} · 변경 후 7일간 다시 바꿀 수 없어.`
            : '랭킹에 올라갈 이름이야.'}
        </p>
        <label htmlFor="nickInput">닉네임</label>
        <input
          type="text"
          id="nickInput"
          maxLength={12}
          autoComplete="off"
          placeholder="예: 슬리퍼헌터"
          value={value}
          onChange={e => { setValue(e.target.value); setMsg(''); }}
          onKeyDown={handleKeyDown}
          autoFocus
          disabled={loading}
        />
        <p className="nick-popup-msg" aria-live="polite">{msg}</p>
        <p className="nick-popup-note">한글·영문·숫자 2~12자 · 자모만 된 이름, 욕설, 이미 쓰는 닉네임은 불가</p>
        <div className="nick-popup-btns">
          <button type="button" className="sub-btn" onClick={onCancel} disabled={loading}>취소</button>
          <button type="button" className="big-btn" onClick={handleConfirm} disabled={loading}>
            {isChange ? '변경하기' : '시작하기'}
          </button>
        </div>
      </div>
    </div>
  );
}
