import { useEffect, useRef } from "react";
import type { NavigateFn, Screen } from "../types";
import { submitRanking } from "../lib/rankingService";
import { uploadSaves } from "../lib/playerSavesService";
import { getSavedNickname } from "../lib/nicknameRules";

const GAME_SCRIPTS = [
  "/game-scripts/config.js",
  "/game-scripts/balance.js",
  "/game-scripts/data.js",
  "/game-scripts/dom-audio.js",
  "/game-scripts/state.js",
  "/game-scripts/spawn-fx.js",
  "/game-scripts/levelup.js",
  "/game-scripts/combat.js",
  "/game-scripts/update.js",
  "/game-scripts/render.js",
  "/game-scripts/screens.js",
  "/game-scripts/boot.js",
];

// 게임 JS와 React 사이의 브릿지 — 버튼 클릭·게임 종료를 React navigate로 연결
function bridgeGameJS(navigate: NavigateFn, goBack: () => void) {
  const w = window as any;

  // 게임 종료 시 랭킹 등록 + result 화면 전환
  const originalShowResult = w.showResult;
  if (originalShowResult) {
    w.showResult = function (...args: unknown[]) {
      originalShowResult.apply(w, args);
      const changeCharBtn = document.getElementById("changeCharBtn");
      if (changeCharBtn) changeCharBtn.textContent = "메인으로";

      // 게임 JS 전역변수에서 판 데이터 읽어서 Supabase 등록
      const nickname = getSavedNickname();
      if (nickname && w.kills !== undefined) {
        submitRanking({
          nickname,
          kills: w.kills ?? 0,
          timeSec: Math.floor(w.elapsed ?? 0),
          bossKills: w.bossCount ?? 0,
          level: w.level ?? 1,
          job: w.jobDef?.()?.name ?? "",
          dungeon: w.dungeonDef?.()?.name ?? "",
          character: w.currentChar ?? "brown",
        }).catch(console.error);

        // 코인·성장·진행도 클라우드 백업
        uploadSaves(nickname).catch(console.error);
      }

      navigate("result");
    };
  }

  // 뒤로가기 버튼들 — 모두 goBack()으로 처리해야 history가 쌓이지 않음
  const backBtns = [
    "shopBackBtn",
    "myBackBtn",
    "rankBackBtn",
    "helpBackBtn",
    "settingsBackBtn",
    "dexBackBtn",
    "termsBackBtn",
    "privacyBackBtn",
    "dataBackBtn",
    "contactBackBtn",
  ];
  backBtns.forEach((id) => {
    const btn = document.getElementById(id);
    if (btn) {
      btn.addEventListener(
        "click",
        (e) => {
          e.stopImmediatePropagation();
          goBack();
        },
        true,
      );
    }
  });

  // 화면 간 이동 버튼들 (상점 ↔ 마이페이지)
  const navMap: Record<string, Screen> = {
    shopMyBtn: "mypage",
    myShopBtn: "shop",
  };
  Object.entries(navMap).forEach(([id, target]) => {
    const btn = document.getElementById(id);
    if (btn) btn.addEventListener("click", () => navigate(target));
  });

  // 결과 화면 버튼들 — 게임 JS 핸들러 차단 후 직접 처리
  const restartBtn = document.getElementById("restartBtn");
  if (restartBtn) {
    restartBtn.addEventListener(
      "click",
      (e) => {
        e.stopImmediatePropagation();
        if (w.__selectedChar) w.applyCharacter(w.__selectedChar, true);
        if (w.__selectedDungeon) w.applyDungeon(w.__selectedDungeon, true);
        if (w.__selectedJob) w.applyJob(w.__selectedJob, true);
        w.startGame();
        navigate("game");
      },
      true,
    );
  }

  const changeCharBtn = document.getElementById("changeCharBtn");
  if (changeCharBtn) {
    changeCharBtn.addEventListener(
      "click",
      (e) => {
        e.stopImmediatePropagation();
        navigate("start");
      },
      true,
    );
  }

  // 일시정지 → 다시 시작 (새 게임)
  const pauseRestartBtn = document.getElementById("pauseRestartBtn");
  if (pauseRestartBtn) {
    pauseRestartBtn.addEventListener(
      "click",
      (e) => {
        e.stopImmediatePropagation();
        const pauseEl = document.getElementById("pauseOverlay");
        if (pauseEl) pauseEl.classList.add("hidden");
        if (w.__selectedChar) w.applyCharacter(w.__selectedChar, true);
        if (w.__selectedDungeon) w.applyDungeon(w.__selectedDungeon, true);
        if (w.__selectedJob) w.applyJob(w.__selectedJob, true);
        w.startGame();
      },
      true,
    );
  }

  // 일시정지 → 메인으로: 확인 팝업 띄우기
  const pauseMainBtn = document.getElementById("pauseMainBtn");
  if (pauseMainBtn) {
    pauseMainBtn.addEventListener(
      "click",
      (e) => {
        e.stopImmediatePropagation();
        if (w.__showQuitConfirm) w.__showQuitConfirm();
      },
      true,
    );
  }
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`스크립트 로드 실패: ${src}`));
    document.head.appendChild(script);
  });
}

