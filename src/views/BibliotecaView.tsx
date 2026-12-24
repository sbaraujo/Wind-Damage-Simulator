import React, { useState } from 'react';
import { Box, Check } from 'lucide-react';
import { STRUCTURAL_TEMPLATES, StructuralTemplate } from '../engine/brazilWindData';
import { Property } from '../types/sygma';

interface BibliotecaViewProps {
  activeProperty: Property;
  onApplyTemplate: (updated: Property) => void;
}

export const BibliotecaView: React.FC<BibliotecaViewProps> = ({ activeProperty, onApplyTemplate }) => {
  const [selected, setSelected] = useState<StructuralTemplate>(
    STRUCTURAL_TEMPLATES.find((t) => t.id === activeProperty.estrutura.templateId) ?? STRUCTURAL_TEMPLATES[0]
  );
  const [lengthM, setLengthM] = useState(selected.defaults.comprimentoM);
  const [widthM, setWidthM] = useState(selected.defaults.larguraM);
  const [heightM, setHeightM] = useState(selected.defaults.alturaPilaresM);
  const [slopeDeg, setSlopeDeg] = useState(selected.defaults.inclinacaoGraus);
  const [frames, setFrames] = useState(selected.defaults.numeroPorticos);

  const pickTemplate = (tpl: StructuralTemplate) => {
    setSelected(tpl);
    setLengthM(tpl.defaults.comprimentoM);
    setWidthM(tpl.defaults.larguraM);
    setHeightM(tpl.defaults.alturaPilaresM);
    setSlopeDeg(tpl.defaults.inclinacaoGraus);
    setFrames(tpl.defaults.numeroPorticos);
  };

  const handleGenerate = () => {
    const est = structuredClone(selected.defaults);
    est.comprimentoM = Math.max(8, lengthM);
    est.larguraM = Math.max(6, widthM);
    est.alturaPilaresM = Math.max(3.5, heightM);
    est.inclinacaoGraus = Math.max(1, slopeDeg);
    est.numeroPorticos = Math.max(3, frames);
    onApplyTemplate({
      ...activeProperty,
      estrutura: est,
      areaConstruidaM2: Math.round(est.comprimentoM * est.larguraM),
      atualizadoEm: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display font-bold text-2xl text-white">Biblioteca Paramétrica de Estruturas</h1>
        <p className="text-xs text-slate-400">
          8 modelos brasileiros parametrizáveis. Selecione um modelo, ajuste suas dimensões e aplique ao imóvel ativo ({activeProperty.nomeEmpreendimento}).
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        {STRUCTURAL_TEMPLATES.map((tpl) => {
          const isSel = selected.id === tpl.id;
          return (
            <button
              key={tpl.id}
              onClick={() => pickTemplate(tpl)}
              className={`sygma-card p-4 text-left flex flex-col gap-2 transition-colors ${
                isSel ? 'border-orange-500/70 bg-orange-500/5' : 'hover:border-sky-400/40'
              }`}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-mono text-sky-400 font-semibold">{tpl.codigo}</span>
                <span className="text-slate-400">{tpl.etapaBadge}</span>
              </div>
              <div className="font-display font-semibold text-sm text-white leading-snug">{tpl.nome}</div>
              <p className="text-[11px] text-slate-400 leading-relaxed flex-1">{tpl.descricao}</p>
              <div className="pt-2 border-t border-sky-400/10 flex items-center justify-between text-[11px] font-mono text-slate-300 tabular-nums">
                <span>{tpl.defaults.comprimentoM}×{tpl.defaults.larguraM}×{tpl.defaults.alturaPilaresM} m</span>
                {isSel && <Check className="w-4 h-4 text-orange-400" />}
              </div>
            </button>
          );
        })}
      </div>

      {/* Editor paramétrico do modelo selecionado */}
      <div className="sygma-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-semibold text-base text-white">
              Parametrização: {selected.nome}
            </h2>
            <p className="text-xs text-slate-400">Aplicação típica: {selected.aplicacaoTipica}</p>
          </div>
          <button
            onClick={handleGenerate}
            className="px-5 py-2.5 rounded-md bg-orange-500 hover:bg-orange-400 text-xs font-bold text-white flex items-center gap-2 whitespace-nowrap"
          >
            <Box className="w-4 h-4" /> GERAR MODELO ESTRUTURAL 3D
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
          <label className="text-slate-300">
            Comprimento L (m)
            <input type="number" value={lengthM} onChange={(e) => setLengthM(parseFloat(e.target.value) || 0)} className="mt-1 w-full px-2.5 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white font-mono tabular-nums" />
          </label>
          <label className="text-slate-300">
            Largura / Vão W (m)
            <input type="number" value={widthM} onChange={(e) => setWidthM(parseFloat(e.target.value) || 0)} className="mt-1 w-full px-2.5 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white font-mono tabular-nums" />
          </label>
          <label className="text-slate-300">
            Altura Pilares (m)
            <input type="number" step="0.5" value={heightM} onChange={(e) => setHeightM(parseFloat(e.target.value) || 0)} className="mt-1 w-full px-2.5 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white font-mono tabular-nums" />
          </label>
          <label className="text-slate-300">
            Inclinação (°)
            <input type="number" step="0.5" value={slopeDeg} onChange={(e) => setSlopeDeg(parseFloat(e.target.value) || 0)} className="mt-1 w-full px-2.5 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white font-mono tabular-nums" />
          </label>
          <label className="text-slate-300">
            Nº de Pórticos
            <input type="number" min={3} value={frames} onChange={(e) => setFrames(parseInt(e.target.value, 10) || 3)} className="mt-1 w-full px-2.5 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white font-mono tabular-nums" />
          </label>
        </div>
      </div>
    </div>
  );
};
