"use client";

const EC_WIN = 270;

function ScoreBar({
  dCount,
  rCount,
  total,
  winAt,
  label,
}: {
  dCount: number;
  rCount: number;
  total: number;
  winAt: number;
  label: string;
}) {
  const safeTot = total || 1;
  const dPct = (dCount / safeTot) * 100;
  const winPct = (winAt / safeTot) * 100;
  const dWins = dCount >= winAt;
  const rWins = rCount >= winAt;

  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-2 justify-end" style={{ width: 120 }}>
        {dWins && (
          <span className="text-blue-700 text-[10px] font-bold bg-blue-100 border border-blue-300 px-1.5 py-0.5 rounded">
            WINS
          </span>
        )}
        <span className="text-2xl font-black tabular-nums" style={{ color: "#1a4db5" }}>{dCount}</span>
        <span className="text-xs font-semibold text-blue-700 uppercase tracking-wider">Dem</span>
      </div>

      <div className="flex-1 min-w-0">
        <div className="text-gray-400 text-[9px] text-center mb-0.5 uppercase tracking-widest">{label}</div>
        <div className="relative" style={{ height: 22 }}>
          <div className="absolute inset-0 rounded-full overflow-hidden flex shadow-inner">
            <div style={{ width: `${dPct}%`, background: "linear-gradient(90deg,#002868,#1a4db5)" }} />
            <div style={{ flex: 1, background: "linear-gradient(90deg,#c8102e,#8b0000)" }} />
          </div>
          <div className="absolute top-0 bottom-0 w-0.5 bg-white/90" style={{ left: `${winPct}%` }} />
          <span
            className="absolute text-white text-[10px] font-black"
            style={{ left: `${winPct}%`, top: "50%", transform: "translate(-50%,-50%)", textShadow: "0 0 4px rgba(0,0,0,0.9)" }}
          >
            {winAt}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2" style={{ width: 120 }}>
        <span className="text-xs font-semibold text-red-700 uppercase tracking-wider">Rep</span>
        <span className="text-2xl font-black tabular-nums" style={{ color: "#c8102e" }}>{rCount}</span>
        {rWins && (
          <span className="text-red-700 text-[10px] font-bold bg-red-100 border border-red-300 px-1.5 py-0.5 rounded">
            WINS
          </span>
        )}
      </div>
    </div>
  );
}

type Props = {
  dEV: number;
  rEV: number;
  totalEV: number;
  dSen: number;
  rSen: number;
  totalSen: number;
};

export default function EVScoreboard({ dEV, rEV, totalEV, dSen, rSen, totalSen }: Props) {
  // Dynamic threshold: simple majority of total senate seats
  const senWin = Math.floor(totalSen / 2) + 1;

  return (
    <div
      className="flex-shrink-0 border-b px-6 py-3 space-y-2"
      style={{ background: "#fff", borderColor: "#d1d5db" }}
    >
      <ScoreBar
        dCount={dEV}
        rCount={rEV}
        total={totalEV}
        winAt={EC_WIN}
        label={`Electoral College · 270 to win · ${totalEV} total${totalEV !== 538 ? ` (${totalEV > 538 ? "+" : ""}${totalEV - 538} from splits/merges)` : ""}`}
      />
      <ScoreBar
        dCount={dSen}
        rCount={rSen}
        total={totalSen}
        winAt={senWin}
        label={`Senate · ${senWin} to control · ${totalSen} total seats`}
      />
    </div>
  );
}
