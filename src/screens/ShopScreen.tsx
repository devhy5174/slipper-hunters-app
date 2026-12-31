import type { NavigateFn } from '../types';

export default function ShopScreen({ navigate }: { navigate: NavigateFn }) {
  return (
    <div className="overlay" id="shopOverlay" role="dialog" aria-modal={true} aria-label="코인 상점">
      <div className="shop-head">
        <div className="shop-nav">
          <button type="button" className="shop-nav-btn back" onClick={() => navigate('start')}>← 돌아가기</button>
          <button type="button" className="shop-nav-btn my" onClick={() => navigate('mypage')}>마이페이지 보기</button>
        </div>
        <span className="kicker"><span className="dot"></span>COIN SHOP</span>
        <h1>코인 <span className="hl">상점</span></h1>
        <p className="lede">모은 코인으로 꾸미고, 영구 강화도 사봐. 꾸미기는 능력치 없이 예쁘기만 해!</p>
        <p className="total-coins shop-balance"><span className="coin-dot" aria-hidden="true"></span>보유 코인 <b id="shopCoins">0</b></p>
      </div>
      <div className="shop-scroll" id="shopScroll">
        <p className="shop-msg" id="shopMsg" aria-live="polite"></p>
        <div className="shop-equip-strip" id="shopEquipStrip"></div>
        <div className="shop-section">
          <h2>영구 <span className="hl">강화</span></h2>
          <p>한 번 사면 모든 판에 계속 적용돼. 단계가 오를수록 가격이 올라가.</p>
          <div className="upg-list" id="shopUpgrades"></div>
        </div>
        <div className="shop-section">
          <h2>클로그 <span className="hl">지비츠</span></h2>
          <p>던지는 신발 위에 달리는 장식이야. 하나씩 장착할 수 있어.</p>
          <div className="shop-grid" id="shopJibbit"></div>
        </div>
        <div className="shop-section">
          <h2>기본 <span className="hl">신발</span></h2>
          <p>기본 슬리퍼는 처음부터 장착돼 있어. 어그·클로그·쪼리도 여기서 사서 장착하면 날아가는 무기가 바뀌어!</p>
          <div className="shop-grid" id="shopBasicShoes"></div>
        </div>
        <div className="shop-section">
          <h2>화려한 <span className="hl">클로그</span></h2>
          <p>진주·리본·보석으로 꾸민 클로그야. 장착하면 날아가는 무기가 이 클로그로 바뀌어!</p>
          <div className="shop-grid" id="shopClogs"></div>
        </div>
        <div className="shop-section">
          <h2>화려한 <span className="hl">신발</span></h2>
          <p>반짝이는 화려한 신발이야. 장착하면 날아가는 무기가 이 신발로 바뀌어!</p>
          <div className="shop-grid" id="shopFancyShoes"></div>
        </div>
        <div className="shop-section">
          <h2>발자국 <span className="hl">효과</span></h2>
          <p>걸을 때마다 발밑에 모양이 떨어져.</p>
          <div className="shop-grid" id="shopFootprints"></div>
        </div>
      </div>
    </div>
  );
}
