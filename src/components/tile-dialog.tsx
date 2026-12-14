"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { STAGE_CONFIG, type Tile } from "@/lib/world";
import { REPORT_REASONS, type TargetType } from "@/lib/moderation";
import type { ActionInput } from "@/lib/use-garden";
import { Botanical } from "./botanical";

export function TileDialog({ tile, user, onUserChange, onClose, onAction, onManage, archived = false }: {
  tile: Tile; user: string; onUserChange?: (user: string) => void; onClose: () => void; archived?: boolean;
  onAction: (type: "seed" | "message" | "thanks", text: string, messageId?: string) => Promise<string | undefined>;
  onManage: (input: Omit<ActionInput, "tileId">) => Promise<string | undefined>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [thanksId, setThanksId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [management, setManagement] = useState<{ type: "report" | "deleteSeed" | "deleteMessage" | "deleteThanks"; targetType: TargetType; messageId?: string } | null>(null);
  const [reason, setReason] = useState<string>(REPORT_REASONS[0]);
  const owner = tile.authorUid === user;
  const hidden = tile.moderationStatus === "hidden";
  const maxLength = thanksId ? 300 : 500;
  const action = thanksId ? "ありがとうを返す" : tile.stage === 0 ? "種をまく" : "優しい言葉を届ける";

  useEffect(() => {
    const element = dialog.current;
    const previousFocus = document.activeElement as HTMLElement | null;
    element?.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { element?.close(); document.body.style.overflow = overflow; previousFocus?.focus(); };
  }, []);

  function changeRole(next: string) {
    onUserChange?.(next); setText(""); setThanksId(null); setError(""); setNotice(""); setManagement(null);
  }
  function containFocus(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== "Tab") return;
    const controls = [...event.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled), textarea:not(:disabled), [tabindex='0']")]
      .filter(element => element.getClientRects().length > 0);
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault(); last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); first?.focus();
    }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    const result = await onAction(thanksId ? "thanks" : tile.stage === 0 ? "seed" : "message", text, thanksId ?? undefined);
    setBusy(false);
    if (result) { setError(result); return; }
    setNotice(thanksId ? "ありがとうが届きました。この土地に花が咲きました。" : tile.stage === 0 ? "あなたの思いが、この土地に根づきました。" : "優しい言葉が届き、小さなつぼみが育ちました。");
    if (tile.stage === 3 && !thanksId) setNotice("花畑に、またひとつ優しい言葉が届きました。");
    setText(""); setThanksId(null); setError("");
  }
  async function submitManagement() {
    if (!management || busy) return;
    setBusy(true);
    const result = await onManage({ ...management, ...(management.type === "report" ? { reason } : {}) });
    setBusy(false);
    if (result) { setError(result); return; }
    setNotice(management.type === "report" ? "通報を受け付けました。管理者が確認します。" : "投稿を削除しました。");
    setManagement(null); setError(""); setThanksId(null); setText("");
  }

  return <dialog ref={dialog} className="tile-dialog" aria-labelledby="tile-question" onCancel={onClose} onKeyDown={containFocus}
    onClick={event => { if (event.target === event.currentTarget) { const bounds = event.currentTarget.getBoundingClientRect(); if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose(); } }}>
    <div className="dialog-topline"><span>土地 No.{tile.id.slice(-3)}</span><span className="stage-label"><i style={{ background: STAGE_CONFIG[tile.stage].color }} />{hidden ? "確認中" : STAGE_CONFIG[tile.stage].name}</span><button className="close-button" aria-label="モーダルを閉じる" onClick={onClose} autoFocus>×</button></div>
    <svg className="dialog-plant" viewBox="-24 -24 48 48" aria-hidden="true"><Botanical key={tile.stage} stage={tile.stage} /></svg>
    <h2 id="tile-question">{tile.question}</h2>
    {hidden ? <p className="dialog-intro">この土地は、管理者が確認中です。<br />確認が終わるまで、投稿は表示されません。</p> : tile.stage === 0 ? <p className="dialog-intro">{archived ? "この大地の種まきは終了しました。" : <>まだ何もない、この土地に。<br />あなたの思いを、ひとつまいてみませんか。</>}</p> : <>
      <article className="post-card"><span className="card-label">まかれた種 <span>{owner ? "あなた" : "匿名"}</span></span><p>{tile.answer}</p><div className="card-tools"><button onClick={() => { setManagement({ type: owner ? "deleteSeed" : "report", targetType: "seed" }); setError(""); }}>{owner ? "種を削除" : "種を通報"}</button></div></article>
      {tile.messages.length > 0 && <div className="messages"><h3>届いた優しい言葉 <span>{tile.messages.length}</span></h3>
        {tile.messages.map(message => <article className="post-card message-card" key={message.id}>
          <span className="card-label">ひとしずくの言葉 <span>{message.authorUid === user ? "あなた" : "匿名"}</span></span><p>{message.text}</p>
          <div className="card-tools"><button onClick={() => { setManagement({ type: message.authorUid === user ? "deleteMessage" : "report", targetType: "message", messageId: message.id }); setError(""); }}>{message.authorUid === user ? "言葉を削除" : "言葉を通報"}</button></div>
          {message.thanksText && <div className="thanks-card"><span className="card-label">種をまいた人から、ありがとう</span><p>{message.thanksText}</p><div className="card-tools"><button onClick={() => { setManagement({ type: owner ? "deleteThanks" : "report", targetType: "thanks", messageId: message.id }); setError(""); }}>{owner ? "ありがとうを削除" : "ありがとうを通報"}</button></div></div>}
          {owner && !message.thankedAt && <button className="text-button thanks-button" onClick={() => { setThanksId(message.id); setText(""); setError(""); requestAnimationFrame(() => document.getElementById("kindness-input")?.focus()); }}>ありがとうを返す <span aria-hidden="true">↗</span></button>}
        </article>)}
      </div>}
    </>}
    {hidden && owner && <button className="text-button" onClick={() => setManagement({ type: "deleteSeed", targetType: "seed" })}>自分の種を削除する</button>}
    {tile.stage === 3 && <p className="bloom-note"><svg viewBox="-20 -20 40 40" aria-hidden="true"><Botanical stage={3} /></svg>この土地に花が咲きました。</p>}
    {notice && <p className="success-note" role="status">{notice}</p>}
    {management && <section className="management-panel" aria-label={management.type === "report" ? "投稿の通報" : "投稿の削除"}><h3>{management.type === "report" ? "この投稿を通報する" : "この投稿を削除しますか？"}</h3>
      {management.type === "report" ? <><label htmlFor="report-reason">通報理由</label><select id="report-reason" value={reason} onChange={event => setReason(event.target.value)}>{REPORT_REASONS.map(reason => <option key={reason}>{reason}</option>)}</select><p>緊急の対応をお約束するものではありません。差し迫った危険があるときは、近くの人や地域の緊急窓口へ助けを求めてください。</p></> : <p>{management.type === "deleteSeed" ? "種と、この土地に届いた言葉・ありがとうが削除され、砂漠に戻ります。" : "この投稿の本文を削除します。開花済みの土地の花は残ります。"}削除後は元に戻せません。</p>}
      {error && <p className="input-error" role="alert">{error}</p>}
      <button className="secondary-button" disabled={busy} onClick={submitManagement}>{busy ? "送信しています…" : management.type === "report" ? "通報を送信する" : "削除する"}</button><button className="text-button" disabled={busy} onClick={() => { setManagement(null); setError(""); }}>キャンセル</button>
    </section>}
    {!hidden && !(archived && tile.stage === 0) && !management && (tile.stage === 0 || !owner || thanksId) && <form onSubmit={submit} className="post-form" aria-busy={busy}>
      <label htmlFor="kindness-input">{thanksId ? "届いた言葉に、あなたの気持ちを" : tile.stage === 0 ? "あなたの思い" : "この思いに、優しい言葉を"}</label>
      <textarea id="kindness-input" value={text} onChange={event => { setText(event.target.value); setError(""); }} maxLength={maxLength} rows={4} disabled={busy}
        placeholder={thanksId ? "ありがとうの気持ちを、あなたの言葉で。" : tile.stage === 0 ? "うまく言葉にできなくても、大丈夫。" : "そっと寄り添う言葉を、届けてみましょう。"}
        aria-describedby="input-hint input-error" aria-invalid={!!error} />
      <div className="input-meta"><span id="input-hint">{thanksId ? "返信は、あなたのペースで。" : "名前は表示されません。"}</span><span>{text.length} / {maxLength}</span></div>
      <p id="input-error" className="input-error" role="alert">{error}</p>
      <button className="primary-button w-full" type="submit" disabled={!text.trim() || busy}>{busy ? "届けています…" : action}<span aria-hidden="true">{thanksId ? "✧" : "→"}</span></button>
      {thanksId && <button type="button" className="text-button cancel-thanks" onClick={() => { setThanksId(null); setText(""); }}>今は返さない</button>}
    </form>}
    {owner && tile.stage > 0 && !thanksId && <p className="gentle-note">{tile.messages.some(message => !message.thankedAt) ? "ありがとうは、伝えたいときに。返信は任意です。" : "あなたがまいた種です。言葉が届くのを、ゆっくり待ちましょう。"}</p>}
    {onUserChange && <div className="demo-role"><span className="eyebrow">LOCAL DEMO</span><p>立場を切り替えて、やり取りを体験できます。</p>
      <div className="role-options" aria-label="デモの立場">
        {tile.authorUid ? <><button aria-pressed={!owner} onClick={() => changeRole(tile.authorUid === "demo-a" ? "demo-b" : "demo-a")}>応援する人</button><button aria-pressed={owner} onClick={() => changeRole(tile.authorUid!)}>種をまいた人</button></> : <><button aria-pressed={user === "demo-a"} onClick={() => changeRole("demo-a")}>旅人 A</button><button aria-pressed={user === "demo-b"} onClick={() => changeRole("demo-b")}>旅人 B</button></>}
      </div>
    </div>}
    <p className="dialog-footnote">個人情報や、誰かを傷つける言葉は書かないでください。</p>
    <button className="text-button dialog-close-bottom" onClick={onClose}>閉じる</button>
  </dialog>;
}
