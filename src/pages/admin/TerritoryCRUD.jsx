import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useToast } from '../../components/Toast';

export default function TerritoryCRUD() {
  const toast = useToast();
  const [territories, setTerritories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ nombre: '', numero: '', imagen: null });
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(null);

  // Streets management within territory edit
  const [editingStreets, setEditingStreets] = useState(null); // territory id
  const [territoryStreets, setTerritoryStreets] = useState([]);
  const [newStreetName, setNewStreetName] = useState('');
  const [streetsLoading, setStreetsLoading] = useState(false);
  const [deletingStreet, setDeletingStreet] = useState(null);

  useEffect(() => {
    fetchTerritories();
  }, []);

  const fetchTerritories = async () => {
    try {
      const { data, error } = await supabase
        .from('territories')
        .select('*, streets(id)')
        .order('numero', { ascending: true });
      if (error) throw error;
      setTerritories(data || []);
    } catch (err) {
      toast.error('Error al cargar territorios');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const openModal = (territory = null) => {
    if (territory) {
      setEditing(territory);
      setForm({ nombre: territory.nombre, numero: String(territory.numero), imagen: null });
    } else {
      setEditing(null);
      setForm({ nombre: '', numero: '', imagen: null });
    }
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditing(null);
    setForm({ nombre: '', numero: '', imagen: null });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.nombre.trim() || !form.numero.trim()) {
      toast.error('Nombre y número son obligatorios.');
      return;
    }

    setSubmitting(true);
    try {
      let imagen_url = editing?.imagen_url || null;

      if (form.imagen) {
        const file = form.imagen;
        const ext = file.name.split('.').pop();
        const fileName = `territory-${form.numero}-${Date.now()}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from('territory-images')
          .upload(fileName, file, { upsert: true });

        if (uploadError) throw uploadError;

        const { data: urlData } = supabase.storage
          .from('territory-images')
          .getPublicUrl(fileName);

        imagen_url = urlData.publicUrl;
      }

      const payload = {
        nombre: form.nombre.trim(),
        numero: parseInt(form.numero, 10),
        imagen_url,
      };

      if (editing) {
        const { error } = await supabase.from('territories').update(payload).eq('id', editing.id);
        if (error) throw error;
        toast.success('Territorio actualizado.');
      } else {
        const { error } = await supabase.from('territories').insert(payload);
        if (error) throw error;
        toast.success('Territorio creado.');
      }

      closeModal();
      fetchTerritories();
    } catch (err) {
      console.error(err);
      toast.error(`Error: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (territory) => {
    if (deleting === territory.id) {
      try {
        const { error } = await supabase.from('territories').delete().eq('id', territory.id);
        if (error) throw error;
        toast.success(`Territorio #${territory.numero} eliminado.`);
        setDeleting(null);
        fetchTerritories();
      } catch (err) {
        toast.error(`Error al eliminar: ${err.message}`);
      }
    } else {
      setDeleting(territory.id);
      setTimeout(() => setDeleting(prev => prev === territory.id ? null : prev), 3000);
    }
  };

  // --- Streets management ---
  const openStreets = async (territory) => {
    setEditingStreets(territory.id);
    setStreetsLoading(true);
    try {
      const { data, error } = await supabase
        .from('streets')
        .select('*')
        .eq('territory_id', territory.id)
        .order('nombre', { ascending: true });
      if (error) throw error;
      setTerritoryStreets(data || []);
    } catch (err) {
      toast.error('Error al cargar calles');
    } finally {
      setStreetsLoading(false);
    }
  };

  const closeStreets = () => {
    setEditingStreets(null);
    setTerritoryStreets([]);
    setNewStreetName('');
  };

  const addStreet = async () => {
    if (!newStreetName.trim()) return;
    try {
      const { error } = await supabase.from('streets').insert({
        territory_id: editingStreets,
        nombre: newStreetName.trim(),
      });
      if (error) throw error;
      toast.success(`Calle "${newStreetName.trim()}" agregada.`);
      setNewStreetName('');
      openStreets({ id: editingStreets });
      fetchTerritories();
    } catch (err) {
      toast.error(`Error: ${err.message}`);
    }
  };

  const deleteStreet = async (street) => {
    if (deletingStreet === street.id) {
      try {
        const { error } = await supabase.from('streets').delete().eq('id', street.id);
        if (error) throw error;
        toast.success(`Calle "${street.nombre}" eliminada.`);
        setDeletingStreet(null);
        openStreets({ id: editingStreets });
        fetchTerritories();
      } catch (err) {
        toast.error(`Error: ${err.message}`);
      }
    } else {
      setDeletingStreet(street.id);
      setTimeout(() => setDeletingStreet(prev => prev === street.id ? null : prev), 3000);
    }
  };

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold text-white m-0">Territorios</h2>
          <p className="text-sm text-slate-500 m-0 mt-1">{territories.length} territorios registrados</p>
        </div>
        <button onClick={() => openModal()} className="btn btn-primary" id="add-territory-btn">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Nuevo territorio
        </button>
      </div>

      {/* Table */}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-16 rounded-xl animate-shimmer" style={{ background: 'rgba(255,255,255,0.03)' }} />
          ))}
        </div>
      ) : territories.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <p className="text-slate-500 m-0">No hay territorios. Crea el primero.</p>
        </div>
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Núm.</th>
                  <th>Nombre</th>
                  <th>Imagen</th>
                  <th>Calles</th>
                  <th className="text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {territories.map((t) => (
                  <tr key={t.id}>
                    <td><span className="badge badge-number text-xs">{t.numero}</span></td>
                    <td className="font-medium text-white">{t.nombre}</td>
                    <td>
                      {t.imagen_url ? (
                        <img src={t.imagen_url} alt="" className="w-12 h-9 object-cover rounded-lg border border-white/10" />
                      ) : (
                        <span className="text-xs text-slate-600">Sin imagen</span>
                      )}
                    </td>
                    <td>
                      <button onClick={() => openStreets(t)} className="btn btn-secondary btn-sm">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
                          <polyline points="9 22 9 12 15 12 15 22" />
                        </svg>
                        {t.streets?.length || 0} calles
                      </button>
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-2">
                        <button onClick={() => openModal(t)} className="btn btn-secondary btn-sm" title="Editar">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                            <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                          </svg>
                          Editar
                        </button>
                        <button onClick={() => handleDelete(t)} className={`btn btn-sm ${deleting === t.id ? 'btn-danger' : 'btn-secondary'}`}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                          </svg>
                          {deleting === t.id ? '¿Confirmar?' : 'Eliminar'}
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

      {/* Territory Create/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={closeModal}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="relative w-full max-w-md glass-card p-6 animate-fade-in-up" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-bold text-white m-0">
                {editing ? 'Editar territorio' : 'Nuevo territorio'}
              </h3>
              <button onClick={closeModal} className="p-2 rounded-lg text-slate-500 hover:text-white hover:bg-white/5 transition-colors">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" id="territory-form">
              <div>
                <label className="form-label" htmlFor="territory-nombre">Nombre</label>
                <input id="territory-nombre" type="text" className="form-input" placeholder="Ej: Centro Ciudad"
                  value={form.nombre} onChange={(e) => setForm(prev => ({ ...prev, nombre: e.target.value }))} required autoFocus />
              </div>
              <div>
                <label className="form-label" htmlFor="territory-numero">Número</label>
                <input id="territory-numero" type="number" className="form-input" placeholder="Ej: 1"
                  value={form.numero} onChange={(e) => setForm(prev => ({ ...prev, numero: e.target.value }))} required min="1" />
              </div>
              <div>
                <label className="form-label" htmlFor="territory-imagen">Imagen del territorio</label>
                <input id="territory-imagen" type="file" accept="image/*"
                  className="form-input text-sm file:mr-3 file:px-3 file:py-1 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-white/10 file:text-slate-300 file:cursor-pointer"
                  onChange={(e) => setForm(prev => ({ ...prev, imagen: e.target.files[0] || null }))} />
                {editing?.imagen_url && !form.imagen && (
                  <p className="text-xs text-slate-500 mt-2 m-0">Imagen actual conservada.</p>
                )}
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" className="btn btn-primary flex-1" disabled={submitting}>
                  {submitting ? (<><div className="spinner spinner-sm" style={{ borderTopColor: 'white' }}></div>Guardando...</>) : (editing ? 'Guardar cambios' : 'Crear territorio')}
                </button>
                <button type="button" onClick={closeModal} className="btn btn-secondary" disabled={submitting}>Cancelar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Streets Management Modal */}
      {editingStreets && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={closeStreets}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="relative w-full max-w-lg glass-card p-6 animate-fade-in-up" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-lg font-bold text-white m-0">Calles del territorio</h3>
                <p className="text-xs text-slate-500 m-0 mt-1">
                  {territories.find(t => t.id === editingStreets)?.nombre || ''}
                </p>
              </div>
              <button onClick={closeStreets} className="p-2 rounded-lg text-slate-500 hover:text-white hover:bg-white/5 transition-colors">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            {/* Add street */}
            <div className="flex gap-2 mb-4">
              <input
                type="text"
                className="form-input flex-1"
                placeholder="Nombre de la calle"
                value={newStreetName}
                onChange={(e) => setNewStreetName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addStreet())}
              />
              <button onClick={addStreet} className="btn btn-primary btn-sm" disabled={!newStreetName.trim()}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                Agregar
              </button>
            </div>

            {/* Street list */}
            {streetsLoading ? (
              <div className="py-8 text-center"><div className="spinner mx-auto"></div></div>
            ) : territoryStreets.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500">No hay calles. Agrega la primera.</div>
            ) : (
              <div className="space-y-1 max-h-80 overflow-y-auto">
                {territoryStreets.map((street) => (
                  <div key={street.id} className="flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-white/5 transition-colors">
                    <span className="text-sm text-white">{street.nombre}</span>
                    <button
                      onClick={() => deleteStreet(street)}
                      className={`btn btn-sm ${deletingStreet === street.id ? 'btn-danger' : 'btn-secondary'}`}
                    >
                      {deletingStreet === street.id ? '¿Confirmar?' : 'Eliminar'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
