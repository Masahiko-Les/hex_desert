"use client";

import { useEffect, useState } from "react";
import type { GardenReport } from "@/lib/moderation";
import type { useGarden } from "@/lib/use-garden";

export function AdminPanel({ garden }: { garden: ReturnType<typeof useGarden> }) {
  const [reports, setReports] = useState<(GardenReport & { hidden?: boolean })[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { getReports } = garden;
  useEffect(() => {
    let active = true;
    void getReports().then(reports => { if (active) setReports(reports); }).catch(() => { if (active) setError("通報一覧を取得できませんでした。"); });
    return () => { active = false; };
  }, [getReports]);
  async function update(report: GardenReport & { hidden?: boolean }, resolve: boolean) {
    setBusy(true); setError("");
    try {
      await garden.act({ type: resolve ? "resolveReport" : "moderate", worldId: report.worldId, tileId: report.tileId, messageId: report.messageId || undefined, targetType: report.targetType, hidden: !report.hidden, ...(resolve ? { reportId: report.id } : {}) });
      setReports(await getReports());
    } catch (error) { setError(error instanceof Error ? error.message : "操作できませんでした。"); }
    finally { setBusy(false); }
  }
  return <section className="admin-panel"><h3>{garden.mode === "demo" ? "通報・管理の体験" : "管理者の確認待ち"}</h3>
    <p>通報された本文を確認し、非表示・再表示または対応済みを選べます。非表示中の投稿は集計から除外されます。</p>
    <button className="text-button" disabled={busy} onClick={async () => { try { setReports(await getReports()); } catch { setError("一覧を更新できませんでした。"); } }}>一覧を更新</button>
    {error && <p className="input-error" role="alert">{error}</p>}
    {!reports.length && <p className="local-note">確認待ちの通報はありません。</p>}
    {reports.map(report => <article className="post-card report-card" key={report.id}>
      <span className="card-label">{report.worldId} · 土地 No.{report.tileId.slice(-3)} · {report.hidden ? "非表示" : "表示中"}</span>
      <p>{report.content || "この投稿は削除されています。"}</p><span className="report-reason">{report.reason}</span>
      <div className="report-actions"><button className="secondary-button" disabled={busy} onClick={() => update(report, false)}>{report.hidden ? "再表示する" : "非表示にする"}</button><button className="text-button" disabled={busy} onClick={() => update(report, true)}>対応済みにする</button></div>
    </article>)}
  </section>;
}
