import React, { useEffect, useState } from 'react';
import { Plus, Save, Trash2, CheckCircle2, MapPin, LocateFixed, Loader2 } from 'lucide-react';
import { Opening, Property, StructuralTypology } from '../types/sygma';
import { BRAZIL_STATES_WIND, MATERIAL_PRESETS, STRUCTURAL_TEMPLATES } from '../engine/brazilWindData';
import { COMPASS_DIRECTIONS, CompassDirection16, RoughnessCategory } from '../types/sygma';
import { geocodeLocation } from '../services/geoLookup';

interface ImoveisViewProps {
  properties: Property[];
  activeProperty: Property;
  onSelectProperty: (id: string) => void;
  onSaveProperty: (prop: Property, isNew: boolean) => void;
  onUpdateProperty?: (prop: Property) => void;
  onDeleteProperty: (id: string) => void;
  onGoToGeo: () => void;
}

export const ImoveisView: React.FC<ImoveisViewProps> = ({
  properties,
  activeProperty,
  onSelectProperty,
  onSaveProperty,
  onUpdateProperty,
  onDeleteProperty,
  onGoToGeo,
}) => {
  const [form, setForm] = useState<Property>(() => structuredClone(activeProperty));
  const [tab, setTab] = useState<'identificacao' | 'estrutura' | 'aberturas' | 'conservacao'>('identificacao');
  const [isCreating, setIsCreating] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [geoBusy, setGeoBusy] = useState(false);
  const [geoMsg, setGeoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isCreating && activeProperty.id !== form.id) {
      setForm(structuredClone(activeProperty));
      setGeoMsg(null);
    }
  }, [activeProperty.id, isCreating]);

  // Sincroniza coordenadas/altitude quando atualizadas a partir do mapa (GeoView)
  useEffect(() => {
    if (!isCreating && activeProperty.id === form.id) {
      setForm((prev) => {
        if (
          prev.latitude === activeProperty.latitude &&
          prev.longitude === activeProperty.longitude &&
          prev.altitudeM === activeProperty.altitudeM
        ) {
          return prev;
        }
        return {
          ...prev,
          latitude: activeProperty.latitude,
          longitude: activeProperty.longitude,
          altitudeM: activeProperty.altitudeM,
        };
      });
    }
  }, [activeProperty.latitude, activeProperty.longitude, activeProperty.altitudeM, activeProperty.id, isCreating]);

  const updateGeoField = (patch: Partial<Pick<Property, 'latitude' | 'longitude' | 'altitudeM'>>) => {
    setForm((prev) => {
      const next: Property = {
        ...prev,
        ...patch,
        atualizadoEm: new Date().toISOString(),
      };
      // Se já é um imóvel existente, reflete imediatamente no estado global e no mapa
      if (!isCreating && onUpdateProperty) {
        onUpdateProperty(next);
      }
      return next;
    });
  };

  const handleLookupCoords = async () => {
    const query = [form.municipio, form.estado].filter(Boolean).join(', ');
    if (!query.trim()) return;
    setGeoBusy(true);
    setGeoMsg(null);
    try {
      const found = await geocodeLocation(query);
      if (!found) {
        setGeoMsg('Busca online indisponível. Digite Lat, Lon e Alt manualmente ou ajuste no mapa.');
      } else {
        updateGeoField({
          latitude: found.latitude,
          longitude: found.longitude,
          ...(found.altitudeM !== undefined ? { altitudeM: found.altitudeM } : {}),
        });
        setGeoMsg(
          `Coordenadas atualizadas para ${found.displayName ?? query}${
            found.altitudeM !== undefined ? ` (Alt ${found.altitudeM} m)` : ''
          }.`
        );
      }
    } finally {
      setGeoBusy(false);
    }
  };

  const loadProp = (p: Property) => {
    setForm(structuredClone(p));
    setIsCreating(false);
    onSelectProperty(p.id);
    setSavedMsg(null);
  };

  const handleNew = () => {
    const tpl = structuredClone(STRUCTURAL_TEMPLATES[0].defaults);
    const rough = {} as Record<CompassDirection16, RoughnessCategory>;
    COMPASS_DIRECTIONS.forEach((d) => (rough[d] = 'III'));
    setForm({
      id: `prop-${Date.now()}`,
      nomeEmpreendimento: 'Novo Empreendimento',
      razaoSocial: '',
      endereco: '',
      municipio: 'São Paulo',
      estado: 'SP',
      cep: '',
      tipoAtividade: 'Industrial / Logística',
      anoConstrucao: new Date().getFullYear(),
      areaConstruidaM2: tpl.comprimentoM * tpl.larguraM,
      pavimentos: 1,
      latitude: -23.5505,
      longitude: -46.6333,
      altitudeM: 760,
      exposicaoGeografica: 'Área urbana/industrial',
      obstaculosProximos: '',
      edificacoesVizinhas: '',
      rugosidadeSetores: rough,
      estacaoRef: 'INMET A701',
      distanciaEstacaoKm: 12,
      estrutura: tpl,
      vento: {
        norma: 'ABNT NBR 6123:2023',
        v0Ms: 40,
        s1Topografia: 1.0,
        s1Descricao: 'plano',
        categoriaRugosidade: 'III',
        classeEdificacao: 'B',
        grupoS3: 2,
        s3Valor: 1.0,
        densidadeArKgM3: 1.225,
        cpiCenario: 'auto_aberturas',
        cpiManual: 0.2,
        fatorSegurancaCombinacao: 1.4,
      },
      consequencias: {
        funcionarios: 30,
        clientesPico: 5,
        visitantes: 4,
        terceirizados: 8,
        turnosDia: 1,
        valorImovelBRL: 5000000,
        valorEquipamentosBRL: 2000000,
        valorEstoquesBRL: 2000000,
        valorInstalacoesBRL: 800000,
        faturamentoDiarioBRL: 100000,
        rotaFugaPrincipal: 'Acesso frontal e saída lateral',
        tempoEvacuacaoMin: 4,
      },
      isReferenceExample: false,
      atualizadoEm: new Date().toISOString(),
    });
    setIsCreating(true);
    setTab('identificacao');
    setSavedMsg(null);
  };

  const handleSave = () => {
    const updated: Property = {
      ...form,
      areaConstruidaM2: Math.round(form.estrutura.comprimentoM * form.estrutura.larguraM),
      isReferenceExample: false,
      atualizadoEm: new Date().toISOString(),
    };
    onSaveProperty(updated, isCreating);
    setIsCreating(false);
    setSavedMsg('Imóvel salvo com sucesso no cadastro local.');
    setTimeout(() => setSavedMsg(null), 3500);
  };

  const addOpening = () => {
    const next: Opening = {
      id: `ab-${Date.now()}`,
      tipo: 'portao',
      fachada: 'barlavento',
      areaM2: 18,
      permeabilidade: 0.85,
      dominante: false,
      condicaoOperacional: 'parcial',
    };
    setForm((prev) => ({
      ...prev,
      estrutura: { ...prev.estrutura, aberturas: [...prev.estrutura.aberturas, next] },
    }));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-white">Cadastro de Imóveis</h1>
          <p className="text-xs text-slate-400">Identificação, geometria, materiais, aberturas e estado de conservação.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleNew}
            className="px-3.5 py-2 rounded-md bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Novo Imóvel
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 rounded-md bg-orange-500 hover:bg-orange-400 text-xs font-semibold text-white flex items-center gap-1.5"
          >
            <Save className="w-4 h-4" /> Salvar Alterações
          </button>
        </div>
      </div>

      {savedMsg && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-emerald-950/60 border border-emerald-500/35 text-xs text-emerald-300">
          <CheckCircle2 className="w-4 h-4" /> {savedMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Lista lateral de imóveis */}
        <div className="lg:col-span-4 sygma-card p-3 space-y-2 h-fit">
          <div className="text-xs font-semibold text-slate-300 px-1 pb-1 border-b border-sky-400/15">
            Imóveis Registrados ({properties.length})
          </div>
          {properties.map((p) => (
            <button
              key={p.id}
              onClick={() => loadProp(p)}
              className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                !isCreating && form.id === p.id
                  ? 'bg-sky-500/15 border-sky-400/45 text-white'
                  : 'bg-[#060f1e] border-transparent hover:border-sky-400/20 text-slate-300'
              }`}
            >
              <div className="font-semibold text-xs truncate">{p.nomeEmpreendimento}</div>
              <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                {p.municipio}/{p.estado} · {p.estrutura.comprimentoM}×{p.estrutura.larguraM} m · V0 {p.vento.v0Ms} m/s
              </div>
              {p.isReferenceExample && (
                <div className="text-[10px] text-amber-400/90 mt-0.5">Exemplo de referência</div>
              )}
            </button>
          ))}
        </div>

        {/* Formulário técnico */}
        <div className="lg:col-span-8 sygma-card p-4 space-y-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#050b17] rounded-lg border border-sky-400/15 w-fit">
            {(
              [
                ['identificacao', 'Identificação'],
                ['estrutura', 'Geometria & Material'],
                ['aberturas', 'Aberturas (Cpi)'],
                ['conservacao', 'Conservação'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                  tab === id ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'identificacao' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="text-slate-300 sm:col-span-2">
                Nome do Empreendimento
                <input
                  value={form.nomeEmpreendimento}
                  onChange={(e) => setForm({ ...form, nomeEmpreendimento: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-md bg-[#050b17] border border-sky-400/20 text-white"
                />
              </label>
              <label className="text-slate-300">
                Razão Social
                <input
                  value={form.razaoSocial}
                  onChange={(e) => setForm({ ...form, razaoSocial: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-md bg-[#050b17] border border-sky-400/20 text-white"
                />
              </label>
              <label className="text-slate-300">
                Tipo de Atividade
                <input
                  value={form.tipoAtividade}
                  onChange={(e) => setForm({ ...form, tipoAtividade: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-md bg-[#050b17] border border-sky-400/20 text-white"
                />
              </label>
              <label className="text-slate-300 sm:col-span-2">
                Endereço
                <input
                  value={form.endereco}
                  onChange={(e) => setForm({ ...form, endereco: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-md bg-[#050b17] border border-sky-400/20 text-white"
                />
              </label>
              <label className="text-slate-300">
                Município
                <input
                  value={form.municipio}
                  onChange={(e) => setForm({ ...form, municipio: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-md bg-[#050b17] border border-sky-400/20 text-white"
                />
              </label>
              <label className="text-slate-300">
                UF (atualiza V0 de referência)
                <select
                  value={form.estado}
                  onChange={(e) => {
                    const uf = e.target.value;
                    const st = BRAZIL_STATES_WIND.find((s) => s.uf === uf);
                    setForm({
                      ...form,
                      estado: uf,
                      vento: { ...form.vento, v0Ms: st?.v0CapitalMs ?? form.vento.v0Ms },
                      estacaoRef: st?.estacaoInmetRef ?? form.estacaoRef,
                    });
                  }}
                  className="mt-1 w-full px-3 py-2 rounded-md bg-[#050b17] border border-sky-400/20 text-white"
                >
                  {BRAZIL_STATES_WIND.map((s) => (
                    <option key={s.uf} value={s.uf}>
                      {s.uf} — {s.nome} (V0 ref: {s.v0MinMs}–{s.v0MaxMs} m/s)
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-slate-300">
                CEP
                <input
                  value={form.cep}
                  onChange={(e) => setForm({ ...form, cep: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-md bg-[#050b17] border border-sky-400/20 text-white font-mono"
                />
              </label>
              <label className="text-slate-300">
                Ano de Construção
                <input
                  type="number"
                  value={form.anoConstrucao}
                  onChange={(e) => setForm({ ...form, anoConstrucao: parseInt(e.target.value, 10) || 2020 })}
                  className="mt-1 w-full px-3 py-2 rounded-md bg-[#050b17] border border-sky-400/20 text-white font-mono tabular-nums"
                />
              </label>
              <div className="sm:col-span-2 p-3 rounded-lg bg-[#050b17] border border-sky-400/20 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-sky-300">
                    Geolocalização (editável e sincronizada com o mapa)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleLookupCoords}
                      disabled={geoBusy}
                      className="text-[11px] px-2.5 py-1 rounded bg-sky-600/25 hover:bg-sky-600/40 border border-sky-400/30 text-sky-300 flex items-center gap-1 disabled:opacity-60"
                    >
                      {geoBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <LocateFixed className="w-3 h-3" />}
                      Buscar por {form.municipio || 'município'}/{form.estado}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!isCreating && onUpdateProperty) {
                          onUpdateProperty({ ...form, atualizadoEm: new Date().toISOString() });
                        }
                        onGoToGeo();
                      }}
                      className="text-xs text-orange-400 hover:text-orange-300 flex items-center gap-1 font-medium"
                    >
                      <MapPin className="w-3.5 h-3.5" /> Ajustar no mapa
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <label className="text-[11px] text-slate-400">
                    Latitude (°)
                    <input
                      type="number"
                      step="0.00001"
                      min={-90}
                      max={90}
                      value={form.latitude}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (Number.isFinite(v)) {
                          updateGeoField({ latitude: Math.max(-90, Math.min(90, Number(v.toFixed(5)))) });
                        }
                      }}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-md bg-[#071224] border border-sky-400/25 text-white font-mono tabular-nums text-xs"
                    />
                  </label>
                  <label className="text-[11px] text-slate-400">
                    Longitude (°)
                    <input
                      type="number"
                      step="0.00001"
                      min={-180}
                      max={180}
                      value={form.longitude}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (Number.isFinite(v)) {
                          updateGeoField({ longitude: Math.max(-180, Math.min(180, Number(v.toFixed(5)))) });
                        }
                      }}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-md bg-[#071224] border border-sky-400/25 text-white font-mono tabular-nums text-xs"
                    />
                  </label>
                  <label className="text-[11px] text-slate-400">
                    Altitude (m)
                    <input
                      type="number"
                      step="1"
                      min={-50}
                      max={6000}
                      value={form.altitudeM}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (Number.isFinite(v)) {
                          updateGeoField({ altitudeM: Math.round(v) });
                        }
                      }}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-md bg-[#071224] border border-sky-400/25 text-white font-mono tabular-nums text-xs"
                    />
                  </label>
                </div>
                {geoMsg && <div className="text-[11px] text-emerald-300">{geoMsg}</div>}
              </div>
            </div>
          )}

          {tab === 'estrutura' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <label className="text-slate-300 col-span-2 sm:col-span-1">
                Tipologia
                <select
                  value={form.estrutura.tipologia}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      estrutura: { ...form.estrutura, tipologia: e.target.value as StructuralTypology },
                    })
                  }
                  className="mt-1 w-full px-2.5 py-2 rounded-md bg-[#050b17] border border-sky-400/20 text-white"
                >
                  <option value="portico_metalico">Pórtico metálico</option>
                  <option value="trelica_metalica">Treliça metálica</option>
                  <option value="concreto_pre_moldado">Concreto pré-moldado</option>
                  <option value="concreto_moldado">Concreto moldado</option>
                  <option value="madeira">Madeira</option>
                  <option value="mista">Estrutura mista</option>
                </select>
              </label>
              <label className="text-slate-300 col-span-2">
                Material Principal
                <select
                  value={Object.keys(MATERIAL_PRESETS).find((k) => MATERIAL_PRESETS[k].nome === form.estrutura.materialPrincipal.nome) ?? 'aco_a572'}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      estrutura: { ...form.estrutura, materialPrincipal: MATERIAL_PRESETS[e.target.value] },
                    })
                  }
                  className="mt-1 w-full px-2.5 py-2 rounded-md bg-[#050b17] border border-sky-400/20 text-white"
                >
                  {Object.entries(MATERIAL_PRESETS).map(([key, mat]) => (
                    <option key={key} value={key}>
                      {mat.nome} (E={mat.moduloElasticidadeGPa} GPa, fy={mat.escoamentoMPa} MPa)
                    </option>
                  ))}
                </select>
              </label>
              {[
                ['Comprimento L (m)', 'comprimentoM'],
                ['Largura / Vão W (m)', 'larguraM'],
                ['Altura Pilares (m)', 'alturaPilaresM'],
                ['Inclinação (°)', 'inclinacaoGraus'],
                ['Nº Pórticos', 'numeroPorticos'],
                ['Vãos Transversais', 'numeroVaosTransversais'],
                ['Espaç. Terças (m)', 'espacamentoTercasM'],
                ['Espaç. Parafusos (cm)', 'espacamentoParafusosCm'],
                ['Prof. Fundação (m)', 'profundidadeFundacaoM'],
              ].map(([label, key]) => (
                <label key={key} className="text-slate-300">
                  {label}
                  <input
                    type="number"
                    step="0.1"
                    value={form.estrutura[key as keyof Property['estrutura']] as number}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        estrutura: {
                          ...form.estrutura,
                          [key]: parseFloat(e.target.value) || 0,
                        },
                      })
                    }
                    className="mt-1 w-full px-2.5 py-2 rounded-md bg-[#050b17] border border-sky-400/20 text-white font-mono tabular-nums"
                  />
                </label>
              ))}
              <label className="text-slate-300">
                Perfil Pilar
                <input
                  value={form.estrutura.perfilPilar}
                  onChange={(e) => setForm({ ...form, estrutura: { ...form.estrutura, perfilPilar: e.target.value } })}
                  className="mt-1 w-full px-2.5 py-2 rounded-md bg-[#050b17] border border-sky-400/20 text-white font-mono"
                />
              </label>
              <label className="text-slate-300">
                Perfil Viga / Tesoura
                <input
                  value={form.estrutura.perfilViga}
                  onChange={(e) => setForm({ ...form, estrutura: { ...form.estrutura, perfilViga: e.target.value } })}
                  className="mt-1 w-full px-2.5 py-2 rounded-md bg-[#050b17] border border-sky-400/20 text-white font-mono"
                />
              </label>
              <label className="text-slate-300">
                Tipo de Telha
                <select
                  value={form.estrutura.telhaTipo}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      estrutura: { ...form.estrutura, telhaTipo: e.target.value as Property['estrutura']['telhaTipo'] },
                    })
                  }
                  className="mt-1 w-full px-2.5 py-2 rounded-md bg-[#050b17] border border-sky-400/20 text-white"
                >
                  <option value="trapezoidal_050">Metálica Trapezoidal 0,50 mm</option>
                  <option value="trapezoidal_065">Metálica Trapezoidal 0,65 mm</option>
                  <option value="zipada">Metálica Zipada</option>
                  <option value="sanduiche_50mm">Painel Sanduíche 50 mm</option>
                  <option value="fibrocimento_6mm">Fibrocimento 6 mm</option>
                </select>
              </label>
            </div>
          )}

          {tab === 'aberturas' && (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Aberturas influenciam o coeficiente de pressão interna Cpi (ABNT NBR 6123).</span>
                <button
                  type="button"
                  onClick={addOpening}
                  className="px-3 py-1.5 rounded-md bg-sky-600 hover:bg-sky-500 text-white font-medium flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Adicionar
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-sky-400/20 text-slate-400">
                      <th className="py-2 pr-2">Tipo</th>
                      <th className="py-2 pr-2">Fachada</th>
                      <th className="py-2 pr-2">Área (m²)</th>
                      <th className="py-2 pr-2">Condição</th>
                      <th className="py-2 pr-2">Dominante</th>
                      <th className="py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {form.estrutura.aberturas.map((ab, idx) => (
                      <tr key={ab.id} className="border-b border-sky-400/10">
                        <td className="py-2 pr-2 capitalize">{ab.tipo}</td>
                        <td className="py-2 pr-2">
                          <select
                            value={ab.fachada}
                            onChange={(e) => {
                              const arr = [...form.estrutura.aberturas];
                              arr[idx] = { ...ab, fachada: e.target.value as Opening['fachada'] };
                              setForm({ ...form, estrutura: { ...form.estrutura, aberturas: arr } });
                            }}
                            className="px-2 py-1 rounded bg-[#050b17] border border-sky-400/20 text-white"
                          >
                            <option value="barlavento">Barlavento</option>
                            <option value="sotavento">Sotavento</option>
                            <option value="lateral_esq">Lateral Esq.</option>
                            <option value="lateral_dir">Lateral Dir.</option>
                            <option value="cobertura">Cobertura</option>
                          </select>
                        </td>
                        <td className="py-2 pr-2">
                          <input
                            type="number"
                            value={ab.areaM2}
                            onChange={(e) => {
                              const arr = [...form.estrutura.aberturas];
                              arr[idx] = { ...ab, areaM2: parseFloat(e.target.value) || 0 };
                              setForm({ ...form, estrutura: { ...form.estrutura, aberturas: arr } });
                            }}
                            className="w-20 px-2 py-1 rounded bg-[#050b17] border border-sky-400/20 text-white font-mono tabular-nums"
                          />
                        </td>
                        <td className="py-2 pr-2">
                          <select
                            value={ab.condicaoOperacional}
                            onChange={(e) => {
                              const arr = [...form.estrutura.aberturas];
                              arr[idx] = { ...ab, condicaoOperacional: e.target.value as Opening['condicaoOperacional'] };
                              setForm({ ...form, estrutura: { ...form.estrutura, aberturas: arr } });
                            }}
                            className="px-2 py-1 rounded bg-[#050b17] border border-sky-400/20 text-white"
                          >
                            <option value="fechada">Fechada</option>
                            <option value="parcial">Parcial</option>
                            <option value="aberta">Aberta</option>
                            <option value="rompivel">Rompível</option>
                          </select>
                        </td>
                        <td className="py-2 pr-2">
                          <input
                            type="checkbox"
                            checked={ab.dominante}
                            onChange={(e) => {
                              const arr = [...form.estrutura.aberturas];
                              arr[idx] = { ...ab, dominante: e.target.checked };
                              setForm({ ...form, estrutura: { ...form.estrutura, aberturas: arr } });
                            }}
                            className="accent-orange-500"
                          />
                        </td>
                        <td className="py-2 text-right">
                          <button
                            onClick={() =>
                              setForm({
                                ...form,
                                estrutura: {
                                  ...form.estrutura,
                                  aberturas: form.estrutura.aberturas.filter((x) => x.id !== ab.id),
                                },
                              })
                            }
                            className="p-1 text-slate-500 hover:text-red-400"
                            aria-label="Remover abertura"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'conservacao' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="text-slate-300">
                Idade da Estrutura (anos)
                <input
                  type="number"
                  value={form.estrutura.conservacao.idadeAnos}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      estrutura: {
                        ...form.estrutura,
                        conservacao: { ...form.estrutura.conservacao, idadeAnos: parseInt(e.target.value, 10) || 0 },
                      },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-md bg-[#050b17] border border-sky-400/20 text-white font-mono tabular-nums"
                />
              </label>
              <label className="text-slate-300">
                Nível de Corrosão (impacta resistência preliminar)
                <select
                  value={form.estrutura.conservacao.corrosao}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      estrutura: {
                        ...form.estrutura,
                        conservacao: {
                          ...form.estrutura.conservacao,
                          corrosao: e.target.value as Property['estrutura']['conservacao']['corrosao'],
                        },
                      },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-md bg-[#050b17] border border-sky-400/20 text-white"
                >
                  <option value="nenhuma">Nenhuma (fator 1,00)</option>
                  <option value="leve">Leve (fator 0,95)</option>
                  <option value="moderada">Moderada (fator 0,84)</option>
                  <option value="severa">Severa (fator 0,68)</option>
                </select>
              </label>
              <label className="text-slate-300 sm:col-span-2">
                Deteriorações e Danos Anteriores
                <textarea
                  rows={2}
                  value={form.estrutura.conservacao.deterioracao}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      estrutura: {
                        ...form.estrutura,
                        conservacao: { ...form.estrutura.conservacao, deterioracao: e.target.value },
                      },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-md bg-[#050b17] border border-sky-400/20 text-white"
                />
              </label>
              <label className="text-slate-300 sm:col-span-2">
                Histórico de Eventos de Vento
                <textarea
                  rows={2}
                  value={form.estrutura.conservacao.historicoEventosVento}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      estrutura: {
                        ...form.estrutura,
                        conservacao: { ...form.estrutura.conservacao, historicoEventosVento: e.target.value },
                      },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-md bg-[#050b17] border border-sky-400/20 text-white"
                />
              </label>
            </div>
          )}

          {!isCreating && properties.length > 1 && (
            <div className="pt-3 border-t border-sky-400/15 flex justify-end">
              <button
                onClick={() => {
                  onDeleteProperty(form.id);
                  const next = properties.find((p) => p.id !== form.id);
                  if (next) loadProp(next);
                }}
                className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> Excluir este imóvel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
