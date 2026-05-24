import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useToast } from '../../components/Toast';

export default function StreetsCRUD() {
  const toast = useToast();
  const [streets, setStreets] = useState([]);
  const [territories, setTerritories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterTerritory, setFilterTerritory] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ territory_id: '', nombre: '' });
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    fetchTerritories();
  }, []);

  useEffect(() => {
    fetchStreets();
  }, [filterTerritory]);

  const fetchTerritories = async () => {
    try {
      const { data } = await supabase.from('territories').select('*').order('numero');
      setTerritories(data || []);
    } catch (err) {
      console.error(err);
    }
    fetchStreets();
  };

  const fetchStreets = async () => {
    try {
      let query = supabase
        .from('streets')
        .select('*, territories(nombre, numero)')
        .order('nombre');

      if (filterTerritory) {
        query = query.eq('territory_id', filterTerritory);
      }

      const { data, error } = await query;
      if (error) throw error;
      setStreets(data || []);
    } catch (err) {
      toast.error('Error al cargar calles');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const openModal = (street = null) => {
    if (street) {
      setEditing(street);
      setForm({ territory_id: street.territory_id, nombre: street.nombre });
    } else {
      setEditing(null);
      setForm({ territory_id: filterTerritory || (territories[0]?.id || ''), nombre: '' });
    }
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditing(null);
    setForm({ territory_id: '', nombre: '' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.territory_id || !form.nombre.trim()) {
      toast.error('Todos los campos son obligatorios.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = { territory_id: form.territory_id, nombre: form.nombre.trim() };

      if (editing) {
        const { error } = await supabase.from('streets').update(payload).eq('id', editing.id);
        if (error) throw error;
        toast.success('Calle actualizada.');
      } else {
        const { error } = await supabase.from('streets').insert(payload);
        if (error) throw error;
        toast.success('Calle creada.');
      }

      closeModal();
      fetchStreets();
    } catch (err) {
      toast.error(`Error: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (street) => {
    if (deleting === street.id) {
      try {
        const { error } = await supabase.from('streets').delete().eq('id', street.id);
        if (error) throw error;
        toast.success(`Calle "${street.nombre}" eliminada.`);
        setDeleting(null);
        fetchStreets();
      } catch (err) {
        toast.error(`Error: ${err.message}`);
      }
    } else {
      setDeleting(street.id);
      setTimeout(() => setDeleting(prev => prev === street.id ? null : prev), 3000);
    }
  };

  const getTerritoryLabel = (t) => `#${t.numero} — ${t.nombre}`;

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-white m-0">Calles</h2>
          <p className="text-sm text-slate-500 m-0 mt-1">{streets.length} calles registradas</p>
        </div>
        <button onClick={() => openModal()} className="btn btn-primary" id="add-street-btn">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Nueva calle
        </button>
      </div>

      {/* Filter */}
      <div className="mb-4">
        <select className="form-select max-w-xs" value={filterTerritory} onChange={(e) => setFilterTerritory(e.target.value)} id="filter-territory">
          <option value="">Todos los territorios</option>
          {territories.map(t => (<option key={t.id} value={t.id}>{getTerritoryLabel(t)}</option>))}
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-14 rounded-xl animate-shimmer" style={{ background: 'rgba(255,255,255,0.03)' }} />
          ))}
        </div>
      ) : streets.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <p className="text-slate-500 m-0">{filterTerritory ? 'No hay calles para este territorio.' : 'No hay calles registradas.'}</p>
        </div>
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Territorio</th>
                  <th>Calle</th>
                  <th className="text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {streets.map((s) => (
                  <tr key={s.id}>
                    <td className="text-xs text-slate-400">#{s.territories?.numero} — {s.territories?.nombre}</td>
                    <td className="font-medium text-white">{s.nombre}</td>
                    <td>
                      <div className="flex items-center justify-end gap-2">
                        <button onClick={() => openModal(s)} className="btn btn-secondary btn-sm">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                            <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                          </svg>
                          Editar
                        </button>
                        <button onClick={() => handleDelete(s)} className={`btn btn-sm ${deleting === s.id ? 'btn-danger' : 'btn-secondary'}`}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                          </svg>
                          {deleting === s.id ? '¿Confirmar?' : 'Eliminar'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={closeModal}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="relative w-full max-w-md glass-card p-6 animate-fade-in-up" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-bold text-white m-0">{editing ? 'Editar calle' : 'Nueva calle'}</h3>
              <button onClick={closeModal} className="p-2 rounded-lg text-slate-500 hover:text-white hover:bg-white/5 transition-colors">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" id="street-form">
              <div>
                <label className="form-label" htmlFor="street-territory">Territorio</label>
                <select id="street-territory" className="form-select" value={form.territory_id}
                  onChange={(e) => setForm(prev => ({ ...prev, territory_id: e.target.value }))} required>
                  <option value="">Seleccionar territorio</option>
                  {territories.map(t => (<option key={t.id} value={t.id}>{getTerritoryLabel(t)}</option>))}
                </select>
              </div>
              <div>
                <label className="form-label" htmlFor="street-nombre">Nombre de la calle</label>
                <input id="street-nombre" type="text" className="form-input" placeholder="Ej: Av. Principal"
                  value={form.nombre} onChange={(e) => setForm(prev => ({ ...prev, nombre: e.target.value }))} required autoFocus />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" className="btn btn-primary flex-1" disabled={submitting}>
                  {submitting ? (<><div className="spinner spinner-sm" style={{ borderTopColor: 'white' }}></div>Guardando...</>) : (editing ? 'Guardar cambios' : 'Crear calle')}
                </button>
                <button type="button" onClick={closeModal} className="btn btn-secondary" disabled={submitting}>Cancelar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
