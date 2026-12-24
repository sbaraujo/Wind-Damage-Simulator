import React, { useState } from 'react';
import { X, ArrowRight, ArrowLeft, Play } from 'lucide-react';
import {
  BuildingClass,
  Property,
  RoughnessCategory,
  S3Group,
} from '../types/sygma';
import { STRUCTURAL_TEMPLATES } from '../engine/brazilWindData';
import { NBR6123_S3_GROUPS } from '../engine/nbr6123';

interface NewAnalysisWizardProps {
  properties: Property[];
  activeProperty: Property;
  onClose: () => void;
  onExecute: (updatedProperty: Property) => void;
}

export const NewAnalysisWizard: React.FC<NewAnalysisWizardProps> = ({
  properties,
  activeProperty,
  onClose,
  onExecute,
}) => {
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<Property>(() => structuredClone(activeProperty));

  const selectProperty = (id: string) => {
    const found = properties.find((p) => p.id === id);
    if (found) setDraft(structuredClone(found));
  };

  const applyTemplate = (templateId: string) => {
    const tpl = STRUCTURAL_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    setDraft((prev) => ({
      ...prev,
      estrutura: structuredClone(tpl.defaults),
      areaConstruidaM2: Math.round(tpl.defaults.comprimentoM * tpl.defaults.larguraM),
    }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
      <div className="w-full max-w-2xl bg-[#071224] border border-sky-400/30 rounded-xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-sky-400/15 bg-[#050c1a]">
          <div>
            <h2 className="font-display font-bold text-lg text-white">Nova Análise de Vento</h2>
            <p className="text-xs text-slate-400">
              Etapa {step} de 4 — Fluxo determinístico ABNT NBR 6123:2023 (16 direções)
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-white rounded-md" aria-label="Fechar">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step progress bar */}
        <div className="grid grid-cols-4 gap-1 px-5 py-2.5 bg-[#060f1e] border-b border-sky-400/10 text-[11px]">
          {['1. Imóvel', '2. Estrutura', '3. Parâmetros NBR 6123', '4. Revisão'].map((label, i) => (
            <div
              key={label}
              className={`pb-1.5 border-b-2 font-medium truncate ${
                step === i + 1
                  ? 'border-orange-500 text-orange-400'
                  : step > i + 1
                  ? 'border-emerald-500 text-emerald-400'
                  : 'border-slate-700 text-slate-500'
              }`}
            >
              {label}
            </div>
          ))}
        </div>

        {/* Body */}
        <div className="p-5 max-h-[65vh] overflow-y-auto space-y-4">
          {step === 1 && (
            <div className="space-y-3">
              <label className="block text-xs font-medium text-slate-300">
                Selecione o imóvel cadastrado
                <select
                  value={draft.id}
                  onChange={(e) => selectProperty(e.target.value)}
                  className="mt-1.5 w-full px-3 py-2 rounded-md bg-[#050b17] border border-sky-400/25 text-sm text-white"
                >
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nomeEmpreendimento} — {p.municipio}/{p.estado} (V0={p.vento.v0Ms} m/s)
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-[#050b17] border border-sky-400/15">
                  <div className="text-slate-400">Coordenadas</div>
                  <div className="font-mono text-white mt-0.5 tabular-nums">
                    {draft.latitude.toFixed(4)}, {draft.longitude.toFixed(4)}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#050b17] border border-sky-400/15">
                  <div className="text-slate-400">Estação de Referência</div>
                  <div className="text-white mt-0.5 truncate">{draft.estacaoRef}</div>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <label className="block text-xs font-medium text-slate-300">
                Modelo paramétrico base
                <select
                  value={draft.estrutura.templateId}
                  onChange={(e) => applyTemplate(e.target.value)}
                  className="mt-1.5 w-full px-3 py-2 rounded-md bg-[#050b17] border border-sky-400/25 text-sm text-white"
                >
                  {STRUCTURAL_TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.codigo} — {t.nome}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Comprimento (m)', key: 'comprimentoM' as const },
                  { label: 'Largura / Vão (m)', key: 'larguraM' as const },
                  { label: 'Altura pilares (m)', key: 'alturaPilaresM' as const },
                  { label: 'Inclinação (°)', key: 'inclinacaoGraus' as const },
                ].map((f) => (
                  <label key={f.key} className="text-xs text-slate-300">
                    {f.label}
                    <input
                      type="number"
                      step="0.5"
                      value={draft.estrutura[f.key]}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          estrutura: { ...prev.estrutura, [f.key]: Math.max(1, parseFloat(e.target.value) || 0) },
                        }))
                      }
                      className="mt-1 w-full px-2.5 py-2 rounded-md bg-[#050b17] border border-sky-400/25 text-sm text-white font-mono tabular-nums"
                    />
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs text-slate-300">
                  Número de pórticos
                  <input
                    type="number"
                    min={3}
                    max={30}
                    value={draft.estrutura.numeroPorticos}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        estrutura: { ...prev.estrutura, numeroPorticos: Math.max(3, parseInt(e.target.value, 10) || 3) },
                      }))
                    }
                    className="mt-1 w-full px-2.5 py-2 rounded-md bg-[#050b17] border border-sky-400/25 text-sm text-white font-mono tabular-nums"
                  />
                </label>
                <label className="text-xs text-slate-300">
                  Azimute da fachada principal (°)
                  <input
                    type="number"
                    min={0}
                    max={359}
                    value={draft.estrutura.azimuteFachadaPrincipalGraus}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        estrutura: {
                          ...prev.estrutura,
                          azimuteFachadaPrincipalGraus: ((parseFloat(e.target.value) || 0) % 360 + 360) % 360,
                        },
                      }))
                    }
                    className="mt-1 w-full px-2.5 py-2 rounded-md bg-[#050b17] border border-sky-400/25 text-sm text-white font-mono tabular-nums"
                  />
                </label>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <label className="text-xs text-slate-300">
                  V0 Básica (m/s)
                  <input
                    type="number"
                    step="1"
                    min={20}
                    max={60}
                    value={draft.vento.v0Ms}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        vento: { ...prev.vento, v0Ms: Math.max(20, parseFloat(e.target.value) || 30) },
                      }))
                    }
                    className="mt-1 w-full px-2.5 py-2 rounded-md bg-[#050b17] border border-sky-400/25 text-sm text-white font-mono tabular-nums"
                  />
                </label>
                <label className="text-xs text-slate-300">
                  Fator S1 (Topografia)
                  <input
                    type="number"
                    step="0.05"
                    min={0.9}
                    max={1.3}
                    value={draft.vento.s1Topografia}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        vento: { ...prev.vento, s1Topografia: parseFloat(e.target.value) || 1.0 },
                      }))
                    }
                    className="mt-1 w-full px-2.5 py-2 rounded-md bg-[#050b17] border border-sky-400/25 text-sm text-white font-mono tabular-nums"
                  />
                </label>
                <label className="text-xs text-slate-300">
                  Rugosidade S2
                  <select
                    value={draft.vento.categoriaRugosidade}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        vento: { ...prev.vento, categoriaRugosidade: e.target.value as RoughnessCategory },
                      }))
                    }
                    className="mt-1 w-full px-2.5 py-2 rounded-md bg-[#050b17] border border-sky-400/25 text-sm text-white"
                  >
                    {(['I', 'II', 'III', 'IV', 'V'] as RoughnessCategory[]).map((c) => (
                      <option key={c} value={c}>Categoria {c}</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs text-slate-300">
                  Classe Edificação
                  <select
                    value={draft.vento.classeEdificacao}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        vento: { ...prev.vento, classeEdificacao: e.target.value as BuildingClass },
                      }))
                    }
                    className="mt-1 w-full px-2.5 py-2 rounded-md bg-[#050b17] border border-sky-400/25 text-sm text-white"
                  >
                    <option value="A">Classe A (≤ 20 m)</option>
                    <option value="B">Classe B (20–50 m)</option>
                    <option value="C">Classe C (&gt; 50 m)</option>
                  </select>
                </label>
                <label className="text-xs text-slate-300 col-span-2">
                  Grupo S3 (Estatístico)
                  <select
                    value={draft.vento.grupoS3}
                    onChange={(e) => {
                      const g = parseInt(e.target.value, 10) as S3Group;
                      setDraft((prev) => ({
                        ...prev,
                        vento: { ...prev.vento, grupoS3: g, s3Valor: NBR6123_S3_GROUPS[g].valor },
                      }));
                    }}
                    className="mt-1 w-full px-2.5 py-2 rounded-md bg-[#050b17] border border-sky-400/25 text-sm text-white"
                  >
                    {([1, 2, 3, 4, 5] as S3Group[]).map((g) => (
                      <option key={g} value={g}>
                        Grupo {g} (S3 = {NBR6123_S3_GROUPS[g].valor})
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="block text-xs text-slate-300">
                Cenário de Pressão Interna (Cpi)
                <select
                  value={draft.vento.cpiCenario}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      vento: { ...prev.vento, cpiCenario: e.target.value as Property['vento']['cpiCenario'] },
                    }))
                  }
                  className="mt-1 w-full px-2.5 py-2 rounded-md bg-[#050b17] border border-sky-400/25 text-sm text-white"
                >
                  <option value="auto_aberturas">Automático conforme aberturas cadastradas</option>
                  <option value="fechada_estanque">Edificação fechada (+0,20)</option>
                  <option value="abertura_dominante_barlavento">Abertura dominante a barlavento (+0,70)</option>
                  <option value="abertura_dominante_sotavento">Abertura dominante a sotavento (−0,40)</option>
                </select>
              </label>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3 text-xs">
              <div className="p-4 rounded-lg bg-[#050b17] border border-sky-400/20 space-y-2">
                <div className="font-semibold text-white text-sm">{draft.nomeEmpreendimento}</div>
                <div className="text-slate-300">
                  {draft.municipio}/{draft.estado} · {draft.estrutura.templateNome}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-sky-400/10 font-mono tabular-nums">
                  <div><span className="text-slate-400 block text-[10px]">Dimensões</span>{draft.estrutura.comprimentoM}×{draft.estrutura.larguraM}×{draft.estrutura.alturaPilaresM} m</div>
                  <div><span className="text-slate-400 block text-[10px]">V0</span>{draft.vento.v0Ms} m/s</div>
                  <div><span className="text-slate-400 block text-[10px]">S1 / Cat. / S3</span>{draft.vento.s1Topografia} / {draft.vento.categoriaRugosidade} / {draft.vento.s3Valor}</div>
                  <div><span className="text-slate-400 block text-[10px]">Norma</span>{draft.vento.norma}</div>
                </div>
              </div>
              <p className="text-slate-400 leading-relaxed">
                O motor executará as 16 direções cardeais e colaterais, calculará pressões externas e internas, forças tributárias, estabilidade preliminar ao tombamento/deslizamento, verificações dos componentes e registrará um snapshot imutável com hash de reprodutibilidade.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3.5 border-t border-sky-400/15 bg-[#050c1a]">
          <button
            onClick={() => (step > 1 ? setStep(step - 1) : onClose())}
            className="px-3.5 py-2 rounded-md border border-slate-600 text-xs font-medium text-slate-300 hover:text-white flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> {step > 1 ? 'Voltar' : 'Cancelar'}
          </button>

          {step < 4 ? (
            <button
              onClick={() => setStep(step + 1)}
              className="px-4 py-2 rounded-md bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white flex items-center gap-1.5"
            >
              Avançar <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              onClick={() => onExecute(draft)}
              className="px-5 py-2 rounded-md bg-orange-500 hover:bg-orange-400 text-xs font-bold text-white flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5 fill-white" /> Executar Análise 16 Direções
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
