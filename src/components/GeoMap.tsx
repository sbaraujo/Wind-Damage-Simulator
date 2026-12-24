import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Layers, Search } from 'lucide-react';
import { Property } from '../types/sygma';
import { geocodeLocation } from '../services/geoLookup';

interface GeoMapProps {
  properties: Property[];
  activeProperty: Property;
  onSelectCoordinates?: (lat: number, lng: number, altitudeM?: number) => void;
  onSelectProperty?: (id: string) => void;
  heightClass?: string;
}

const activePinIcon = L.divIcon({
  className: 'sygma-active-pin',
  html: `<div style="width:20px;height:20px;border-radius:9999px;background:#f97316;border:3px solid #ffffff;box-shadow:0 0 0 4px rgba(249,115,22,0.35),0 2px 8px rgba(0,0,0,0.6);cursor:grab;"></div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

export const GeoMap: React.FC<GeoMapProps> = ({
  properties,
  activeProperty,
  onSelectCoordinates,
  onSelectProperty,
  heightClass = 'h-[430px]',
}) => {
  const mapElRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.TileLayer | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);
  const lastCenteredIdRef = useRef<string>('');
  const lastCoordsRef = useRef<{ lat: number; lon: number }>({
    lat: activeProperty.latitude,
    lon: activeProperty.longitude,
  });

  // Refs evitam closures obsoletas em eventos do Leaflet
  const onSelectCoordsRef = useRef(onSelectCoordinates);
  const onSelectPropRef = useRef(onSelectProperty);
  onSelectCoordsRef.current = onSelectCoordinates;
  onSelectPropRef.current = onSelectProperty;

  const [baseLayer, setBaseLayer] = useState<'osm' | 'sat'>('osm');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchOk, setSearchOk] = useState<string | null>(null);

  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;

    const map = L.map(mapElRef.current, {
      center: [activeProperty.latitude, activeProperty.longitude],
      zoom: 12,
      zoomControl: true,
    });

    const tileUrl = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    const tile = L.tileLayer(tileUrl, {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const markers = L.layerGroup().addTo(map);
    map.on('click', (e: L.LeafletMouseEvent) => {
      onSelectCoordsRef.current?.(
        Number(e.latlng.lat.toFixed(5)),
        Number(e.latlng.lng.toFixed(5))
      );
    });

    mapRef.current = map;
    layerRef.current = tile;
    markersRef.current = markers;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Switch tile layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (layerRef.current) {
      map.removeLayer(layerRef.current);
    }
    const url =
      baseLayer === 'sat'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    const attr =
      baseLayer === 'sat' ? 'Tiles &copy; Esri World Imagery' : '&copy; OpenStreetMap contributors';
    layerRef.current = L.tileLayer(url, { attribution: attr, maxZoom: 19 }).addTo(map);
  }, [baseLayer]);

  // Update markers & focus active property
  useEffect(() => {
    const map = mapRef.current;
    const markers = markersRef.current;
    if (!map || !markers) return;
    markers.clearLayers();

    properties.forEach((p) => {
      const isActive = p.id === activeProperty.id;
      if (!Number.isFinite(p.latitude) || !Number.isFinite(p.longitude)) return;

      if (isActive) {
        const marker = L.marker([p.latitude, p.longitude], {
          draggable: true,
          icon: activePinIcon,
        });
        marker.bindPopup(
          `<div style="font-size:12px;line-height:1.4">
            <strong>${p.nomeEmpreendimento}</strong><br/>
            ${p.municipio}/${p.estado} · V0: ${p.vento.v0Ms} m/s<br/>
            Lat ${p.latitude.toFixed(5)}, Lon ${p.longitude.toFixed(5)} · Alt ${p.altitudeM} m<br/>
            <span style="color:#64748b">Arraste o pino ou clique no mapa para ajustar.</span>
          </div>`
        );
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          onSelectCoordsRef.current?.(Number(pos.lat.toFixed(5)), Number(pos.lng.toFixed(5)));
        });
        marker.addTo(markers);
      } else {
        const circle = L.circleMarker([p.latitude, p.longitude], {
          radius: 7,
          fillColor: '#0ea5e9',
          color: '#ffffff',
          weight: 1.5,
          opacity: 1,
          fillOpacity: 0.9,
        });
        circle.bindPopup(
          `<div style="font-size:12px;line-height:1.4">
            <strong>${p.nomeEmpreendimento}</strong><br/>
            ${p.municipio}/${p.estado} · V0: ${p.vento.v0Ms} m/s<br/>
            Lat ${p.latitude.toFixed(5)}, Lon ${p.longitude.toFixed(5)} · Alt ${p.altitudeM} m
          </div>`
        );
        circle.on('click', () => {
          onSelectPropRef.current?.(p.id);
        });
        circle.addTo(markers);
      }
    });

    const idChanged = lastCenteredIdRef.current !== activeProperty.id;
    const coordJump =
      Math.hypot(
        activeProperty.latitude - lastCoordsRef.current.lat,
        activeProperty.longitude - lastCoordsRef.current.lon
      ) > 0.00001;

    if (idChanged || coordJump) {
      map.setView(
        [activeProperty.latitude, activeProperty.longitude],
        idChanged ? Math.max(map.getZoom(), 11) : map.getZoom(),
        { animate: true }
      );
      lastCenteredIdRef.current = activeProperty.id;
      lastCoordsRef.current = { lat: activeProperty.latitude, lon: activeProperty.longitude };
    }
  }, [properties, activeProperty.id, activeProperty.latitude, activeProperty.longitude, activeProperty.altitudeM]);

  const handleGeocode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setSearchError(null);
    setSearchOk(null);
    try {
      const result = await geocodeLocation(query);
      if (!result) {
        setSearchError(
          'Local não encontrado ou serviço indisponível offline. Clique no mapa ou digite latitude, longitude e altitude manualmente.'
        );
      } else {
        onSelectCoordsRef.current?.(result.latitude, result.longitude, result.altitudeM);
        mapRef.current?.setView([result.latitude, result.longitude], 14);
        lastCoordsRef.current = { lat: result.latitude, lon: result.longitude };
        setSearchOk(
          `Atualizado: ${result.displayName ?? query} — Lat ${result.latitude.toFixed(5)}, Lon ${result.longitude.toFixed(5)}${
            result.altitudeM !== undefined ? `, Alt ${result.altitudeM} m` : ''
          }.`
        );
      }
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <form onSubmit={handleGeocode} className="flex-1 min-w-[220px] flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar endereço ou município no Brasil (ex.: Paraty, RJ)..."
              className="w-full pl-9 pr-3 py-2 rounded-md bg-[#061021] border border-sky-400/20 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-400"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="px-3.5 py-2 rounded-md bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap"
          >
            {searching ? 'Buscando...' : 'Localizar'}
          </button>
        </form>
        <div className="flex items-center gap-1 bg-[#061021] border border-sky-400/20 rounded-md p-0.5 text-xs">
          <Layers className="w-3.5 h-3.5 text-sky-400 ml-1.5 mr-0.5" />
          <button
            onClick={() => setBaseLayer('osm')}
            className={`px-2.5 py-1 rounded ${baseLayer === 'osm' ? 'bg-sky-500 text-white' : 'text-slate-300 hover:text-white'}`}
          >
            Mapa
          </button>
          <button
            onClick={() => setBaseLayer('sat')}
            className={`px-2.5 py-1 rounded ${baseLayer === 'sat' ? 'bg-sky-500 text-white' : 'text-slate-300 hover:text-white'}`}
          >
            Satélite
          </button>
        </div>
      </div>

      {searchError && (
        <div className="text-xs text-amber-300 bg-amber-950/50 border border-amber-500/30 rounded-md px-3 py-2">
          {searchError}
        </div>
      )}
      {searchOk && (
        <div className="text-xs text-emerald-300 bg-emerald-950/50 border border-emerald-500/30 rounded-md px-3 py-2">
          {searchOk}
        </div>
      )}

      <div className={`w-full ${heightClass} rounded-lg overflow-hidden border border-sky-400/20 relative`}>
        <div ref={mapElRef} className="w-full h-full z-0" />
      </div>
      <p className="text-[11px] text-slate-400">
        Clique em qualquer ponto do mapa ou arraste o pino laranja para atualizar latitude, longitude e altitude de{' '}
        <span className="text-slate-200 font-medium">{activeProperty.nomeEmpreendimento}</span>.
      </p>
    </div>
  );
};
