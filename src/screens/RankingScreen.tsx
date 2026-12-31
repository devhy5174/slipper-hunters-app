import type { NavigateFn } from '../types';

export default function RankingScreen({ navigate }: { navigate: NavigateFn }) {
  return (
    <div className="overlay" id="rankOverlay" role="dialog" aria-modal={true} aria-label="랭킹">
      <div className="rank-head">
        <div className="shop-nav">
          <button type="button" className="shop-nav-btn back" onClick={() => navigate('start')}>← 돌아가기</button>
        </div>
        <span className="kicker"><span className="dot"></span>RANKING</span>
        <h1><span className="hl">랭킹</span></h1>
        <p className="lede">처치·생존·보스 처치를 합친 <b>종합 점수</b>로 겨뤄.<span className="lede-line">시작할 때 정한 <b>닉네임</b>으로 바로 올라가.</span></p>
        <div className="rank-my-nick">
          <span className="rank-my-nick-label">내 닉네임</span>
          <span className="rank-my-nick-name" id="rankMyNickName">—</span>
        </div>
        <p className="rank-nick-note" id="rankNickStatus">서버 연결 전이라 지금은 이 기기에만 저장돼.</p>
        <div className="rank-formula" aria-label="종합 점수 계산법">
          <span>처치 1마리 <b>10점</b></span>
          <span>생존 1초 <b>5점</b></span>
          <span>보스 처치 1회 <b>500점</b></span>
        </div>
      </div>
      <div className="rank-list-wrap">
        <div className="rank-cols" aria-hidden="true">
          <span className="c-rank">순위</span>
          <span className="c-avatar"></span>
          <span className="c-name">닉네임 · 기록</span>
          <span className="c-score">종합 점수</span>
        </div>
        <div className="rank-scroll" id="rankScroll">
          <p className="rank-empty-msg" id="rankEmptyMsg">아직 랭킹 기록이 없어. 한 판 뛰면 여기에 올라가!</p>
          <ol className="rank-list" id="rankList" aria-label="랭킹 목록"></ol>
        </div>
      </div>
    </div>
  );
}
