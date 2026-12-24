import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { DamageLevel, HistoricalEvent } from '../types/sygma';
import { DAMAGE_LEVEL_INFO } from '../engine/nbr6123';

interface EventosViewProps {
  events: HistoricalEvent[];
  onAddEvent: (ev: HistoricalEvent) => void;
}

export const EventosView: React.FC<EventosViewProps> = ({ events, onAddEvent }) => {
  const [showForm, setShowForm] = useState(false);
  const [titulo, setTitulo] = useState('');
  const [municipio, setMunicipio] = useState('');
  const [estado, setEstado] = useState('SP');
  const [data, setData] = useState(new Date().toISOString().slice(0, 10));
  const [rajada, setRajada] = useState(32);
  const [fonte, setFonte] = useState('');
  const [danos, setDanos] = useState('');
  const [nivel, setNivel] = useState<DamageLevel>('D3');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) return;
    onAddEvent({
      id: `ev-${Date.now()}`,
      titulo: titulo.trim(),
      municipio: municipio.trim() || 'Não informado',
      estado,
      data,
      fenomeno: 'tempestade_severa',
      rajadaEstimadaMs: rajada,
      fonte: fonte.trim() || 'Registro interno',
      danosRelatados: danos.trim() || 'Sem descrição adicional.',
      estruturasAfetadas: 'Edificações industriais/comerciais',
      nivelSeveridade: nivel,
      confiabilidade: 'estimado',
    });
    setTitulo('');
    setMunicipio('');
    setFonte('');
    setDanos('');
    setShowForm(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-white">Banco de Eventos Históricos no Brasil</h1>
          <p className="text-xs text-slate-400">
            Registros documentados de vendavais, ciclones extratropicais e tempestades severas para referência e calibração.
          </p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="px-4 py-2 rounded-md bg-orange-500 hover:bg-orange-400 text-xs font-semibold text-white flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Registrar Evento
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="sygma-card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <label className="text-slate-300 sm:col-span-2">
            Título do Evento *
            <input required value={titulo} onChange={(e) => setTitulo(e.target.value)} className="mt-1 w-full px-3 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white" />
          </label>
          <label className="text-slate-300">
            Data
            <input type="date" value={data} onChange={(e) => setData(e.target.value)} className="mt-1 w-full px-3 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white" />
          </label>
          <label className="text-slate-300">
            Município
            <input value={municipio} onChange={(e) => setMunicipio(e.target.value)} className="mt-1 w-full px-3 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white" />
          </label>
          <label className="text-slate-300">
            UF
            <input maxLength={2} value={estado} onChange={(e) => setEstado(e.target.value.toUpperCase())} className="mt-1 w-full px-3 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white font-mono" />
          </label>
          <label className="text-slate-300">
            Rajada Est. (m/s)
            <input type="number" step="0.5" value={rajada} onChange={(e) => setRajada(parseFloat(e.target.value) || 0)} className="mt-1 w-full px-3 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white font-mono tabular-nums" />
          </label>
          <label className="text-slate-300">
            Severidade
            <select value={nivel} onChange={(e) => setNivel(e.target.value as DamageLevel)} className="mt-1 w-full px-3 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white">
              {(['D1', 'D2', 'D3', 'D4', 'D5', 'D6'] as DamageLevel[]).map((l) => (
                <option key={l} value={l}>{l} — {DAMAGE_LEVEL_INFO[l].label}</option>
              ))}
            </select>
          </label>
          <label className="text-slate-300 sm:col-span-2">
            Fonte (INMET, Defesa Civil, etc.)
            <input value={fonte} onChange={(e) => setFonte(e.target.value)} className="mt-1 w-full px-3 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white" />
          </label>
          <label className="text-slate-300 sm:col-span-3">
            Danos Relatados
            <input value={danos} onChange={(e) => setDanos(e.target.value)} className="mt-1 w-full px-3 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white" />
          </label>
          <div className="sm:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-3 py-1.5 rounded border border-slate-600 text-slate-300">Cancelar</button>
            <button type="submit" className="px-4 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold">Salvar Evento</button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {events.map((ev) => (
          <div key={ev.id} className="sygma-card p-4 space-y-2 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display font-semibold text-base text-white">{ev.titulo}</h2>
                <div className="text-slate-400 tabular-nums">{ev.municipio}/{ev.estado} · {ev.data} · {ev.fonte}</div>
              </div>
              <span className={`font-display font-bold text-base shrink-0 ${DAMAGE_LEVEL_INFO[ev.nivelSeveridade].bgClass}`}>
                {ev.nivelSeveridade}
              </span>
            </div>
            <p className="text-slate-300 leading-relaxed">{ev.danosRelatados}</p>
            <div className="pt-2 border-t border-sky-400/10 flex items-center justify-between text-[11px] tabular-nums">
              <span className="text-orange-400 font-mono font-semibold">
                Rajada est.: {ev.rajadaEstimadaMs.toFixed(1)} m/s ({(ev.rajadaEstimadaMs * 3.6).toFixed(0)} km/h)
              </span>
              <span className="text-slate-400 capitalize">{ev.confiabilidade}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
