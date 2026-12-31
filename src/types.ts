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
  | 'login'
  | 'terms'
  | 'privacy'
  | 'data-guide'
  | 'contact';

export type NavigateFn = (screen: Screen) => void;
export type GoBackFn = () => void;
