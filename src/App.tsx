import { useState, useEffect } from "react";
import type { User } from "@supabase/supabase-js";
import type { Screen } from "./types";
import TitleScreen from "./screens/TitleScreen";
import StartScreen from "./screens/StartScreen";
import JobSelectScreen from "./screens/JobSelectScreen";
import DungeonSelectScreen from "./screens/DungeonSelectScreen";
import GameScreen from "./screens/GameScreen";
import HelpScreen from "./screens/HelpScreen";
import SettingsScreen from "./screens/SettingsScreen";
import LoginScreen from "./screens/LoginScreen";
import QuitConfirmPopup from "./components/QuitConfirmPopup";
import NickPopup from "./components/NickPopup";
import { onAuthChange } from "./lib/authService";
import type { AuthEvent } from "./lib/authService";
import { downloadSaves, uploadSaves } from "./lib/playerSavesService";
import { getSavedNickname } from "./lib/nicknameRules";

const GAME_OVERLAY_SCREENS: Screen[] = [
  "game", "shop", "mypage", "ranking", "dex", "result",
  "terms", "privacy", "data-guide", "contact",
];

export default function App() {
  const [history, setHistory] = useState<Screen[]>(["title"]);
  const [showQuitConfirm, setShowQuitConfirm] = useState(false);
  const [showLoginNick, setShowLoginNick] = useState(false);
  const [appUser, setAppUser] = useState<User | null>(null);

  const screen = history[history.length - 1];
  const navigate = (next: Screen) => setHistory(h => [...h, next]);
  const goBack = () => setHistory(h => h.length > 1 ? h.slice(0, -1) : h);

  (window as any).__navigate = navigate;
  (window as any).__showQuitConfirm = () => setShowQuitConfirm(true);

  useEffect(() => {
    return onAuthChange((event: AuthEvent, user) => {
      if (event === 'SIGNED_OUT') {
        setAppUser(null);
        setHistory(['title']);
        return;
      }
      if (!user) return;

      setAppUser(user);

      if (event === 'INITIAL_SESSION') {
        // 세션 복원: 타이틀 화면에 있을 때만 start로 이동
        setHistory(h => h[h.length - 1] === 'title' ? ['start'] : h);
        return;
      }

      // SIGNED_IN: 신규 로그인 (익명/OAuth/계정 연동)
      // title/login 화면일 때만 이동 — 탭 전환 시 재발화돼도 현재 화면 유지
      const nickname = getSavedNickname();
      if (nickname) {
        downloadSaves()
          .then(restored => {
            if (!restored) uploadSaves(nickname).catch(console.error);
            // 다운로드 완료 후 메인 화면 코인·기록 갱신
            const w = window as any;
            if (w.refreshTotalCoins) w.refreshTotalCoins();
            if (w.renderStartRecords) w.renderStartRecords();
          })
          .catch(console.error);
        setHistory(h => {
          const cur = h[h.length - 1];
          return (cur === 'title' || cur === 'login') ? ['start'] : h;
        });
      } else {
        setShowLoginNick(true);
      }
    });
  }, []);

  const handleQuitConfirm = () => {
    setShowQuitConfirm(false);
    const pauseEl = document.getElementById('pauseOverlay');
    if (pauseEl) pauseEl.classList.add('hidden');
    const w = window as any;
    if (w.showResult) w.showResult();
  };

  const isGameOverlay = GAME_OVERLAY_SCREENS.includes(screen);

  const renderScreen = () => {
    switch (screen) {
      case "title":          return <TitleScreen navigate={navigate} />;
      case "start":          return <StartScreen navigate={navigate} />;
      case "job-select":     return <JobSelectScreen navigate={navigate} />;
      case "dungeon-select": return <DungeonSelectScreen navigate={navigate} />;
      case "help":           return <HelpScreen navigate={navigate} goBack={goBack} />;
      case "settings":       return <SettingsScreen navigate={navigate} goBack={goBack} user={appUser} />;
      case "login":          return <LoginScreen navigate={navigate} goBack={goBack} />;
      default:               return null;
    }
  };

  return (
    <>
      <GameScreen navigate={navigate} goBack={goBack} visible={isGameOverlay} screen={screen} />
      {!isGameOverlay && renderScreen()}
      {showQuitConfirm && (
        <QuitConfirmPopup onConfirm={handleQuitConfirm} onCancel={() => setShowQuitConfirm(false)} />
      )}
      {showLoginNick && (
        <NickPopup
          onConfirm={(nickname) => {
            setShowLoginNick(false);
            uploadSaves(nickname).catch(console.error);
            setHistory(['start']);
          }}
          onCancel={() => setShowLoginNick(false)}
        />
      )}
    </>
  );
}
