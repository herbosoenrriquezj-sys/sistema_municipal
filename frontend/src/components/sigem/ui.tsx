import React, { useEffect, useRef, useState } from 'react';
import { Estado, ESTADO_COLOR, ESTADO_LABEL, PuntoCurva } from '../../services/sigem';

/** Número que sube suavemente hasta su valor (y entre cortes). */
export const CountUp: React.FC<{ value: number; format: (n: number) => string; ms?: number }> = ({ value, format, ms = 900 }) => {
  const [n, setN] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setN(value); from.current = value; return; }
    const start = performance.now(), a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / ms), e = 1 - Math.pow(1 - k, 3);
      const v = a + (value - a) * e;
      setN(v); from.current = v;
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return <>{format(n)}</>;
};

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
  const target = pct == null ? 0 : Math.max(0, Math.min(100, pct)) / 100;
  const [frac, setFrac] = useState(0);
  useEffect(() => { const id = requestAnimationFrame(() => setFrac(target)); return () => cancelAnimationFrame(id); }, [target]);
  return (
    <div className={`relative aspect-square ${className}`}>
      <svg viewBox="0 0 120 120" className="w-full h-full" role="img" aria-label={`${value} ${label}`}>
        <circle cx="60" cy="60" r="54" fill="none" stroke="#9B9893" strokeWidth="8" />
        <circle cx="60" cy="60" r={r} fill="none" stroke="#D9D7D3" strokeWidth="13" />
        {frac > 0 && (
          <circle
            cx="60" cy="60" r={r} fill="none" stroke={color} strokeWidth="13"
            strokeDasharray={`${c * frac} ${c}`} transform="rotate(-90 60 60)"
            style={{ transition: 'stroke-dasharray 1s cubic-bezier(.16,1,.3,1)' }}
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

/** Curva S acumulada: gris = programado (toda la gestión), negro = ejecutado hasta el corte. Con cuadro al pasar el mouse. */
export const CurvaS: React.FC<{ data: PuntoCurva[] }> = ({ data }) => {
  const W = 300, H = 90, L = 24, R = 8, T = 6, B = 16;
  const [hover, setHover] = useState<number | null>(null);
  const x = (i: number) => L + (i / (data.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - Math.min(100, v) / 100) * (H - T - B);
  const prog = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.programado).toFixed(1)}`).join(' ');
  const visibles = data.filter((d) => d.ejecutado != null);
  const ejec = visibles.map((d, i) => `${i ? 'L' : 'M'}${x(data.indexOf(d)).toFixed(1)},${y(d.ejecutado as number).toFixed(1)}`).join(' ');
  const ultimo = visibles.length ? data.indexOf(visibles[visibles.length - 1]) : -1;

  const mover = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const vx = ((e.clientX - r.left) / r.width) * W;
    setHover(Math.max(0, Math.min(data.length - 1, Math.round(((vx - L) / (W - L - R)) * (data.length - 1)))));
  };
  const h = hover != null ? data[hover] : null;
  const fmt = (v: number | null | undefined) => (v == null ? '—' : `${v.toFixed(1).replace('.', ',')} %`);

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto touch-none" role="img" aria-label="Curva S acumulada"
        onPointerMove={mover} onPointerDown={mover} onPointerLeave={() => setHover(null)}>
        <line x1={L} x2={W - R} y1={y(100)} y2={y(100)} stroke="#CFCCC6" strokeDasharray="2 3" />
        <line x1={L} x2={W - R} y1={y(0)} y2={y(0)} stroke="#CFCCC6" />
        <text x={0} y={y(100) + 3} fontSize="7" fill="#7A7873">100%</text>
        <text x={0} y={y(0) + 3} fontSize="7" fill="#7A7873">0%</text>
        <path d={prog} fill="none" stroke="#9B9893" strokeWidth="1.6" />
        {ejec && <path d={ejec} fill="none" stroke="#111" strokeWidth="1.8" className="curva-ejec" />}
        {ultimo >= 0 && (
          <line x1={x(ultimo)} x2={x(ultimo)} y1={y(100)} y2={y(0)} stroke="#111" strokeDasharray="1.5 2.5" strokeWidth="0.8" />
        )}
        {data.map((d, i) => (i % 3 === 0 || i === data.length - 1) && (
          <text key={d.periodo} x={x(i)} y={H - 3} fontSize="7" fill="#7A7873" textAnchor="middle">{d.label}</text>
        ))}
        {h && hover != null && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={y(100)} y2={y(0)} stroke="#B3261E" strokeWidth="0.8" />
            <circle cx={x(hover)} cy={y(h.programado)} r="2.4" fill="#9B9893" stroke="#fff" strokeWidth="0.8" />
            {h.ejecutado != null && <circle cx={x(hover)} cy={y(h.ejecutado)} r="2.6" fill="#111" stroke="#fff" strokeWidth="0.8" />}
          </g>
        )}
      </svg>
      {h && hover != null && (
        <div className="absolute z-10 -top-1 pointer-events-none rounded-md bg-[#111] text-white text-xs px-2.5 py-1.5 shadow-lg whitespace-nowrap"
          style={{ left: `${(x(hover) / W) * 100}%`, transform: `translateX(${hover > data.length / 2 ? '-105%' : '5%'})` }}>
          <div className="font-bold">{h.label}</div>
          <div><span className="inline-block w-2 h-2 bg-[#9B9893] mr-1" />Programado {fmt(h.programado)}</div>
          <div><span className="inline-block w-2 h-2 bg-white mr-1" />Ejecutado {fmt(h.ejecutado)}</div>
        </div>
      )}
      <p className="text-[0.7rem] text-[#6B6964] mt-0.5">Curva S acumulada: gris programado, negro ejecutado hasta el corte.</p>
    </div>
  );
};
