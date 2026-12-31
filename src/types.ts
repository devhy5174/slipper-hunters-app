export type Screen =
  | 'title'
  | 'start'
  | 'job-select'
  | 'dungeon-select'
  | 'game'
  | 'result'
  | 'shop'
  | 'mypage'
  | 'ranking'
  | 'help'
  | 'settings'
  | 'dex'
  | 'result'
  | 'login';

export type NavigateFn = (screen: Screen) => void;
