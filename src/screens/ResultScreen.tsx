import type { NavigateFn } from '../types';

export default function ResultScreen({ navigate }: { navigate: NavigateFn }) {
  return (
    <div className="overlay" id="overOverlay">
      <span className="kicker"><span className="dot"></span><span id="resultKicker">STAGE CLEAR</span></span>
      <h1 id="resultTitle">스테이지 <span className="hl">클리어!</span></h1>
      <p className="lede" id="resultLede">보스를 처치했어!</p>
      <p className="result-job">
        <span className="job-dot" id="resultJobDot" aria-hidden="true"></span>
        <span id="resultJob">전사 · 왕슬리퍼</span>
      </p>

      <div className="result-grid">
        <div className="result-cell"><div className="num" id="resultKills">0</div><div className="cap">처치</div></div>
        <div className="result-cell"><div className="num" id="resultTime">0:00</div><div className="cap">생존 시간</div></div>
        <div className="result-cell"><div className="num" id="resultLevel">Lv.1</div><div className="cap">도달 레벨</div></div>
        <div className="result-cell coin-cell">
          <div className="num"><span className="coin-dot" aria-hidden="true"></span><span id="resultCoins">0</span></div>
          <div className="cap">획득 코인</div>
        </div>
      </div>

      <div className="records-box" aria-label="최고기록">
        <div className="records-head">
          <span>최고기록</span>
          <span className="new-record-banner" id="newRecordBanner">신기록!</span>
        </div>
        <div className="records-grid">
          <div className="record-cell"><div className="rnum" id="recBestLevel">Lv.0</div><div className="rcap">최고 레벨</div><span className="new-badge" id="recBestLevelNew">신기록</span></div>
          <div className="record-cell"><div className="rnum" id="recBestKills">0</div><div className="rcap">최다 처치</div><span className="new-badge" id="recBestKillsNew">신기록</span></div>
          <div className="record-cell"><div className="rnum" id="recBestTime">0:00</div><div className="rcap">최장 생존</div><span className="new-badge" id="recBestTimeNew">신기록</span></div>
          <div className="record-cell"><div className="rnum" id="recClears">0회</div><div className="rcap">클리어 횟수</div><span className="new-badge" id="recClearsNew">+1 클리어</span></div>
        </div>
      </div>

      <p className="total-coins result-total">
        <span className="coin-dot" aria-hidden="true"></span>보유 코인 <b id="resultTotalCoins">0</b>
      </p>

      <div className="over-btns">
        <button type="button" className="big-btn" onClick={() => navigate('game')}>한 판 더</button>
        <button type="button" className="sub-btn" onClick={() => navigate('start')}>캐릭터·직업 선택</button>
      </div>
    </div>
  );
}
