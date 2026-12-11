import React, { useState } from 'react';
import { MapaResp, errorMessage, sigemApi } from '../../services/sigem';

const POR_PAGINA = 15;
const plano = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** El administrador elige a qué comunidad pertenece cada obra, para que aparezca en el mapa. */
const UbicarObras: React.FC<{ d: MapaResp; onCambio: () => Promise<void> }> = ({ d, onCambio }) => {
  const [soloSin, setSoloSin] = useState(true);
  const [buscar, setBuscar] = useState('');
  const [cuantas, setCuantas] = useState(POR_PAGINA);
  const [guardando, setGuardando] = useState('');
  const [aviso, setAviso] = useState('');
  const [error, setError] = useState('');

  const nombres = d.comunidades.map((c) => c.nombre).sort((a, b) => a.localeCompare(b));
  // Pendiente = no tiene punto y tampoco se marcó como obra de todo el municipio
  const pendiente = (o: MapaResp['obras'][number]) => !o.donde.length && o.elegida !== '-';
  const pendientes = d.obras.filter(pendiente).length;
  const lista = d.obras.filter((o) => (!soloSin || pendiente(o)) && plano(o.nombre).includes(plano(buscar)));

  const elegir = async (id: string, comunidad: string) => {
    setGuardando(id); setAviso(''); setError('');
    try {
      await sigemApi.ubicarObra(id, comunidad);
      await onCambio();
      setAviso('Guardado. El mapa ya está actualizado.');
    } catch (e) {
      setError(errorMessage(e, 'No se pudo guardar la comunidad.'));
    } finally {
      setGuardando('');
    }
  };

  const boton = (activo: boolean) => `rounded-md px-3 py-1.5 text-sm font-semibold border ${activo ? 'bg-[#1F1E1C] text-white border-[#1F1E1C]' : 'bg-white border-[#CFCCC6]'}`;

  return (
    <section className="mt-5 bg-white rounded-xl border border-[#E1DED8] p-4 sm:p-5">
      <h2 className="text-lg sm:text-xl font-extrabold">Ubicar obras en el mapa</h2>
      <p className="mt-1 text-sm text-[#6B6964]">
        Elija la comunidad de cada obra. Si la obra es para todos, elija «Todo el municipio».
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button className={boton(soloSin)} onClick={() => { setSoloSin(true); setCuantas(POR_PAGINA); }}>Sin ubicar ({pendientes})</button>
        <button className={boton(!soloSin)} onClick={() => { setSoloSin(false); setCuantas(POR_PAGINA); }}>Todas ({d.obras.length})</button>
        <input value={buscar} onChange={(e) => { setBuscar(e.target.value); setCuantas(POR_PAGINA); }} placeholder="Buscar obra…" aria-label="Buscar obra"
          className="w-full sm:w-64 sm:ml-auto rounded-md border border-[#CFCCC6] px-3 py-1.5 text-sm" />
      </div>
      <p role="status" className="mt-2 text-sm font-medium text-[#1E7B3C]">{aviso}</p>
      {error && <p role="alert" className="text-sm font-medium text-[#B3261E]">{error}</p>}
      <ul className="divide-y divide-[#EEECE7]">
        {lista.slice(0, cuantas).map((o) => (
          <li key={o.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
            <span className="flex-1 text-sm leading-snug">{o.nombre}</span>
            <select value={o.elegida} disabled={!!guardando} onChange={(e) => elegir(o.id, e.target.value)} aria-label={`Comunidad de ${o.nombre}`}
              className="w-full sm:w-72 rounded-md border border-[#CFCCC6] bg-white px-3 py-2 text-sm disabled:opacity-60">
              <option value="">{!o.elegida && o.donde.length ? `Según su nombre: ${o.donde.join(', ')}` : 'Elija una comunidad…'}</option>
              <option value="-">Todo el municipio</option>
              {nombres.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </li>
        ))}
      </ul>
      {!lista.length && <p className="py-3 text-sm text-[#6B6964]">{buscar ? 'Ninguna obra coincide con la búsqueda.' : 'No quedan obras sin ubicar.'}</p>}
      {lista.length > cuantas && (
        <button onClick={() => setCuantas(cuantas + POR_PAGINA)} className="mt-2 text-sm font-bold underline">Ver más ({lista.length - cuantas})</button>
      )}
    </section>
  );
};

export default UbicarObras;
