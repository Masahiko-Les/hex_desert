"use client";

import { useEffect, useState } from "react";
import { STAGE_CONFIG } from "@/lib/world";
import { useGarden, type ActionInput } from "@/lib/use-garden";
import { Botanical, OpeningLandscape } from "./botanical";
import { HexMap } from "./hex-map";
import { TileDialog } from "./tile-dialog";
import { GardenSettings } from "./settings";

type Tab = "land" | "seeds" | "words" | "settings";
const INTRO_KEY = "sabaku-opening-seen-v1";

function NavIcon({ name }: { name: Tab }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === "land" && <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9Z" /><path d="m4 7.5 8 4.5 8-4.5M12 12v9" /></>}
    {name === "seeds" && <><path d="M12 21V10M12 14C5 15 3 10 4 6c6-1 9 3 8 8ZM12 10C11 4 16 2 21 3c0 5-3 8-9 7Z" /></>}
    {name === "words" && <><path d="M20 14a3 3 0 0 1-3 3H9l-5 4V6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3Z" /><path d="M8 8h8M8 12h5" /></>}
    {name === "settings" && <><circle cx="12" cy="12" r="3" /><path d="m9 3-1 3-3 1-2 4 2 2v4l4 2 3-1 3 1 4-2v-4l2-2-2-4-3-1-1-3Z" /></>}
  </svg>;
}

