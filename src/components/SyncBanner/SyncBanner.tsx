import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Cloud, CloudUpload } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export const SyncBanner: React.FC = () => {
  const navigate = useNavigate();
  const {
    hasPendingBackupChanges,
    lastBackupAt,
    linkedFolderName,
    quickSaveToLinkedDirectory,
  } = useAppStore();

  const [saving, setSaving] = useState(false);
  const [quickToast, setQuickToast] = useState<string | null>(null);

  const handleClick = async () => {
    if (hasPendingBackupChanges && linkedFolderName) {
      try {
        setSaving(true);
        await quickSaveToLinkedDirectory();
        setQuickToast(`Salvo na pasta "${linkedFolderName}"!`);
        setTimeout(() => setQuickToast(null), 2500);
        return;
      } catch {
        // Se precisar reautorizar ou configurar, direciona para a central de backup
        navigate('/configuracoes');
      } finally {
        setSaving(false);
      }
      return;
    }

    navigate('/configuracoes');
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        disabled={saving}
        title={
          hasPendingBackupChanges
            ? linkedFolderName
              ? `Alterações pendentes — clique para salvar direto na pasta "${linkedFolderName}"`
              : 'Alterações locais ainda não salvas em arquivo de backup (.json)'
            : lastBackupAt
            ? `Último backup realizado em ${new Date(lastBackupAt).toLocaleString('pt-BR')}`
            : 'Gerenciar Backup e Sincronização (.json / Google Drive)'
        }
        className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
          hasPendingBackupChanges
            ? 'border-amber-300 bg-amber-50 text-amber-900 shadow-sm hover:bg-amber-100'
            : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
        }`}
      >
        {hasPendingBackupChanges ? (
          <>
            <CloudUpload className="h-3.5 w-3.5 text-amber-600" />
            <span className="hidden lg:inline">
              {saving
                ? 'Salvando...'
                : linkedFolderName
                ? `Salvar em ${linkedFolderName}`
                : 'Backup pendente'}
            </span>
            <span className="inline-block h-2 w-2 rounded-full bg-amber-500 lg:hidden" />
          </>
        ) : lastBackupAt ? (
          <>
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            <span className="hidden xl:inline">Backup em dia</span>
          </>
        ) : (
          <>
            <Cloud className="h-3.5 w-3.5 text-teal-700" />
            <span className="hidden xl:inline">Backup</span>
          </>
        )}
      </button>

      {quickToast && (
        <div className="pointer-events-none fixed left-1/2 top-14 z-50 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white shadow-lg">
          <AlertCircle className="h-3.5 w-3.5" />
          <span>{quickToast}</span>
        </div>
      )}
    </>
  );
};
