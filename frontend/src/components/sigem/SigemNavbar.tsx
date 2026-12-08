import React from 'react';
import logo from '../../Images/sigem-logo.svg';
import { Periodo, Session } from '../../services/sigem';

export type Vista = 'tablero' | 'asignacion' | 'alertas';

interface Props {
  session: Session;
  etiqueta: string;
  vista: Vista;
  onVista: (v: Vista) => void;
  periodos: Periodo[];
  corte: string | null;
  onCorte: (c: string) => void;
  modoReunion: boolean;
  onModoReunion: () => void;
  onSalir: () => void;
}

export const SigemNavbar: React.FC<Props> = ({
  session, etiqueta, vista, onVista, periodos, corte, onCorte, modoReunion, onModoReunion, onSalir,
}) => {
  const tab = (id: Vista, label: string) => (
    <button
      key={id} onClick={() => onVista(id)} aria-current={vista === id ? 'page' : undefined}
      className={`rounded-md px-3 py-1.5 text-sm font-semibold border ${
        vista === id ? 'bg-[#F5F3EF] text-[#111] border-[#F5F3EF]' : 'bg-transparent text-white border-[#6B6964] hover:border-white'
      }`}
    >
      {label}
    </button>
  );

  return (
    <header className="bg-[#111111] text-white px-4 sm:px-6 py-3 flex flex-wrap items-center gap-x-5 gap-y-2">
      <div className="whitespace-nowrap flex items-center">
        <img src={logo} alt="" aria-hidden="true" className="h-9 w-9 mr-2.5" />
        <span className="font-extrabold text-xl tracking-tight">SIGEM</span>
        <span className="ml-2 text-sm text-[#BDBBB6] hidden sm:inline">GAM de Yamparáez · Gestión 2025</span>
      </div>

      <div className="text-sm text-[#E4E2DD]">
        {etiqueta} · <button onClick={onSalir} className="underline font-semibold hover:text-white">Salir</button>
      </div>

      {periodos.length > 0 && (
        <label className="flex items-center gap-2 text-sm text-[#E4E2DD]">
          Corte
          <select
            value={corte ?? periodos[periodos.length - 1].value} onChange={(e) => onCorte(e.target.value)}
            className="rounded-md bg-[#F5F3EF] text-[#111] px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#D9261C]"
          >
            {periodos.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </label>
      )}

      <nav className="flex flex-wrap items-center gap-2 md:ml-auto">
        {session.can_meeting_mode && (
          <button
            onClick={onModoReunion}
            className="rounded-md bg-[#D9261C] hover:bg-[#B91F16] px-3 py-1.5 text-sm font-bold text-white"
          >
            {modoReunion ? 'Salir de modo reunión' : 'Modo reunión'}
          </button>
        )}
        {tab('tablero', 'Tablero')}
        {session.role === 'admin' && tab('asignacion', 'Asignación')}
        {tab('alertas', 'Alertas')}
      </nav>
    </header>
  );
};
