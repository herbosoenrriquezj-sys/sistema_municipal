import React from 'react';
import { Programacion, TareaPoa } from '../../services/sigem';

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const suma = (v: number[]) => v.reduce((a, b) => a + b, 0);

/** Posición de una barra dentro de los 12 meses, a partir de los meses con algo programado. */
const tramo = (v: number[]) => {
  const meses = v.map((x, i) => (x > 0 ? i : -1)).filter((i) => i >= 0);
  if (!meses.length) return null;
  const ini = meses[0], fin = meses[meses.length - 1];
  return { left: `${(ini / 12) * 100}%`, width: `${((fin - ini + 1) / 12) * 100}%` };
};

/** Diagrama de Gantt: barra = meses programados, relleno = avance, línea gris = programación aprobada. */
export const Cronograma: React.FC<{ tareas: TareaPoa[]; mes: number; base: Programacion['linea_base'] }> = ({ tareas, mes, base }) => {
  if (!tareas.length) return <p className="p-6 text-[#6B6964]">Este proyecto todavía no tiene programación física registrada.</p>;
  return (
    <div className="min-w-[760px] p-3 text-sm">
      <div className="flex items-end border-b border-[#E1DED8] pb-1 font-semibold">
        <div className="w-64 flex-shrink-0">Actividades y tareas</div>
        <div className="flex-1 grid grid-cols-12">
          {MESES.map((m, i) => <span key={m} className={`text-center ${i + 1 === mes ? 'underline underline-offset-4' : ''}`}>{m}</span>)}
        </div>
        <div className="w-16 text-right">Avance</div>
      </div>
      {tareas.map((t, n) => {
        const avance = Math.min(100, suma(t.ejecutado.slice(0, mes)));
        const atrasada = Math.min(100, suma(t.programado.slice(0, mes))) - avance >= 1;
        const color = atrasada ? '#D9261C' : '#138A3E';
        const plan = tramo(t.programado);
        const aprobado = base?.tareas[t.codigo] ? tramo(base.tareas[t.codigo]) : null;
        return (
          <React.Fragment key={t.codigo}>
            {t.grupo_codigo !== tareas[n - 1]?.grupo_codigo && <p className="pt-3 font-bold">{t.grupo_nombre}</p>}
            <div className="flex items-center border-b border-[#EEECE7] py-1.5">
              <div className="w-64 flex-shrink-0 pr-2 leading-tight">{t.nombre}</div>
              <div className="relative flex-1 h-7">
                <div className="absolute inset-y-0 w-px bg-[#111] opacity-40" style={{ left: `${(mes / 12) * 100}%` }} />
                {plan && (
                  <div className="absolute top-1 h-4 rounded overflow-hidden border" style={{ ...plan, borderColor: color }}
                    title={`${t.nombre}: ${MESES[t.mes_inicio - 1]} a ${MESES[t.mes_fin - 1]}, avance ${Math.round(avance)} %`}>
                    <div className="h-full" style={{ width: `${avance}%`, background: color }} />
                  </div>
                )}
                {aprobado && <div className="absolute bottom-0 h-1 rounded bg-[#9A9893]" style={aprobado} />}
              </div>
              <div className="w-16 text-right tabular-nums">{Math.round(avance)} %</div>
            </div>
          </React.Fragment>
        );
      })}
      <p className="mt-3 text-[#6B6964]">
        El recuadro muestra los meses programados y el relleno lo avanzado. Rojo: atrasada. Verde: al día.
        {base && ' La línea gris es la programación aprobada.'} La línea vertical marca el corte.
      </p>
    </div>
  );
};
