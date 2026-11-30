import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, FileText, Image as ImageIcon, Search, Upload, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { NAVY, RED } from './pvConfig';

const inputClass = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm';

export default function PVAdmin() {
  const [pvList, setPvList] = useState([]);
  const [pvId, setPvId] = useState('');
  const [files, setFiles] = useState([]);
  const [usersQuery, setUsersQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/pv', { params: { limit: 100 } })
      .then(({ data }) => setPvList(data.data || []))
      .catch(() => setError('Impossible de charger les procès-verbaux.'));
  }, []);

  useEffect(() => {
    const query = usersQuery.trim();
    if (query.length < 2) { setUsers([]); return; }
    const timer = setTimeout(() => {
      api.get('/pv/admin/users', { params: { q: query } })
        .then(({ data }) => setUsers(data || []))
        .catch(() => setError('Recherche des utilisateurs impossible.'));
    }, 300);
    return () => clearTimeout(timer);
  }, [usersQuery]);

  const upload = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    if (!pvId) return setError('Choisissez le PV auquel rattacher les fichiers.');
    if (!files.length) return setError('Sélectionnez au moins un PDF ou une image.');
    const form = new FormData();
    [...files].forEach((file) => form.append('fichiers', file));
    setBusy(true);
    try {
      await api.post(`/pv/${pvId}/fichiers`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setFiles([]);
      e.target.reset();
      setMessage('Les documents ont été ajoutés au procès-verbal.');
    } catch (err) {
      setError(err.response?.data?.message || 'Échec du téléchargement.');
    } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Link to="/pv" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:underline"><ArrowLeft size={16} /> Retour aux PV</Link>
      <h1 className="mt-3 text-2xl font-bold" style={{ color: NAVY }}>Administration des procès-verbaux</h1>
      <p className="mt-1 text-sm text-slate-500">Ajoutez des documents aux PV et recherchez les comptes utilisateurs.</p>

      {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {message && <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 p-5">
          <h2 className="flex items-center gap-2 text-lg font-semibold" style={{ color: NAVY }}><Upload size={19} /> Ajouter un PDF ou une image</h2>
          <form onSubmit={upload} className="mt-4 space-y-4">
            <label className="block text-sm font-medium">Procès-verbal
              <select className={`${inputClass} mt-1`} value={pvId} onChange={(e) => setPvId(e.target.value)} required>
                <option value="">— Sélectionner un PV —</option>
                {pvList.map((pv) => <option key={pv.id} value={pv.id}>{pv.numero} — {pv.titre}</option>)}
              </select>
            </label>
            <label className="block text-sm font-medium">Fichiers PDF, PNG, JPG ou WEBP
              <input className={`${inputClass} mt-1`} type="file" multiple accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => setFiles([...e.target.files])} />
            </label>
            <p className="text-xs text-slate-500">10 Mo maximum par fichier, jusqu'à 10 fichiers par envoi.</p>
            <button disabled={busy} className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" style={{ backgroundColor: RED }}>
              <Upload size={16} /> {busy ? 'Envoi en cours…' : 'Ajouter au PV'}
            </button>
          </form>
        </section>

        <section className="rounded-xl border border-slate-200 p-5">
          <h2 className="flex items-center gap-2 text-lg font-semibold" style={{ color: NAVY }}><Users size={19} /> Retrouver un utilisateur</h2>
          <div className="relative mt-4">
            <Search size={17} className="absolute left-3 top-3 text-slate-400" />
            <input className={`${inputClass} pl-9`} value={usersQuery} onChange={(e) => setUsersQuery(e.target.value)} placeholder="Nom ou adresse e-mail (2 caractères minimum)" />
          </div>
          <div className="mt-3 space-y-2">
            {usersQuery.trim().length >= 2 && users.length === 0 && <p className="text-sm text-slate-400">Aucun utilisateur trouvé.</p>}
            {users.map((u) => (
              <div key={u.id} className="rounded-lg border border-slate-100 p-3 text-sm">
                <p className="font-semibold text-slate-800">{u.nom}</p>
                <p className="text-slate-500">{u.email}</p>
                <p className="mt-1 text-xs text-slate-400">ID : {u.id} · Rôle : {u.role}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-xl border border-slate-200 p-5">
        <h2 className="flex items-center gap-2 font-semibold" style={{ color: NAVY }}><FileText size={18} /> Documents disponibles par PV</h2>
        <p className="mt-2 text-sm text-slate-500">Ouvrez un procès-verbal pour consulter ou télécharger ses PDF et ses images.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {pvList.slice(0, 30).map((pv) => (
            <Link key={pv.id} to={`/pv/voir/${pv.id}`} className="rounded-lg border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50">
              {pv.numero} — {pv.titre}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
