import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Feather, Send, Sparkles, X } from 'lucide-react';
import { Cheer, createRequestId, isLocalWall, sendCheer } from '../lib/cheers';
import { WishFlight, foldDuration, burstTime } from './WishFlight';
import './wish-ritual.css';

interface Props {
  mode: 'write' | 'preview' | null;
  onClose: () => void;
  onSent: (post: Cheer) => void;
}
type Phase = 'compose' | 'fold' | 'pending' | 'fly' | 'done';
const previewMessage = '願你帶著滿滿的自信走進考場，笑著走出來。會考加油！';

export function WishRitualModal({ mode, onClose, onSent }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const [phase, setPhase] = useState<Phase>('compose');
  const [reduced, setReduced] = useState(false);
  const request = useRef<{ message: string; id: string } | null>(null);
  const receipt = useRef<Cheer | null>(null);
  const preview = mode === 'preview';
  const composing = phase === 'compose' && !preview;
  const text = preview ? previewMessage : message.trim();

  useEffect(() => {
    if (!mode) return;
    const element = dialog.current!;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(motion.matches);
    update();
    motion.addEventListener('change', update);
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    element.showModal();
    if (mode === 'preview') setPhase('fold');
    return () => {
      element.close();
      document.documentElement.style.overflow = previous;
      motion.removeEventListener('change', update);
    };
  }, [mode]);

  // Keep the draft (and its idempotency key) until the server returns a receipt.
  useEffect(() => {
    if (phase !== 'fold') return;
    const timer = window.setTimeout(() => {
      if (preview) { setPhase('fly'); return; }
      setPhase('pending');
      sendCheer(text, request.current!.id).then(post => {
        receipt.current = post;
        setPhase('fly');
      }).catch(() => {
        setError(isLocalWall ? '無法儲存，請確認瀏覽器允許本機儲存。' : '暫時無法送出，已保留你的留言。請檢查內容或稍後再試。');
        setPhase('compose');
      });
    }, reduced ? 0 : foldDuration);
    return () => window.clearTimeout(timer);
  }, [phase, preview, text, reduced]);

  const finish = () => {
    const sent = receipt.current;
    setPhase('compose');
    if (sent) {
      setAgreed(false);
      setMessage('');
      request.current = null;
      receipt.current = null;
      onSent(sent);
    } else onClose();
  };

  const finishRef = useRef(finish);
  useEffect(() => { finishRef.current = finish; });
  useEffect(() => {
    if (phase !== 'fly' && phase !== 'done') return;
    const timer = phase === 'fly'
      ? window.setTimeout(() => setPhase('done'), reduced ? 0 : burstTime + 200)
      : window.setTimeout(() => finishRef.current(), 3350);
    return () => window.clearTimeout(timer);
  }, [phase, reduced]);

  if (!mode) return null;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!text || !agreed || phase !== 'compose') return;
    if (request.current?.message !== text) {
      request.current = { message: text, id: createRequestId() };
    }
    setError('');
    setPhase('fold');
  };

  const dismiss = () => {
    if (phase === 'pending') return;
    if (phase === 'fold' && !preview) setPhase('compose');
    else finish();
  };
  const title = preview ? '祝福飛越星空' : isLocalWall ? '祝福已上牆' : '祝福已送達';
  const subtitle = preview ? '動畫預覽・這份祝福不會公開。'
    : isLocalWall ? '本機預覽・只有這台裝置看得到。' : '願每個努力的你，都能走進理想的校園。';

  return createPortal(
    <dialog ref={dialog} className={'wish-dialog ' + (composing ? 'wish-writing' : 'wish-show')}
      aria-label={composing ? '寫下祝福' : preview ? '預覽動畫' : '送出祝福'}
      onCancel={e => { e.preventDefault(); dismiss(); }}
      onClick={e => { if (composing && e.currentTarget === e.target) dismiss(); }}>
      {composing ? (
        <form className="wish-form" onSubmit={submit}>
          <button type="button" className="wish-close" aria-label="關閉" onClick={dismiss}><X size={19} /></button>
          <div className="wish-form-head">
            <div className="cheer-kicker" lang="en">CHEER WALL</div>
            <h2>寫下祝福</h2>
          </div>
          <div className="wish-content">
            <div className="wish-paper">
              <label htmlFor="wish-text"><Feather size={18} />給正在努力的你</label>
              <span className="cheer-stamp" aria-hidden="true" />
              <textarea id="wish-text" maxLength={100} value={message} rows={4}
                placeholder="寫下你最想對會考生說的話⋯"
                onChange={e => { setMessage(e.target.value); setError(''); }} />
              <span className="wish-count">{message.length} / 100</span>
            </div>
            <p className="wish-privacy">{isLocalWall ? '本機預覽・這則祝福只會儲存在這台裝置。' : '祝福將匿名公開，請勿留下姓名、學校或聯絡方式。'}</p>
            <label className="wish-agree">
              <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} />
              我同意遵守留言規範，不發布不當內容。
            </label>
            {error && <p className="wish-error" role="alert">{error}</p>}
            <button className="cheer-primary" type="submit" disabled={!text || !agreed}><Send size={19} />送出祝福</button>
          </div>
        </form>
      ) : (
        <>
          {!reduced && <WishFlight message={text} flying={phase === 'fly' || phase === 'done'} />}
          {phase !== 'pending' && phase !== 'done' &&
            <button type="button" className="wish-skip" onClick={dismiss}>
              {phase === 'fold' && !preview ? '取消送出' : '略過動畫'}<X size={16} />
            </button>}
          <div role="status" className="wish-status">
            {phase === 'done' ? (
              <div className="wish-delivered">
                <h2><Sparkles size={22} />{title}<Sparkles size={22} /></h2>
                <p>{subtitle}</p>
                <button className="cheer-secondary" type="button" onClick={finish}>
                  {preview ? '回到加油牆' : '看看我的祝福'}<ArrowRight size={17} />
                </button>
              </div>
            ) : (
              <p className="wish-caption">{phase === 'pending' ? '正在送出祝福⋯' : phase === 'fly' ? '乘著星光，出發！' : '把你的心意，摺成紙飛機'}</p>
            )}
          </div>
        </>
      )}
    </dialog>, document.body
  );
}
