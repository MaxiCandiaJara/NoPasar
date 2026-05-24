import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useToast } from '../../components/Toast';

export default function NoPasarCRUD() {
  const toast = useToast();
  const [entries, setEntries] = useState([]);
  const [territories, setTerritories] = useState([]);
  const [allStreets, setAllStreets] = useState([]);
  
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [filterTerritory, setFilterTerritory] = useState('');
  const [filterStreet, setFilterStreet] = useState('');
  
  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  
  // Form state
  // We need territory_id just to filter the street_id dropdown
  const [formTerritoryId, setFormTerritoryId] = useState(''); 
  const [form, setForm] = useState({ street_id: '', numero: '' });
  
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => {
    fetchEntries();
  }, [filterTerritory, filterStreet]);

  // When filter territory changes, clear street filter if the street doesn't belong to it
  useEffect(() => {
    if (filterTerritory && filterStreet) {
      const streetBelongs = allStreets.find(s => s.id === filterStreet && s.territory_id === filterTerritory);
      if (!streetBelongs) {
        setFilterStreet('');
      }
    }
  }, [filterTerritory]);

  // When form territory changes, clear form street
  useEffect(() => {
    if (formTerritoryId && form.street_id) {
       const streetBelongs = allStreets.find(s => s.id === form.street_id && s.territory_id === formTerritoryId);
       if (!streetBelongs) {
         setForm(prev => ({ ...prev, street_id: '' }));
       }
    }
  }, [formTerritoryId]);

  const fetchInitialData = async () => {
    try {
      const [terrRes, streetsRes] = await Promise.all([
        supabase.from('territories').select('*').order('numero', { ascending: true }),
        supabase.from('streets').select('*').order('nombre', { ascending: true })
      ]);
      setTerritories(terrRes.data || []);
      setAllStreets(streetsRes.data || []);
    } catch (err) {
      console.error(err);
      toast.error('Error al cargar datos base');
    }
    fetchEntries();
  };

  const fetchEntries = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('no_pasar')
        .select('*, streets!inner(id, nombre, territory_id, territories(nombre, numero))')
        .order('numero', { ascending: true });

      if (filterStreet) {
        query = query.eq('street_id', filterStreet);
      } else if (filterTerritory) {
        query = query.eq('streets.territory_id', filterTerritory);
      }

      const { data, error } = await query;
      if (error) throw error;
      setEntries(data || []);
    } catch (err) {
      toast.error('Error al cargar direcciones de no pasar');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const openModal = (entry = null) => {
    if (entry) {
      setEditing(entry);
      setFormTerritoryId(entry.streets?.territory_id || '');
      setForm({ street_id: entry.street_id, numero: entry.numero });
    } else {
      setEditing(null);
      setFormTerritoryId(filterTerritory || '');
      setForm({ street_id: filterStreet || '', numero: '' });
    }
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditing(null);
    setFormTerritoryId('');
    setForm({ street_id: '', numero: '' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.street_id || !form.numero.trim()) {
      toast.error('La calle y el número son obligatorios.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        street_id: form.street_id,
        numero: form.numero.trim(),
      };

      if (editing) {
        const { error } = await supabase.from('no_pasar').update(payload).eq('id', editing.id);
        if (error) throw error;
        toast.success('Entrada actualizada.');
      } else {
        const { error } = await supabase.from('no_pasar').insert(payload);
        if (error) throw error;
        toast.success('Entrada creada.');
      }

      closeModal();
      fetchEntries();
    } catch (err) {
      toast.error(`Error: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (entry) => {
    if (deleting === entry.id) {
      try {
        const { error } = await supabase.from('no_pasar').delete().eq('id', entry.id);
        if (error) throw error;
        toast.success('Entrada eliminada.');
        setDeleting(null);
        fetchEntries();
      } catch (err) {
        toast.error(`Error: ${err.message}`);
      }
    } else {
      setDeleting(entry.id);
      setTimeout(() => setDeleting(prev => prev === entry.id ? null : prev), 3000);
    }
  };

  const filteredStreets = allStreets.filter(s => filterTerritory ? s.territory_id === filterTerritory : true);
  const formFilteredStreets = allStreets.filter(s => formTerritoryId ? s.territory_id === formTerritoryId : true);
  
  const getTerritoryLabel = (t) => `#${t.numero} — ${t.nombre}`;

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-white m-0">No Pasar</h2>
          <p className="text-sm text-slate-500 m-0 mt-1">{entries.length} direcciones registradas</p>
        </div>
        <button onClick={() => openModal()} className="btn btn-primary" id="add-nopasar-btn">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Nueva dirección
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-4 mb-4 flex-wrap">
        <select
          className="form-select max-w-xs"
          value={filterTerritory}
          onChange={(e) => setFilterTerritory(e.target.value)}
          id="filter-territory"
        >
          <option value="">Todos los territorios</option>
          {territories.map(t => (
            <option key={t.id} value={t.id}>{getTerritoryLabel(t)}</option>
          ))}
        </select>
        
        <select
          className="form-select max-w-xs"
          value={filterStreet}
          onChange={(e) => setFilterStreet(e.target.value)}
          id="filter-street"
          disabled={!filterTerritory && allStreets.length === 0}
        >
          <option value="">Todas las calles</option>
          {filteredStreets.map(s => (
            <option key={s.id} value={s.id}>{s.nombre}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-14 rounded-xl animate-shimmer" style={{ background: 'rgba(255,255,255,0.03)' }} />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <p className="text-slate-500 m-0">
            {filterStreet || filterTerritory ? 'No hay direcciones para estos filtros.' : 'No hay direcciones registradas.'}
          </p>
        </div>
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Territorio</th>
                  <th>Calle</th>
                  <th>Número</th>
                  <th className="text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td>
                      <span className="text-xs text-slate-400">
                        #{entry.streets?.territories?.numero} — {entry.streets?.territories?.nombre}
                      </span>
                    </td>
                    <td className="font-medium text-white">{entry.streets?.nombre}</td>
                    <td>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold" style={{ background: 'rgba(255,255,255,0.06)' }}>
                        {entry.numero}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-2">
                        <button onClick={() => openModal(entry)} className="btn btn-secondary btn-sm">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                            <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                          </svg>
                          Editar
                        </button>
                        <button
                          onClick={() => handleDelete(entry)}
                          className={`btn btn-sm ${deleting === entry.id ? 'btn-danger' : 'btn-secondary'}`}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                          </svg>
                          {deleting === entry.id ? '¿Confirmar?' : 'Eliminar'}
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
              <h3 className="text-lg font-bold text-white m-0">
                {editing ? 'Editar dirección' : 'Nueva dirección'}
              </h3>
              <button onClick={closeModal} className="p-2 rounded-lg text-slate-500 hover:text-white hover:bg-white/5 transition-colors">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" id="nopasar-form">
              <div>
                <label className="form-label" htmlFor="nopasar-territory">Territorio (para filtrar calles)</label>
                <select
                  id="nopasar-territory"
                  className="form-select"
                  value={formTerritoryId}
                  onChange={(e) => setFormTerritoryId(e.target.value)}
                >
                  <option value="">Seleccionar territorio...</option>
                  {territories.map(t => (
                    <option key={t.id} value={t.id}>{getTerritoryLabel(t)}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="form-label" htmlFor="nopasar-street">Calle</label>
                <select
                  id="nopasar-street"
                  className="form-select"
                  value={form.street_id}
                  onChange={(e) => setForm(prev => ({ ...prev, street_id: e.target.value }))}
                  required
                >
                  <option value="">Seleccionar calle</option>
                  {formFilteredStreets.map(s => (
                    <option key={s.id} value={s.id}>{s.nombre}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="form-label" htmlFor="nopasar-numero">Número</label>
                <input
                  id="nopasar-numero"
                  type="text"
                  className="form-input"
                  placeholder="Ej: 42"
                  value={form.numero}
                  onChange={(e) => setForm(prev => ({ ...prev, numero: e.target.value }))}
                  required
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button type="submit" className="btn btn-primary flex-1" disabled={submitting}>
                  {submitting ? (
                    <>
                      <div className="spinner spinner-sm" style={{ borderTopColor: 'white' }}></div>
                      Guardando...
                    </>
                  ) : (
                    editing ? 'Guardar cambios' : 'Crear entrada'
                  )}
                </button>
                <button type="button" onClick={closeModal} className="btn btn-secondary" disabled={submitting}>
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
