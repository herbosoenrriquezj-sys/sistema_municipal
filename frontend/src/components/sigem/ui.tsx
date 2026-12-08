import React from 'react';
import { Estado, ESTADO_COLOR, ESTADO_LABEL, PuntoCurva } from '../../services/sigem';

interface RingProps {
  /** Porcentaje 0-100 (se limita a 100 para el trazo). null = sin programación. */
  pct: number | null;
  color: string;
  value: string;
  label: string;
  className?: string;
}

/** Anillo grueso: aro exterior gris, pista clara y arco de color proporcional. */
export const Ring: React.FC<RingProps> = ({ pct, color, value, label, className = '' }) => {
  const r = 40;
  const c = 2 * Math.PI * r;
  const frac = pct == null ? 0 : Math.max(0, Math.min(100, pct)) / 100;
  return (
    <div className={`relative aspect-square ${className}`}>
      <svg viewBox="0 0 120 120" className="w-full h-full" role="img" aria-label={`${value} ${label}`}>
        <circle cx="60" cy="60" r="54" fill="none" stroke="#9B9893" strokeWidth="8" />
        <circle cx="60" cy="60" r={r} fill="none" stroke="#D9D7D3" strokeWidth="13" />
        {frac > 0 && (
          <circle
            cx="60" cy="60" r={r} fill="none" stroke={color} strokeWidth="13"
            strokeDasharray={`${c * frac} ${c}`} transform="rotate(-90 60 60)"
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-tight px-[22%]">
        <span className="font-extrabold text-[#111] text-[clamp(0.95rem,2.6vw,1.45rem)] whitespace-nowrap">{value}</span>
        <span className="text-[#5E5C58] text-[clamp(0.55rem,1.3vw,0.72rem)]">{label}</span>
      </div>
    </div>
  );
};

export const EstadoTag: React.FC<{ estado: Estado }> = ({ estado }) => (
  <span className="inline-flex items-center gap-1 text-sm font-semibold" style={{ color: ESTADO_COLOR[estado] }}>
    <span className="inline-block w-2 h-2 rounded-full" style={{ background: ESTADO_COLOR[estado] }} />
    {ESTADO_LABEL[estado]}
  </span>
);

export const Punto: React.FC<{ estado: Estado }> = ({ estado }) => (
  <span className="inline-block w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: ESTADO_COLOR[estado] }} title={ESTADO_LABEL[estado]} />
);

/** Curva S acumulada: gris = programado (toda la gestión), negro = ejecutado hasta el corte. */
export const CurvaS: React.FC<{ data: PuntoCurva[] }> = ({ data }) => {
  const W = 300, H = 90, L = 24, R = 8, T = 6, B = 16;
  const x = (i: number) => L + (i / (data.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - Math.min(100, v) / 100) * (H - T - B);
  const prog = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.programado).toFixed(1)}`).join(' ');
  const visibles = data.filter((d) => d.ejecutado != null);
  const ejec = visibles.map((d, i) => `${i ? 'L' : 'M'}${x(data.indexOf(d)).toFixed(1)},${y(d.ejecutado as number).toFixed(1)}`).join(' ');
  const ultimo = visibles.length ? data.indexOf(visibles[visibles.length - 1]) : -1;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Curva S acumulada">
        <line x1={L} x2={W - R} y1={y(100)} y2={y(100)} stroke="#CFCCC6" strokeDasharray="2 3" />
        <line x1={L} x2={W - R} y1={y(0)} y2={y(0)} stroke="#CFCCC6" />
        <text x={0} y={y(100) + 3} fontSize="7" fill="#7A7873">100%</text>
        <text x={0} y={y(0) + 3} fontSize="7" fill="#7A7873">0%</text>
        <path d={prog} fill="none" stroke="#9B9893" strokeWidth="1.6" />
        {ejec && <path d={ejec} fill="none" stroke="#111" strokeWidth="1.8" />}
        {ultimo >= 0 && (
          <line x1={x(ultimo)} x2={x(ultimo)} y1={y(100)} y2={y(0)} stroke="#111" strokeDasharray="1.5 2.5" strokeWidth="0.8" />
        )}
        {data.map((d, i) => (i % 3 === 0 || i === data.length - 1) && (
          <text key={d.periodo} x={x(i)} y={H - 3} fontSize="7" fill="#7A7873" textAnchor="middle">{d.label}</text>
        ))}
      </svg>
      <p className="text-[0.7rem] text-[#6B6964] mt-0.5">Curva S acumulada: gris programado, negro ejecutado hasta el corte.</p>
    </div>
  );
};
