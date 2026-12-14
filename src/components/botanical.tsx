import type { Stage } from "@/lib/world";

export function Flower({ x = 0, y = 0, color = "#E7B1AF", radius = 3 }: {
  x?: number; y?: number; color?: string; radius?: number;
}) {
  return <g transform={`translate(${x} ${y})`}>
    <path d="M0 1 Q-1 5 -1 8" stroke="#557A49" strokeWidth="1" fill="none" />
    {[0, 72, 144, 216, 288].map((angle, index) => <g key={angle} transform={`rotate(${angle})`}><ellipse className="flower-petal" style={{ animationDelay: `${index * .07}s` }} cy={-radius} rx={radius * .75} ry={radius * 1.1} fill={color} /></g>)}
    <circle r={radius * .65} fill="#DFB55F" />
  </g>;
}

export function Botanical({ stage }: { stage: Stage }) {
  if (stage === 0) return <path d="M-10 6Q-1 1 8 5M-5 -7Q0 -9 4 -7" stroke="#C6AC80" strokeWidth=".7" opacity=".5" fill="none" />;
  if (stage === 1) return <g className="plant-emerge">
    <path d="M0 10V-7" stroke="#567C45" strokeWidth="1.6" />
    <path d="M0 2Q-12 1 -10 -8Q0 -8 0 2M0 -2Q1 -12 11 -11Q10 -1 0 -2" fill="#638B50" />
  </g>;
  if (stage === 2) return <g className="plant-emerge">
    <path d="M0 11V-7M0 6L-7 1M0 2L8 -3" stroke="#507444" strokeWidth="1.5" fill="none" />
    <ellipse cy="-7" rx="4.5" ry="7" fill="#D9A8A5" />
    <path d="M-4 -7Q0 -1 4 -7" fill="#AD8C7A" />
  </g>;
  return <g className="flowers-open">
    <Flower x={-7} y={-5} color="#F5DFD5" radius={2.8} />
    <Flower x={7} y={-7} color="#E7B1AF" radius={3} />
    <Flower x={1} y={6} color="#FFF4CB" radius={2.7} />
  </g>;
}

export function OpeningLandscape() {
  return <svg className="opening-landscape" viewBox="0 0 640 150" role="img" aria-label="広大な砂漠に咲く、小さな一輪の花">
    <defs><linearGradient id="sand" x2="0" y2="1"><stop stopColor="#E8D9BA" stopOpacity=".3" /><stop offset="1" stopColor="#DFC89E" stopOpacity=".65" /></linearGradient></defs>
    <path d="M0 66 Q130 30 290 73 T640 52 V150 H0Z" fill="#EAE0C9" />
    <path d="M0 89 Q160 59 330 90 T640 77 V150 H0Z" fill="url(#sand)" />
    <path d="M0 110 Q180 82 380 118 T640 107" stroke="#C6AC80" opacity=".3" fill="none" />
    <g transform="translate(335 88) scale(1.3)"><Flower radius={3} /><path d="M-1 7Q-8 3 -6 0Q0 0 -1 7" fill="#638B50" /></g>
    <path d="M310 105q24-4 42 0" stroke="#C6AC80" opacity=".4" fill="none" strokeWidth=".7" />
  </svg>;
}
