import type { NavigateFn, GoBackFn } from '../types';

export default function HelpScreen({ navigate, goBack }: { navigate: NavigateFn; goBack?: GoBackFn }) {
  return (
    <div className="overlay" id="helpOverlay" role="dialog" aria-modal={true} aria-label="도움말">
      <div className="shop-nav">
        <button type="button" className="shop-nav-btn back" onClick={() => goBack ? goBack() : navigate('start')}>← 돌아가기</button>
      </div>
      <span className="kicker"><span className="dot"></span>HELP</span>
      <h1>게임 <span className="hl">도움말</span></h1>
      <p className="lede">그림만 봐도 돼. 한 판 <b>3분</b>, 보스 잡으면 클리어하고 그 뒤엔 <b>무한 성장</b>이야.</p>
      <div className="help-body">
        <section className="help-sec">
          <h2><span className="help-num">1</span>한 판 흐름</h2>
          <div className="help-flow">
            <div className="help-step"><img className="sprite" src="/assets/frames/wave-1.webp" alt="" /><span className="step-time">시작</span><b>캐릭터·던전·직업 고르기</b><span className="desc">캐릭터는 외형, 직업은 공격 방식</span></div>
            <div className="help-step"><img className="sprite" src="/assets/monster/idle-1.webp" alt="" /><span className="step-time">0:00 ~</span><b>젤리 팡팡 · 레벨업</b><span className="desc">경험치 구슬 먹고 카드 3장 중 1장</span></div>
            <div className="help-step"><img className="sprite" src="/assets/boss/idle-1.webp" alt="" /><span className="step-time">2:20</span><b>보스 등장!</b><span className="desc">남은 40초 안에 처치하면 클리어</span></div>
            <div className="help-step"><img className="sprite" src="/assets/monster-gold/idle-1.webp" alt="" /><span className="step-time">클리어 후</span><b>무한 성장</b><span className="desc">계속 강해지고 다음 던전도 열려</span></div>
          </div>
          <p>몬스터에게 닿으면 하트가 1개씩 닳아. 황금 젤리는 코인을 많이 주니 보이면 먼저 잡아봐.</p>
        </section>

        <section className="help-sec">
          <h2><span className="help-num">2</span>조작 · 스킬</h2>
          <div className="help-rows">
            <div className="help-row"><span className="row-badge mint">이동</span><p>왼쪽 아래 <b>조이스틱</b> 드래그. 키보드는 <b>WASD·방향키</b>, 스킬은 숫자 <b>1~6</b>.</p></div>
            <div className="help-row"><span className="row-badge pink">1</span><p><b>발차기</b> — 전 직업 공통 기본공격. <b>2</b> 직업 스킬 · <b>3</b> 큰 기술 · <b>5</b> 땅찍기류.</p></div>
            <div className="help-row"><span className="row-badge">4</span><p><b>방어 스킬</b> — 위험할 때! 직업마다 달라 (아래 직업 카드 참고).</p></div>
            <div className="help-row"><span className="row-badge gold">6</span><p><b>필살기</b> — <b>Lv.5</b>에 해금되고 공격력도 +20%. 보스에게 아껴두면 좋아.</p></div>
            <div className="help-row"><span className="row-badge auto">AUTO</span><p>켜면 이동·공격·스킬까지 자동. <b>끄면 스킬 버튼을 눌러야 공격</b>이 나가. 레벨업 카드는 AUTO 중에도 직접 골라야 해.</p></div>
          </div>
        </section>

        <section className="help-sec">
          <h2><span className="help-num">3</span>직업 4종</h2>
          <div className="help-jobs">
            <div className="help-job" data-job="warrior"><img className="sprite" src="/assets/warrior/brown-5.webp" alt="" /><span className="job-name2">전사</span><span className="job-weapon2">왕슬리퍼 · 하트 7</span><p>가까이서 부채꼴로 크게 휘둘러. 튼튼하고 살짝 느려.</p><span className="def-chip">4번 방어 <b>방패돌진</b></span></div>
            <div className="help-job" data-job="archer"><img className="sprite" src="/assets/archer/brown-5.webp" alt="" /><span className="job-name2">궁수</span><span className="job-weapon2">슬리퍼 화살 · 하트 5</span><p>화살이 일직선으로 관통해. 이동이 제일 빨라.</p><span className="def-chip">4번 방어 <b>회전방패</b></span></div>
            <div className="help-job" data-job="mage"><img className="sprite" src="/assets/mage/brown-5.webp" alt="" /><span className="job-name2">마법사</span><span className="job-weapon2">별슬리퍼 · 하트 5</span><p>별 마법이 무리 한가운데 넓게 떨어져. 대신 쿨타임이 길어.</p><span className="def-chip">4번 방어 <b>순간이동</b></span></div>
            <div className="help-job" data-job="bomber"><img className="sprite" src="/assets/bomber/brown-5.webp" alt="" /><span className="job-name2">폭탄술사</span><span className="job-weapon2">폭탄슬리퍼 · 하트 6</span><p>신발에 폭탄 얹어 던지면 펑! 주변 젤리까지 맞아.</p><span className="def-chip">4번 방어 <b>연막폭탄</b></span></div>
          </div>
          <p>방어 스킬은 전사 <b>방패돌진</b>(밀어내기), 궁수 <b>회전방패</b>(주변 방어), 마법사 <b>순간이동</b>(빈 곳으로 이동), 폭탄술사 <b>연막폭탄</b>(바닥에 던져 연막 깔기 — 안에 숨으면 몹이 못 찾지만 보스는 쫓아와).</p>
        </section>

        <section className="help-sec">
          <h2><span className="help-num">4</span>던전 5개</h2>
          <div className="help-duns">
            <div className="help-dun" style={{borderLeftColor:'#9d6bff'}}><img className="sprite" src="/assets/monster/idle-1.webp" alt="" /><span className="dun-main"><b>라임 들판</b><p>기본 젤리들 · 보스 젤리왕/여왕</p></span><span className="dun-order">1번째</span></div>
            <div className="help-dun" style={{borderLeftColor:'#38bdf8'}}><img className="sprite" src="/assets/monster-boom/idle-1.webp" alt="" /><span className="dun-main"><b>해적 바다</b><p>분열·자폭 젤리 등장 · 보스 해적 젤리</p></span><span className="dun-order">2번째</span></div>
            <div className="help-dun" style={{borderLeftColor:'#84cc16'}}><img className="sprite" src="/assets/monster-zombie/idle-1.webp" alt="" /><span className="dun-main"><b>좀비 묘지</b><p>좀비·탱크 젤리 등장 · 보스 좀비왕</p></span><span className="dun-order">3번째</span></div>
            <div className="help-dun" style={{borderLeftColor:'#ff7a1a'}}><img className="sprite" src="/assets/boss-dragon/idle-1.webp" alt="" /><span className="dun-main"><b>용의 화산</b><p>자폭·탱크 젤리 · 보스 용 젤리</p></span><span className="dun-order">4번째</span></div>
            <div className="help-dun" style={{borderLeftColor:'#ffd23e'}}><img className="sprite" src="/assets/boss-kingslipper/idle-1.webp" alt="" /><span className="dun-main"><b>신발장</b><p>젤리 없이 슬리퍼 몬스터만 · 보스 왕슬리퍼</p></span><span className="dun-order">5번째</span></div>
          </div>
          <p>앞 던전 보스를 잡으면 다음 던전이 열려. 뒤 던전일수록 몬스터가 강하고 빨라져.</p>
        </section>

        <section className="help-sec">
          <h2><span className="help-num">5</span>성장 · 코인 상점</h2>
          <div className="help-duo">
            <div className="help-mini"><img className="sprite" src="/assets/slipper-design/icon-basic.webp" alt="" /><b>레벨업 카드</b><p>카드 3장 중 1장 선택. 모르겠으면 <b>★추천</b> 카드 참고.</p></div>
            <div className="help-mini"><img className="sprite" src="/assets/shop/shoe-rainbow.webp" alt="" /><b>코인 상점</b><p>신발·지비츠·발자국 꾸미기와 영구 강화.</p></div>
          </div>
          <p>레벨·카드 능력치는 <b>다음 판과 다음 던전에도 이어져</b>. 코인은 벌 때마다 바로 저장돼서 나가도 그대로 남아.</p>
        </section>

        <section className="help-sec">
          <h2><span className="help-num">6</span>랭킹</h2>
          <div className="help-formula">
            <span>처치 1마리 <b>10점</b></span>
            <span>생존 1초 <b>5점</b></span>
            <span>보스 처치 <b>500점</b></span>
          </div>
          <p>가장 점수가 높은 한 판이 내 기록으로 남아. 처음 들어갈 때 닉네임을 정하면 게스트도 그 이름으로 랭킹에 올라갈 수 있어.</p>
        </section>
      </div>
    </div>
  );
}
