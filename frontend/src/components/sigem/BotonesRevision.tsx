import React, { useState } from 'react';
import { errorMessage } from '../../services/sigem';

const boton = 'rounded-md px-3.5 py-2 text-sm font-bold disabled:opacity-50';

/** Aprobar o rechazar (el rechazo pide el motivo). */
export const BotonesRevision: React.FC<{ onRevisar: (aprobar: boolean, motivo: string) => Promise<unknown>; children?: React.ReactNode }> = ({ onRevisar, children }) => {
  const [rechazando, setRechazando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  const revisar = async (aprobar: boolean) => {
    setEnviando(true);
    setError('');
    try {
      await onRevisar(aprobar, motivo);
    } catch (e) {
      setError(errorMessage(e, 'No se pudo guardar la revisión.'));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="no-print mt-3">
      {rechazando ? (
        <form onSubmit={(e) => { e.preventDefault(); revisar(false); }}>
          <label className="block text-sm font-semibold">
            ¿Por qué lo rechaza?
            <textarea required maxLength={500} rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)}
              className="mt-1 block w-full rounded-md border border-[#CFCCC6] bg-white px-3 py-2 text-sm font-normal" />
          </label>
          <div className="mt-2 flex gap-2">
            <button type="submit" disabled={enviando || !motivo.trim()} className={`${boton} bg-[#D9261C] text-white`}>Confirmar rechazo</button>
            <button type="button" onClick={() => { setRechazando(false); setMotivo(''); }} className={`${boton} border border-[#CFCCC6] bg-white`}>Cancelar</button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button onClick={() => revisar(true)} disabled={enviando} className={`${boton} bg-[#138A3E] text-white`}>Aprobar</button>
          <button onClick={() => setRechazando(true)} disabled={enviando} className={`${boton} border border-[#D9261C] text-[#D9261C] bg-white`}>Rechazar</button>
          {children}
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-[#B3261E]">{error}</p>}
    </div>
  );
};
