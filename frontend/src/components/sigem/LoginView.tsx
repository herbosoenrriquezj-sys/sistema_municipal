import React, { useEffect, useState } from 'react';
import logo from '../../Images/sigem-logo.svg';
import { LoginUser, Session, sigemApi, errorMessage } from '../../services/sigem';

const GRUPOS = ['Autoridades', 'Directores', 'Operativos'];

export const LoginView: React.FC<{ onLogin: (s: Session) => void }> = ({ onLogin }) => {
  const [users, setUsers] = useState<LoginUser[]>([]);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    sigemApi.loginUsers()
      .then((u) => {
        setUsers(u);
        if (u.length) setUsername(u[0].username);
      })
      .catch(() => setLoadError(true));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      onLogin(await sigemApi.login(username, password));
    } catch (err) {
      setError(errorMessage(err, 'No se pudo conectar con el servidor.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F3EF] flex flex-col">
      <header className="bg-[#111111] text-white px-4 sm:px-6 py-3 flex items-center">
        <img src={logo} alt="SIGEM" className="h-9 w-9 mr-3" />
        <span className="font-extrabold text-xl tracking-tight">SIGEM</span>
        <span className="ml-2 text-sm text-[#BDBBB6]">GAM de Yamparáez · Gestión 2025</span>
      </header>
      <main className="flex-1 flex items-start sm:items-center justify-center p-4 sm:p-8">
        <form onSubmit={submit} className="w-full max-w-[26rem] bg-white rounded-xl border border-[#DAD7D1] p-5 sm:p-6 shadow-sm">
          <img src={logo} alt="" aria-hidden="true" className="h-16 w-16 mb-3" />
          <h1 className="text-2xl font-extrabold text-[#111]">Ingreso al SIGEM</h1>
          <p className="mt-1 text-[0.95rem] leading-snug text-[#55534F]">
            Cada usuario ve solo lo que le corresponde por jerarquía: el operativo su información, el director su
            dirección, el Secretario todas las direcciones y el Alcalde todo hasta el último detalle.
          </p>

          <label htmlFor="usuario" className="block mt-5 mb-1 text-sm text-[#55534F]">Usuario</label>
          <select
            id="usuario" value={username} onChange={(e) => setUsername(e.target.value)}
            className="w-full rounded-md border border-[#CFCCC6] bg-white px-3 py-2.5 text-[#111] focus:outline-none focus:border-[#B3261E] focus:ring-2 focus:ring-[#B3261E]/30"
          >
            {GRUPOS.map((g) => {
              const items = users.filter((u) => u.grupo === g);
              return items.length ? (
                <optgroup key={g} label={g}>
                  {items.map((u) => <option key={u.username} value={u.username}>{u.label} ({u.username})</option>)}
                </optgroup>
              ) : null;
            })}
          </select>

          <label htmlFor="password" className="block mt-4 mb-1 text-sm text-[#55534F]">Contraseña</label>
          <input
            id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password" required
            className="w-full rounded-md border border-[#CFCCC6] bg-white px-3 py-2.5 text-[#111] focus:outline-none focus:border-[#B3261E] focus:ring-2 focus:ring-[#B3261E]/30"
          />

          {(error || loadError) && (
            <p role="alert" className="mt-3 text-sm font-medium text-[#B3261E]">
              {error || 'No se pudo cargar la lista de usuarios. Verifique la conexión con el servidor.'}
            </p>
          )}

          <button
            type="submit" disabled={loading || !username || !password}
            className="mt-4 w-full rounded-md bg-[#111111] hover:bg-black disabled:opacity-60 text-white font-bold py-2.5"
          >
            {loading ? 'Ingresando…' : 'Ingresar'}
          </button>

          <p className="mt-4 text-sm text-[#6B6964] leading-snug">
            Cada contraseña es personal y la asigna el administrador. Si la olvidó, solicite una nueva a Planificación.
          </p>
        </form>
      </main>
    </div>
  );
};
