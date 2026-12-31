# 슬리퍼 헌터스

귀여운 캐릭터가 슬리퍼로 젤리 떼를 팡팡 터뜨리는 아레나 서바이벌.

작업 전에 `CLAUDE.md`(의도 문서 + 마이그레이션 계획)를 먼저 읽을 것.

## 실행

```bash
npm install
npm run dev
```

## 폴더 구조

```
src/
├─ screens/       화면별 React 컴포넌트
├─ game/          바닐라 JS 게임 로직 (boot, combat, levelup, render, spawn-fx, state, update)
├─ ui/            dom-audio.js, CSS 파일들
├─ data/          balance.js (밸런스 숫자), data.js (몬스터·캐릭터·던전 데이터)
└─ config.js      환경 설정
public/
└─ assets/        이미지, 오디오 등 정적 파일
```

## 원칙

게임 JS는 블랙박스로 그대로 유지. React는 화면 전환과 UI 구조만 담당.
