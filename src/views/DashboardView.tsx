import React, { useMemo } from 'react';
import {
  Building2,
  Box,
  Play,
  CloudRain,
  AlertTriangle,
  FileText,
  Tornado,
  ShieldCheck,
  BarChart3,
  Lightbulb,
  CheckCircle2,
  Calendar,
  MapPin,
  Wind,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceDot,
} from 'recharts';
import {
  COMPASS_DIRECTIONS,
  NavSection,
  Property,
  SimulationSnapshot,
  WeatherDataset,
  WindRoseBin,
} from '../types/sygma';
import { DAMAGE_LEVEL_INFO, directionToDegrees } from '../engine/nbr6123';
import { HeroBanner } from '../components/HeroBanner';
import { BrazilWindMap } from '../components/BrazilWindMap';
import { WindRoseChart } from '../components/WindRoseChart';
import { StructuralViewer3D } from '../components/StructuralViewer3D';

interface DashboardViewProps {
  properties: Property[];
  activeProperty: Property;
  simulations: SimulationSnapshot[];
  latestSimulation?: SimulationSnapshot;
  weather?: WeatherDataset;
  reportsCount: number;
  eventsCount: number;
  onNavigate: (section: NavSection) => void;
  onStartWizard: () => void;
}

const DAMAGE_ORDER = ['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6'];

