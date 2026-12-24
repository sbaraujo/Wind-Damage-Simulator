import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Download,
  RefreshCw,
  Search,
} from 'lucide-react';
import { Property, SimulationSnapshot } from '../types/sygma';
import { AuditStatus, runCompleteEngineeringAudit } from '../engine/v2/validationSuite';
import { downloadTextFile } from '../engine/solverAdapters';

interface ValidacaoAuditoriaViewProps {
  activeProperty: Property;
  latestSimulation?: SimulationSnapshot;
}

const STATUS_BADGE: Record<AuditStatus, { label: string; cls: string; icon: React.ComponentType<{ className?: string }> }> = {
  APROVADO: { label: 'APROVADO', cls: 'text-emerald-400 bg-emerald-950/60 border-emerald-500/30', icon: CheckCircle2 },
  REPROVADO: { label: 'REPROVADO', cls: 'text-red-400 bg-red-950/60 border-red-500/30', icon: XCircle },
  PENDENTE: { label: 'PENDENTE', cls: 'text-amber-300 bg-amber-950/60 border-amber-500/30', icon: Clock },
  NAO_APLICAVEL: { label: 'N/A', cls: 'text-slate-400 bg-slate-900 border-slate-600/30', icon: Clock },
};

export const ValidacaoAuditoriaView: React.FC<ValidacaoAuditoriaViewProps> = ({
  activeProperty,
  latestSimulation,
}) => {
  const [runCounter, setRunCounter] = useState(0);
  const [statusFilter, setStatusFilter] = useState<'TODOS' | AuditStatus>('TODOS');
  const [search, setSearch] = useState('');

  const audit = useMemo(() => {
    void runCounter;
    return runCompleteEngineeringAudit(activeProperty, latestSimulation);
  }, [activeProperty, latestSimulation, runCounter]);

  const filteredCases = useMemo(() => {
    const q = search.trim().toLowerCase();
    return audit.cases.filter((c) => {
      if (statusFilter !== 'TODOS' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.id.toLowerCase().includes(q) ||
        c.modulo.toLowerCase().includes(q) ||
        c.caso.toLowerCase().includes(q) ||
        c.observacoes.toLowerCase().includes(q)
      );
    });
  }, [audit.cases, statusFilter, search]);

  const exportCsv = () => {
    const header = ['ID', 'MODULO', 'CASO', 'ENTRADAS', 'FORMULA', 'ESPERADO', 'OBTIDO', 'UNIDADE', 'TOLERANCIA', 'STATUS', 'OBSERVACOES'];
    const rows = audit.cases.map((c) =>
      [c.id, c.modulo, c.caso, c.entradas, c.formula, c.esperado, c.obtido, c.unidade, c.tolerancia, c.status, c.observacoes]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(';')
    );
    downloadTextFile(
      `SYGMA_Auditoria_Homologacao_${new Date().toISOString().slice(0, 10)}.csv`,
      [header.join(';'), ...rows].join('\n'),
      'text/csv;charset=utf-8'
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-white flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-sky-400" />
            Validação Matemática e Homologação v2.0 (2.0-A → 2.0-D)
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Execução ao vivo de <code className="text-sky-300">runCompleteEngineeringAudit()</code> cobrindo todos os benchmarks da matriz anexa, com transparência total sobre pendências normativas e solvers externos.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setRunCounter((c) => c + 1)}
            className="px-3.5 py-2 rounded-md bg-orange-500 hover:bg-orange-400 text-xs font-bold text-white flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Reexecutar Auditoria
          </button>
          <button
            onClick={exportCsv}
            className="px-3.5 py-2 rounded-md border border-sky-400/35 hover:bg-sky-500/10 text-xs font-semibold text-sky-300 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Exportar Matriz CSV
          </button>
          <button
            onClick={() =>
              downloadTextFile(
                `SYGMA_AuditReport_${new Date().toISOString().slice(0, 10)}.json`,
                JSON.stringify(audit, null, 2),
                'application/json'
              )
            }
            className="px-3.5 py-2 rounded-md border border-slate-500 hover:bg-slate-800 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> JSON
          </button>
        </div>
      </div>

      {/* Trava de Segurança / Maturidade */}
      <div className="sygma-card p-4 border-amber-500/35 bg-amber-950/20 flex flex-wrap items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div className="flex-1 min-w-[260px] space-y-1">
          <div className="font-display font-bold text-sm text-amber-200">
            {audit.maturityLabel}
          </div>
          <p className="text-xs text-slate-200 leading-relaxed">{audit.maturityJustification}</p>
        </div>
        <div className="text-right text-[11px] font-mono tabular-nums text-slate-300">
          <div>Nível atual: <strong className="text-amber-300">{audit.maturityLevel} / 4</strong></div>
          <div>Dimensionamento final: <strong className="text-red-400">BLOQUEADO</strong></div>
        </div>
      </div>

      {/* Resumo de Execução */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 tabular-nums">
        <div className="sygma-card p-3">
          <div className="text-[11px] text-slate-400">Total de Casos</div>
          <div className="font-mono font-bold text-2xl text-white">{audit.totalCasos}</div>
        </div>
        <div className="sygma-card p-3 border-emerald-500/25">
          <div className="text-[11px] text-emerald-300">Aprovados (Executados)</div>
          <div className="font-mono font-bold text-2xl text-emerald-400">{audit.aprovados}</div>
        </div>
        <div className="sygma-card p-3 border-red-500/25">
          <div className="text-[11px] text-red-300">Reprovados</div>
          <div className="font-mono font-bold text-2xl text-red-400">{audit.reprovados}</div>
        </div>
        <div className="sygma-card p-3 border-amber-500/25">
          <div className="text-[11px] text-amber-300">Pendentes (NBR / FEM / CFD)</div>
          <div className="font-mono font-bold text-2xl text-amber-300">{audit.pendentes}</div>
        </div>
        <div className="sygma-card p-3">
          <div className="text-[11px] text-slate-400">Alertas do Imóvel Ativo</div>
          <div className="font-mono font-bold text-2xl text-sky-400">
            {audit.propertyValidation ? `${audit.propertyValidation.errorCount}E / ${audit.propertyValidation.warningCount}A` : '—'}
          </div>
        </div>
      </div>

      {/* 4 Entregas / Registro dos Motores */}
      <div className="sygma-card p-4 space-y-3">
        <h2 className="font-display font-semibold text-sm text-white">
          Estado dos Motores nas 4 Entregas (2.0-A · 2.0-B · 2.0-C · 2.0-D)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {audit.engines.map((eng) => {
            const b = STATUS_BADGE[eng.status];
            const Icon = b.icon;
            return (
              <div key={eng.id} className="p-3 rounded-lg bg-[#050b17] border border-sky-400/15 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-sky-400">{eng.entrega} · v{eng.versao}</span>
                  <span className={`px-2 py-0.5 rounded border text-[10px] font-bold inline-flex items-center gap-1 ${b.cls}`}>
                    <Icon className="w-3 h-3" /> {b.label}
                  </span>
                </div>
                <div className="font-semibold text-white">{eng.nome}</div>
                <div className="text-[11px] text-slate-400 leading-snug">{eng.nota}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tabela completa da matriz de validação */}
      <div className="sygma-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display font-semibold text-sm text-white">
            Matriz de Validação Completa ({filteredCases.length} de {audit.totalCasos})
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar ID, módulo..."
                className="pl-8 pr-3 py-1.5 rounded bg-[#050b17] border border-sky-400/20 text-white"
              />
            </div>
            {(['TODOS', 'APROVADO', 'REPROVADO', 'PENDENTE'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1.5 rounded font-medium ${
                  statusFilter === st ? 'bg-sky-600 text-white' : 'bg-[#050b17] border border-sky-400/15 text-slate-300'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto max-h-[480px]">
          <table className="w-full text-[11px] text-left border-collapse tabular-nums">
            <thead className="sticky top-0 bg-[#071020] z-10">
              <tr className="border-b border-sky-400/20 text-slate-400">
                <th className="py-2 pr-2">ID</th>
                <th className="py-2 px-2">Módulo</th>
                <th className="py-2 px-2">Caso de Teste</th>
                <th className="py-2 px-2">Esperado</th>
                <th className="py-2 px-2">Obtido</th>
                <th className="py-2 px-2">Tolerância</th>
                <th className="py-2 pl-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredCases.map((c) => {
                const b = STATUS_BADGE[c.status];
                const Icon = b.icon;
                return (
                  <tr key={c.id} className="border-b border-sky-400/10 hover:bg-sky-500/5">
                    <td className="py-2 pr-2 font-mono text-sky-400 whitespace-nowrap">{c.id}</td>
                    <td className="py-2 px-2 text-slate-300 whitespace-nowrap">{c.modulo}</td>
                    <td className="py-2 px-2 text-white">
                      <div>{c.caso}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{c.formula}</div>
                    </td>
                    <td className="py-2 px-2 font-mono text-slate-200 whitespace-nowrap">{c.esperado}</td>
                    <td className="py-2 px-2 font-mono text-sky-200 whitespace-nowrap">{c.obtido}</td>
                    <td className="py-2 px-2 font-mono text-slate-400 whitespace-nowrap">{c.tolerancia}</td>
                    <td className="py-2 pl-2 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded border text-[10px] font-bold inline-flex items-center gap-1 ${b.cls}`}>
                        <Icon className="w-3 h-3" /> {b.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
