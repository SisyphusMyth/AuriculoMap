import React, { useEffect } from 'react';
import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom';
import { Crosshair, Ear, Settings, Users } from 'lucide-react';
import { SyncBanner } from './components/SyncBanner/SyncBanner';
import { CalibrationPage } from './pages/CalibrationPage';
import { PatientsPage } from './pages/PatientsPage';
import { SettingsPage } from './pages/SettingsPage';
import { WorkspacePage } from './pages/WorkspacePage';
import { useAppStore } from './store/useAppStore';
import { useWorkspaceStore } from './store/useWorkspaceStore';

export const App: React.FC = () => {
  const initializeApp = useAppStore((s) => s.initializeApp);
  const catalogCount = useAppStore((s) => s.catalogPoints.length);
  const patientsCount = useAppStore((s) => s.patients.length);
  const selectedPoints = useWorkspaceStore((s) => s.selectedPoints);

  useEffect(() => {
    void initializeApp();
  }, [initializeApp]);

  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <div className="flex h-full w-full flex-col bg-slate-50">
        {/* Barra Superior Global (Desktop & Mobile) */}
        <header className="z-30 flex h-13 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2 shadow-sm sm:px-4">
          <div className="flex items-center gap-2.5">
            <NavLink to="/" className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
                <Ear className="h-4 w-4" />
              </div>
              <div className="leading-tight">
                <span className="block text-sm font-bold tracking-tight text-slate-900">
                  AuriculoMap
                </span>
                <span className="hidden text-[10px] font-medium text-slate-400 sm:block">
                  {catalogCount > 0 ? `${catalogCount} pontos no catálogo` : 'Local-First PWA'}
                </span>
              </div>
            </NavLink>
          </div>

          {/* Navegação Principal + Indicador de Backup/Sync */}
          <nav className="flex items-center gap-1 sm:gap-1.5">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <Ear className="h-3.5 w-3.5" />
              <span>Mapa</span>
              {selectedPoints.length > 0 && (
                <span className="rounded-full bg-teal-700 px-1.5 py-0.2 text-[10px] font-bold text-white">
                  {selectedPoints.length}
                </span>
              )}
            </NavLink>

            <NavLink
              to="/pacientes"
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <Users className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Pacientes</span>
              {patientsCount > 0 && (
                <span className="hidden rounded-full bg-slate-200 px-1.5 py-0.2 text-[10px] font-bold text-slate-700 md:inline">
                  {patientsCount}
                </span>
              )}
            </NavLink>

            <NavLink
              to="/calibracao"
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
              title="Calibração Visual"
            >
              <Crosshair className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Calibração</span>
            </NavLink>

            <NavLink
              to="/configuracoes"
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
              title="Configurações da Clínica, Exportação & Backup"
            >
              <Settings className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Configurações</span>
            </NavLink>

            <div className="mx-0.5 h-4 w-px bg-slate-200" />
            <SyncBanner />
          </nav>
        </header>

        {/* Conteúdo da Rota Ativa */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          <Routes>
            <Route path="/" element={<WorkspacePage />} />
            <Route path="/pacientes" element={<PatientsPage />} />
            <Route path="/calibracao" element={<CalibrationPage />} />
            <Route path="/configuracoes" element={<SettingsPage />} />
          </Routes>
        </div>
      </div>
    </BrowserRouter>
  );
};

export default App;
