interface Props {
  message: string;
  onClose: () => void;
}

export default function SuccessPopup({ message, onClose }: Props) {
  return (
    <div className="nick-popup" role="dialog" aria-modal={true}>
      <div className="nick-popup-card" style={{ textAlign: 'center' }}>
        <p style={{ fontSize: '2em', marginBottom: 8 }}>✓</p>
        <h2>{message}</h2>
        <div className="nick-popup-btns" style={{ justifyContent: 'center' }}>
          <button type="button" className="big-btn" onClick={onClose}>확인</button>
        </div>
      </div>
    </div>
  );
}
