import React, { useState } from 'react';
import { errorMessage, sigemApi } from '../../services/sigem';

const campo = 'w-full rounded-lg border border-[#CFCCC6] bg-white px-3 py-2.5 focus:outline-none focus:border-[#B3261E] focus:ring-2 focus:ring-[#B3261E]/30';

/** Diálogo bloqueante: el usuario debe elegir su propia contraseña antes de usar el sistema. */
export const CambioPassword: React.FC<{ nombre: string; forzado?: boolean; onDone: () => void; onSalir: () => void }> = ({ nombre, forzado = true, onDone, onSalir }) => {
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repite, setRepite] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (nueva.length < 8) return setError('La nueva contraseña debe tener al menos 8 caracteres.');
    if (nueva !== repite) return setError('Las contraseñas nuevas no coinciden.');
    setSaving(true);
    try {
      await sigemApi.cambiarPassword(actual, nueva);
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="cp-titulo">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <h2 id="cp-titulo" className="text-2xl font-extrabold">{forzado ? 'Cree su contraseña personal' : 'Cambiar contraseña'}</h2>
        <p className="mt-1 text-sm text-[#55534F]">{forzado ? `${nombre}, por seguridad debe reemplazar la contraseña inicial antes de continuar.` : `${nombre}, elija una nueva contraseña personal.`}</p>
        <label className="block mt-4 text-sm text-[#55534F]">Contraseña actual
          <input type="password" className={`${campo} mt-1`} value={actual} onChange={(e) => setActual(e.target.value)} autoComplete="current-password" required autoFocus />
        </label>
        <label className="block mt-3 text-sm text-[#55534F]">Nueva contraseña (mínimo 8 caracteres)
          <input type="password" className={`${campo} mt-1`} value={nueva} onChange={(e) => setNueva(e.target.value)} autoComplete="new-password" required />
        </label>
        <label className="block mt-3 text-sm text-[#55534F]">Repita la nueva contraseña
          <input type="password" className={`${campo} mt-1`} value={repite} onChange={(e) => setRepite(e.target.value)} autoComplete="new-password" required />
        </label>
        {error && <p role="alert" className="mt-3 text-sm font-semibold text-[#B3261E]">{error}</p>}
        <button type="submit" disabled={saving} className="mt-5 w-full rounded-lg bg-[#B3261E] hover:brightness-110 disabled:opacity-60 text-white font-bold py-3">
          {saving ? 'Guardando…' : forzado ? 'Guardar y continuar' : 'Guardar'}
        </button>
        <button type="button" onClick={onSalir} className="mt-3 w-full text-sm font-semibold text-[#55534F] hover:text-[#B3261E]">{forzado ? 'Salir' : 'Cancelar'}</button>
      </form>
    </div>
  );
};
