import React, { useRef, useState } from 'react';
import {
  Download,
  RotateCcw,
  Upload,
  HardDrive,
  Usb,
  CheckCircle2,
  AlertCircle,
  FileCode2,
  FileText,
  Smartphone,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { AppSettings, AuditEntry } from '../types/sygma';
import { SygmaState } from '../services/storage';
import { downloadTextFile } from '../engine/solverAdapters';
import { getLocalStorageUsageBytes, useOnlineStatus, usePWAInstall } from '../hooks/usePWA';

interface ConfigAuditoriaViewProps {
  mode: 'configuracoes' | 'auditoria';
  state: SygmaState;
  onUpdateSettings: (settings: AppSettings) => void;
  onRestoreBackup: (restored: SygmaState) => void;
  onResetAll: () => void;
}

const WINDOWS_BAT_CONTENT = `@echo off
chcp 65001 >nul
title SYGMA Wind Damage — Modo Portátil Offline
echo ================================================================
echo   SYGMA WIND DAMAGE — EXECUÇÃO PORTÁTIL A PARTIR DO PENDRIVE
echo ================================================================
echo.
if not exist "dist\\index.html" (
  echo [ERRO] A pasta "dist" nao foi encontrada junto a este script.
  echo Execute "npm run build" no projeto e copie a pasta "dist" para este pendrive.
  pause
  exit /b 1
)

where python >nul 2>nul
if %errorlevel%==0 (
  echo Iniciando servidor local offline em http://localhost:4173 ...
  start "" http://localhost:4173
  python -m http.server 4173 --directory dist
  exit /b 0
)

where py >nul 2>nul
if %errorlevel%==0 (
  echo Iniciando servidor local offline em http://localhost:4173 ...
  start "" http://localhost:4173
  py -m http.server 4173 --directory dist
  exit /b 0
)

where npx >nul 2>nul
if %errorlevel%==0 (
  echo Iniciando servidor local offline via Node/npx em http://localhost:4173 ...
  start "" http://localhost:4173
  npx --yes serve -s dist -l 4173
  exit /b 0
)

echo [AVISO] Python ou Node.js nao encontrado neste computador.
echo Instale Python 3 ou Node.js para abrir com Service Worker/offline completo,
echo ou abra diretamente dist\\index.html no navegador.
pause
`;

const LINUX_MAC_SH_CONTENT = `#!/usr/bin/env bash
set -e
echo "================================================================"
echo "  SYGMA WIND DAMAGE — EXECUÇÃO PORTÁTIL OFFLINE (Linux / macOS)"
echo "================================================================"

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
DIST_DIR="$SCRIPT_DIR/dist"

if [ ! -f "$DIST_DIR/index.html" ]; then
  echo "[ERRO] Pasta 'dist/' nao encontrada em $SCRIPT_DIR"
  echo "Execute 'npm run build' e copie a pasta 'dist/' para este pendrive."
  exit 1
fi

PORT=4173
URL="http://localhost:$PORT"
echo "Servidor local offline: $URL"

if command -v python3 >/dev/null 2>&1; then
  (sleep 1 && (xdg-open "$URL" >/dev/null 2>&1 || open "$URL" >/dev/null 2>&1 || true)) &
  exec python3 -m http.server "$PORT" --directory "$DIST_DIR"
elif command -v npx >/dev/null 2>&1; then
  (sleep 1 && (xdg-open "$URL" >/dev/null 2>&1 || open "$URL" >/dev/null 2>&1 || true)) &
  exec npx --yes serve -s "$DIST_DIR" -l "$PORT"
else
  echo "[ERRO] Instale python3 ou Node.js para iniciar o servidor local offline."
  exit 1
fi
`;

const README_PENDRIVE_CONTENT = `SYGMA WIND DAMAGE — GUIA DE CÓPIA E USO EM PENDRIVE (100% OFFLINE)
==================================================================

1. O QUE COPIAR PARA O PENDRIVE
   Crie uma pasta no pendrive chamada, por exemplo, SYGMA_WIND_PORTATIL:
   SYGMA_WIND_PORTATIL/
   ├── dist/                       (gerada ao executar: npm run build)
   ├── INICIAR_SYGMA_WINDOWS.bat   (baixado em Configurações)
   ├── iniciar_sygma_linux_mac.sh  (baixado em Configurações)
   ├── LEIAME_PENDRIVE.txt         (este arquivo)
   └── backups/
       └── SYGMA_backup_AAAA-MM-DD.json (seus imóveis, analistas e simulações)

   Observação: a pasta dist/ já inclui:
   - Todo o aplicativo compilado (HTML/JS/CSS)
   - O mapa completo do Brasil (27 estados) em JSON offline
   - As 4 ilustrações técnicas do Manual do Usuário (em dist/src/assets/images)
   - Os arquivos de instalação PWA e cache offline (manifest.json e sw.js)

2. COMO EXECUTAR NO WINDOWS
   - Conecte o pendrive ao computador.
   - Dê duplo clique em INICIAR_SYGMA_WINDOWS.bat.
   - O navegador abrirá automaticamente em http://localhost:4173.
   - Não feche a janela preta do terminal enquanto estiver usando o sistema.

3. COMO EXECUTAR NO LINUX / MACOS
   - Abra o terminal dentro da pasta do pendrive e execute:
     chmod +x iniciar_sygma_linux_mac.sh
     ./iniciar_sygma_linux_mac.sh
   - O navegador abrirá em http://localhost:4173.

4. COMO TRANSFERIR SEUS DADOS ENTRE COMPUTADORES
   - No computador de origem: Configurações -> Exportar Backup Completo (JSON).
   - Salve o arquivo .json na pasta backups/ do pendrive.
   - No computador de destino: Configurações -> Restaurar Backup (Importar JSON).
   - Todos os analistas, imóveis, simulações, histórico de eventos e relatórios serão restaurados.

5. OBSERVAÇÃO SOBRE RECURSOS ONLINE
   - Os cálculos ABNT NBR 6123, simulação 3D dinâmica, mapa do Brasil, manual ilustrado,
     geração de PDFs e impressão funcionam 100% offline.
   - Apenas consultas externas em tempo real (Open-Meteo e tiles de satélite Leaflet)
     exigem conexão com a internet.
`;

export const ConfigAuditoriaView: React.FC<ConfigAuditoriaViewProps> = ({
  mode,
  state,
  onUpdateSettings,
  onRestoreBackup,
  onResetAll,
}) => {
  const s = state.settings;
  const isOnline = useOnlineStatus();
  const { canInstall, installed, install } = usePWAInstall();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const storageBytes = getLocalStorageUsageBytes();
  const storageKb = (storageBytes / 1024).toFixed(1);

  if (mode === 'auditoria') {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-white">Auditoria e Rastreabilidade do Sistema</h1>
          <p className="text-xs text-slate-400">
            Registro cronológico das ações, execuções de cálculo, cadastros/exclusões e emissões de relatórios.
          </p>
        </div>
        <div className="sygma-card p-4 overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse tabular-nums">
            <thead>
              <tr className="border-b border-sky-400/20 text-slate-400">
                <th className="py-2 pr-3">Data/Hora</th>
                <th className="py-2 px-2">Usuário</th>
                <th className="py-2 px-2">Módulo</th>
                <th className="py-2 px-2">Ação</th>
                <th className="py-2 pl-2">Detalhes</th>
              </tr>
            </thead>
            <tbody>
              {state.auditLog.map((entry: AuditEntry) => (
                <tr key={entry.id} className="border-b border-sky-400/10 hover:bg-sky-500/5">
                  <td className="py-2 pr-3 font-mono text-slate-400 whitespace-nowrap">
                    {new Date(entry.timestamp).toLocaleString('pt-BR')}
                  </td>
                  <td className="py-2 px-2 text-white whitespace-nowrap">{entry.usuario}</td>
                  <td className="py-2 px-2 text-sky-400 whitespace-nowrap">{entry.modulo}</td>
                  <td className="py-2 px-2 text-slate-200 whitespace-nowrap">{entry.acao}</td>
                  <td className="py-2 pl-2 text-slate-400">{entry.detalhes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const showStatus = (type: 'ok' | 'err', text: string) => {
    setStatusMsg({ type, text });
    setTimeout(() => setStatusMsg(null), 5000);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as SygmaState;
      if (!Array.isArray(parsed.properties) || !parsed.properties.length || !Array.isArray(parsed.analysts) || !parsed.analysts.length) {
        showStatus('err', 'Arquivo inválido: certifique-se de selecionar um backup JSON exportado pelo SYGMA.');
        return;
      }
      onRestoreBackup(parsed);
      showStatus(
        'ok',
        `Backup restaurado com sucesso: ${parsed.properties.length} imóveis, ${parsed.analysts.length} analistas e ${parsed.simulations?.length ?? 0} simulações.`
      );
    } catch {
      showStatus('err', 'Não foi possível ler o arquivo JSON. Verifique se o arquivo não está corrompido.');
    } finally {
      e.target.value = '';
    }
  };

  const handleExportBackup = () => {
    const dateStr = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `SYGMA_backup_${dateStr}.json`,
      JSON.stringify(state, null, 2),
      'application/json'
    );
    showStatus('ok', `Backup SYGMA_backup_${dateStr}.json salvo para uso offline ou cópia em pendrive.`);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display font-bold text-2xl text-white">Configurações, Offline e Pendrive</h1>
        <p className="text-xs text-slate-400">
          Preferências de unidades, armazenamento offline no navegador, backup/restauração JSON e pacote portátil para execução em pendrive.
        </p>
      </div>

      {statusMsg && (
        <div
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-md border text-xs ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-950/60 border-emerald-500/35 text-emerald-300'
              : 'bg-red-950/60 border-red-500/35 text-red-300'
          }`}
        >
          {statusMsg.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Preferências técnicas */}
      <div className="sygma-card p-5 space-y-4 max-w-3xl text-xs">
        <h2 className="font-display font-semibold text-sm text-white">Unidades e Integração com Solvers Externos</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="text-slate-300">
            Unidade de Velocidade
            <select
              value={s.unidadeVelocidade}
              onChange={(e) => onUpdateSettings({ ...s, unidadeVelocidade: e.target.value as AppSettings['unidadeVelocidade'] })}
              className="mt-1 w-full px-3 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white"
            >
              <option value="m/s">m/s</option>
              <option value="km/h">km/h</option>
            </select>
          </label>
          <label className="text-slate-300">
            Unidade de Pressão
            <select
              value={s.unidadePressao}
              onChange={(e) => onUpdateSettings({ ...s, unidadePressao: e.target.value as AppSettings['unidadePressao'] })}
              className="mt-1 w-full px-3 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white"
            >
              <option value="Pa">Pa</option>
              <option value="kPa">kPa</option>
            </select>
          </label>
          <label className="text-slate-300">
            Unidade de Força
            <select
              value={s.unidadeForca}
              onChange={(e) => onUpdateSettings({ ...s, unidadeForca: e.target.value as AppSettings['unidadeForca'] })}
              className="mt-1 w-full px-3 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white"
            >
              <option value="kN">kN</option>
              <option value="tf">tf</option>
            </select>
          </label>
        </div>

        <label className="block text-slate-300">
          Endpoint do Backend Externo de Solvers (OpenSees / CalculiX / OpenFOAM)
          <input
            value={s.solverBackendUrl}
            onChange={(e) => onUpdateSettings({ ...s, solverBackendUrl: e.target.value })}
            className="mt-1 w-full px-3 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white font-mono"
          />
        </label>
      </div>

      {/* Armazenamento Offline & PWA */}
      <div className="sygma-card p-5 space-y-4 max-w-3xl text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-sky-400" />
            <h2 className="font-display font-semibold text-sm text-white">Armazenamento Offline e Backup de Dados</h2>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] font-medium">
            {isOnline ? (
              <>
                <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-300">Conectado (dados salvos localmente)</span>
              </>
            ) : (
              <>
                <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-amber-300">Modo Offline Ativo</span>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
          <div className="p-3 rounded-md bg-[#050b17] border border-sky-400/15">
            <div className="text-slate-400">Banco local</div>
            <div className="text-white font-bold text-sm mt-0.5">{storageKb} KB</div>
          </div>
          <div className="p-3 rounded-md bg-[#050b17] border border-sky-400/15">
            <div className="text-slate-400">Imóveis</div>
            <div className="text-white font-bold text-sm mt-0.5">{state.properties.length}</div>
          </div>
          <div className="p-3 rounded-md bg-[#050b17] border border-sky-400/15">
            <div className="text-slate-400">Analistas</div>
            <div className="text-white font-bold text-sm mt-0.5">{state.analysts.length}</div>
          </div>
          <div className="p-3 rounded-md bg-[#050b17] border border-sky-400/15">
            <div className="text-slate-400">Simulações</div>
            <div className="text-white font-bold text-sm mt-0.5">{state.simulations.length}</div>
          </div>
        </div>

        <p className="text-slate-400 leading-relaxed">
          Todos os imóveis, analistas, simulações, histórico de eventos e relatórios são gravados automaticamente no navegador (<code className="text-sky-300">localStorage</code>). O Service Worker armazena os arquivos da interface e o mapa do Brasil para uso sem internet.
        </p>

        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            onClick={handleExportBackup}
            className="px-4 py-2 rounded-md bg-sky-600 hover:bg-sky-500 text-white font-semibold flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" /> Exportar Backup (JSON)
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 rounded-md border border-sky-400/35 hover:bg-sky-500/10 text-sky-300 font-semibold flex items-center gap-1.5"
          >
            <Upload className="w-4 h-4" /> Restaurar Backup (Importar JSON)
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
          {canInstall && !installed && (
            <button
              onClick={install}
              className="px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center gap-1.5"
            >
              <Smartphone className="w-4 h-4" /> Instalar App Offline (PWA)
            </button>
          )}
          <button
            onClick={onResetAll}
            className="px-4 py-2 rounded-md border border-red-500/40 text-red-300 hover:bg-red-950/50 font-semibold flex items-center gap-1.5"
          >
            <RotateCcw className="w-4 h-4" /> Restaurar Dados de Referência
          </button>
        </div>
      </div>

      {/* Pacote Portátil para Pendrive */}
      <div className="sygma-card p-5 space-y-4 max-w-3xl text-xs border-orange-500/25">
        <div className="flex items-center gap-2">
          <Usb className="w-4 h-4 text-orange-400" />
          <h2 className="font-display font-semibold text-sm text-white">Pacote Portátil para Cópia em Pendrive</h2>
        </div>

        <p className="text-slate-300 leading-relaxed">
          Para transportar e executar o <strong className="text-white">SYGMA Wind Damage</strong> em qualquer computador sem internet: gere a pasta <code className="text-orange-300">dist/</code> com <code className="text-sky-300">npm run build</code>, copie-a para um pendrive e adicione os arquivos de inicialização e seu backup JSON abaixo.
        </p>

        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={() => downloadTextFile('INICIAR_SYGMA_WINDOWS.bat', WINDOWS_BAT_CONTENT, 'text/plain;charset=utf-8')}
            className="px-3.5 py-2 rounded-md bg-orange-500 hover:bg-orange-400 text-white font-semibold flex items-center gap-1.5"
          >
            <FileCode2 className="w-4 h-4" /> Baixar Inicializador Windows (.bat)
          </button>
          <button
            onClick={() => downloadTextFile('iniciar_sygma_linux_mac.sh', LINUX_MAC_SH_CONTENT, 'text/x-shellscript;charset=utf-8')}
            className="px-3.5 py-2 rounded-md border border-orange-400/40 hover:bg-orange-500/10 text-orange-300 font-semibold flex items-center gap-1.5"
          >
            <FileCode2 className="w-4 h-4" /> Baixar Script Linux/Mac (.sh)
          </button>
          <button
            onClick={() => downloadTextFile('LEIAME_PENDRIVE.txt', README_PENDRIVE_CONTENT, 'text/plain;charset=utf-8')}
            className="px-3.5 py-2 rounded-md border border-slate-500 hover:bg-slate-800 text-slate-200 font-semibold flex items-center gap-1.5"
          >
            <FileText className="w-4 h-4" /> Baixar Instruções LEIAME_PENDRIVE.txt
          </button>
        </div>

        <div className="p-3.5 rounded-md bg-[#050b17] border border-sky-400/15 font-mono text-[11px] text-slate-300 leading-relaxed whitespace-pre-wrap">
{`PENDRIVE/SYGMA_WIND_PORTATIL/
├── dist/                       ← Pasta gerada por "npm run build" (app + mapa + imagens)
├── INICIAR_SYGMA_WINDOWS.bat   ← Duplo clique no Windows para abrir offline
├── iniciar_sygma_linux_mac.sh  ← Terminal no Linux/macOS para abrir offline
├── LEIAME_PENDRIVE.txt         ← Guia rápido passo a passo
└── backups/SYGMA_backup.json   ← Seus dados exportados para restaurar em campo`}
        </div>
      </div>
    </div>
  );
};
