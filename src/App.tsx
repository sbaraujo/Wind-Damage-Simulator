import { useEffect, useMemo, useState } from 'react';
import { Menu, Building2, User, Play, WifiOff } from 'lucide-react';
import {
  Analyst,
  AppSettings,
  HistoricalEvent,
  IssuedReport,
  NavSection,
  Property,
  WeatherDataset,
} from './types/sygma';
import { SygmaState, loadInitialState, resetState, saveState } from './services/storage';
import { ENGINE_VERSION, runFullSimulation } from './engine/nbr6123';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './views/DashboardView';
import { ImoveisView } from './views/ImoveisView';
import { GeoView } from './views/GeoView';
import { AnalistasView } from './views/AnalistasView';
import { MeteorologiaView } from './views/MeteorologiaView';
import { BibliotecaView } from './views/BibliotecaView';
import { Modelagem3DView } from './views/Modelagem3DView';
import { CalculosView } from './views/CalculosView';
import { AnaliseEstruturalView } from './views/AnaliseEstruturalView';
import { FalhasView } from './views/FalhasView';
import { ConsequenciasView } from './views/ConsequenciasView';
import { ProbabilisticaView } from './views/ProbabilisticaView';
import { MapasRiscoView } from './views/MapasRiscoView';
import { RelatoriosView } from './views/RelatoriosView';
import { EventosView } from './views/EventosView';
import { ConfigAuditoriaView } from './views/ConfigAuditoriaView';
import { ManualView } from './views/ManualView';
import { ValidacaoAuditoriaView } from './views/ValidacaoAuditoriaView';
import { NewAnalysisWizard } from './views/NewAnalysisWizard';
import { useOnlineStatus } from './hooks/usePWA';

