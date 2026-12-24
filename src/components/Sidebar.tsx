import React from 'react';
import {
  LayoutDashboard,
  FilePlus2,
  MapPin,
  Users,
  CloudSun,
  Wind,
  Building2,
  Box,
  Calculator,
  Fan,
  Compass,
  AlertTriangle,
  ShieldAlert,
  TrendingUp,
  Map,
  FileText,
  Database,
  Settings,
  ClipboardList,
  BookOpen,
  ShieldCheck,
  X,
} from 'lucide-react';
import { NavSection } from '../types/sygma';
import { SygmaMark } from './SygmaLogo';

interface SidebarItem {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const SIDEBAR_ITEMS: SidebarItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'imoveis', label: 'Cadastro de Imóveis', icon: FilePlus2 },
  { id: 'georreferenciamento', label: 'Georreferenciamento', icon: MapPin },
  { id: 'analistas', label: 'Analistas de Consequências', icon: Users },
  { id: 'meteorologia', label: 'Meteorologia', icon: CloudSun },
  { id: 'historico', label: 'Histórico de Ventos', icon: Wind },
  { id: 'biblioteca', label: 'Biblioteca de Estruturas', icon: Building2 },
  { id: 'modelagem3d', label: 'Modelagem 3D', icon: Box },
  { id: 'calculos', label: 'Cálculos Normativos', icon: Calculator },
  { id: 'simulacao', label: 'Simulação de Vento', icon: Fan },
  { id: 'estrutural', label: 'Análise Estrutural', icon: Compass },
  { id: 'falhas', label: 'Análise de Falhas', icon: AlertTriangle },
  { id: 'consequencias', label: 'Análise de Consequências', icon: ShieldAlert },
  { id: 'probabilistica', label: 'Análise Probabilística', icon: TrendingUp },
  { id: 'mapas', label: 'Mapas de Risco', icon: Map },
  { id: 'relatorios', label: 'Relatórios Técnicos', icon: FileText },
  { id: 'eventos', label: 'Banco de Eventos', icon: Database },
  { id: 'validacao', label: 'Validação e Homologação', icon: ShieldCheck },
  { id: 'manual', label: 'Manual do Usuário v2.0', icon: BookOpen },
  { id: 'configuracoes', label: 'Configurações', icon: Settings },
  { id: 'auditoria', label: 'Auditoria do Sistema', icon: ClipboardList },
];

interface SidebarProps {
  active: NavSection;
  onSelect: (section: NavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ active, onSelect, mobileOpen, onCloseMobile }) => {
  const navContent = (
    <div className="flex flex-col h-full bg-[#071020] border-r border-sky-400/15 select-none">
      {/* Logo Header */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-sky-400/10 shrink-0">
        <button
          onClick={() => {
            onSelect('dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 rounded-md"
        >
          <SygmaMark className="w-9 h-9 shrink-0" />
          <div className="leading-tight">
            <div className="font-display font-extrabold text-[19px] tracking-tight text-white">SYGMA</div>
            <div className="text-[10px] text-slate-400 font-medium tracking-wide">Engenharia e Tecnologia</div>
          </div>
        </button>
        <button
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-md"
          aria-label="Fechar menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable 19-item Menu */}
      <nav className="flex-1 overflow-y-auto py-2 px-2 space-y-0.5" aria-label="Menu principal">
        {SIDEBAR_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onSelect(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-[12.5px] font-medium transition-colors text-left focus:outline-none focus-visible:ring-1 focus-visible:ring-sky-400 ${
                isActive
                  ? 'bg-gradient-to-r from-[#f97316] via-[#c2410c]/75 to-transparent text-white font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-sky-500/10'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-sky-400/80'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom Brand Swoosh */}
      <div className="relative px-4 py-4 border-t border-sky-400/10 overflow-hidden shrink-0">
        <svg
          viewBox="0 0 240 42"
          className="absolute top-0 left-0 w-full h-10 pointer-events-none"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M0 30 Q 85 -8, 240 12 L 240 0 L 0 0 Z" fill="rgba(249,115,22,0.14)" />
          <path d="M0 24 Q 90 -4, 240 10" stroke="#f97316" strokeWidth="2.5" fill="none" opacity="0.85" />
        </svg>
        <div className="relative flex items-center gap-2 pt-2">
          <SygmaMark className="w-7 h-7 shrink-0" />
          <div className="leading-tight">
            <div className="font-display font-bold text-sm text-white">SYGMA</div>
            <div className="text-[10px] text-slate-400">Inovação em Segurança</div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-[248px] shrink-0 h-screen sticky top-0">{navContent}</aside>

      {/* Mobile overlay drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70" onClick={onCloseMobile} />
          <aside className="relative z-10 w-[264px] max-w-[85vw] h-full">{navContent}</aside>
        </div>
      )}
    </>
  );
};
