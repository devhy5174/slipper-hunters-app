import { useState, useEffect } from "react";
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
import { downloadSaves, uploadSaves } from "./lib/playerSavesService";
import { getSavedNickname } from "./lib/nicknameRules";

const GAME_OVERLAY_SCREENS: Screen[] = ["game", "shop", "mypage", "ranking", "dex", "result"];

export default function App() {
  const [screen, setScreen] = useState<Screen>("title");
  const [showQuitConfirm, setShowQuitConfirm] = useState(false);
  const [showLoginNick, setShowLoginNick] = useState(false);

  // 로그인 완료 후 리다이렉트 처리
  useEffect(() => {
    return onAuthChange((user) => {
      if (user) {
        const nickname = getSavedNickname();
        if (nickname) {
          // Supabase에 데이터 있으면 복원, 없으면 로컬 데이터 업로드 (게스트 연동)
          downloadSaves(nickname)
            .then(restored => {
              if (!restored) uploadSaves(nickname).catch(console.error);
            })
            .catch(console.error);
          setScreen("start");
        } else {
          // 닉네임 없으면 먼저 등록
          setShowLoginNick(true);
        }
      }
    });
  }, []);

  const navigate = (next: Screen) => setScreen(next);

  // 게임 JS → React 전환용 전역 함수 등록
  (window as any).__navigate = navigate;
  (window as any).__showQuitConfirm = () => setShowQuitConfirm(true);

  const handleQuitConfirm = () => {
    setShowQuitConfirm(false);
    // pause overlay 숨기기
    const pauseEl = document.getElementById('pauseOverlay');
    if (pauseEl) pauseEl.classList.add('hidden');
    // 게임 JS로 결과 저장 및 화면 전환
    const w = window as any;
    if (w.showResult) w.showResult();
  };

  const handleQuitCancel = () => {
    setShowQuitConfirm(false);
  };

  const isGameOverlay = GAME_OVERLAY_SCREENS.includes(screen);

  const renderScreen = () => {
    switch (screen) {
      case "title":          return <TitleScreen navigate={navigate} />;
      case "start":          return <StartScreen navigate={navigate} />;
      case "job-select":     return <JobSelectScreen navigate={navigate} />;
      case "dungeon-select": return <DungeonSelectScreen navigate={navigate} />;
      case "help":           return <HelpScreen navigate={navigate} />;
      case "settings":       return <SettingsScreen navigate={navigate} />;
      case "login":          return <LoginScreen navigate={navigate} />;
      default:               return null;
    }
  };

  return (
    <>
      <GameScreen navigate={navigate} visible={isGameOverlay} screen={screen} />
      {!isGameOverlay && renderScreen()}
      {showQuitConfirm && (
        <QuitConfirmPopup onConfirm={handleQuitConfirm} onCancel={handleQuitCancel} />
      )}
      {showLoginNick && (
        <NickPopup
          onConfirm={(nickname) => {
            setShowLoginNick(false);
            uploadSaves(nickname).catch(console.error);
            setScreen("start");
          }}
          onCancel={() => setShowLoginNick(false)}
        />
      )}
    </>
  );
}