export default function App() {
  const [state, setState] = useState<SygmaState>(() => loadInitialState());
  const [section, setSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);
  const isOnline = useOnlineStatus();

  useEffect(() => {
    saveState(state);
  }, [state]);

  const activeProperty = useMemo(
    () => state.properties.find((p) => p.id === state.activePropertyId) ?? state.properties[0],
    [state.properties, state.activePropertyId]
  );

  const activeAnalyst = useMemo(
    () => state.analysts.find((a) => a.id === state.activeAnalystId) ?? state.analysts[0],
    [state.analysts, state.activeAnalystId]
  );

  const activeWeather = state.weatherByProperty[activeProperty.id];

  const latestSimulation = useMemo(
    () => state.simulations.find((s) => s.propertyId === activeProperty.id) ?? state.simulations[0],
    [state.simulations, activeProperty.id]
  );

  const pushAudit = (prev: SygmaState, modulo: string, acao: string, detalhes: string) => ({
    auditLog: [
      {
        id: `aud-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        timestamp: new Date().toISOString(),
        usuario: activeAnalyst.nomeCompleto,
        modulo,
        acao,
        detalhes,
      },
      ...prev.auditLog.slice(0, 99),
    ],
  });

  const handleUpdateProperty = (updated: Property) => {
    setState((prev) => ({
      ...prev,
      properties: prev.properties.map((p) => (p.id === updated.id ? updated : p)),
    }));
  };

  const handleSaveProperty = (prop: Property, isNew: boolean) => {
    setState((prev) => ({
      ...prev,
      properties: isNew
        ? [prop, ...prev.properties]
        : prev.properties.map((p) => (p.id === prop.id ? prop : p)),
      activePropertyId: prop.id,
      ...pushAudit(prev, 'Cadastro de Imóveis', isNew ? 'Criação' : 'Atualização', `${prop.nomeEmpreendimento} (${prop.municipio}/${prop.estado})`),
    }));
  };

  const handleDeleteProperty = (id: string) => {
    setState((prev) => {
      if (prev.properties.length <= 1) return prev;
      const remaining = prev.properties.filter((p) => p.id !== id);
      return {
        ...prev,
        properties: remaining,
        activePropertyId: remaining[0].id,
        ...pushAudit(prev, 'Cadastro de Imóveis', 'Exclusão', `Imóvel ${id} removido.`),
      };
    });
  };

  const handleRunSimulation = (targetProp: Property = activeProperty) => {
    const annual = state.weatherByProperty[targetProp.id]?.annualMaximaMs.map((a) => a.maxGustMs);
    const snap = runFullSimulation(targetProp, activeAnalyst.id, activeAnalyst.nomeCompleto, annual);
    setState((prev) => ({
      ...prev,
      properties: prev.properties.map((p) => (p.id === targetProp.id ? targetProp : p)),
      activePropertyId: targetProp.id,
      simulations: [snap, ...prev.simulations],
      ...pushAudit(
        prev,
        'Motor NBR 6123',
        'Simulação 16 direções',
        `${targetProp.nomeEmpreendimento} · Vk=${snap.vkMs.toFixed(1)} m/s (${snap.direcaoCritica}) · ${snap.damageLevel} · ${snap.hashReprodutibilidade}`
      ),
    }));
  };

  const handleSaveWeather = (dataset: WeatherDataset) => {
    setState((prev) => ({
      ...prev,
      weatherByProperty: { ...prev.weatherByProperty, [dataset.propertyId]: dataset },
      ...pushAudit(prev, 'Meteorologia', 'Dados atualizados', `${dataset.source} (${dataset.records.length} registros)`),
    }));
  };

  const handleAddAnalyst = (analyst: Analyst) => {
    setState((prev) => ({
      ...prev,
      analysts: [...prev.analysts, analyst],
      ...pushAudit(prev, 'Analistas', 'Cadastro', `${analyst.nomeCompleto} (${analyst.perfil})`),
    }));
  };

  const handleUpdateAnalyst = (analyst: Analyst) => {
    setState((prev) => ({
      ...prev,
      analysts: prev.analysts.map((a) => (a.id === analyst.id ? analyst : a)),
      ...pushAudit(prev, 'Analistas', 'Atualização', `${analyst.nomeCompleto} (${analyst.perfil})`),
    }));
  };

  const handleDeleteAnalyst = (id: string) => {
    setState((prev) => {
      if (prev.analysts.length <= 1) return prev;
      const target = prev.analysts.find((a) => a.id === id);
      const remaining = prev.analysts.filter((a) => a.id !== id);
      return {
        ...prev,
        analysts: remaining,
        activeAnalystId: prev.activeAnalystId === id ? remaining[0].id : prev.activeAnalystId,
        ...pushAudit(prev, 'Analistas', 'Exclusão', `Analista ${target?.nomeCompleto ?? id} removido.`),
      };
    });
  };

  const handleRestoreBackup = (restored: SygmaState) => {
    setState({
      ...restored,
      activePropertyId:
        restored.properties.find((p) => p.id === restored.activePropertyId)?.id ??
        restored.properties[0].id,
      activeAnalystId:
        restored.analysts.find((a) => a.id === restored.activeAnalystId)?.id ??
        restored.analysts[0].id,
      auditLog: [
        {
          id: `aud-${Date.now()}`,
          timestamp: new Date().toISOString(),
          usuario: restored.analysts[0]?.nomeCompleto ?? 'Sistema',
          modulo: 'Configurações',
          acao: 'Restauração de Backup',
          detalhes: `${restored.properties.length} imóveis, ${restored.analysts.length} analistas e ${restored.simulations?.length ?? 0} simulações carregados.`,
        },
        ...(restored.auditLog ?? []).slice(0, 99),
      ],
    });
  };

  const handleRecordReport = (rep: IssuedReport) => {
    setState((prev) => ({
      ...prev,
      reports: [rep, ...prev.reports],
      ...pushAudit(prev, 'Relatórios', `Emissão ${rep.formato}`, `${rep.codigoUnico} — ${rep.propertyNome}`),
    }));
  };

  const handleAddEvent = (ev: HistoricalEvent) => {
    setState((prev) => ({
      ...prev,
      events: [ev, ...prev.events],
      ...pushAudit(prev, 'Banco de Eventos', 'Novo evento', `${ev.titulo} (${ev.municipio}/${ev.estado})`),
    }));
  };

  const handleUpdateSettings = (settings: AppSettings) => {
    setState((prev) => ({
      ...prev,
      settings,
      ...pushAudit(prev, 'Configurações', 'Atualização', `Unidades: ${settings.unidadeVelocidade}, ${settings.unidadePressao}, ${settings.unidadeForca}`),
    }));
  };

  return (
    <div className="min-h-screen flex bg-[#050b17] text-slate-100 sygma-grid-bg">
      <Sidebar
        active={section}
        onSelect={setSection}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean compact top bar */}
        <header className="sticky top-0 z-30 h-14 px-4 md:px-6 bg-[#071020]/95 border-b border-sky-400/15 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-300 hover:text-white rounded-md"
              aria-label="Abrir menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="w-4 h-4 text-sky-400 shrink-0 hidden sm:block" />
              <select
                value={activeProperty.id}
                onChange={(e) => setState((prev) => ({ ...prev, activePropertyId: e.target.value }))}
                aria-label="Selecionar imóvel ativo"
                className="bg-[#050b17] border border-sky-400/20 rounded-md px-2.5 py-1.5 text-xs text-slate-100 max-w-[260px] truncate focus:outline-none focus:border-sky-400"
              >
                {state.properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nomeEmpreendimento} ({p.estado})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-300 whitespace-nowrap">
              <User className="w-3.5 h-3.5 text-sky-400" />
              <span>{activeAnalyst.nomeCompleto}</span>
            </div>
            <button
              onClick={() => setWizardOpen(true)}
              className="px-3.5 py-1.5 rounded-md bg-orange-500 hover:bg-orange-400 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Play className="w-3 h-3 fill-white" /> Nova Análise
            </button>
          </div>
        </header>

        {/* Main Workspace Content */}
        <main className="flex-1 p-4 md:p-5 lg:p-6 max-w-[1600px] w-full mx-auto">
          {!isOnline && (
            <div className="mb-4 px-3.5 py-2 rounded-md bg-amber-950/60 border border-amber-500/35 text-xs text-amber-200 flex items-center gap-2 no-print">
              <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Modo Offline ativo — cálculos ABNT NBR 6123, simulação 3D, mapa do Brasil, manual ilustrado e geração de PDFs continuam funcionando com salvamento local.
              </span>
            </div>
          )}
          {section === 'dashboard' && (
            <DashboardView
              properties={state.properties}
              activeProperty={activeProperty}
              simulations={state.simulations}
              latestSimulation={latestSimulation}
              weather={activeWeather}
              reportsCount={state.reports.length}
              eventsCount={state.events.length}
              onNavigate={setSection}
              onStartWizard={() => setWizardOpen(true)}
            />
          )}
          {section === 'imoveis' && (
            <ImoveisView
              properties={state.properties}
              activeProperty={activeProperty}
              onSelectProperty={(id) => setState((prev) => ({ ...prev, activePropertyId: id }))}
              onSaveProperty={handleSaveProperty}
              onUpdateProperty={handleUpdateProperty}
              onDeleteProperty={handleDeleteProperty}
              onGoToGeo={() => setSection('georreferenciamento')}
            />
          )}
          {section === 'georreferenciamento' && (
            <GeoView
              properties={state.properties}
              activeProperty={activeProperty}
              onSelectProperty={(id) => setState((prev) => ({ ...prev, activePropertyId: id }))}
              onUpdateProperty={handleUpdateProperty}
            />
          )}
          {section === 'analistas' && (
            <AnalistasView
              analysts={state.analysts}
              activeAnalystId={activeAnalyst.id}
              onSelectActive={(id) => setState((prev) => ({ ...prev, activeAnalystId: id }))}
              onAddAnalyst={handleAddAnalyst}
              onUpdateAnalyst={handleUpdateAnalyst}
              onDeleteAnalyst={handleDeleteAnalyst}
            />
          )}
          {(section === 'meteorologia' || section === 'historico') && (
            <MeteorologiaView
              mode={section}
              activeProperty={activeProperty}
              weather={activeWeather}
              onSaveWeather={handleSaveWeather}
            />
          )}
          {section === 'biblioteca' && (
            <BibliotecaView
              activeProperty={activeProperty}
              onApplyTemplate={(updated) => {
                handleUpdateProperty(updated);
                handleRunSimulation(updated);
                setSection('modelagem3d');
              }}
            />
          )}
          {section === 'modelagem3d' && (
            <Modelagem3DView
              activeProperty={activeProperty}
              latestSimulation={latestSimulation}
              activeAnalyst={activeAnalyst}
              onApplyOptimizedSections={(updated, summary) => {
                handleUpdateProperty(updated);
                handleRunSimulation(updated);
                setState((prev) => ({
                  ...prev,
                  ...pushAudit(prev, 'Otimização Metálica 3D', 'Perfis Aplicados', `${updated.nomeEmpreendimento} · ${summary}`),
                }));
              }}
              onRecordReport={handleRecordReport}
            />
          )}
          {(section === 'calculos' || section === 'simulacao') && (
            <CalculosView
              mode={section}
              activeProperty={activeProperty}
              latestSimulation={latestSimulation}
              onUpdateProperty={handleUpdateProperty}
              onRunSimulation={() => handleRunSimulation(activeProperty)}
            />
          )}
          {section === 'estrutural' && (
            <AnaliseEstruturalView activeProperty={activeProperty} latestSimulation={latestSimulation} />
          )}
          {section === 'falhas' && <FalhasView latestSimulation={latestSimulation} />}
          {section === 'consequencias' && (
            <ConsequenciasView activeProperty={activeProperty} onUpdateProperty={handleUpdateProperty} />
          )}
          {section === 'probabilistica' && <ProbabilisticaView activeProperty={activeProperty} />}
          {section === 'mapas' && (
            <MapasRiscoView properties={state.properties} activeProperty={activeProperty} />
          )}
          {section === 'relatorios' && (
            <RelatoriosView
              simulations={state.simulations}
              properties={state.properties}
              analysts={state.analysts}
              activeAnalyst={activeAnalyst}
              reports={state.reports}
              onRecordReport={handleRecordReport}
            />
          )}
          {section === 'eventos' && <EventosView events={state.events} onAddEvent={handleAddEvent} />}
          {section === 'validacao' && (
            <ValidacaoAuditoriaView activeProperty={activeProperty} latestSimulation={latestSimulation} />
          )}
          {section === 'manual' && <ManualView />}
          {(section === 'configuracoes' || section === 'auditoria') && (
            <ConfigAuditoriaView
              mode={section}
              state={state}
              onUpdateSettings={handleUpdateSettings}
              onRestoreBackup={handleRestoreBackup}
              onResetAll={() => {
                setState(resetState());
                setSection('dashboard');
              }}
            />
          )}
        </main>

        {/* Quiet technical footer */}
        <footer className="px-4 md:px-6 py-2.5 border-t border-sky-400/10 bg-[#071020] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <div>
            Motor: {ENGINE_VERSION} · Referência: ABNT NBR 6123:2023 · Persistência local no navegador
          </div>
          <div className="text-sky-400/90 font-medium">
            SYGMA Wind Damage — Engenharia a favor da vida
          </div>
        </footer>
      </div>

      {wizardOpen && (
        <NewAnalysisWizard
          properties={state.properties}
          activeProperty={activeProperty}
          onClose={() => setWizardOpen(false)}
          onExecute={(updated) => {
            handleRunSimulation(updated);
            setWizardOpen(false);
            setSection('calculos');
          }}
        />
      )}
    </div>
  );
}
