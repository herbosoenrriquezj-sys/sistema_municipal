import React from 'react';
import { AlertasResp, ESTADO_COLOR, fmtNum } from '../../services/sigem';

export const AlertasView: React.FC<{ data: AlertasResp; onProyecto: (id: string) => void }> = ({ data, onProyecto }) => (
  <div className="max-w-[69rem] mx-auto px-4 sm:px-6 py-5 sm:py-7">
    <h1 className="text-2xl sm:text-4xl font-extrabold text-[#111] leading-tight">
      {data.total} {data.total === 1 ? 'proyecto o actividad con alertas' : 'proyectos y actividades con alertas'}
    </h1>
    <p className="mt-1 text-sm sm:text-base text-[#6B6964]">
      {data.usuario} · corte al {data.corte_label} · rojo = crítico, amarillo = en riesgo. Umbrales: verde ≥ {data.umbrales.ruta} %,
      amarillo {data.umbrales.riesgo}–{(data.umbrales.ruta - 0.1).toFixed(1).replace('.', ',')} %, rojo &lt; {data.umbrales.riesgo} %.
    </p>

    <ul className="mt-5 space-y-3">
      {data.alertas.map((a) => (
        <li key={a.id} className="bg-white rounded-lg border border-[#E1DED8] border-l-4 p-4" style={{ borderLeftColor: ESTADO_COLOR[a.estado] }}>
          <h2 className="font-bold text-[#111] leading-snug">
            <button onClick={() => onProyecto(a.id)} className="text-left hover:underline">{a.nombre} ›</button>
          </h2>
          <p className="text-sm text-[#8A8882]">{a.codigo_sigep} · {a.responsable_cargo} · Bs {fmtNum(a.presupuesto_vigente)} vigente</p>
          <ul className="mt-2 space-y-1">
            {a.motivos.map((m, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-[#111]">
                <span className="mt-1.5 inline-block w-2 h-2 rounded-full flex-shrink-0" style={{ background: ESTADO_COLOR[m.nivel] }} />
                {m.texto}
              </li>
            ))}
          </ul>
        </li>
      ))}
      {data.alertas.length === 0 && (
        <li className="bg-white rounded-lg border border-[#E1DED8] p-6 text-[#6B6964]">Sin alertas al corte seleccionado.</li>
      )}
    </ul>
  </div>
);