export function Garden() {
  const garden = useGarden();
  const demo = garden.mode === "demo";
  const [tab, setTab] = useState<Tab>("land");
  const [opening, setOpening] = useState(true);
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<{ worldId: string; tileId: string } | null>(null);
  const [notice, setNotice] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const world = garden.worlds.find(world => world.worldId === garden.worldId);
  const tile = garden.ready && selected?.worldId === garden.worldId ? garden.tiles.find(tile => tile.id === selected.tileId) : undefined;
  useEffect(() => {
    let seen = false;
    try { seen = localStorage.getItem(INTRO_KEY) === "true"; } catch { /* Storage is optional for the story. */ }
    const frame = requestAnimationFrame(() => { setOpening(!seen); setReady(true); });
    return () => cancelAnimationFrame(frame);
  }, []);
  function enterGarden() {
    try { localStorage.setItem(INTRO_KEY, "true"); } catch { setNotice("ブラウザに保存できません。設定を確認してください。"); }
    setOpening(false);
    requestAnimationFrame(() => document.getElementById("garden-title")?.focus());
  }
  function openTile(tileId: string, worldId = garden.worldId) {
    if (worldId !== garden.worldId) garden.changeWorld(worldId);
    setSelected({ tileId, worldId });
  }
  async function manage(input: Omit<ActionInput, "tileId">): Promise<string | undefined> {
    if (!selected) return "土地が見つかりません。";
    try { await garden.act({ ...input, tileId: selected.tileId }); }
    catch (error) { return error instanceof Error ? error.message : "操作できませんでした。"; }
  }
  async function performAction(type: "seed" | "message" | "thanks", text: string, messageId?: string) {
    const error = await manage({ type, text, ...(messageId ? { messageId } : {}) });
    if (error) return error;
    setAnnouncement(type === "seed" ? "種がまかれました。" : type === "thanks" ? "この土地に花が咲きました。" : "優しい言葉が届きました。");
  }
  if (!ready) return <main className="loading-screen"><span className="brand-title">砂漠</span><span className="loading-line" /></main>;
  if (opening) return <main className="opening-screen">
    <span className="eyebrow opening-english">THE GARDEN OF KINDNESS</span>
    <h1 className="brand-title">砂漠</h1><p className="brand-subtitle">優しさで砂漠を耕す</p>
    <OpeningLandscape />
    <div className="opening-story">
      <p>ここには、広大な砂漠があります。</p>
      <p>あなたの思いを、種としてまいてください。<br />誰かの思いに、優しい言葉を届けてください。</p>
      <p>その言葉が誰かの心に届いたとき、<br />この土地に、小さな花が咲きます。</p>
      <p>一人では緑にできない大地も、<br />みんなの優しさがあれば、<br />いつか美しい花畑になるかもしれません。</p>
    </div>
    <button className="primary-button opening-enter" onClick={enterGarden}>砂漠へ向かう<span aria-hidden="true">→</span></button>
    <p className="opening-demo">{demo ? "LOCAL DEMO · このブラウザで育つ庭" : "THE GARDEN OF KINDNESS"}</p>
  </main>;

  const ownTiles = garden.tiles.filter(tile => tile.authorUid === garden.uid);
  const received = ownTiles.flatMap(tile => tile.messages.map(message => ({ tile, message })));
  return <div className="app-shell">
    <header className="site-header"><p className="eyebrow">THE GARDEN OF KINDNESS</p><h1 id="garden-title" className="brand-title" tabIndex={-1}>砂漠</h1><p className="brand-subtitle">優しさで砂漠を耕す</p></header>
    <main className="main-content">
      <div className="demo-banner"><span className="demo-dot" />{demo ? <>ローカルデモ<span className="demo-divider">·</span>架空の思いが育つ大地</> : "みんなで育てる、優しさの庭"}</div>
      {(notice || garden.error || garden.offline) && <div className="connection-note" role="status"><p>{garden.offline ? (demo ? "オフラインでも、このブラウザ内のデモを利用できます。" : "今はオフラインです。投稿は接続が戻ってから届けましょう。") : garden.error || notice}</p>{garden.error && !demo && <button className="text-button" onClick={garden.reconnect}>もう一度接続する</button>}</div>}
      {!garden.ready && !demo && tab !== "settings" && <div className="waiting-garden"><span className="loading-line" /><p>大地を読み込んでいます。</p></div>}
      {tab === "land" && garden.ready && <>
        <section className="world-stats" aria-label="世界全体の集計">
          <div><span className="stat-number">{garden.counts.seeds}<small>粒</small></span><span className="stat-label">まかれた種</span></div>
          <div><span className="stat-number">{garden.counts.words}<small>通</small></span><span className="stat-label">届けられた言葉</span></div>
          <div><span className="stat-number">{garden.counts.flowers}<small>か所</small></span><span className="stat-label">咲いた花</span></div>
        </section>
        {garden.worlds.length > 1 && <div className="world-picker"><label htmlFor="world-picker">訪れる大地</label><select id="world-picker" value={garden.worldId} onChange={event => garden.changeWorld(event.target.value)}>{garden.worlds.map(world => <option key={world.worldId} value={world.worldId}>{world.name}{world.status === "archived" ? "（種まき終了）" : ""}</option>)}</select></div>}
        <HexMap tiles={garden.tiles} onSelect={openTile} worldName={world?.name} />
        <div className="land-footer"><p>小さな言葉が、大地を変えていく。</p><span>土地をタップして、誰かの心に触れてみましょう。</span></div>
      </>}
      {tab === "seeds" && garden.ready && <section className="inner-page"><span className="eyebrow">YOUR LITTLE SEEDS</span><h2>自分の種</h2><p className="page-intro">あなたの思いも、この庭の一部です。</p>
        {demo && <p className="local-note">デモの旅人{garden.uid === "demo-a" ? "A" : "B"}として見ています。設定から切り替えられます。</p>}
        {!ownTiles.length ? <div className="empty-state"><svg viewBox="-24 -24 48 48" aria-hidden="true"><Botanical stage={1} /></svg><p>あなたの種は、まだありません。</p><span>大地の砂色の土地を選んで、<br />今の思いをまいてみましょう。</span><button className="text-button" onClick={() => setTab("land")}>大地へ向かう →</button></div> : <div className="tile-list">{ownTiles.map(tile => <button className="tile-list-item" key={tile.id} onClick={() => openTile(tile.id)}><span className="list-meta">土地 No.{tile.id.slice(-3)} · {tile.moderationStatus === "hidden" ? "確認中" : STAGE_CONFIG[tile.stage].name}</span><strong>{tile.question}</strong><span>{tile.answer || "この投稿は管理者が確認中です。土地を開くと削除できます。"}</span><span className="list-arrow" aria-hidden="true">↗</span></button>)}</div>}
      </section>}
      {tab === "words" && garden.ready && <section className="inner-page"><span className="eyebrow">WORDS THAT REACHED YOU</span><h2>届いた言葉</h2><p className="page-intro">あなたの思いに、そっと届いた優しさ。</p><p className="local-note">感謝や返信は、あなたのペースで。返信は任意です。</p>
        {garden.notifications.length > 0 && <section className="notification-list" aria-label="あなたへのお知らせ"><h3>大地からのお知らせ</h3>{garden.notifications.map(note => <button key={note.id} className={`notification-item ${note.isRead ? "" : "unread"}`} onClick={async () => { openTile(note.tileId, note.worldId); try { await garden.act({ type: "readNotification", tileId: note.tileId, worldId: note.worldId, notificationId: note.id }); } catch (error) { setNotice(error instanceof Error ? error.message : "通知を更新できませんでした。"); } }}><span>{note.type === "thanks" ? "あなたの言葉に、ありがとうが届きました。" : "あなたの種に、優しい言葉が届きました。"}</span><small>土地 No.{note.tileId.slice(-3)}{note.isRead ? " · 既読" : " · 新着"}</small></button>)}</section>}
        {!received.length && !garden.notifications.length ? <div className="empty-state"><svg viewBox="-24 -24 48 48" aria-hidden="true"><Botanical stage={2} /></svg><p>今は、静かな時間です。</p><span>言葉が届いたら、ここに並びます。</span>{demo && <button className="text-button" onClick={() => garden.setDemoUser("demo-b")}>旅人Bの届いた言葉を見る →</button>}</div> : <div className="tile-list">{received.map(({ tile, message }) => <button className="tile-list-item" key={message.id} onClick={() => openTile(tile.id)}><span className="list-meta">土地 No.{tile.id.slice(-3)} · {message.thankedAt ? "ありがとうを届けました" : "優しい言葉が届いています"}</span><span>{message.text}</span><span className="list-arrow" aria-hidden="true">↗</span></button>)}</div>}
      </section>}
      {tab === "settings" && <GardenSettings garden={garden} onReplay={() => { setOpening(true); setTab("land"); }} onTile={openTile} />}
    </main>
    <nav className="bottom-nav" aria-label="メインナビゲーション">{([["land", "大地"], ["seeds", "自分の種"], ["words", "届いた言葉"], ["settings", "設定"]] as const).map(([key, label]) => <button key={key} aria-current={tab === key ? "page" : undefined} aria-label={key === "words" && garden.unread ? `${label}・新しいお知らせがあります` : label} onClick={() => { setTab(key); window.scrollTo({ top: 0, behavior: "instant" }); }}><span className="nav-icon"><NavIcon name={key} />{key === "words" && garden.unread > 0 && <i className="notification-dot"><span className="sr-only">新しいお知らせがあります</span></i>}</span><span>{label}</span></button>)}</nav>
    <p className="sr-only" role="status" aria-live="polite">{announcement}</p>
    {tile && <TileDialog key={`${garden.worldId}-${tile.id}`} tile={tile} user={garden.uid} onUserChange={demo ? garden.setDemoUser : undefined} onClose={() => setSelected(null)} onAction={performAction} onManage={manage} archived={world?.status === "archived"} />}
  </div>;
}
