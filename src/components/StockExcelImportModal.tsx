import React, { useRef, useState } from 'react';
import {
  FileSpreadsheet,
  Download,
  Upload,
  X,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  Layers,
  Check,
} from 'lucide-react';
import { StockItem } from '../types';
import {
  exportStockImportTemplate,
  importStockFromExcel,
} from '../utils/stockManager';

interface StockExcelImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingStock: StockItem[];
  onConfirmImport: (items: StockItem[], mode: 'replace' | 'merge') => Promise<void> | void;
}

const formatBRL = (value: number) =>
  value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const StockExcelImportModal: React.FC<StockExcelImportModalProps> = ({
  isOpen,
  onClose,
  existingStock,
  onConfirmImport,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewItems, setPreviewItems] = useState<StockItem[]>([]);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');

  if (!isOpen) return null;

  const resetPreview = () => {
    setFileName(null);
    setErrorMsg(null);
    setPreviewItems([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    if (isSaving) return;
    resetPreview();
    onClose();
  };

  const processFile = async (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || !['xlsx', 'xls', 'csv'].includes(ext)) {
      setErrorMsg('Formato inválido. Envie um arquivo .xlsx, .xls ou .csv.');
      return;
    }

    setErrorMsg(null);
    setIsReading(true);
    setFileName(file.name);

    try {
      const res = await importStockFromExcel(file);
      if (res.success && res.items.length > 0) {
        setPreviewItems(res.items);
      } else {
        setPreviewItems([]);
        setErrorMsg(res.message || 'Nenhum produto válido encontrado na planilha.');
      }
    } catch (err: any) {
      setPreviewItems([]);
      setErrorMsg(`Erro ao ler planilha: ${err?.message || 'Arquivo inválido'}`);
    } finally {
      setIsReading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const handleConfirm = async () => {
    if (previewItems.length === 0 || isSaving) return;
    setIsSaving(true);
    try {
      await onConfirmImport(previewItems, existingStock.length > 0 ? importMode : 'replace');
      resetPreview();
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const withRetailCount = previewItems.filter((i) => i.retailPrice > 0).length;
  const withWholesaleCount = previewItems.filter((i) => i.wholesalePrice > 0).length;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 animate-in fade-in">
      <div className="bg-white rounded-2xl max-w-5xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-[#22324a] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5 text-emerald-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold leading-tight truncate">
                Importar Produtos para o Estoque via Excel
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                Baixe o arquivo de exemplo, envie sua planilha e confira a prévia antes de confirmar
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSaving}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0 disabled:opacity-40"
            aria-label="Fechar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 bg-[#eef1f5]">
          {/* Bloco 1: Modelo de Planilha */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                  1. Layout da Planilha Excel (.xlsx / .xls / .csv)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Baixe o arquivo de exemplo ou envie diretamente a sua planilha com as colunas abaixo (inclui <strong className="text-slate-700">Preço Varejo</strong>, <strong className="text-slate-700">Atacado</strong> e <strong className="text-slate-700">Preço de custo</strong>).
                </p>
              </div>
              <button
                type="button"
                onClick={() => exportStockImportTemplate(existingStock)}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-2xs"
              >
                <Download className="w-4 h-4" />
                <span>Baixar Exemplo (.xlsx)</span>
              </button>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                    <th className="px-2.5 py-2 font-bold font-mono whitespace-nowrap">Código</th>
                    <th className="px-2.5 py-2 font-bold font-mono whitespace-nowrap">Produto</th>
                    <th className="px-2.5 py-2 font-bold font-mono text-center whitespace-nowrap">Unidade</th>
                    <th className="px-2.5 py-2 font-bold font-mono text-center whitespace-nowrap">Em Estoque</th>
                    <th className="px-2.5 py-2 font-bold font-mono text-right whitespace-nowrap">Preço de custo</th>
                    <th className="px-2.5 py-2 font-bold font-mono text-right whitespace-nowrap">Atacado</th>
                    <th className="px-2.5 py-2 font-bold font-mono text-right whitespace-nowrap">Preço Varejo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-600 font-mono text-[11px]">
                  <tr className="bg-white">
                    <td className="px-2.5 py-1.5 text-slate-800 font-semibold">9000000000004</td>
                    <td className="px-2.5 py-1.5 font-sans text-slate-700">REMOVEDOR A BASE DE ACETONA 900 ML ARTEX</td>
                    <td className="px-2.5 py-1.5 text-center">UND</td>
                    <td className="px-2.5 py-1.5 text-center text-slate-400">50</td>
                    <td className="px-2.5 py-1.5 text-right">0,00</td>
                    <td className="px-2.5 py-1.5 text-right">29,00</td>
                    <td className="px-2.5 py-1.5 text-right font-bold text-emerald-700">39,90</td>
                  </tr>
                  <tr className="bg-slate-50/60">
                    <td className="px-2.5 py-1.5 text-slate-800 font-semibold">9000000000009</td>
                    <td className="px-2.5 py-1.5 font-sans text-slate-700">BASE 100 ML SUPER FINA ARTEX</td>
                    <td className="px-2.5 py-1.5 text-center">UND</td>
                    <td className="px-2.5 py-1.5 text-center text-slate-400">50</td>
                    <td className="px-2.5 py-1.5 text-right">6,90</td>
                    <td className="px-2.5 py-1.5 text-right">10,00</td>
                    <td className="px-2.5 py-1.5 text-right font-bold text-emerald-700">14,40</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-slate-500">
              <span>• Se sua planilha não tiver coluna <strong>Em Estoque</strong>, os itens entram com saldo inicial <strong>50</strong>.</span>
              <span>• Coluna opcional <strong>Código de Barras</strong> também é reconhecida automaticamente.</span>
            </div>
          </div>

          {/* Bloco 2: Enviar Planilha & Prévia */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                2. Enviar Planilha e Conferir Prévia
              </h3>
              {fileName && (
                <button
                  type="button"
                  onClick={resetPreview}
                  disabled={isSaving}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Trocar arquivo</span>
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="hidden"
            />

            {previewItems.length === 0 ? (
              <div
                onClick={() => !isReading && fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-xl p-6 sm:p-8 text-center transition-colors cursor-pointer ${
                  isDragging
                    ? 'border-emerald-500 bg-emerald-50'
                    : 'border-slate-300 bg-slate-50 hover:border-emerald-400 hover:bg-emerald-50/40'
                }`}
              >
                <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-2.5">
                  <Upload className={`w-5 h-5 ${isReading ? 'animate-bounce' : ''}`} />
                </div>
                <p className="text-sm font-bold text-slate-800">
                  {isReading
                    ? 'Lendo produtos da planilha...'
                    : 'Clique para selecionar ou arraste sua planilha aqui'}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Formatos aceitos: <strong>.xlsx</strong>, <strong>.xls</strong> e <strong>.csv</strong>
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Summary Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-lg">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="text-xs font-bold text-emerald-900 truncate">{fileName}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
                    <span className="text-slate-700">{previewItems.length} produtos lidos</span>
                    <span className="text-indigo-700">{withWholesaleCount} com Atacado</span>
                    <span className="text-emerald-700">{withRetailCount} com Preço Varejo</span>
                  </div>
                </div>

                {/* Replace vs Merge selection when stock already has items */}
                {existingStock.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setImportMode('replace')}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                        importMode === 'replace'
                          ? 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        importMode === 'replace' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500'
                      }`}>
                        <Check className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          Substituir Estoque Atual ({existingStock.length} itens)
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Apaga os itens antigos e cadastra só os {previewItems.length} produtos da planilha
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setImportMode('merge')}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                        importMode === 'merge'
                          ? 'border-indigo-500 bg-indigo-50/60 ring-1 ring-indigo-500'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        importMode === 'merge' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'
                      }`}>
                        <Layers className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          Mesclar com Estoque Existente
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Atualiza produtos existentes e adiciona os novos da planilha
                        </div>
                      </div>
                    </button>
                  </div>
                )}

                {/* Preview Table */}
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <div className="max-h-72 overflow-y-auto overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-100 text-slate-700 sticky top-0 border-b border-slate-200">
                        <tr>
                          <th className="px-2.5 py-2 font-bold w-8">#</th>
                          <th className="px-2.5 py-2 font-bold">Código</th>
                          <th className="px-2.5 py-2 font-bold">Produto</th>
                          <th className="px-2.5 py-2 font-bold text-center">Unid.</th>
                          <th className="px-2.5 py-2 font-bold text-center">Estoque</th>
                          <th className="px-2.5 py-2 font-bold text-right">Custo</th>
                          <th className="px-2.5 py-2 font-bold text-right">Atacado</th>
                          <th className="px-2.5 py-2 font-bold text-right text-emerald-800">Preço Varejo</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {previewItems.map((it, idx) => (
                          <tr key={it.id} className="hover:bg-slate-50">
                            <td className="px-2.5 py-2 text-slate-400 font-mono text-[11px]">
                              {idx + 1}
                            </td>
                            <td className="px-2.5 py-2 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                              {it.code || it.barcode || '-'}
                            </td>
                            <td className="px-2.5 py-2 text-slate-900 font-medium">
                              {it.name}
                            </td>
                            <td className="px-2.5 py-2 text-center text-[11px] text-slate-500 uppercase">
                              {it.unit || 'un'}
                            </td>
                            <td className="px-2.5 py-2 text-center font-mono font-bold text-slate-800">
                              {it.currentStock}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono text-slate-600 whitespace-nowrap">
                              {formatBRL(it.costPrice)}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono font-semibold text-indigo-700 whitespace-nowrap">
                              {formatBRL(it.wholesalePrice)}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                              {formatBRL(it.retailPrice)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="flex items-start gap-2 px-3 py-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs font-semibold text-rose-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-white border-t border-slate-200 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleClose}
            disabled={isSaving}
            className="px-4 py-2 border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer disabled:opacity-40"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={previewItems.length === 0 || isSaving}
            onClick={handleConfirm}
            className="px-4 py-2 bg-[#22324a] hover:bg-[#192639] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>
              {isSaving
                ? 'Importando para o Estoque...'
                : previewItems.length > 0
                ? `Confirmar e Importar (${previewItems.length} produtos)`
                : 'Confirmar Importação'}
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-[#f5b718]" />
          </button>
        </div>
      </div>
    </div>
  );
};