async function loadGameScripts() {
  if ((window as any).__gameLoaded) return;
  for (const src of GAME_SCRIPTS) {
    await loadScript(src);
  }
  (window as any).__gameLoaded = true;
}

// screen prop에 따라 적절한 게임 JS 함수 호출
function openOverlay(screen: Screen) {
  const w = window as any;
  if (!w.__gameLoaded) return;

  // 모든 overlay 먼저 숨기기
  [
    "shopOverlay",
    "myOverlay",
    "rankOverlay",
    "dexOverlay",
    "overOverlay",
    "termsOverlay",
    "privacyOverlay",
    "dataOverlay",
    "contactOverlay",
  ].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.classList.add("hidden");
  });

  switch (screen) {
    case "game":
      if (w.__selectedChar) w.applyCharacter(w.__selectedChar, true);
      if (w.__selectedDungeon) w.applyDungeon(w.__selectedDungeon, true);
      if (w.__selectedJob) w.applyJob(w.__selectedJob, true);
      w.startGame();
      break;
    case "shop":
      if (w.openShop) w.openShop("main");
      break;
    case "mypage":
      if (w.openMyPage) w.openMyPage("main");
      break;
    case "ranking":
      if (w.openRanking) w.openRanking();
      break;
    case "dex":
      const dex = document.getElementById("dexOverlay");
      if (dex) dex.classList.remove("hidden");
      break;
    case "result":
      const over = document.getElementById("overOverlay");
      if (over) over.classList.remove("hidden");
      break;
    case "terms":
      document.getElementById("termsOverlay")?.classList.remove("hidden");
      break;
    case "privacy":
      document.getElementById("privacyOverlay")?.classList.remove("hidden");
      break;
    case "data-guide":
      document.getElementById("dataOverlay")?.classList.remove("hidden");
      break;
    case "contact":
      document.getElementById("contactOverlay")?.classList.remove("hidden");
      break;
  }
}

export default function GameScreen({
  navigate,
  goBack,
  visible,
  screen,
}: {
  navigate: NavigateFn;
  goBack: () => void;
  visible: boolean;
  screen: Screen;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const initialized = useRef(false);
  const prevScreen = useRef<Screen | null>(null);

  // 최초 한 번: CSS → HTML → 스크립트 로드
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    const cssFiles = [
      "/game-scripts/styles-base.css",
      "/game-scripts/styles-screens.css",
      "/game-scripts/styles-shop.css",
    ];
    cssFiles.forEach((href) => {
      if (!document.querySelector(`link[href="${href}"]`)) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = href;
        document.head.appendChild(link);
      }
    });

    fetch("/game-scripts/game-html.html")
      .then((r) => r.text())
      .then((html) => {
        if (!containerRef.current) return;
        containerRef.current.innerHTML = html;
        return loadGameScripts();
      })
      .then(() => {
        bridgeGameJS(navigate, goBack);
      })
      .catch(console.error);
  }, []);

  // visible이 되거나 screen이 바뀔 때 적절한 overlay 열기
  useEffect(() => {
    if (!visible) return;
    if (prevScreen.current === screen) return;
    prevScreen.current = screen;

    const tryOpen = () => {
      if (!(window as any).__gameLoaded) {
        setTimeout(tryOpen, 100);
        return;
      }
      openOverlay(screen);
    };
    tryOpen();
  }, [visible, screen]);

  return (
    <div
      ref={containerRef}
      style={{
        width: "100%",
        height: "100%",
        position: "fixed",
        inset: 0,
        display: visible ? "block" : "none",
      }}
    />
  );
}
