import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useToast } from './Toast';

export default function ReportForm({ territory, streets, onClose }) {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    nombre_informante: '',
    street_id: streets.length > 0 ? streets[0].id : '',
    numero: '',
    tipo: 'agregar',
  });

  const handleChange = (e) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.nombre_informante.trim() || !form.street_id || !form.numero.trim()) {
      toast.error('Por favor, completa todos los campos.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.from('solicitudes').insert({
        street_id: form.street_id,
        nombre_informante: form.nombre_informante.trim(),
        numero: form.numero.trim(),
        tipo: form.tipo,
        estado: 'pendiente',
      });

      if (error) throw error;

      toast.success('¡Reporte enviado correctamente! Será revisado por un administrador.');
      setForm({ nombre_informante: '', street_id: streets.length > 0 ? streets[0].id : '', numero: '', tipo: 'agregar' });
      if (onClose) onClose();
    } catch (err) {
      console.error('Error submitting report:', err);
      toast.error('Error al enviar el reporte. Intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="animate-fade-in">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h3 className="text-lg font-bold text-white m-0">Informar dirección</h3>
          <p className="text-xs text-slate-500 m-0 mt-1">
            Territorio #{territory.numero} — {territory.nombre}
          </p>
        </div>
        {onClose && (
          <button onClick={onClose} className="p-2 rounded-lg text-slate-500 hover:text-white hover:bg-white/5 transition-colors">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" id="report-form">
        <div>
          <label className="form-label" htmlFor="report-nombre">Tu nombre</label>
          <input
            id="report-nombre"
            name="nombre_informante"
            type="text"
            className="form-input"
            placeholder="Nombre completo"
            value={form.nombre_informante}
            onChange={handleChange}
            required
          />
        </div>

        <div>
          <label className="form-label" htmlFor="report-street">Calle</label>
          <select
            id="report-street"
            name="street_id"
            className="form-select"
            value={form.street_id}
            onChange={handleChange}
            required
          >
            <option value="">Seleccionar calle</option>
            {streets.map(s => (
              <option key={s.id} value={s.id}>{s.nombre}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="form-label" htmlFor="report-numero">Número de casa</label>
            <input
              id="report-numero"
              name="numero"
              type="text"
              className="form-input"
              placeholder="Ej: 42"
              value={form.numero}
              onChange={handleChange}
              required
            />
          </div>
          <div>
            <label className="form-label" htmlFor="report-tipo">Tipo de reporte</label>
            <select
              id="report-tipo"
              name="tipo"
              className="form-select"
              value={form.tipo}
              onChange={handleChange}
            >
              <option value="agregar">Agregar a No Pasar</option>
              <option value="eliminar">Eliminar de No Pasar</option>
            </select>
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <button
            type="submit"
            className="btn btn-primary flex-1"
            disabled={loading}
            id="report-submit"
          >
            {loading ? (
              <>
                <div className="spinner spinner-sm" style={{ borderTopColor: 'white' }}></div>
                Enviando...
              </>
            ) : (
              <>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
                Enviar reporte
              </>
            )}
          </button>
          {onClose && (
            <button type="button" onClick={onClose} className="btn btn-secondary" disabled={loading}>
              Cancelar
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
