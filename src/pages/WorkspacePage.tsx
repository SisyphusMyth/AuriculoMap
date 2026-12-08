import React from 'react';
import { EarMap2D } from '../components/EarMap2D/EarMap2D';
import { MobileSheet } from '../components/MobileSheet/MobileSheet';
import { CatalogSidebar } from '../components/Sidebar/CatalogSidebar';
import { SelectedPointsPanel } from '../components/Sidebar/SelectedPointsPanel';
import { WorkspaceSessionBar } from '../components/Workspace/WorkspaceSessionBar';

export const WorkspacePage: React.FC = () => {
  return (
    <div className="flex h-full w-full flex-col overflow-hidden">
      {/* Barra Clínica da Sessão (Paciente, Título, Modelos e Salvar) */}
      <WorkspaceSessionBar />

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Coluna Esquerda Desktop: Busca & Catálogo */}
        <aside className="hidden h-full w-80 shrink-0 border-r border-slate-200 lg:block xl:w-[340px]">
          <CatalogSidebar />
        </aside>

        {/* Palco Central Interativo da Orelha (Desktop & Mobile) */}
        <main className="relative h-full min-w-0 flex-1 pb-[62px] lg:pb-0">
          <EarMap2D />
        </main>

        {/* Coluna Direita Desktop: Pontos Marcados & Notas */}
        <aside className="hidden h-full w-80 shrink-0 border-l border-slate-200 lg:block xl:w-[330px]">
          <SelectedPointsPanel />
        </aside>

        {/* Bottom Sheet Deslizável para Mobile (< 1024px) */}
        <MobileSheet />
      </div>
    </div>
  );
};
