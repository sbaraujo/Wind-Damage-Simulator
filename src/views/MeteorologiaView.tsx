import React, { useRef, useState } from 'react';
import { RefreshCw, Upload, AlertCircle, ExternalLink } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Property, WeatherDataset } from '../types/sygma';
import { WEATHER_SOURCES, fetchOpenMeteoWeather, parseWindCsv } from '../services/weatherService';
import { WindRoseChart } from '../components/WindRoseChart';

interface MeteorologiaViewProps {
  mode: 'meteorologia' | 'historico';
  activeProperty: Property;
  weather?: WeatherDataset;
  onSaveWeather: (dataset: WeatherDataset) => void;
}

export const MeteorologiaView: React.FC<MeteorologiaViewProps> = ({
  mode,
  activeProperty,
  weather,
  onSaveWeather,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFetchLive = async () => {
    setLoading(true);
    setError(null);
    try {
      const ds = await fetchOpenMeteoWeather(
        activeProperty.id,
        activeProperty.latitude,
        activeProperty.longitude
      );
      onSaveWeather(ds);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao consultar API meteorológica.');
    } finally {
      setLoading(false);
    }
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result ?? '');
        const ds = parseWindCsv(text, activeProperty.id, activeProperty.latitude, activeProperty.longitude);
        onSaveWeather(ds);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Falha ao ler arquivo CSV.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-white">
            {mode === 'meteorologia' ? 'Motor Meteorológico Brasileiro' : 'Histórico de Ventos e Extremos'}
          </h1>
          <p className="text-xs text-slate-400">
            Coordenadas ativas: {activeProperty.municipio}/{activeProperty.estado} ({activeProperty.latitude.toFixed(4)}, {activeProperty.longitude.toFixed(4)}). Dados reais — nunca substituem V0 normativo.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input ref={fileRef} type="file" accept=".csv,.txt" onChange={handleCsvUpload} className="hidden" />
          <button
            onClick={() => fileRef.current?.click()}
            className="px-3.5 py-2 rounded-md border border-sky-400/30 text-xs font-medium text-sky-300 hover:bg-sky-500/10 flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" /> Importar CSV (BDMEP/INMET)
          </button>
          <button
            onClick={handleFetchLive}
            disabled={loading}
            className="px-4 py-2 rounded-md bg-orange-500 hover:bg-orange-400 disabled:opacity-60 text-xs font-semibold text-white flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Consultando Open-Meteo...' : 'Consultar Dados Reais (Open-Meteo)'}
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-md bg-red-950/60 border border-red-500/35 text-xs text-red-200">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> {error}
        </div>
      )}

      {weather?.warnings?.map((w, i) => (
        <div key={i} className="px-3.5 py-2 rounded-md bg-amber-950/45 border border-amber-500/30 text-xs text-amber-200">
          {w}
        </div>
      ))}

      {!weather ? (
        <div className="sygma-card p-8 text-center space-y-3">
          <p className="text-sm text-slate-200 font-medium">
            Nenhum conjunto meteorológico carregado para {activeProperty.nomeEmpreendimento}.
          </p>
          <p className="text-xs text-slate-400 max-w-xl mx-auto">
            Em conformidade com as regras de engenharia, o sistema não inventa séries históricas. Clique em <strong>Consultar Dados Reais (Open-Meteo)</strong> para obter previsão real de 7 dias e reanálise ERA5 dos últimos 5 anos, ou importe um arquivo CSV do INMET/BDMEP.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 sygma-card p-4">
            <h2 className="font-display font-semibold text-sm text-white mb-2">
              Rosa dos Ventos (16 Direções) — {weather.source}
            </h2>
            <WindRoseChart
              bins={weather.windRose}
              predominantDirection={weather.predominantDirection}
              predominantPct={weather.predominantPct}
              meanSpeedMs={weather.meanSpeedMs}
              maxGustMs={weather.maxGustMs}
            />
            <div className="mt-3 pt-2 border-t border-sky-400/15 text-[11px] text-slate-400 tabular-nums">
              Período: {weather.periodStart} até {weather.periodEnd} · {weather.records.length} registros
            </div>
          </div>

          <div className="lg:col-span-7 sygma-card p-4">
            {mode === 'meteorologia' && weather.forecast.length > 0 ? (
              <>
                <h2 className="font-display font-semibold text-sm text-white mb-2">
                  Previsão Operacional — Próximos 7 dias (Velocidade e Rajada em m/s)
                </h2>
                <ResponsiveContainer width="100%" height={240}>
                  <AreaChart data={weather.forecast}>
                    <CartesianGrid stroke="rgba(56,189,248,0.12)" strokeDasharray="3 3" />
                    <XAxis dataKey="label" stroke="#94a3b8" fontSize={10} interval={7} />
                    <YAxis stroke="#94a3b8" fontSize={11} unit=" m/s" width={48} />
                    <Tooltip contentStyle={{ background: '#071224', border: '1px solid rgba(56,189,248,0.35)', fontSize: 12 }} />
                    <Area type="monotone" dataKey="windGustMs" name="Rajada" stroke="#f97316" fill="#f97316" fillOpacity={0.2} strokeWidth={2} />
                    <Area type="monotone" dataKey="windSpeedMs" name="Vento médio" stroke="#38bdf8" fill="#38bdf8" fillOpacity={0.2} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </>
            ) : (
              <>
                <h2 className="font-display font-semibold text-sm text-white mb-2">
                  Máximas Anuais Registradas (m/s) — Série {weather.annualMaximaMs.length} anos
                </h2>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={weather.annualMaximaMs}>
                    <CartesianGrid stroke="rgba(56,189,248,0.12)" strokeDasharray="3 3" />
                    <XAxis dataKey="year" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} unit=" m/s" width={48} />
                    <Tooltip contentStyle={{ background: '#071224', border: '1px solid rgba(56,189,248,0.35)', fontSize: 12 }} />
                    <Bar dataKey="maxGustMs" name="Rajada Máx." fill="#f97316" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="meanSpeedMs" name="Média Máx." fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </>
            )}
          </div>
        </div>
      )}

      {/* Catálogo de adaptadores meteorológicos */}
      <div className="sygma-card p-4 space-y-3">
        <h2 className="font-display font-semibold text-sm text-white">Fontes e Adaptadores Meteorológicos</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 text-xs">
          {WEATHER_SOURCES.map((src) => (
            <div key={src.id} className="p-3 rounded-lg bg-[#050b17] border border-sky-400/15 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-white">{src.nome}</span>
                <a href={src.url} target="_blank" rel="noreferrer" className="text-sky-400 hover:text-sky-300" aria-label={`Abrir ${src.nome}`}>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <div className={`text-[11px] font-medium ${src.status === 'ativo_api_publica' ? 'text-emerald-400' : 'text-amber-300'}`}>
                {src.statusLabel}
              </div>
              <p className="text-[11px] text-slate-400">{src.cobertura}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
