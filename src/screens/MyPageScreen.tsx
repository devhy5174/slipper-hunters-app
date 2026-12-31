import type { NavigateFn } from '../types';

export default function MyPageScreen({ navigate }: { navigate: NavigateFn }) {
  return (
    <div className="overlay" id="myOverlay" role="dialog" aria-modal={true} aria-label="마이페이지">
      <div className="shop-nav">
        <button type="button" className="shop-nav-btn back" onClick={() => navigate('start')}>← 돌아가기</button>
        <button type="button" className="shop-nav-btn shop" onClick={() => navigate('shop')}>코인 상점 가기</button>
      </div>
      <span className="kicker"><span className="dot"></span>MY PAGE</span>
      <h1>마이<span className="hl">페이지</span></h1>
      <div className="my-profile" id="myProfile"></div>
      <div className="my-stats" id="myStats"></div>
      <div className="shop-section">
        <h2>수집 <span className="hl">현황</span> <span id="myCollectCount"></span></h2>
        <p>상점에서 산 꾸미기 목록이야. 눌러서 바로 착용하고, 다시 누르면 해제돼.</p>
        <div className="my-collect" id="myCollect"></div>
      </div>
      <div className="shop-section">
        <h2>영구 강화 <span className="hl">단계</span></h2>
        <p>지금까지 올린 강화 단계야.</p>
        <div id="myUpgrades"></div>
      </div>
    </div>
  );
}
