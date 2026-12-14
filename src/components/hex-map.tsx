"use client";

import { useState, type KeyboardEvent } from "react";
import { STAGE_CONFIG, type Tile } from "@/lib/world";
import { Botanical } from "./botanical";

export function HexMap({ tiles, onSelect, worldName = "第1の大地" }: { tiles: Tile[]; onSelect: (id: string) => void; worldName?: string }) {
  const [zoom, setZoom] = useState(1);
  const [focusIndex, setFocusIndex] = useState(44);

  function moveFocus(event: KeyboardEvent<SVGGElement>, index: number) {
    const steps: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 10, ArrowUp: -10, Home: -index, End: 99 - index };
    if (event.key in steps) {
      event.preventDefault();
      const next = Math.max(0, Math.min(99, index + steps[event.key]));
      setFocusIndex(next);
      document.getElementById(`map-${tiles[next].id}`)?.focus();
    }
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect(tiles[index].id); }
  }

  return <section className="map-section" aria-label={`${worldName}、100マスの共有マップ`}>
    <div className="map-caption"><span>{worldName}</span><span>100の土地、ひとつの庭。</span></div>
    <div className="map-frame">
      <div className="map-scroll" tabIndex={zoom > 1 ? 0 : undefined} aria-label={zoom > 1 ? "拡大中のマップ。スクロールして移動できます" : undefined}>
        <svg className="hex-map" viewBox="0 0 390 355" style={{ width: `${zoom * 100}%` }} role="group" aria-label="土地を選ぶ。矢印キーで移動、Enterキーで開く">
          <title>優しさで少しずつ緑になる、100マスの砂漠</title>
          {tiles.map((tile, index) => <g key={tile.id} id={`map-${tile.id}`} role="button" tabIndex={index === focusIndex ? 0 : -1}
            aria-label={`土地 No.${String(index + 1).padStart(3, "0")}・${STAGE_CONFIG[tile.stage].name}・${tile.question}`}
            onFocus={() => setFocusIndex(index)} onKeyDown={event => moveFocus(event, index)} onClick={() => onSelect(tile.id)} className="hex-tile">
            <polygon points={tile.points} fill={STAGE_CONFIG[tile.stage].color} stroke="#F1E5CD" strokeWidth="1.6" />
            <g transform={`translate(${tile.x} ${tile.y})`} pointerEvents="none"><Botanical key={tile.stage} stage={tile.stage} /></g>
          </g>)}
        </svg>
      </div>
      <div className="zoom-controls" aria-label="マップの拡大率">
        <button type="button" aria-label="マップを縮小" disabled={zoom === 1} onClick={() => setZoom(value => Math.max(1, value - .5))}>−</button>
        <button type="button" className="zoom-reset" aria-label="マップを全体表示" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}<span>%</span></button>
        <button type="button" aria-label="マップを拡大" disabled={zoom === 2.5} onClick={() => setZoom(value => Math.min(2.5, value + .5))}>＋</button>
      </div>
    </div>
    <div className="legend" aria-label="土地の状態の凡例">
      {STAGE_CONFIG.map(stage => <span key={stage.stage}><svg viewBox="-19 -19 38 38" aria-hidden="true"><path d="M0-18 15.59-9 15.59 9 0 18-15.59 9-15.59-9Z" fill={stage.color} /><g transform="scale(.75)"><Botanical stage={stage.stage} /></g></svg>{stage.name}</span>)}
    </div>
  </section>;
}
