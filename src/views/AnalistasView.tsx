import React, { useState } from 'react';
import { Plus, UserCheck, Trash2, Pencil, CheckCircle2, AlertCircle } from 'lucide-react';
import { Analyst, UserRole } from '../types/sygma';

interface AnalistasViewProps {
  analysts: Analyst[];
  activeAnalystId: string;
  onSelectActive: (id: string) => void;
  onAddAnalyst: (analyst: Analyst) => void;
  onUpdateAnalyst: (analyst: Analyst) => void;
  onDeleteAnalyst: (id: string) => void;
}

const ROLE_LABELS: Record<UserRole, string> = {
  administrador: 'Administrador',
  engenheiro_estrutural: 'Engenheiro Estrutural',
  analista_consequencias: 'Analista de Consequências',
  operador: 'Operador',
  visualizador: 'Visualizador',
};

export const AnalistasView: React.FC<AnalistasViewProps> = ({
  analysts,
  activeAnalystId,
  onSelectActive,
  onAddAnalyst,
  onUpdateAnalyst,
  onDeleteAnalyst,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const [nome, setNome] = useState('');
  const [empresa, setEmpresa] = useState('');
  const [crea, setCrea] = useState('');
  const [uf, setUf] = useState('SP');
  const [especialidade, setEspecialidade] = useState('');
  const [email, setEmail] = useState('');
  const [telefone, setTelefone] = useState('');
  const [endereco, setEndereco] = useState('');
  const [perfil, setPerfil] = useState<UserRole>('engenheiro_estrutural');

  const resetForm = () => {
    setNome('');
    setEmpresa('');
    setCrea('');
    setUf('SP');
    setEmail('');
    setTelefone('');
    setEndereco('');
    setEspecialidade('');
    setPerfil('engenheiro_estrutural');
    setEditingId(null);
    setShowForm(false);
  };

  const openEdit = (a: Analyst) => {
    setEditingId(a.id);
    setNome(a.nomeCompleto);
    setEmpresa(a.empresa);
    setCrea(a.crea);
    setUf(a.ufCrea || 'SP');
    setEspecialidade(a.especialidade);
    setEmail(a.email);
    setTelefone(a.telefone);
    setEndereco(a.enderecoProfissional);
    setPerfil(a.perfil);
    setShowForm(true);
    setFeedback(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) return;

    if (editingId) {
      const prev = analysts.find((a) => a.id === editingId);
      if (prev) {
        onUpdateAnalyst({
          ...prev,
          nomeCompleto: nome.trim(),
          empresa: empresa.trim() || 'Independente',
          crea: crea.trim(),
          ufCrea: uf,
          especialidade: especialidade.trim() || 'Engenharia Civil',
          email: email.trim(),
          telefone: telefone.trim(),
          enderecoProfissional: endereco.trim(),
          responsabilidade: ROLE_LABELS[perfil],
          perfil,
        });
        setFeedback({ type: 'ok', msg: `Dados de ${nome.trim()} atualizados com sucesso.` });
      }
    } else {
      onAddAnalyst({
        id: `an-${Date.now()}`,
        nomeCompleto: nome.trim(),
        empresa: empresa.trim() || 'Independente',
        documentoProtegido: '***.***.***-**',
        crea: crea.trim(),
        ufCrea: uf,
        especialidade: especialidade.trim() || 'Engenharia Civil',
        email: email.trim(),
        telefone: telefone.trim(),
        enderecoProfissional: endereco.trim(),
        responsabilidade: ROLE_LABELS[perfil],
        perfil,
        dataCadastro: new Date().toISOString().slice(0, 10),
      });
      setFeedback({ type: 'ok', msg: `Analista ${nome.trim()} cadastrado com sucesso.` });
    }
    resetForm();
  };

  const handleConfirmDelete = (a: Analyst) => {
    if (analysts.length <= 1) {
      setFeedback({
        type: 'err',
        msg: 'Não é possível excluir o único analista restante no sistema. Cadastre outro antes de excluir este.',
      });
      setConfirmDeleteId(null);
      return;
    }
    onDeleteAnalyst(a.id);
    setConfirmDeleteId(null);
    setFeedback({ type: 'ok', msg: `Analista ${a.nomeCompleto} removido do cadastro.` });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-white">Analistas de Consequências e Engenheiros</h1>
          <p className="text-xs text-slate-400">
            Cadastre, edite, ative ou exclua profissionais. O sistema não valida ART automaticamente nem substitui assinatura profissional.
          </p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setShowForm(true);
            setFeedback(null);
          }}
          className="px-4 py-2 rounded-md bg-orange-500 hover:bg-orange-400 text-xs font-semibold text-white flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Cadastrar Analista
        </button>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-md border text-xs ${
            feedback.type === 'ok'
              ? 'bg-emerald-950/60 border-emerald-500/35 text-emerald-300'
              : 'bg-red-950/60 border-red-500/35 text-red-200'
          }`}
        >
          {feedback.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          {feedback.msg}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="sygma-card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="sm:col-span-3 font-display font-semibold text-sm text-white border-b border-sky-400/15 pb-2">
            {editingId ? 'Editar Analista' : 'Novo Analista / Engenheiro'}
          </div>
          <label className="text-slate-300">
            Nome Completo *
            <input required value={nome} onChange={(e) => setNome(e.target.value)} className="mt-1 w-full px-3 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white" />
          </label>
          <label className="text-slate-300">
            Empresa
            <input value={empresa} onChange={(e) => setEmpresa(e.target.value)} className="mt-1 w-full px-3 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white" />
          </label>
          <label className="text-slate-300">
            Perfil de Acesso
            <select value={perfil} onChange={(e) => setPerfil(e.target.value as UserRole)} className="mt-1 w-full px-3 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white">
              {Object.entries(ROLE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </label>
          <label className="text-slate-300">
            CREA (quando aplicável)
            <input value={crea} onChange={(e) => setCrea(e.target.value)} className="mt-1 w-full px-3 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white font-mono" />
          </label>
          <label className="text-slate-300">
            UF CREA
            <input maxLength={2} value={uf} onChange={(e) => setUf(e.target.value.toUpperCase())} className="mt-1 w-full px-3 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white font-mono" />
          </label>
          <label className="text-slate-300">
            Especialidade
            <input value={especialidade} onChange={(e) => setEspecialidade(e.target.value)} className="mt-1 w-full px-3 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white" />
          </label>
          <label className="text-slate-300">
            E-mail
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full px-3 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white" />
          </label>
          <label className="text-slate-300">
            Telefone
            <input value={telefone} onChange={(e) => setTelefone(e.target.value)} className="mt-1 w-full px-3 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white" />
          </label>
          <label className="text-slate-300">
            Endereço Profissional
            <input value={endereco} onChange={(e) => setEndereco(e.target.value)} className="mt-1 w-full px-3 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white" />
          </label>
          <div className="sm:col-span-3 flex items-end justify-end gap-2 pt-2 border-t border-sky-400/10">
            <button type="button" onClick={resetForm} className="px-3.5 py-2 rounded border border-slate-600 text-slate-300 hover:text-white">Cancelar</button>
            <button type="submit" className="px-4 py-2 rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold">
              {editingId ? 'Salvar Alterações' : 'Cadastrar'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {analysts.map((a) => {
          const isActive = a.id === activeAnalystId;
          const isConfirming = confirmDeleteId === a.id;
          return (
            <div key={a.id} className={`sygma-card p-4 flex flex-col gap-2 ${isActive ? 'border-orange-500/50' : ''}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-display font-semibold text-base text-white truncate">{a.nomeCompleto}</h2>
                  <p className="text-xs text-slate-400 truncate">{a.empresa} · {ROLE_LABELS[a.perfil]}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => onSelectActive(a.id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium flex items-center gap-1 ${
                      isActive
                        ? 'bg-orange-500/20 text-orange-300 border border-orange-500/40'
                        : 'bg-slate-800 text-slate-300 hover:bg-sky-600 hover:text-white'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" /> {isActive ? 'Ativo' : 'Ativar'}
                  </button>
                  <button
                    onClick={() => openEdit(a)}
                    className="p-1.5 rounded bg-slate-800 text-slate-300 hover:text-sky-300"
                    title="Editar analista"
                    aria-label="Editar analista"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setConfirmDeleteId(isConfirming ? null : a.id)}
                    className="p-1.5 rounded bg-slate-800 text-slate-300 hover:text-red-400"
                    title="Excluir analista"
                    aria-label="Excluir analista"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {isConfirming && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-md bg-red-950/60 border border-red-500/40 text-xs text-red-200">
                  <span>Confirmar exclusão de <strong>{a.nomeCompleto}</strong>?</span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2 py-1 rounded bg-slate-800 text-slate-200 hover:bg-slate-700"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={() => handleConfirmDelete(a)}
                      className="px-2.5 py-1 rounded bg-red-600 text-white font-semibold hover:bg-red-500"
                    >
                      Excluir
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-sky-400/10 text-slate-300">
                <div><span className="text-slate-500 block text-[10.5px]">Registro Profissional</span>{a.crea ? `CREA ${a.crea}/${a.ufCrea}` : 'Não informado'}</div>
                <div><span className="text-slate-500 block text-[10.5px]">Especialidade</span>{a.especialidade}</div>
                <div><span className="text-slate-500 block text-[10.5px]">E-mail</span>{a.email || '—'}</div>
                <div><span className="text-slate-500 block text-[10.5px]">Cadastro</span>{a.dataCadastro}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
