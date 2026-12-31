import { useState } from 'react';
import { checkNickname, saveNickname } from '../lib/nicknameRules';

interface Props {
  onConfirm: (nickname: string) => void;
  onCancel: () => void;
}

export default function NickPopup({ onConfirm, onCancel }: Props) {
  const [value, setValue] = useState('');
  const [msg, setMsg] = useState('');

  const handleConfirm = () => {
    const result = checkNickname(value);
    if (!result.ok) {
      setMsg(result.msg);
      return;
    }
    saveNickname(result.name);
    onConfirm(result.name);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleConfirm();
    if (e.key === 'Escape') onCancel();
  };

  return (
    <div className="nick-popup" id="nickPopup" role="dialog" aria-modal={true} aria-labelledby="nickPopupTitle">
      <div className="nick-popup-card">
        <h2 id="nickPopupTitle">닉네임 정하기</h2>
        <p className="nick-popup-sub">랭킹에 올라갈 이름이야.</p>
        <label htmlFor="nickPopupInput">닉네임</label>
        <input
          type="text"
          id="nickPopupInput"
          maxLength={12}
          autoComplete="off"
          placeholder="예: 슬리퍼헌터"
          aria-label="닉네임"
          value={value}
          onChange={e => { setValue(e.target.value); setMsg(''); }}
          onKeyDown={handleKeyDown}
          autoFocus
        />
        <p className="nick-popup-msg" aria-live="polite">{msg}</p>
        <p className="nick-popup-note">한글·영문·숫자 2~12자 · 자모만으로 만든 이름, 욕설, 이미 쓰는 닉네임은 쓸 수 없어.</p>
        <div className="nick-popup-btns">
          <button type="button" className="sub-btn" onClick={onCancel}>취소</button>
          <button type="button" className="big-btn" onClick={handleConfirm}>시작하기</button>
        </div>
      </div>
    </div>
  );
}
