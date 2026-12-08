import React, { useRef, useState } from 'react';
import { ChevronDown, ChevronUp, ListChecks, Search } from 'lucide-react';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { CatalogSidebar } from '../Sidebar/CatalogSidebar';
import { SelectedPointsPanel } from '../Sidebar/SelectedPointsPanel';

type SheetSnap = 'collapsed' | 'half' | 'expanded';
type MobileTab = 'search' | 'selected';

export const MobileSheet: React.FC = () => {
  const selectedCount = useWorkspaceStore((s) => s.selectedPoints.length);
  const [snap, setSnap] = useState<SheetSnap>('collapsed');
  const [activeTab, setActiveTab] = useState<MobileTab>('search');
  const dragStartY = useRef<number | null>(null);

  const cycleSnap = () => {
    setSnap((prev) => {
      if (prev === 'collapsed') return 'half';
      if (prev === 'half') return 'expanded';
      return 'collapsed';
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartY.current = e.clientY;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartY.current === null) return;
    const deltaY = e.clientY - dragStartY.current;
    dragStartY.current = null;

    if (deltaY < -35) {
      setSnap((prev) => (prev === 'collapsed' ? 'half' : 'expanded'));
    } else if (deltaY > 35) {
      setSnap((prev) => (prev === 'expanded' ? 'half' : 'collapsed'));
    }
  };

  const heightClass =
    snap === 'collapsed'
      ? 'h-[62px]'
      : snap === 'half'
      ? 'h-[52vh]'
      : 'h-[82vh]';

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-30 flex flex-col rounded-t-3xl border-t border-slate-200 bg-white shadow-[0_-8px_30px_rgba(15,23,42,0.12)] transition-[height] duration-300 ease-out lg:hidden ${heightClass}`}
    >
      {/* Alça Deslizável + Abas Mobile (Seção 6.2) */}
      <div
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        className="shrink-0 cursor-grab touch-none border-b border-slate-100 px-3 pb-2 pt-2 active:cursor-grabbing"
      >
        <div
          onClick={cycleSnap}
          className="mx-auto mb-2 h-1.5 w-12 rounded-full bg-slate-300"
        />

        <div className="flex items-center justify-between gap-2">
          <div className="grid flex-1 grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setActiveTab('search');
                if (snap === 'collapsed') setSnap('half');
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                activeTab === 'search' && snap !== 'collapsed'
                  ? 'bg-white text-teal-800 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              <Search className="h-3.5 w-3.5" />
              <span>Buscar Catálogo</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('selected');
                if (snap === 'collapsed') setSnap('half');
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                activeTab === 'selected' && snap !== 'collapsed'
                  ? 'bg-white text-teal-800 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              <ListChecks className="h-3.5 w-3.5" />
              <span>Marcados ({selectedCount})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={cycleSnap}
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"
            aria-label={snap === 'expanded' ? 'Recolher painel' : 'Expandir painel'}
          >
            {snap === 'expanded' ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronUp className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Conteúdo das Abas */}
      {snap !== 'collapsed' && (
        <div className="min-h-0 flex-1 overflow-hidden">
          {activeTab === 'search' ? <CatalogSidebar /> : <SelectedPointsPanel />}
        </div>
      )}
    </div>
  );
};
