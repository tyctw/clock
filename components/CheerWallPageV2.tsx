import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, CirclePlay, Clock3, Heart, MailOpen, RefreshCw, Send, Shuffle, Sparkles } from 'lucide-react';
import { Cheer, isLocalWall, pageSize, readCheers, todayCount } from '../lib/cheers';
import { WishRitualModal } from './WishRitualModal';
import './cheer-wall.css';

const saveKey = 'clock.cheer.hearts.' + (isLocalWall ? 'preview' : 'public');
const dateFormat = new Intl.DateTimeFormat('zh-TW', {
  timeZone: 'Asia/Taipei', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const filters = [
  { id: 'new', name: '最新', Icon: Clock3 },
  { id: 'shuffle', name: '隨機', Icon: Shuffle },
  { id: 'saved', name: '收藏', Icon: Heart },
] as const;
type Filter = typeof filters[number]['id'];

function savedHearts(): number[] {
  try {
    const saved = JSON.parse(localStorage.getItem(saveKey) || '[]');
    if (Array.isArray(saved)) return saved.filter(Number.isSafeInteger);
  } catch { /* Storage may be unavailable in private browsing. */ }
  return [];
}

function shuffle(rows: Cheer[]) {
  const result = [...rows];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function CheerNote({ post, saved, fresh, toggle }: {
  post: Cheer; saved: boolean; fresh: boolean; toggle: () => void;
}) {
  const stamp = Math.abs(post.id + 1) % 6;
  return (
    <article className={'cheer-note' + (fresh ? ' cheer-fresh' : '')} data-stamp={stamp}>
      <div className="cheer-note-head">
        <span aria-hidden="true" className="cheer-quote">“</span>
        {fresh && <span className="cheer-just-sent">我的新祝福</span>}
        <div className="cheer-postmark" aria-hidden="true">
          <svg viewBox="0 0 64 26" fill="none" stroke="currentColor">
            {[5, 12, 19].map(y => <path key={y} d={`M0 ${y} c16 -12 32 12 56 0`} />)}
          </svg>
          <span className="cheer-stamp" />
        </div>
      </div>
      <p dir="auto">{post.message}</p>
      <div className="cheer-note-foot">
        <time dateTime={post.created_at}>{dateFormat.format(new Date(post.created_at))}</time>
        <button type="button" aria-pressed={saved} title={saved ? '取消收藏' : '收藏這則祝福'} onClick={toggle}>
          <Heart size={20} fill={saved ? 'currentColor' : 'none'} />
        </button>
      </div>
    </article>
  );
}

export const CheerWallPageV2: React.FC = () => {
  const [rows, setRows] = useState<Cheer[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [today, setToday] = useState<number | null>(null);
  const [filter, setFilter] = useState<Filter>('new');
  const [saved, setSaved] = useState(savedHearts);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [reload, setReload] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [modal, setModal] = useState<'write' | 'preview' | null>(null);
  const [lastPost, setLastPost] = useState<Cheer | null>(null);
  const wall = useRef<HTMLElement>(null);
  const savedIds = filter === 'saved' ? saved : undefined;

  useEffect(() => {
    let active = true;
    todayCount().then(count => { if (active) setToday(count); }).catch(() => { if (active) setToday(null); });
    return () => { active = false; };
  }, [reload, lastPost]);

  useEffect(() => {
    let active = true;
    setStatus('loading');
    readCheers(page, savedIds).then(({ rows, count }) => {
      if (!active) return;
      if (!savedIds) setTotal(count);
      const pages = Math.max(1, Math.ceil(count / pageSize));
      setPageCount(pages);
      if (page > pages) { setPage(pages); return; }
      setRows(filter === 'shuffle' ? shuffle(rows) : rows);
      setStatus('ready');
    }).catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, [page, filter, savedIds, reload, lastPost]);

  const toggleHeart = (id: number) => {
    const next = saved.includes(id) ? saved.filter(item => item !== id) : [...saved, id];
    setSaved(next);
    try { localStorage.setItem(saveKey, JSON.stringify(next)); } catch { /* Keep session favorites. */ }
  };

  const scrollToWall = () => {
    wall.current?.focus({ preventScroll: true });
    wall.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  };

  const selectFilter = (id: Filter) => {
    if (id === 'shuffle') {
      const pages = Math.ceil((total || 1) / pageSize);
      const randomPage = Math.floor(Math.random() * pages) + 1;
      if (id === filter && randomPage === page) setRows(shuffle(rows));
      setPage(randomPage);
    } else {
      setPage(1);
    }
    setFilter(id);
  };

  return (
    <>
      <link rel="preload" as="image" href={import.meta.env.BASE_URL + 'cheer/night.webp'} fetchPriority="low" />
      <section className="cheer-hero" aria-labelledby="cheer-title">
        <div className="cheer-sky" aria-hidden="true">
          <img src={import.meta.env.BASE_URL + 'cheer/sky.webp'} fetchPriority="high" alt="" />
          <i className="cheer-meteor" /><i className="cheer-meteor" />
          {[...Array(29)].map((_, i) => (
            <i key={i} className="cheer-star" style={{
              left: (i * 37.5 % 98) + '%', top: (i * 23.63 % 93) + '%', animationDelay: -i * .57 + 's',
            }} />
          ))}
        </div>
        <div className="cheer-width">
          <div className="cheer-intro">
            <div className="cheer-kicker" lang="en">CHEER WALL</div>
            <h1 id="cheer-title"><img src={import.meta.env.BASE_URL + 'cheer/title.webp'} width="1050" height="350" alt="會考加油牆" /></h1>
            <p>把祝福摺成紙飛機，送給每一位努力的考生。</p>
            <div className="cheer-actions">
              <button className="cheer-primary" onClick={() => setModal('write')}><Send size={19} />寫下祝福</button>
              <button className="cheer-secondary" onClick={() => setModal('preview')}><CirclePlay size={20} />預覽動畫</button>
            </div>
            <div className="cheer-stats">
              <span><Heart size={17} />累積 <b>{total?.toLocaleString() ?? '—'}</b> 則祝福</span>
              <span><Sparkles size={17} />今日新增 <b>{today?.toLocaleString() ?? '—'}</b> 則</span>
            </div>
          </div>
        </div>
      </section>

      <section className="cheer-wall cheer-width" ref={wall} tabIndex={-1} aria-labelledby="cheer-wall-title">
        <div className="cheer-toolbar">
          <h2 id="cheer-wall-title"><span aria-hidden="true" className="cheer-glint" />大家的祝福</h2>
          {isLocalWall && <small title="包含範例，留言只會儲存在這台裝置">本機預覽</small>}
          <div className="cheer-filters" role="group" aria-label="瀏覽祝福">
            {filters.map(({ name, id, Icon }) => (
              <button key={id} type="button" aria-pressed={filter === id} onClick={() => selectFilter(id)}>
                <Icon size={16} />{name}
              </button>
            ))}
          </div>
        </div>
        <div aria-busy={status === 'loading'}>
          {status === 'error' ? (
            <div className="cheer-empty" role="alert">暫時載入不了祝福。
              <button className="cheer-secondary" onClick={() => setReload(n => n + 1)}><RefreshCw size={17} />重新載入</button>
            </div>
          ) : status === 'loading' && !rows.length ? (
            <div className="cheer-grid" aria-label="載入中">{[1, 2, 3].map(n => <div className="cheer-note cheer-placeholder" key={n} />)}</div>
          ) : rows.length ? (
            <div className="cheer-grid">
              {rows.map(post => <CheerNote key={post.id} post={post} saved={saved.includes(post.id)}
                fresh={post.id === lastPost?.id} toggle={() => toggleHeart(post.id)} />)}
            </div>
          ) : (
            <div className="cheer-empty">
              <MailOpen size={36} />
              {filter === 'saved' ? '點一下祝福卡上的愛心，就能在這裡重讀。' : '還沒有祝福，來當第一個寫下祝福的人吧！'}
              <button className="cheer-secondary" onClick={() => filter === 'saved' ? selectFilter('new') : setModal('write')}>
                {filter === 'saved' ? '看看最新祝福' : '寫下祝福'}
              </button>
            </div>
          )}
        </div>
        {status === 'ready' && pageCount > 1 && <nav aria-label="祝福分頁" className="cheer-paging">
          <button disabled={page === 1} onClick={() => { setPage(page - 1); scrollToWall(); }}><ChevronLeft size={17} />上一頁</button>
          <span>{page} / {pageCount}</span>
          <button disabled={page === pageCount} onClick={() => { setPage(page + 1); scrollToWall(); }}>下一頁<ChevronRight size={17} /></button>
        </nav>}
        <a className="cheer-line" href="https://line.me/R/ti/p/@166zozmd" target="_blank" rel="noopener noreferrer">加入官方 LINE 帳號，不漏接重要日程 →</a>
      </section>

      <WishRitualModal mode={modal} onClose={() => setModal(null)} onSent={post => {
        setPage(1);
        setFilter('new');
        setLastPost(post);
        setRows(current => [post, ...current.filter(row => row.id !== post.id)].slice(0, pageSize));
        setModal(null);
        requestAnimationFrame(scrollToWall);
      }} />
    </>
  );
};
