"use client";

import { useState } from "react";
import type { useGarden } from "@/lib/use-garden";
import { AdminPanel } from "./admin-panel";

export function GardenSettings({ garden, onReplay, onTile }: { garden: ReturnType<typeof useGarden>; onReplay: () => void; onTile: (id: string) => void }) {
  const [resetPending, setResetPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const sent = garden.tiles.flatMap(tile => tile.messages.filter(message => message.authorUid === garden.uid).map(message => ({ tile, message })));
  return <section className="inner-page settings-page"><span className="eyebrow">A MOMENT TO PAUSE</span><h2>設定</h2>
    <div className="settings-group"><h3>この大地について</h3><p>{garden.mode === "demo" ? "ローカルデモです。架空のサンプルを含む投稿は、このブラウザに保存されます。再読み込みしても続きを体験でき、他の人へは公開されません。" : "みんなで育てる、ひとつの庭です。投稿は匿名で公開され、優しい言葉のやり取りが大地に残ります。"}</p></div>
    {garden.mode === "demo" && <div className="settings-group"><h3>デモの立場を切り替える</h3><p>旅人Aと旅人Bで、種まき・応援・感謝を体験できます。サンプルの種をまいた人は旅人Bです。</p><div className="role-options"><button aria-pressed={garden.uid === "demo-a"} onClick={() => garden.setDemoUser("demo-a")}>旅人 A</button><button aria-pressed={garden.uid === "demo-b"} onClick={() => garden.setDemoUser("demo-b")}>旅人 B</button></div></div>}
    <div className="settings-group"><h3>はじまりの物語</h3><p>小さな一輪から始まる、この庭の物語。</p><button className="secondary-button" onClick={onReplay}>オープニングをもう一度見る <span aria-hidden="true">↗</span></button></div>
    <div className="settings-group"><h3>自分が届けた言葉</h3><p>土地を開くと、あなたの言葉やありがとうを削除できます。現在選んでいる大地の投稿を表示しています。</p>
      {!sent.length && !garden.hiddenOwnMessages.length && <p className="local-note">まだ届けた言葉はありません。</p>}
      {sent.map(({ tile, message }) => <button className="sent-post" key={message.id} onClick={() => onTile(tile.id)}><span>土地 No.{tile.id.slice(-3)}</span><p>{message.text}</p><span aria-hidden="true">↗</span></button>)}
      {garden.hiddenOwnMessages.map(record => <div className="hidden-post" key={record.messageId}><p>土地 No.{record.tileId.slice(-3)} · 確認中の自分の言葉</p>{deleteId === record.messageId ? <><p>この言葉と、付随するありがとうを削除します。元に戻せません。</p><button className="secondary-button" disabled={busy} onClick={async () => { setBusy(true); try { await garden.act({ type: "deleteMessage", tileId: record.tileId, messageId: record.messageId }); setNotice("言葉を削除しました。"); setDeleteId(null); } catch (error) { setNotice(error instanceof Error ? error.message : "削除できませんでした。"); } finally { setBusy(false); } }}>削除する</button><button className="text-button" onClick={() => setDeleteId(null)}>キャンセル</button></> : <button className="text-button" onClick={() => setDeleteId(record.messageId)}>この言葉を削除する</button>}</div>)}
    </div>
    <div className="settings-group"><h3>安心して言葉を届けるために</h3><p>個人情報、誹謗中傷、自分や誰かを傷つけることを勧める投稿は禁止しています。応援する人が、相手の生命に責任を負うものではありません。感謝や返信は任意です。</p><p>このアプリは緊急支援サービスではなく、常時監視していません。今すぐ危険があるときは、身近な信頼できる人や地域の緊急窓口に助けを求めてください。</p><a className="support-link" href="https://www.mhlw.go.jp/mamorouyokokoro/" target="_blank" rel="noopener noreferrer">つらいときの相談先を探す（厚生労働省） ↗</a><p>困った投稿は、投稿カードの「通報」から知らせてください。自動の入力チェックだけで安全を保証するものではありません。</p></div>
    <div className="settings-group"><h3>匿名のアカウントとデータ</h3><p>{garden.mode === "demo" ? "デモでは、このブラウザ内だけに投稿を保存します。" : "メールアドレスや本名を登録しない匿名アカウントです。"}ブラウザのデータ削除やプライベートブラウズの終了によって、アカウントや自分の投稿を管理する権利を失う可能性があります。投稿に個人情報を含めないでください。</p><p>種の削除では、その土地の応援と感謝も削除され、土地は砂漠に戻ります。言葉や感謝だけを削除したとき、すでに咲いた花は残ります。確認中の投稿は公開集計に含めません。</p></div>
    {garden.admin && <div className="settings-group"><AdminPanel garden={garden} /></div>}
    {garden.mode === "demo" && <div className="settings-group"><h3>デモを最初から</h3>{resetPending ? <div className="reset-confirm"><p>このブラウザでまいた種や言葉、通報を消して、サンプルの大地に戻します。</p><button className="secondary-button" onClick={() => { try { garden.resetDemo(); setResetPending(false); setNotice("デモを最初の大地に戻しました。"); } catch { setNotice("保存できませんでした。ブラウザの設定を確認してください。"); } }}>最初の大地に戻す</button><button className="text-button" onClick={() => setResetPending(false)}>キャンセル</button></div> : <button className="text-button" onClick={() => setResetPending(true)}>デモをリセットする</button>}</div>}
    {notice && <p className="success-note" role="status">{notice}</p>}
  </section>;
}
