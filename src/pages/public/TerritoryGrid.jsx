import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import TerritoryCard from '../../components/TerritoryCard';

export default function TerritoryGrid() {
  const [territories, setTerritories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTerritories();
  }, []);

  const fetchTerritories = async () => {
    try {
      const { data, error } = await supabase
        .from('territories')
        .select('*')
        .order('numero', { ascending: true });

      if (error) throw error;
      setTerritories(data || []);
    } catch (err) {
      console.error('Error fetching territories:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Hero section */}
      <div className="text-center mb-10 animate-fade-in">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-4"
          style={{ background: 'rgba(216, 130, 51, 0.1)', border: '1px solid rgba(216, 130, 51, 0.2)' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-brand-400" style={{ color: 'var(--color-brand-400)' }}>
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
            <circle cx="12" cy="10" r="3" />
          </svg>
          <span className="text-xs font-semibold" style={{ color: 'var(--color-brand-400)' }}>
            {territories.length} territorios disponibles
          </span>
        </div>
        <h2 className="text-3xl sm:text-4xl font-extrabold text-white m-0 mb-3">
          Territorios
        </h2>
        <p className="text-slate-400 text-base max-w-lg mx-auto m-0">
          Selecciona un territorio para ver las direcciones de No Pasar y reportar nuevas direcciones.
        </p>
      </div>

      {/* Loading state */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="glass-card overflow-hidden animate-shimmer">
              <div className="aspect-[4/3] bg-white/5" />
              <div className="p-4 space-y-2">
                <div className="h-4 bg-white/5 rounded w-3/4" />
                <div className="h-3 bg-white/5 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : territories.length === 0 ? (
        /* Empty state */
        <div className="text-center py-20 animate-fade-in">
          <div className="w-20 h-20 mx-auto mb-5 rounded-2xl flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.05)' }}>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-slate-600">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-slate-400 mb-2 m-0">No hay territorios</h3>
          <p className="text-sm text-slate-600 m-0">Los territorios aparecerán aquí cuando sean creados por un administrador.</p>
        </div>
      ) : (
        /* Territory Grid */
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5">
          {territories.map((territory, index) => (
            <TerritoryCard key={territory.id} territory={territory} index={index} />
          ))}
        </div>
      )}
    </div>
  );
}
