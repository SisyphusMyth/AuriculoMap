import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  CloudUpload,
  Download,
  FolderCheck,
  FolderSync,
  HardDrive,
  ImagePlus,
  Link2,
  Link2Off,
  RefreshCw,
  Save,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import type { MergeSummary } from '../db/mergeUtils';
import { useAppStore } from '../store/useAppStore';
import { resizeLogoToDataUrl } from '../utils/assets';
import { usePwaInstall } from '../utils/pwaInstall';

export const SettingsPage: React.FC = () => {
  const {
    therapistProfile,
    patients,
    sessions,
    catalogPoints,
    hasPendingBackupChanges,
    lastBackupAt,
    linkedFolderName,
    supportsDirectoryLink,
    saveTherapistProfile,
    exportClinicalBackupJson,
    exportCatalogToFile,
    importAndMergeBackupJson,
    linkDriveDirectory,
    unlinkDriveDirectory,
    quickSaveToLinkedDirectory,
    syncFromLinkedDirectory,
  } = useAppStore();

  const { canPromptInstall, isStandalone, triggerInstall } = usePwaInstall();

  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  // Estado do formulário do Perfil da Clínica
  const [fullName, setFullName] = useState(therapistProfile.full_name);
  const [clinicName, setClinicName] = useState(therapistProfile.clinic_name);
  const [logoDataUrl, setLogoDataUrl] = useState(therapistProfile.logo_data_url);
  const [whatsapp, setWhatsapp] = useState(therapistProfile.whatsapp);
  const [email, setEmail] = useState(therapistProfile.email);
  const [instagram, setInstagram] = useState(therapistProfile.instagram);
  const [defaultInstructions, setDefaultInstructions] = useState(
    therapistProfile.default_instructions
  );

  useEffect(() => {
    setFullName(therapistProfile.full_name);
    setClinicName(therapistProfile.clinic_name);
    setLogoDataUrl(therapistProfile.logo_data_url);
    setWhatsapp(therapistProfile.whatsapp);
    setEmail(therapistProfile.email);
    setInstagram(therapistProfile.instagram);
    setDefaultInstructions(therapistProfile.default_instructions);
  }, [therapistProfile]);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [lastMergeSummary, setLastMergeSummary] = useState<MergeSummary | null>(null);

  const clinicalSessionsCount = sessions.filter((s) => !s.is_template).length;
  const templatesCount = sessions.filter((s) => s.is_template).length;

  const showMessage = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      setBusy(true);
      const optimizedDataUrl = await resizeLogoToDataUrl(file, 420);
      setLogoDataUrl(optimizedDataUrl);
      showMessage(
        'success',
        'Logo carregado! Clique em "Salvar Dados da Clínica" para confirmar no banco local.'
      );
    } catch (err) {
      showMessage(
        'error',
        err instanceof Error ? err.message : 'Erro ao processar imagem do logo.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setBusy(true);
      setFeedback(null);
      await saveTherapistProfile({
        id: 'default_profile',
        full_name: fullName.trim() || 'Terapeuta Auricular',
        clinic_name: clinicName.trim(),
        logo_data_url: logoDataUrl,
        whatsapp: whatsapp.trim(),
        email: email.trim(),
        instagram: instagram.trim(),
        default_instructions: defaultInstructions.trim(),
        updated_at: new Date().toISOString(),
      });
      setLastMergeSummary(null);
      showMessage(
        'success',
        'Dados da clínica e cabeçalho A4/PNG salvos localmente com sucesso!'
      );
    } catch (err) {
      showMessage(
        'error',
        err instanceof Error ? err.message : 'Falha ao salvar perfil da clínica.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleExportBackup = async () => {
    try {
      setBusy(true);
      setFeedback(null);
      setLastMergeSummary(null);
      await exportClinicalBackupJson();
      showMessage(
        'success',
        'Arquivo auriculomap_backup.json exportado com sucesso! Guarde-o na pasta AuriculoMap do seu Google Drive.'
      );
    } catch (err) {
      showMessage(
        'error',
        err instanceof Error ? err.message : 'Falha ao exportar backup.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleImportBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      setBusy(true);
      setFeedback(null);
      const summary = await importAndMergeBackupJson(file);
      setLastMergeSummary(summary);
      showMessage(
        'success',
        'Sincronização e mesclagem inteligente concluídas sem sobrescrever atendimentos locais mais recentes!'
      );
    } catch (err) {
      showMessage(
        'error',
        err instanceof Error ? err.message : 'Erro ao importar arquivo de backup.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleLinkFolder = async () => {
    try {
      setBusy(true);
      setFeedback(null);
      const name = await linkDriveDirectory();
      showMessage(
        'success',
        `Pasta "${name}" vinculada com sucesso! Agora você pode salvar backups e PNGs exportados diretamente nela.`
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      showMessage(
        'error',
        err instanceof Error ? err.message : 'Não foi possível vincular a pasta.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleQuickSaveToDriveFolder = async () => {
    try {
      setBusy(true);
      setFeedback(null);
      setLastMergeSummary(null);
      await quickSaveToLinkedDirectory();
      showMessage(
        'success',
        `Arquivos auriculomap_backup.json e points_catalog.json gravados diretamente na pasta "${linkedFolderName}"!`
      );
    } catch (err) {
      showMessage(
        'error',
        err instanceof Error ? err.message : 'Falha ao gravar na pasta vinculada.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleReadFromDriveFolder = async () => {
    try {
      setBusy(true);
      setFeedback(null);
      const summary = await syncFromLinkedDirectory();
      setLastMergeSummary(summary);
      showMessage(
        'success',
        `Dados lidos da pasta "${linkedFolderName}" e mesclados com o banco local!`
      );
    } catch (err) {
      showMessage(
        'error',
        err instanceof Error ? err.message : 'Falha ao ler da pasta vinculada.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-4 custom-scrollbar sm:p-6">
      <div className="mx-auto max-w-4xl space-y-5 pb-8">
        {/* Cabeçalho e Status Geral do Banco Local */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold text-teal-800">
                <ShieldCheck className="h-3.5 w-3.5" />
                Arquitetura Local-First • Zero Servidor • Privacidade LGPD
              </span>
              <h1 className="mt-2 text-lg font-bold text-slate-900">
                Configurações da Clínica, Exportação & Backup
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Personalize o cabeçalho das fichas A4/PNG, gerencie seus backups em{' '}
                <code className="rounded bg-slate-100 px-1">.json</code> e instale o app offline.
              </p>
            </div>

            <div
              className={`rounded-2xl border px-3.5 py-2.5 text-xs ${
                hasPendingBackupChanges
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold">
                {hasPendingBackupChanges ? (
                  <>
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    <span>Alterações pendentes de backup</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span>Backup sincronizado</span>
                  </>
                )}
              </div>
              <p className="mt-0.5 text-[11px] opacity-80">
                {lastBackupAt
                  ? `Última exportação: ${new Date(lastBackupAt).toLocaleString('pt-BR')}`
                  : 'Nenhum backup externo exportado ainda'}
              </p>
            </div>
          </div>

          {/* Resumo Quantitativo do IndexedDB */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-4 sm:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-3">
              <span className="text-[11px] font-semibold text-slate-500">Pacientes</span>
              <p className="mt-0.5 text-lg font-bold text-slate-900">{patients.length}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <span className="text-[11px] font-semibold text-slate-500">Sessões Salvas</span>
              <p className="mt-0.5 text-lg font-bold text-slate-900">
                {clinicalSessionsCount}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <span className="text-[11px] font-semibold text-slate-500">
                Protocolos Modelo
              </span>
              <p className="mt-0.5 text-lg font-bold text-slate-900">{templatesCount}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <span className="text-[11px] font-semibold text-slate-500">
                Pontos no Catálogo
              </span>
              <p className="mt-0.5 text-lg font-bold text-slate-900">
                {catalogPoints.length}
              </p>
            </div>
          </div>
        </div>

        {/* Alerta de Feedback / Relatório de Merge */}
        {feedback && (
          <div
            className={`rounded-2xl border p-4 text-xs font-medium shadow-sm ${
              feedback.type === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900'
            }`}
          >
            <p className="font-bold">{feedback.message}</p>

            {lastMergeSummary && feedback.type === 'success' && (
              <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-xl bg-white/80 p-3 text-[11px] text-slate-700 sm:grid-cols-3">
                <div>
                  <strong>Pacientes novos:</strong> +{lastMergeSummary.patientsAdded}
                </div>
                <div>
                  <strong>Pacientes atualizados:</strong> {lastMergeSummary.patientsUpdated}
                </div>
                <div>
                  <strong>Sessões novas:</strong> +{lastMergeSummary.sessionsAdded}
                </div>
                <div>
                  <strong>Sessões atualizadas:</strong> {lastMergeSummary.sessionsUpdated}
                </div>
                <div>
                  <strong>Modelos novos:</strong> +{lastMergeSummary.templatesAdded}
                </div>
                <div>
                  <strong>Modelos atualizados:</strong> {lastMergeSummary.templatesUpdated}
                </div>
              </div>
            )}
          </div>
        )}

        {/* CARD 1: IDENTIDADE DA CLÍNICA & CABEÇALHO A4 / PNG */}
        <form
          onSubmit={(e) => void handleSaveProfile(e)}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Dados da Clínica & Ficha de Exportação (PDF A4 / PNG)
              </h2>
              <p className="text-xs text-slate-500">
                Estas informações preenchem automaticamente o cabeçalho, as orientações e o
                rodapé dos mapas exportados.
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-[170px_1fr]">
            {/* Upload de Logo Base64 */}
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-3 text-center">
              {logoDataUrl ? (
                <div className="flex flex-col items-center gap-2">
                  <img
                    src={logoDataUrl}
                    alt="Logo da clínica"
                    className="h-20 w-20 rounded-xl border border-slate-200 bg-white object-contain p-1"
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Trocar
                    </button>
                    <button
                      type="button"
                      onClick={() => setLogoDataUrl('')}
                      className="rounded-lg p-1 text-rose-600 hover:bg-rose-50"
                      title="Remover logo"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="flex flex-col items-center gap-1.5 py-3 text-slate-500 hover:text-teal-700"
                >
                  <ImagePlus className="h-7 w-7 text-teal-600" />
                  <span className="text-xs font-semibold">Enviar Logo</span>
                  <span className="text-[10px] text-slate-400">PNG, JPG ou SVG</span>
                </button>
              )}
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleLogoUpload(e)}
                className="hidden"
              />
            </div>

            {/* Campos do Terapeuta */}
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nome do(a) Terapeuta *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ex.: Profª. Dra. Ana Clara"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nome da Clínica / Especialidade
                  </label>
                  <input
                    type="text"
                    value={clinicName}
                    onChange={(e) => setClinicName(e.target.value)}
                    placeholder="Ex.: Acupuntura & Terapias Integrativas"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    WhatsApp
                  </label>
                  <input
                    type="text"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="(11) 99999-9999"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    E-mail
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="contato@clinica.com.br"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Instagram
                  </label>
                  <input
                    type="text"
                    value={instagram}
                    onChange={(e) => setInstagram(e.target.value)}
                    placeholder="@terapeuta.auriculo"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Texto Padrão de Orientações ao Paciente (impresso na ficha)
                </label>
                <textarea
                  rows={2}
                  value={defaultInstructions}
                  onChange={(e) => setDefaultInstructions(e.target.value)}
                  placeholder="Ex.: Pressionar os pontos 3x ao dia por 30s. Retirar após 5 a 7 dias."
                  className="w-full resize-none rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-800 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>Salvar Dados da Clínica</span>
                </button>
              </div>
            </div>
          </div>
        </form>

        {/* CARD 2: EXPORTAR & IMPORTAR ARQUIVO .JSON (PC & CELULAR) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <FolderSync className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Sincronização por Arquivo JSON (PC ↔ Celular)
              </h2>
              <p className="text-xs text-slate-500">
                Mesclagem inteligente por UUID e data de atualização — nunca apaga
                atendimentos locais mais novos.
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleExportBackup()}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-teal-800 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              <span>Exportar auriculomap_backup.json</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => backupInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl border border-teal-300 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900 hover:bg-teal-100 disabled:opacity-50"
            >
              <Upload className="h-4 w-4 text-teal-700" />
              <span>Importar & Mesclar Backup (.json)</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => void exportCatalogToFile()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Baixar points_catalog.json</span>
            </button>

            <input
              ref={backupInputRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => void handleImportBackupFile(e)}
              className="hidden"
            />
          </div>
        </div>

        {/* CARD 3: VINCULAR PASTA DO GOOGLE DRIVE DESKTOP (PC CHROME/EDGE) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
              <HardDrive className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Vínculo Direto com Pasta do Google Drive Desktop (1 Clique no PC)
              </h2>
              <p className="text-xs text-slate-500">
                Aponte uma única vez para a pasta{' '}
                <code className="rounded bg-slate-100 px-1">AuriculoMap</code> sincronizada
                pelo Google Drive: grava JSONs na raiz e imagens em{' '}
                <code className="rounded bg-slate-100 px-1">exports/</code>.
              </p>
            </div>
          </div>

          {supportsDirectoryLink ? (
            <div className="mt-4 space-y-3">
              {linkedFolderName ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/60 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-indigo-950">
                    <FolderCheck className="h-4 w-4 text-indigo-700" />
                    <span>
                      Pasta vinculada: <strong>{linkedFolderName}</strong>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleQuickSaveToDriveFolder()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-700 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-800 disabled:opacity-50"
                    >
                      <CloudUpload className="h-3.5 w-3.5" />
                      <span>Salvar Tudo na Pasta (1 Clique)</span>
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleReadFromDriveFolder()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-300 bg-white px-3 py-2 text-xs font-semibold text-indigo-900 hover:bg-indigo-50 disabled:opacity-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Ler & Mesclar da Pasta</span>
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void unlinkDriveDirectory()}
                      title="Desvincular pasta"
                      className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-200"
                    >
                      <Link2Off className="h-3.5 w-3.5" />
                      <span>Desvincular</span>
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleLinkFolder()}
                  className="inline-flex items-center gap-2 rounded-xl border border-indigo-300 bg-indigo-50 px-4 py-2.5 text-xs font-semibold text-indigo-900 hover:bg-indigo-100 disabled:opacity-50"
                >
                  <Link2 className="h-4 w-4 text-indigo-700" />
                  <span>Vincular Pasta Local / Google Drive Desktop</span>
                </button>
              )}
            </div>
          ) : (
            <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
              No celular (Android/iOS) ou navegadores sem <em>File System Access API</em>,
              utilize os botões <strong>Exportar</strong> e{' '}
              <strong>Importar & Mesclar Backup</strong> acima para abrir e salvar
              diretamente no aplicativo nativo do Google Drive.
            </p>
          )}
        </div>

        {/* CARD 4: INSTALAÇÃO PWA OFFLINE (PC & MOBILE) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <Smartphone className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Aplicativo Instalável PWA (100% Offline)
                </h2>
                <p className="text-xs text-slate-500">
                  {isStandalone
                    ? 'O AuriculoMap já está rodando instalado em modo aplicativo!'
                    : 'Instale na área de trabalho (Windows/macOS) ou tela inicial (Android/iOS) para usar mesmo sem internet.'}
                </p>
              </div>
            </div>

            {canPromptInstall && (
              <button
                type="button"
                onClick={() => void triggerInstall()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-800"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Instalar Aplicativo</span>
              </button>
            )}
          </div>

          {!isStandalone && !canPromptInstall && (
            <p className="mt-3 rounded-xl bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-600">
              <strong>Como instalar:</strong> No Chrome/Edge (PC ou Android), clique no ícone
              de instalação na barra de endereços ou menu <em>Instalar aplicativo</em>. No
              iPhone/iPad (Safari), toque em <em>Compartilhar</em> e escolha{' '}
              <strong>Adicionar à Tela de Início</strong>.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
