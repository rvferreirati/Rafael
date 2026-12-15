import React, { useRef, useState } from 'react';
import {
  FileSpreadsheet,
  Download,
  Upload,
  X,
  CheckCircle2,
  AlertCircle,
  Package,
  RefreshCw,
  ArrowRight,
  Layers,
  Replace,
} from 'lucide-react';
import { LineItem, StockItem } from '../types';
import {
  exportOrderImportTemplate,
  importOrderItemsFromExcel,
} from '../utils/stockManager';

interface OrderExcelImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  stockCatalog: StockItem[];
  priceType: 'wholesale' | 'retail';
  existingItemsCount: number;
  onConfirmImport: (
    items: LineItem[],
    mode: 'append' | 'replace',
    meta: { matchedCount: number; unmatchedCount: number }
  ) => void;
}

const formatBRL = (value: number) =>
  value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const OrderExcelImportModal: React.FC<OrderExcelImportModalProps> = ({
  isOpen,
  onClose,
  stockCatalog,
  priceType,
  existingItemsCount,
  onConfirmImport,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewItems, setPreviewItems] = useState<LineItem[]>([]);
  const [matchedCount, setMatchedCount] = useState(0);
  const [unmatchedCount, setUnmatchedCount] = useState(0);
  const [importMode, setImportMode] = useState<'append' | 'replace'>('append');

  if (!isOpen) return null;

  const resetPreview = () => {
    setFileName(null);
    setErrorMsg(null);
    setPreviewItems([]);
    setMatchedCount(0);
    setUnmatchedCount(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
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
      const res = await importOrderItemsFromExcel(file, stockCatalog, priceType);
      if (res.success && res.items.length > 0) {
        setPreviewItems(res.items);
        setMatchedCount(res.matchedCount);
        setUnmatchedCount(res.unmatchedCount);
      } else {
        setPreviewItems([]);
        setMatchedCount(0);
        setUnmatchedCount(0);
        setErrorMsg(res.message || 'Nenhum item válido encontrado na planilha.');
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

  const previewTotal = previewItems.reduce((acc, it) => acc + (it.total || 0), 0);

  const handleConfirm = () => {
    if (previewItems.length === 0) return;
    onConfirmImport(previewItems, importMode, { matchedCount, unmatchedCount });
    resetPreview();
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 animate-in fade-in">
      <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-[#22324a] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5 text-emerald-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold leading-tight truncate">
                Importar Itens do Pedido via Excel
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                Baixe o layout padrão, preencha os produtos e envie para lançar automaticamente no pedido
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            aria-label="Fechar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 bg-[#eef1f5]">
          {/* Bloco 1: Layout Padrão + Download do Modelo */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                  1. Layout da Planilha Excel (.xlsx)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Use as colunas abaixo. Os preços são puxados automaticamente do estoque pela tabela{' '}
                  <strong className="text-slate-800">
                    {priceType === 'wholesale' ? 'Atacado' : 'Varejo'}
                  </strong>
                  .
                </p>
              </div>
              <button
                type="button"
                onClick={() => exportOrderImportTemplate(stockCatalog)}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-2xs"
              >
                <Download className="w-4 h-4" />
                <span>Baixar Modelo (.xlsx)</span>
              </button>
            </div>

            {/* Visual Schema Table */}
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                    <th className="px-3 py-2 font-bold font-mono whitespace-nowrap">CODIGO</th>
                    <th className="px-3 py-2 font-bold font-mono whitespace-nowrap">CODIGO DE BARRAS</th>
                    <th className="px-3 py-2 font-bold font-mono whitespace-nowrap">DESCRICAO</th>
                    <th className="px-3 py-2 font-bold font-mono text-center whitespace-nowrap">QUANTIDADE</th>
                    <th className="px-3 py-2 font-bold font-mono text-right whitespace-nowrap">PRECO UNITARIO</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-600 font-mono text-[11px]">
                  <tr className="bg-white">
                    <td className="px-3 py-1.5 text-slate-800 font-semibold">47</td>
                    <td className="px-3 py-1.5 text-slate-500">7891234567890</td>
                    <td className="px-3 py-1.5 font-sans text-slate-700">Bloco Polidor</td>
                    <td className="px-3 py-1.5 text-center font-bold text-slate-900">10</td>
                    <td className="px-3 py-1.5 text-right text-slate-400">(opcional)</td>
                  </tr>
                  <tr className="bg-slate-50/60">
                    <td className="px-3 py-1.5 text-slate-800 font-semibold">46</td>
                    <td className="px-3 py-1.5 text-slate-500">7891234567891</td>
                    <td className="px-3 py-1.5 font-sans text-slate-700">Lixa Mini Canário</td>
                    <td className="px-3 py-1.5 text-center font-bold text-slate-900">5</td>
                    <td className="px-3 py-1.5 text-right text-slate-700">7,70</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-slate-500">
              <span>• Preencha ao menos <strong className="text-slate-700">CODIGO</strong>, <strong className="text-slate-700">CODIGO DE BARRAS</strong> ou <strong className="text-slate-700">DESCRICAO</strong>.</span>
              <span>• Itens sem preço usam o valor do estoque automaticamente.</span>
            </div>
          </div>

          {/* Bloco 2: Enviar Planilha */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                2. Enviar Planilha Preenchida
              </h3>
              {fileName && (
                <button
                  type="button"
                  onClick={resetPreview}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer"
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
                    ? 'Lendo planilha Excel...'
                    : 'Clique para selecionar ou arraste sua planilha aqui'}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Formatos aceitos: <strong>.xlsx</strong>, <strong>.xls</strong> e <strong>.csv</strong>
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {/* File summary bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-lg">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="text-xs font-bold text-emerald-900 truncate">{fileName}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
                    <span className="text-slate-700">{previewItems.length} itens</span>
                    <span className="text-emerald-700">{matchedCount} no estoque</span>
                    {unmatchedCount > 0 && (
                      <span className="text-amber-700">{unmatchedCount} manuais</span>
                    )}
                    <span className="font-mono font-bold text-slate-900">
                      Total: {formatBRL(previewTotal)}
                    </span>
                  </div>
                </div>

                {/* Append vs Replace mode when order already has items */}
                {existingItemsCount > 0 && (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      onClick={() => setImportMode('append')}
                      className={`flex-1 flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        importMode === 'append'
                          ? 'bg-[#22324a]/5 border-[#22324a] text-slate-900'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Layers className="w-4 h-4 shrink-0 text-[#22324a]" />
                      <div>
                        <div className="text-xs font-bold">Somar aos itens atuais ({existingItemsCount})</div>
                        <div className="text-[11px] text-slate-500">Adiciona os produtos da planilha ao pedido</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setImportMode('replace')}
                      className={`flex-1 flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        importMode === 'replace'
                          ? 'bg-rose-50 border-rose-400 text-rose-900'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Replace className="w-4 h-4 shrink-0 text-rose-600" />
                      <div>
                        <div className="text-xs font-bold">Substituir itens do pedido</div>
                        <div className="text-[11px] text-slate-500">Apaga os {existingItemsCount} atuais e usa só a planilha</div>
                      </div>
                    </button>
                  </div>
                )}

                {/* Preview Table */}
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <div className="max-h-60 overflow-y-auto overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-100 text-slate-700 sticky top-0 border-b border-slate-200">
                        <tr>
                          <th className="px-2.5 py-2 font-bold w-8">#</th>
                          <th className="px-2.5 py-2 font-bold">Código</th>
                          <th className="px-2.5 py-2 font-bold">Descrição</th>
                          <th className="px-2.5 py-2 font-bold text-center">Qtd</th>
                          <th className="px-2.5 py-2 font-bold text-right">Preço Unit.</th>
                          <th className="px-2.5 py-2 font-bold text-right">Subtotal</th>
                          <th className="px-2.5 py-2 font-bold text-center">Origem</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {previewItems.map((it, idx) => (
                          <tr key={it.id} className="hover:bg-slate-50">
                            <td className="px-2.5 py-2 text-slate-400 font-mono text-[11px]">
                              {idx + 1}
                            </td>
                            <td className="px-2.5 py-2 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                              {it.code || '-'}
                            </td>
                            <td className="px-2.5 py-2 text-slate-900 font-medium">
                              {it.description}
                            </td>
                            <td className="px-2.5 py-2 text-center font-mono font-bold text-slate-900">
                              {it.quantity}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono text-slate-700 whitespace-nowrap">
                              {formatBRL(it.unitPrice)}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                              {formatBRL(it.total)}
                            </td>
                            <td className="px-2.5 py-2 text-center whitespace-nowrap">
                              {it.stockItemId ? (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                  <Package className="w-3 h-3" />
                                  Estoque
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold">
                                  Planilha
                                </span>
                              )}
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
            className="px-4 py-2 border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={previewItems.length === 0}
            onClick={handleConfirm}
            className="px-4 py-2 bg-[#22324a] hover:bg-[#192639] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>
              {previewItems.length > 0
                ? `Importar ${previewItems.length} ${previewItems.length === 1 ? 'item' : 'itens'} no Pedido`
                : 'Importar no Pedido'}
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-[#f5b718]" />
          </button>
        </div>
      </div>
    </div>
  );
};