const DamageGauge: React.FC<{ level: string; label: string }> = ({ level, label }) => {
  const idx = Math.max(0, DAMAGE_ORDER.indexOf(level));
  // Angle from -180deg (left, D0) to 0deg (right, D6)
  const pct = idx / 6;
  const angleRad = Math.PI - pct * Math.PI;
  const nx = 100 + Math.cos(angleRad) * 62;
  const ny = 100 - Math.sin(angleRad) * 62;

  return (
    <div className="flex flex-col items-center justify-center">
      <svg viewBox="0 0 200 116" className="w-full max-w-[190px]">
        <defs>
          <linearGradient id="damageArcGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#22c55e" />
            <stop offset="32%" stopColor="#84cc16" />
            <stop offset="52%" stopColor="#eab308" />
            <stop offset="72%" stopColor="#f97316" />
            <stop offset="100%" stopColor="#dc2626" />
          </linearGradient>
        </defs>
        <path
          d="M 24 100 A 76 76 0 0 1 176 100"
          fill="none"
          stroke="#1e293b"
          strokeWidth="16"
          strokeLinecap="round"
        />
        <path
          d="M 24 100 A 76 76 0 0 1 176 100"
          fill="none"
          stroke="url(#damageArcGrad)"
          strokeWidth="14"
          strokeLinecap="round"
        />
        {/* Pointer tick */}
        <circle cx={nx} cy={ny} r="6.5" fill="#ffffff" stroke="#050b17" strokeWidth="2.5" />
        <text x="100" y="84" textAnchor="middle" className="fill-white font-display font-extrabold text-[30px]">
          {level}
        </text>
        <text x="100" y="106" textAnchor="middle" className="fill-slate-300 text-[12px] font-medium">
          {label.length > 22 ? label.slice(0, 22) + '…' : label}
        </text>
      </svg>
    </div>
  );
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  properties,
  activeProperty,
  simulations,
  latestSimulation,
  weather,
  reportsCount,
  eventsCount,
  onNavigate,
  onStartWizard,
}) => {
  const highVulnCount = useMemo(() => {
    const latestByProp = new Map<string, SimulationSnapshot>();
    simulations.forEach((s) => {
      if (!latestByProp.has(s.propertyId)) latestByProp.set(s.propertyId, s);
    });
    return Array.from(latestByProp.values()).filter((s) =>
      ['D3', 'D4', 'D5', 'D6'].includes(s.damageLevel)
    ).length;
  }, [simulations]);

  const kpis = [
    {
      label: 'Imóveis Cadastrados',
      value: properties.length,
      icon: Building2,
      iconColor: 'text-sky-400',
      iconBg: 'bg-sky-500/15',
      target: 'imoveis' as NavSection,
    },
    {
      label: 'Estruturas Analisadas',
      value: new Set(simulations.map((s) => s.propertyId)).size,
      icon: Box,
      iconColor: 'text-blue-400',
      iconBg: 'bg-blue-500/15',
      target: 'estrutural' as NavSection,
    },
    {
      label: 'Simulações Executadas',
      value: simulations.length,
      icon: Play,
      iconColor: 'text-emerald-400',
      iconBg: 'bg-emerald-500/15',
      target: 'calculos' as NavSection,
    },
    {
      label: 'Cenários Meteorológicos',
      value: (latestSimulation?.todosResultados.length ?? 0) + (weather?.annualMaximaMs.length ?? 0),
      icon: CloudRain,
      iconColor: 'text-cyan-400',
      iconBg: 'bg-cyan-500/15',
      target: 'meteorologia' as NavSection,
    },
    {
      label: 'Alta Vulnerabilidade',
      value: highVulnCount,
      icon: AlertTriangle,
      iconColor: 'text-orange-400',
      iconBg: 'bg-orange-500/15',
      target: 'falhas' as NavSection,
    },
    {
      label: 'Relatórios Emitidos',
      value: reportsCount,
      icon: FileText,
      iconColor: 'text-amber-400',
      iconBg: 'bg-amber-500/15',
      target: 'relatorios' as NavSection,
    },
    {
      label: 'Eventos Monitorados',
      value: eventsCount,
      icon: Tornado,
      iconColor: 'text-sky-300',
      iconBg: 'bg-sky-500/15',
      target: 'eventos' as NavSection,
    },
  ];

  // Build wind rose from real fetched ERA5 weather OR directional solicitation profile from active simulation
  const roseData: {
    bins: WindRoseBin[];
    predominantDirection: typeof COMPASS_DIRECTIONS[number];
    predominantPct: number;
    meanSpeedMs: number;
    maxGustMs: number;
    isRealWeather: boolean;
  } = useMemo(() => {
    if (weather && weather.windRose.length > 0) {
      return {
        bins: weather.windRose,
        predominantDirection: weather.predominantDirection,
        predominantPct: weather.predominantPct,
        meanSpeedMs: weather.meanSpeedMs,
        maxGustMs: weather.maxGustMs,
        isRealWeather: true,
      };
    }
    const simDirs = latestSimulation?.todosResultados ?? [];
    if (simDirs.length === 16) {
      const totalU = simDirs.reduce((a, b) => a + b.utilizacaoMax, 0) || 1;
      const bins: WindRoseBin[] = simDirs.map((r) => ({
        direction: r.direction,
        angleDeg: directionToDegrees(r.direction),
        frequencyPct: Number(((r.utilizacaoMax / totalU) * 100).toFixed(1)),
        meanSpeedMs: Number((r.vkMs * 0.42).toFixed(1)),
        maxGustMs: r.vkMs,
        count: 1,
      }));
      const crit = [...bins].sort((a, b) => b.maxGustMs - a.maxGustMs)[0];
      return {
        bins,
        predominantDirection: latestSimulation?.direcaoCritica ?? crit.direction,
        predominantPct: crit?.frequencyPct ?? 0,
        meanSpeedMs: Number(((latestSimulation?.vkMs ?? 30) * 0.42).toFixed(1)),
        maxGustMs: latestSimulation?.vkMs ?? 0,
        isRealWeather: false,
      };
    }
    return {
      bins: COMPASS_DIRECTIONS.map((d) => ({
        direction: d,
        angleDeg: directionToDegrees(d),
        frequencyPct: 6.25,
        meanSpeedMs: 10,
        maxGustMs: activeProperty.vento.v0Ms,
        count: 0,
      })),
      predominantDirection: 'ENE',
      predominantPct: 6.25,
      meanSpeedMs: 10,
      maxGustMs: activeProperty.vento.v0Ms,
      isRealWeather: false,
    };
  }, [weather, latestSimulation, activeProperty.vento.v0Ms]);

  const returnCurve = latestSimulation?.curvaRetorno ?? [];
  const t50 = returnCurve.find((p) => p.returnPeriodYears === 50);

  const formattedDate = latestSimulation
    ? new Date(latestSimulation.dataHoraIso).toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

  return (
    <div className="space-y-4">
      {/* Hero Banner */}
      <HeroBanner onStartWizard={onStartWizard} />

      {/* 7 KPI Cards Row */}
      <section className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2.5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              onClick={() => onNavigate(kpi.target)}
              className="sygma-card sygma-card-hover p-3 flex items-center gap-3 text-left focus:outline-none focus-visible:ring-1 focus-visible:ring-sky-400"
            >
              <div className={`w-10 h-10 rounded-lg ${kpi.iconBg} flex items-center justify-center shrink-0`}>
                <Icon className={`w-5 h-5 ${kpi.iconColor}`} />
              </div>
              <div className="min-w-0">
                <div className="font-display font-bold text-xl text-white tabular-nums leading-none">
                  {kpi.value.toLocaleString('pt-BR')}
                </div>
                <div className="text-[10.5px] text-slate-300 mt-1 leading-tight truncate">{kpi.label}</div>
              </div>
            </button>
          );
        })}
      </section>

      {/* Middle 3-Column Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        {/* Análise de Vento no Brasil */}
        <div className="lg:col-span-4 sygma-card p-4 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h2 className="font-display font-semibold text-sm text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-sky-400" />
              Análise de Vento no Brasil
            </h2>
            <button
              onClick={() => onNavigate('mapas')}
              className="text-[11px] text-sky-400 hover:text-sky-300 whitespace-nowrap"
            >
              Expandir
            </button>
          </div>
          <div className="flex-1 flex items-center">
            <BrazilWindMap
              selectedUf={activeProperty.estado}
              compact
              onSelectState={() => onNavigate('mapas')}
            />
          </div>
          <p className="text-[10px] text-slate-400 mt-2">
            Faixas regionais de V0 (referência ABNT NBR 6123). Clique para abrir Mapas de Risco.
          </p>
        </div>

        {/* Rosa dos Ventos */}
        <div className="lg:col-span-4 sygma-card p-4 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h2 className="font-display font-semibold text-sm text-white flex items-center gap-2 truncate">
              <Wind className="w-4 h-4 text-sky-400 shrink-0" />
              <span className="truncate">
                Rosa dos Ventos – {activeProperty.municipio}/{activeProperty.estado}
              </span>
            </h2>
            <button
              onClick={() => onNavigate('meteorologia')}
              className="text-[11px] text-sky-400 hover:text-sky-300 whitespace-nowrap"
            >
              {roseData.isRealWeather ? 'ERA5' : 'Consultar'}
            </button>
          </div>
          <div className="flex-1 flex items-center">
            <WindRoseChart
              bins={roseData.bins}
              predominantDirection={roseData.predominantDirection}
              predominantPct={roseData.predominantPct}
              meanSpeedMs={roseData.meanSpeedMs}
              maxGustMs={roseData.maxGustMs}
              compact
              onSelectDirection={() => onNavigate('simulacao')}
            />
          </div>
          <p className="text-[10px] text-slate-400 mt-2">
            {roseData.isRealWeather
              ? `Fonte real: ${weather?.source} (${weather?.periodStart} a ${weather?.periodEnd}).`
              : 'Envoltória direcional normativa (NBR 6123). Consulte Meteorologia para dados ERA5 reais.'}
          </p>
        </div>

        {/* Modelo 3D da Estrutura */}
        <div className="lg:col-span-4 sygma-card p-4 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h2 className="font-display font-semibold text-sm text-white flex items-center gap-2 truncate">
              <Box className="w-4 h-4 text-sky-400 shrink-0" />
              <span className="truncate">Modelo 3D da Estrutura</span>
            </h2>
            <button
              onClick={() => onNavigate('modelagem3d')}
              className="text-[11px] text-sky-400 hover:text-sky-300 whitespace-nowrap"
            >
              Abrir estúdio
            </button>
          </div>
          <div className="flex-1">
            <StructuralViewer3D
              estrutura={activeProperty.estrutura}
              directionResult={latestSimulation?.resultadoCritico}
              compact
              onExpand={() => onNavigate('modelagem3d')}
            />
          </div>
        </div>
      </section>

      {/* Bottom 3-Column Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        {/* Gráfico Velocidade x Período de Retorno */}
        <div className="lg:col-span-4 sygma-card p-4 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="font-display font-semibold text-sm text-white">
              Velocidade × Período de Retorno
            </h2>
            <button
              onClick={() => onNavigate('historico')}
              className="text-[11px] text-sky-400 hover:text-sky-300 whitespace-nowrap"
            >
              Detalhes
            </button>
          </div>
          <div className="flex-1 min-h-[175px]">
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={returnCurve} margin={{ top: 10, right: 14, left: -16, bottom: 2 }}>
                <CartesianGrid stroke="rgba(56,189,248,0.12)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="returnPeriodYears"
                  stroke="#94a3b8"
                  fontSize={11}
                  tickLine={false}
                />
                <YAxis
                  stroke="#94a3b8"
                  fontSize={11}
                  tickLine={false}
                  domain={[0, 'dataMax + 10']}
                  unit=" "
                />
                <Tooltip
                  contentStyle={{
                    background: '#071224',
                    border: '1px solid rgba(56,189,248,0.35)',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(v: unknown) => [`${Number(v).toFixed(1)} m/s`, 'Velocidade']}
                  labelFormatter={(l) => `Retorno: ${l} anos`}
                />
                <Line
                  type="monotone"
                  dataKey="nbrReferenceMs"
                  stroke="#f97316"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#f97316', stroke: '#fff', strokeWidth: 1.5 }}
                  activeDot={{ r: 6 }}
                />
                {t50 && (
                  <ReferenceDot
                    x={50}
                    y={t50.nbrReferenceMs}
                    r={6}
                    fill="#fb923c"
                    stroke="#fff"
                    strokeWidth={2}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center justify-between text-[10.5px] text-slate-400 mt-1 tabular-nums">
            <span>Período de retorno (anos) · V50 = V0</span>
            <span className="text-orange-400 font-mono font-semibold">
              {t50 ? `${t50.nbrReferenceMs.toFixed(1)} m/s` : '—'}
            </span>
          </div>
        </div>

        {/* Status da Última Simulação */}
        <div className="lg:col-span-5 sygma-card p-4 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="font-display font-semibold text-sm text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              Status da Última Simulação
            </h2>
            {latestSimulation && (
              <span className="text-[10.5px] font-mono text-slate-400 tabular-nums">
                {latestSimulation.hashReprodutibilidade}
              </span>
            )}
          </div>

          {latestSimulation ? (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center flex-1">
              <div className="sm:col-span-7 space-y-2.5">
                <div className="px-3 py-1.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-medium">
                  Simulação concluída · {latestSimulation.norma}
                </div>
                <div className="space-y-1.5 text-xs text-slate-300">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <span className="tabular-nums">Data: {formattedDate}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <span className="truncate">Imóvel: {latestSimulation.propertyNome}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Wind className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <span className="tabular-nums">
                      Vk Máxima: <strong className="text-white">{latestSimulation.vkMs.toFixed(1)} m/s</strong> ({latestSimulation.direcaoCritica})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Activity className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                    <span className="truncate">
                      Estado Preliminar:{' '}
                      <strong className={DAMAGE_LEVEL_INFO[latestSimulation.damageLevel].bgClass}>
                        {latestSimulation.damageLevel} – {latestSimulation.damageLabel}
                      </strong>
                    </span>
                  </div>
                </div>
              </div>
              <div className="sm:col-span-5">
                <DamageGauge level={latestSimulation.damageLevel} label={latestSimulation.damageLabel} />
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-sm text-slate-400 py-6">
              Nenhuma simulação executada ainda.
              <button
                onClick={onStartWizard}
                className="mt-3 px-4 py-1.5 rounded-md bg-orange-500 text-white text-xs font-semibold hover:bg-orange-400"
              >
                Executar primeira simulação
              </button>
            </div>
          )}
        </div>

        {/* CTA Card: NOVA ANÁLISE DE VENTO */}
        <div
          className="lg:col-span-3 rounded-xl border border-orange-500/35 p-5 flex flex-col items-center justify-between text-center relative overflow-hidden"
          style={{
            background:
              'radial-gradient(circle at 50% 25%, rgba(14,165,233,0.22) 0%, rgba(7,20,40,0.96) 65%, #050b17 100%)',
          }}
        >
          <div>
            <div className="font-display font-extrabold italic text-xl md:text-2xl leading-tight text-white tracking-tight">
              NOVA ANÁLISE
              <br />
              <span className="text-orange-400">DE VENTO</span>
            </div>
            <p className="text-[11px] text-slate-300 mt-1.5">
              Fluxo completo NBR 6123 · 16 direções · 3D · PDF
            </p>
          </div>

          <button
            onClick={onStartWizard}
            className="my-4 w-44 max-w-full py-3.5 rounded-full bg-gradient-to-r from-[#f97316] via-[#fb923c] to-[#ea580c] hover:brightness-110 active:scale-[0.98] transition-all flex items-center justify-center text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            aria-label="Iniciar nova análise de vento"
          >
            <Play className="w-7 h-7 fill-white ml-1" />
          </button>

          <div className="grid grid-cols-3 gap-2 w-full text-[10px] text-slate-200 pt-2 border-t border-sky-400/15">
            <div className="flex flex-col items-center gap-1">
              <ShieldCheck className="w-4 h-4 text-sky-400" />
              <span className="leading-tight">Mais Segurança</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <BarChart3 className="w-4 h-4 text-sky-400" />
              <span className="leading-tight">Menos Riscos</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <Lightbulb className="w-4 h-4 text-orange-400" />
              <span className="leading-tight">Decisões Inteligentes</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
