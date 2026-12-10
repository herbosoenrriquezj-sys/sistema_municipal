import React, { useState } from 'react';
import { errorMessage, sigemApi } from '../../services/sigem';

const campo = 'w-full rounded-lg border border-[#CFCCC6] bg-white px-3 py-2.5 focus:outline-none focus:border-[#B3261E] focus:ring-2 focus:ring-[#B3261E]/30';

/** Campo de contraseña con botón de ojo para ver lo que se escribe. */
const CampoPassword: React.FC<{ id: string; etiqueta: string; valor: string; onValor: (v: string) => void; autoComplete: string; autoFocus?: boolean; className?: string }> = ({ id, etiqueta, valor, onValor, autoComplete, autoFocus, className = 'mt-3' }) => {
  const [ver, setVer] = useState(false);
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm text-[#55534F]">{etiqueta}</label>
      <div className="relative mt-1">
        <input id={id} type={ver ? 'text' : 'password'} className={`${campo} pr-11`} value={valor} onChange={(e) => onValor(e.target.value)} autoComplete={autoComplete} required autoFocus={autoFocus} />
        <button type="button" onClick={() => setVer((v) => !v)} aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'} title={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          className="absolute inset-y-0 right-0 px-3 text-[#6B6964] hover:text-[#B3261E]">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {ver ? (
              <path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0112 6c5 0 8.5 4.2 9.5 6-.4.8-1.3 2.1-2.6 3.3M6.6 6.7C4.3 8.1 2.9 10.3 2.5 12c1 1.8 4.5 6 9.5 6 1.6 0 3-.4 4.2-1M9.9 9.9a3 3 0 004.2 4.2" />
            ) : (
              <><path d="M2.5 12C3.5 10.2 7 6 12 6s8.5 4.2 9.5 6c-1 1.8-4.5 6-9.5 6s-8.5-4.2-9.5-6z" /><circle cx="12" cy="12" r="3" /></>
            )}
          </svg>
        </button>
      </div>
    </div>
  );
};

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
        <CampoPassword id="cp-actual" etiqueta="Contraseña actual" valor={actual} onValor={setActual} autoComplete="current-password" autoFocus className="mt-4" />
        <CampoPassword id="cp-nueva" etiqueta="Nueva contraseña (mínimo 8 caracteres)" valor={nueva} onValor={setNueva} autoComplete="new-password" />
        <CampoPassword id="cp-repite" etiqueta="Repita la nueva contraseña" valor={repite} onValor={setRepite} autoComplete="new-password" />
        {repite && (
          <p className={`mt-1.5 text-sm font-semibold ${nueva === repite ? 'text-[#138A3E]' : 'text-[#B3261E]'}`}>
            {nueva === repite ? '✓ Las contraseñas coinciden' : 'Las contraseñas todavía no coinciden'}
          </p>
        )}
        {error && <p role="alert" className="mt-3 text-sm font-semibold text-[#B3261E]">{error}</p>}
        <button type="submit" disabled={saving} className="mt-5 w-full rounded-lg bg-[#B3261E] hover:brightness-110 disabled:opacity-60 text-white font-bold py-3">
          {saving ? 'Guardando…' : forzado ? 'Guardar y continuar' : 'Guardar'}
        </button>
        <button type="button" onClick={onSalir} className="mt-3 w-full text-sm font-semibold text-[#55534F] hover:text-[#B3261E]">{forzado ? 'Salir' : 'Cancelar'}</button>
      </form>
    </div>
  );
};
