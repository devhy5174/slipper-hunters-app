import { useEffect, useState } from 'react';
import type { NavigateFn } from '../types';
import { fetchRankings, fetchMyRanking, getMyUserId, type RankingEntry } from '../lib/rankingService';
import { getSavedNickname } from '../lib/nicknameRules';

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function RankingScreen({ navigate }: { navigate: NavigateFn }) {
  const [entries, setEntries] = useState<RankingEntry[]>([]);
  const [myEntry, setMyEntry] = useState<RankingEntry | null>(null);
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const nickname = getSavedNickname();

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const [all, mine, uid] = await Promise.all([
        fetchRankings(100),
        fetchMyRanking(),
        getMyUserId(),
      ]);
      setEntries(all);
      setMyEntry(mine);
      setMyUserId(uid);
      setLoading(false);
    };
    load();
  }, []);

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
          <span className="rank-my-nick-name">{nickname || '—'}</span>
        </div>
        {myEntry && (
          <p className="rank-nick-note">내 최고 점수: <b>{myEntry.score.toLocaleString()}점</b></p>
        )}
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
        <div className="rank-scroll">
          {loading ? (
            <p className="rank-empty-msg">불러오는 중...</p>
          ) : entries.length === 0 ? (
            <p className="rank-empty-msg">아직 랭킹 기록이 없어. 한 판 뛰면 여기에 올라가!</p>
          ) : (
            <ol className="rank-list" aria-label="랭킹 목록">
              {entries.map((entry, i) => {
                const isMe = !!myUserId && entry.user_id === myUserId;
                return (
                  <li key={entry.user_id} className={`rank-row${isMe ? ' rank-row-me' : ''}`}>
                    <span className="c-rank">{i + 1}</span>
                    <span className="rank-avatar" aria-hidden="true">
                      {entry.best?.character ? (
                        <img src={`/assets/frames${
                          entry.best.character === 'brown' ? '' :
                          entry.best.character === 'silver' ? '2' :
                          entry.best.character === 'boy' ? '3' : '4'
                        }/wave-1.webp`} alt="" style={{ width: 32, height: 32, objectFit: 'contain' }} />
                      ) : '?'}
                    </span>
                    <span className="c-name">
                      <b>{entry.nickname}</b>
                      {entry.best && (
                        <span style={{ fontSize: '0.8em', color: 'var(--muted)', display: 'block' }}>
                          {entry.best.dungeon} · {entry.best.job} · Lv.{entry.best.level} · {fmtTime(entry.best.timeSec)}
                        </span>
                      )}
                    </span>
                    <span className="c-score"><b>{entry.score.toLocaleString()}</b></span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
