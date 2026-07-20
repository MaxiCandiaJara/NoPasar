import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import ReportForm from '../../components/ReportForm';

export default function TerritoryDetail() {
  const { id } = useParams();
  const [territory, setTerritory] = useState(null);
  const [streets, setStreets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [expandedStreets, setExpandedStreets] = useState(new Set());

  // Geolocation state
  const [geoLoading, setGeoLoading] = useState(false);
  const [detectedStreet, setDetectedStreet] = useState(null); // { name, matched: bool, matchedId: string|null }
  const [geoError, setGeoError] = useState(null);

  useEffect(() => {
    fetchData();
  }, [id]);

  const fetchData = async () => {
    try {
      // Fetch territory
      const { data: terr, error: terrError } = await supabase
        .from('territories')
        .select('*')
        .eq('id', id)
        .single();

      if (terrError) throw terrError;
      setTerritory(terr);

      // Fetch streets with their no_pasar entries
      const { data: streetData, error: streetError } = await supabase
        .from('streets')
        .select('*, no_pasar(*)')
        .eq('territory_id', id)
        .order('nombre', { ascending: true });

      if (streetError) throw streetError;
      setStreets(streetData || []);

      // Expand all streets that have no_pasar entries
      const withEntries = new Set(
        (streetData || []).filter(s => s.no_pasar?.length > 0).map(s => s.id)
      );
      setExpandedStreets(withEntries);
    } catch (err) {
      console.error('Error fetching territory:', err);
    } finally {
      setLoading(false);
    }
  };

  const toggleStreet = (streetId) => {
    setExpandedStreets(prev => {
      const next = new Set(prev);
      if (next.has(streetId)) next.delete(streetId);
      else next.add(streetId);
      return next;
    });
  };

  const handleGeolocate = () => {
    if (!navigator.geolocation) {
      setGeoError('Tu navegador no soporta geolocalización.');
      return;
    }

    setGeoLoading(true);
    setGeoError(null);
    setDetectedStreet(null);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json&addressdetails=1`,
            { headers: { 'Accept-Language': 'es' } }
          );

          if (!response.ok) throw new Error('Error al obtener la dirección');

          const data = await response.json();
          const road = data.address?.road || data.address?.pedestrian || data.address?.path || null;

          if (!road) {
            setGeoError('No se pudo determinar la calle. Intenta en otra ubicación.');
            setGeoLoading(false);
            return;
          }

          // Try to match with territory streets (case-insensitive, partial match)
          const normalize = (str) => str.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          const normalizedRoad = normalize(road);

          const matchedStreet = streets.find(s => {
            const normalizedName = normalize(s.nombre);
            return normalizedName.includes(normalizedRoad) || normalizedRoad.includes(normalizedName);
          });

          setDetectedStreet({
            name: road,
            matched: !!matchedStreet,
            matchedId: matchedStreet?.id || null,
          });

          // Auto-expand matched street
          if (matchedStreet) {
            setExpandedStreets(prev => {
              const next = new Set(prev);
              next.add(matchedStreet.id);
              return next;
            });
          }
        } catch (err) {
          console.error('Geocoding error:', err);
          setGeoError('Error al obtener la dirección.');
        } finally {
          setGeoLoading(false);
        }
      },
      (err) => {
        setGeoLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError('Permiso de ubicación denegado.');
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setGeoError('Ubicación no disponible.');
        } else {
          setGeoError('No se pudo obtener tu ubicación.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const totalNoPasar = streets.reduce((sum, s) => sum + (s.no_pasar?.length || 0), 0);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="animate-shimmer space-y-6">
          <div className="h-8 bg-white/5 rounded-lg w-1/3" />
          <div className="aspect-video bg-white/5 rounded-2xl" />
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-14 bg-white/5 rounded-lg" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!territory) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center animate-fade-in">
        <div className="w-20 h-20 mx-auto mb-5 rounded-2xl flex items-center justify-center" style={{ background: 'rgba(239, 68, 68, 0.1)' }}>
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#f87171" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" /><path d="M15 9l-6 6M9 9l6 6" />
          </svg>
        </div>
        <h3 className="text-lg font-semibold text-slate-300 mb-2 m-0">Territorio no encontrado</h3>
        <p className="text-sm text-slate-500 mb-6 m-0">El territorio que buscas no existe o ha sido eliminado.</p>
        <Link to="/" className="btn btn-primary no-underline">Volver a territorios</Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Header */}
      <div className="animate-fade-in mb-8">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className="badge badge-number">#{territory.numero}</span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white m-0">{territory.nombre}</h2>
            </div>
            <p className="text-sm text-slate-500 m-0">
              {streets.length} {streets.length === 1 ? 'calle' : 'calles'} · {totalNoPasar} {totalNoPasar === 1 ? 'dirección' : 'direcciones'} No Pasar
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Geolocation button */}
            <button
              onClick={handleGeolocate}
              className="btn btn-secondary"
              disabled={geoLoading}
              id="geolocate-btn"
              title="Detectar en qué calle estás"
            >
              {geoLoading ? (
                <>
                  <div className="spinner spinner-sm" style={{ borderTopColor: 'currentColor' }}></div>
                  Buscando...
                </>
              ) : (
                <>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                  ¿En qué calle estoy?
                </>
              )}
            </button>

            {/* Report button */}
            <button
              onClick={() => setShowForm(!showForm)}
              className="btn btn-primary"
              id="toggle-report-form"
            >
              {showForm ? (
                <>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                  Cerrar
                </>
              ) : (
                <>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                  Informar dirección
                </>
              )}
            </button>
          </div>
        </div>

        {/* Geolocation result */}
        {detectedStreet && (
          <div
            className="mt-4 flex items-center gap-3 px-4 py-3 rounded-xl text-sm animate-fade-in"
            style={detectedStreet.matched
              ? { background: 'rgba(34, 197, 94, 0.1)', border: '1px solid rgba(34, 197, 94, 0.2)' }
              : { background: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(59, 130, 246, 0.2)' }
            }
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={detectedStreet.matched ? '#4ade80' : '#60a5fa'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            <div className="flex-1">
              <span style={{ color: detectedStreet.matched ? '#4ade80' : '#60a5fa' }}>
                Estás en: <strong>{detectedStreet.name}</strong>
              </span>
              {detectedStreet.matched ? (
                <span className="text-xs text-slate-400 ml-2">
                  ✓ Coincide con este territorio
                </span>
              ) : (
                <span className="text-xs text-slate-400 ml-2">
                  — No coincide con las calles de este territorio
                </span>
              )}
            </div>
            <button
              onClick={() => setDetectedStreet(null)}
              className="p-1 rounded text-slate-500 hover:text-white transition-colors"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        )}

        {/* Geolocation error */}
        {geoError && (
          <div
            className="mt-4 flex items-center gap-3 px-4 py-3 rounded-xl text-sm animate-fade-in"
            style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)', color: '#f87171' }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" />
            </svg>
            {geoError}
            <button
              onClick={() => setGeoError(null)}
              className="ml-auto p-1 rounded text-slate-500 hover:text-white transition-colors"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        )}
      </div>

      {/* Report Form (collapsible) */}
      {showForm && (
        <div className="glass-card p-6 mb-8">
          <ReportForm territory={territory} streets={streets} onClose={() => setShowForm(false)} />
        </div>
      )}

      {/* Territory Image */}
      {territory.imagen_url && (
        <div className="glass-card overflow-hidden mb-8 animate-fade-in" style={{ animationDelay: '0.1s' }}>
          <img
            src={territory.imagen_url}
            alt={`Mapa del territorio ${territory.numero}`}
            className="w-full object-contain max-h-96"
            id="territory-image"
          />
        </div>
      )}

      {/* Streets with No Pasar entries */}
      <div className="animate-fade-in" style={{ animationDelay: '0.2s' }}>
        <div className="flex items-center gap-3 mb-4">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'rgba(239, 68, 68, 0.1)' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f87171" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
            </svg>
          </div>
          <h3 className="text-base font-bold text-white m-0">Calles y direcciones No Pasar</h3>
        </div>

        {streets.length === 0 ? (
          <div className="glass-card p-8 text-center">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-3 text-slate-600">
              <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
            <p className="text-sm text-slate-500 m-0">No hay calles registradas en este territorio.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {streets.map((street, i) => {
              const isExpanded = expandedStreets.has(street.id);
              const noPasarCount = street.no_pasar?.length || 0;
              const isMatched = detectedStreet?.matchedId === street.id;

              return (
                <div
                  key={street.id}
                  className="glass-card overflow-hidden animate-fade-in"
                  style={{
                    animationDelay: `${i * 0.04}s`,
                    ...(isMatched ? { borderColor: 'rgba(34, 197, 94, 0.4)', boxShadow: '0 0 12px rgba(34, 197, 94, 0.15)' } : {}),
                  }}
                >
                  {/* Street header */}
                  <button
                    onClick={() => toggleStreet(street.id)}
                    className="w-full flex items-center justify-between px-5 py-3.5 text-left hover:bg-white/3 transition-colors cursor-pointer border-none bg-transparent"
                  >
                    <div className="flex items-center gap-3">
                      <svg
                        width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                        className="text-slate-500 transition-transform duration-200"
                        style={{ transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)' }}
                      >
                        <polyline points="9 18 15 12 9 6" />
                      </svg>
                      <span className="text-sm font-semibold text-white">{street.nombre}</span>
                      {isMatched && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium"
                          style={{ background: 'rgba(34, 197, 94, 0.15)', color: '#4ade80' }}>
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
                          </svg>
                          Estás aquí
                        </span>
                      )}
                    </div>
                    <span className={`badge text-xs ${noPasarCount > 0 ? 'badge-rejected' : ''}`}
                      style={noPasarCount === 0 ? { background: 'rgba(255,255,255,0.06)', color: '#64748b' } : {}}>
                      {noPasarCount} {noPasarCount === 1 ? 'dirección' : 'direcciones'}
                    </span>
                  </button>

                  {/* No Pasar entries */}
                  {isExpanded && (
                    <div className="border-t border-white/5 px-5 py-3" style={{ background: 'rgba(0,0,0,0.15)' }}>
                      {noPasarCount === 0 ? (
                        <p className="text-xs text-slate-600 m-0 py-1">Sin direcciones de No Pasar en esta calle.</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {street.no_pasar.map((entry) => (
                            <span
                              key={entry.id}
                              className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold"
                              style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)', color: '#f87171' }}
                            >
                              #{entry.numero}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
