interface Props {
  onConfirm: () => void;
  onCancel: () => void;
}

export default function QuitConfirmPopup({ onConfirm, onCancel }: Props) {
  return (
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(27,27,24,0.6)' }}
    >
      <div className="nick-popup-card" style={{ maxWidth: 320, width: '90%' }}>
        <h2>게임을 나가시겠어요?</h2>
        <p className="nick-popup-sub">지금까지 번 코인과 기록이 저장돼.</p>
        <div className="nick-popup-btns">
          <button type="button" className="sub-btn" onClick={onCancel}>계속하기</button>
          <button type="button" className="big-btn" onClick={onConfirm}>결과 보기</button>
        </div>
      </div>
    </div>
  );
}
