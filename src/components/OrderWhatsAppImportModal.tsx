import React, { useMemo, useState } from 'react';
import {
  MessageSquare,
  X,
  ClipboardPaste,
  Trash2,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Package,
  ArrowRight,
  Layers,
  Replace,
  Copy,
  Check,
} from 'lucide-react';
import { LineItem, StockItem } from '../types';

interface OrderWhatsAppImportModalProps {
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

interface ParsedWhatsAppRow extends LineItem {
  matched: boolean;
  rawLine: string;
}

const formatBRL = (value: number) =>
  value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const normalizeToken = (value: string) =>
  value.replace(/^#/, '').trim().toLowerCase();

const stripLeadingZeros = (value: string) =>
  /^\d+$/.test(value) ? value.replace(/^0+/, '') || '0' : value;

const parseBrNumber = (val: string, fallback = 0): number => {
  const cleaned = val.replace(/R\$|\$/gi, '').trim();
  if (!cleaned) return fallback;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    return parseFloat(cleaned.replace(/\./g, '').replace(',', '.')) || fallback;
  }
  if (cleaned.includes(',')) {
    return parseFloat(cleaned.replace(',', '.')) || fallback;
  }
  return parseFloat(cleaned) || fallback;
};

const findStockByCodeOrBarcode = (
  candidate: string,
  stockCatalog: StockItem[]
): StockItem | undefined => {
  const clean = normalizeToken(candidate);
  if (!clean) return undefined;
  const cleanNoZeros = stripLeadingZeros(clean);

  return stockCatalog.find((st) => {
    const stCode = normalizeToken(st.code || '');
    const stBarcode = (st.barcode || '').trim().toLowerCase();
    if (stBarcode && stBarcode === clean) return true;
    if (stCode && stCode === clean) return true;
    if (/^\d+$/.test(clean)) {
      if (stBarcode && stripLeadingZeros(stBarcode) === cleanNoZeros) return true;
      if (stCode && stripLeadingZeros(stCode) === cleanNoZeros) return true;
    }
    return false;
  });
};

const IGNORE_LINE_REGEX =
  /^(ol[aá]|oi\b|bom dia|boa tarde|boa noite|segue|meu pedido|pedido\b|resumo|total\b|subtotal|frete\b|desconto\b|obs(?:erva[cç][aã]o)?|endere[cç]o|cpf|cnpj|cep|telefone|whats(?:app)?|cliente|nome|pix|pagamento|obrigad[oa]|enviado|valor total|dados)/i;

const extractPrice = (line: string): number | null => {
  const m = line.match(/R\$\s*(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})|\d+(?:[.,]\d{1,2})?)/i);
  if (!m) return null;
  return parseBrNumber(m[1], 0);
};

const parseWhatsAppLines = (
  rawText: string,
  stockCatalog: StockItem[],
  priceType: 'wholesale' | 'retail',
  mergeDuplicates: boolean
): ParsedWhatsAppRow[] => {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/[*_~`]/g, '').trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) return [];

  const rows: ParsedWhatsAppRow[] = [];

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];

    // Skip pure divider lines
    if (/^[-=_*•·.]{2,}$/.test(rawLine)) continue;

    // Skip price-only lines (e.g. "R$ 15,00")
    if (/^R\$\s*[\d.,]+$/i.test(rawLine)) continue;

    // Skip obvious greeting/summary lines unless they explicitly contain a code label
    if (IGNORE_LINE_REGEX.test(rawLine) && !/\b(cod|cód|codigo|código|sku|ref)\b/i.test(rawLine)) {
      continue;
    }

    // Handle multi-line WhatsApp block: line has "Cód: 47" and next line may have "Qtd: 5"
    const labelCodeMatch = rawLine.match(
      /(?:c[oó]d(?:igo)?|sku|ref(?:er[eê]ncia)?)\s*[:=\-#]?\s*([#a-z0-9._\-\/]+)/i
    );
    const labelQtyMatch = rawLine.match(
      /(?:qtd(?:e)?|quant(?:idade)?)\s*[:=\-]?\s*(\d+)/i
    );

    let extractedCode = '';
    let extractedQty: number | null = null;
    let extractedDesc = '';
    let extractedPrice = extractPrice(rawLine);

    if (labelCodeMatch) {
      extractedCode = labelCodeMatch[1].trim();
      if (labelQtyMatch) {
        extractedQty = Math.max(1, parseInt(labelQtyMatch[1], 10) || 1);
      } else if (i + 1 < lines.length) {
        const nextQty = lines[i + 1].match(/^(?:qtd(?:e)?|quant(?:idade)?)\s*[:=\-]?\s*(\d+)/i);
        if (nextQty) {
          extractedQty = Math.max(1, parseInt(nextQty[1], 10) || 1);
          i++; // consume next line
        }
      }
      // If previous line looked like a standalone product title, keep as fallback description
      if (i > 0 && !rows.some((r) => r.rawLine === lines[i - 1])) {
        const prev = lines[i - 1];
        if (!IGNORE_LINE_REGEX.test(prev) && !/^(?:qtd|quant|r\$|\d+\s*$)/i.test(prev)) {
          extractedDesc = prev;
        }
      }
    } else if (/^(?:qtd(?:e)?|quant(?:idade)?)\s*[:=\-]?\s*\d+/i.test(rawLine)) {
      // Standalone quantity line already handled above or stray
      continue;
    } else {
      // Clean leading bullets like "• ", "- ", "1) ", "1. "
      let line = rawLine
        .replace(/^[•·\-–—>✅☑️▪︎▫︎◆◇★☆]+\s*/, '')
        .replace(/^\d+\s*[)\]]\s*/, '')
        .trim();

      // Skip optional table header line (e.g. "CODIGO\tDESCRICAO\tQTD\tPRECO")
      if (/^(?:c[oó]d(?:igo)?|sku)\s*[\t;| ]+\s*(?:descri|nome|produto)/i.test(line)) {
        continue;
      }

      // Pattern A: Tab / semicolon / pipe / 2+ spaces separated
      // Example: "47\tGarrafa Térmica Inox 750ml\t        2\t129,90"
      const hasExplicitDelimiter = /[;\t|]/.test(line) || /\s{2,}/.test(line);
      if (hasExplicitDelimiter) {
        const parts = line
          .split(/[;\t|]+|\s{2,}/)
          .map((p) => p.trim())
          .filter(Boolean);

        if (parts.length === 2) {
          extractedCode = parts[0];
          const maybeNum = parts[1].match(/^(\d+)\s*(?:x|un|und|unid|p[cç]|cx|pct)?$/i);
          if (maybeNum) {
            extractedQty = Math.max(1, parseInt(maybeNum[1], 10) || 1);
          } else {
            extractedDesc = parts[1];
          }
        } else if (parts.length === 3) {
          extractedCode = parts[0];
          const p1Num = parts[1].match(/^(\d+)\s*(?:x|un|und|unid|p[cç]|cx|pct)?$/i);
          const p2Num = parts[2].match(/^(\d+)\s*(?:x|un|und|unid|p[cç]|cx|pct)?$/i);
          if (p1Num && !p2Num) {
            extractedQty = Math.max(1, parseInt(p1Num[1], 10) || 1);
            extractedDesc = parts[2];
          } else if (p2Num) {
            extractedDesc = parts[1];
            extractedQty = Math.max(1, parseInt(p2Num[1], 10) || 1);
          } else {
            extractedDesc = parts[1];
          }
        } else if (parts.length >= 4) {
          // Exact 4-column structure: CODIGO | DESCRICAO | QUANTIDADE | PRECO UNITARIO
          extractedCode = parts[0];
          extractedDesc = parts[1];
          const qtyMatch = parts[2].match(/^(\d+(?:[.,]\d+)?)\s*(?:x|un|und|unid|p[cç]s?|cx|pct)?$/i);
          if (qtyMatch) {
            extractedQty = Math.max(1, Math.round(parseBrNumber(qtyMatch[1], 1)));
          }
          const rawPriceCol = parts[3].replace(/R\$|\$/gi, '').trim();
          if (rawPriceCol && /\d/.test(rawPriceCol)) {
            extractedPrice = parseBrNumber(rawPriceCol, 0);
          }
        }
      }
      // Pattern B: "10x 47" / "10 x #47" / "5 un 47" / "3un 7891234567890"
      else if (/^(\d+)\s*(?:x|un|und|unid|p[cç]s?|cx|pct)\s*[-:=]?\s*(#?[a-z0-9._\-\/]+)(?:\s+(.+))?$/i.test(line)) {
        const m = line.match(
          /^(\d+)\s*(?:x|un|und|unid|p[cç]s?|cx|pct)\s*[-:=]?\s*(#?[a-z0-9._\-\/]+)(?:\s+(.+))?$/i
        )!;
        const firstTokenStock = findStockByCodeOrBarcode(m[2], stockCatalog);
        if (firstTokenStock || /^#?\d+$/.test(m[2]) || /^[a-z0-9]+-[a-z0-9]+$/i.test(m[2])) {
          extractedQty = Math.max(1, parseInt(m[1], 10) || 1);
          extractedCode = m[2];
          extractedDesc = (m[3] || '').replace(/^[-–—:,]\s*/, '').trim();
        } else {
          extractedQty = Math.max(1, parseInt(m[1], 10) || 1);
          extractedDesc = `${m[2]} ${m[3] || ''}`.trim();
        }
      }
      // Pattern C: "47 - 10" / "47 - 10un" / "47 x 10" / "#47 = 5" / "47 : 3"
      else if (/^(#?[a-z0-9._\-\/]+)\s*(?:[-–—:=xX]|qtd\s*[:=]?\s*)\s*(\d+)\s*(?:x|un|und|unid|p[cç]s?|cx|pct)?\s*$/i.test(line)) {
        const m = line.match(
          /^(#?[a-z0-9._\-\/]+)\s*(?:[-–—:=xX]|qtd\s*[:=]?\s*)\s*(\d+)\s*(?:x|un|und|unid|p[cç]s?|cx|pct)?\s*$/i
        )!;
        extractedCode = m[1];
        extractedQty = Math.max(1, parseInt(m[2], 10) || 1);
      }
      // Pattern D: "47 - Bloco Polidor - 10" / "47 - Bloco Polidor (10)" / "47 Bloco Polidor 10un"
      else if (/^(#?[a-z0-9._\-\/]+)\s*[-–—:\s]\s*(.+?)\s*(?:[-–—:,]\s*|\(\s*)(\d+)\s*(?:x|un|und|unid|p[cç]s?|cx|pct)?\s*\)?$/i.test(line)) {
        const m = line.match(
          /^(#?[a-z0-9._\-\/]+)\s*[-–—:\s]\s*(.+?)\s*(?:[-–—:,]\s*|\(\s*)(\d+)\s*(?:x|un|und|unid|p[cç]s?|cx|pct)?\s*\)?$/i
        )!;
        if (/^#/.test(m[1]) || /\d/.test(m[1]) || findStockByCodeOrBarcode(m[1], stockCatalog)) {
          extractedCode = m[1];
          extractedDesc = m[2].replace(/[-–—:,]+$/, '').trim();
          extractedQty = Math.max(1, parseInt(m[3], 10) || 1);
        } else {
          extractedDesc = line;
        }
      }
      // Pattern E: "47 10" / "#47 10" / "7891234567890 5" (code and qty separated by spaces)
      else if (/^(#?[a-z0-9._\-\/]+)\s+(\d+)\s*(?:x|un|und|unid|p[cç]s?|cx|pct)?$/i.test(line)) {
        const m = line.match(/^(#?[a-z0-9._\-\/]+)\s+(\d+)\s*(?:x|un|und|unid|p[cç]s?|cx|pct)?$/i)!;
        extractedCode = m[1];
        extractedQty = Math.max(1, parseInt(m[2], 10) || 1);
      }
      // Pattern F: Single code or barcode on a line (e.g. "47", "#47", "7891234567890")
      else if (/^#?[a-z0-9._\-\/]+$/i.test(line) && (/\d/.test(line) || findStockByCodeOrBarcode(line, stockCatalog))) {
        extractedCode = line;
        extractedQty = 1;
      }
      // Pattern G: "47 - Bloco Polidor" or "47 Bloco Polidor"
      else if (/^(#?\d+|#?[a-z0-9]+[-_][a-z0-9]+)\s*[-–—:\s]\s*(.+)$/i.test(line)) {
        const m = line.match(/^(#?\d+|#?[a-z0-9]+[-_][a-z0-9]+)\s*[-–—:\s]\s*(.+)$/i)!;
        extractedCode = m[1];
        extractedDesc = m[2].trim();
        extractedQty = 1;
      } else {
        // Fallback: whole line as description
        const qtyAtStart = line.match(/^(\d+)\s*(?:x|un|und|unid)?\s+(.+)/i);
        if (qtyAtStart && !findStockByCodeOrBarcode(qtyAtStart[1], stockCatalog)) {
          extractedQty = Math.max(1, parseInt(qtyAtStart[1], 10) || 1);
          extractedDesc = qtyAtStart[2].trim();
        } else {
          extractedDesc = line;
        }
      }
    }

    const cleanCode = extractedCode.replace(/^#/, '').trim();
    const qty = extractedQty && extractedQty > 0 ? extractedQty : 1;

    // 1. Check stock by CODE or BARCODE first
    let stockMatch = cleanCode ? findStockByCodeOrBarcode(cleanCode, stockCatalog) : undefined;

    // 2. If no code extracted, try matching exact/clear product name
    if (!stockMatch && !cleanCode && extractedDesc.length >= 4) {
      const cleanDesc = extractedDesc.trim().toLowerCase();
      stockMatch = stockCatalog.find((st) => st.name.trim().toLowerCase() === cleanDesc);
    }

    if (!cleanCode && !extractedDesc) continue;

    if (stockMatch) {
      const unitPrice =
        priceType === 'wholesale' ? stockMatch.wholesalePrice : stockMatch.retailPrice;
      rows.push({
        id: `item-wpp-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        code: stockMatch.code || cleanCode,
        description: stockMatch.name,
        quantity: qty,
        unitPrice,
        total: qty * unitPrice,
        stockItemId: stockMatch.id,
        matched: true,
        rawLine,
      });
    } else {
      const unitPrice = extractedPrice ?? 0;
      rows.push({
        id: `item-wpp-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        code: cleanCode || '',
        description: extractedDesc || (cleanCode ? `Código ${cleanCode} (não localizado)` : rawLine),
        quantity: qty,
        unitPrice,
        total: qty * unitPrice,
        stockItemId: undefined,
        matched: false,
        rawLine,
      });
    }
  }

  if (!mergeDuplicates) return rows;

  const merged: ParsedWhatsAppRow[] = [];
  for (const row of rows) {
    const key = row.stockItemId
      ? `stock:${row.stockItemId}`
      : row.code
      ? `code:${normalizeToken(row.code)}`
      : `desc:${row.description.trim().toLowerCase()}`;

    const existing = merged.find((m) => {
      const mKey = m.stockItemId
        ? `stock:${m.stockItemId}`
        : m.code
        ? `code:${normalizeToken(m.code)}`
        : `desc:${m.description.trim().toLowerCase()}`;
      return mKey === key;
    });

    if (existing) {
      existing.quantity += row.quantity;
      existing.total = existing.quantity * existing.unitPrice;
    } else {
      merged.push({ ...row });
    }
  }

  return merged;
};

export const OrderWhatsAppImportModal: React.FC<OrderWhatsAppImportModalProps> = ({
  isOpen,
  onClose,
  stockCatalog,
  priceType,
  existingItemsCount,
  onConfirmImport,
}) => {
  const [rawText, setRawText] = useState('');
  const [mergeDuplicates, setMergeDuplicates] = useState(true);
  const [importMode, setImportMode] = useState<'append' | 'replace'>('append');
  const [clipboardError, setClipboardError] = useState<string | null>(null);
  const [copiedExample, setCopiedExample] = useState(false);

  const exampleText = useMemo(() => {
    if (stockCatalog.length >= 2) {
      const a = stockCatalog[0];
      const b = stockCatalog[1];
      const priceA = (priceType === 'wholesale' ? a.wholesalePrice : a.retailPrice)
        .toFixed(2)
        .replace('.', ',');
      const priceB = (priceType === 'wholesale' ? b.wholesalePrice : b.retailPrice)
        .toFixed(2)
        .replace('.', ',');
      return `${a.code || '47'}\t${a.name}\t2\t${priceA}\n${b.code || '46'}\t${b.name}\t1\t${priceB}`;
    }
    return `47\tGarrafa Térmica Inox 750ml\t2\t129,90\n46\tCaderno Executivo em Linho\t1\t89,00`;
  }, [stockCatalog, priceType]);

  const parsedRows = useMemo(
    () => parseWhatsAppLines(rawText, stockCatalog, priceType, mergeDuplicates),
    [rawText, stockCatalog, priceType, mergeDuplicates]
  );

  const matchedRows = useMemo(
    () => parsedRows.filter((r) => r.matched),
    [parsedRows]
  );
  const unmatchedRows = useMemo(
    () => parsedRows.filter((r) => !r.matched),
    [parsedRows]
  );
  const matchedCount = matchedRows.length;
  const unmatchedCount = unmatchedRows.length;

  const itemsToImport = matchedRows;
  const hasBlockedItems = unmatchedCount > 0;

  const previewTotal = useMemo(
    () => parsedRows.reduce((acc, it) => acc + (it.total || 0), 0),
    [parsedRows]
  );

  if (!isOpen) return null;

  const handleClose = () => {
    setRawText('');
    setClipboardError(null);
    onClose();
  };

  const handlePasteFromClipboard = async () => {
    setClipboardError(null);
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setRawText((prev) => (prev.trim() ? `${prev.trim()}\n${text}` : text));
      } else {
        setClipboardError('A área de transferência está vazia.');
      }
    } catch {
      setClipboardError('Não foi possível acessar automaticamente. Clique no campo abaixo e use Ctrl+V.');
    }
  };

  const handleUseExample = () => {
    setRawText(exampleText);
    setCopiedExample(true);
    setTimeout(() => setCopiedExample(false), 1800);
  };

  const handleRemoveUnmatched = () => {
    if (unmatchedRows.length === 0) return;
    const unmatchedRawLines = new Set(unmatchedRows.map((r) => r.rawLine.trim()));
    const keptLines = rawText
      .split(/\r?\n/)
      .filter((line) => {
        const cleaned = line.replace(/[*_~`]/g, '').trim();
        return !unmatchedRawLines.has(cleaned);
      });
    setRawText(keptLines.join('\n').trim());
  };

  const handleConfirm = () => {
    if (itemsToImport.length === 0 || hasBlockedItems) return;
    const cleanItems: LineItem[] = itemsToImport.map(
      ({ matched: _matched, rawLine: _rawLine, ...lineItem }) => lineItem
    );
    onConfirmImport(cleanItems, importMode, {
      matchedCount: cleanItems.length,
      unmatchedCount: 0,
    });
    setRawText('');
    setClipboardError(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 animate-in fade-in">
      <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-[#22324a] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
              <MessageSquare className="w-5 h-5 text-emerald-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold leading-tight truncate">
                Colar Pedido do WhatsApp
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                Cole a lista enviada pelo cliente — o sistema verifica cada código no estoque automaticamente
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
          {/* Bloco 1: Formatos Aceitos + Exemplo */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                  1. Formatos de Texto Aceitos
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Um item por linha. Os preços são buscados automaticamente no estoque pela tabela{' '}
                  <strong className="text-slate-800">
                    {priceType === 'wholesale' ? 'Atacado' : 'Varejo'}
                  </strong>
                  .
                </p>
              </div>
              <button
                type="button"
                onClick={handleUseExample}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-2xs"
              >
                {copiedExample ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedExample ? 'Exemplo Inserido!' : 'Testar com Exemplo'}</span>
              </button>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                    <th className="px-3 py-2 font-bold font-mono whitespace-nowrap">CODIGO</th>
                    <th className="px-3 py-2 font-bold font-mono whitespace-nowrap">DESCRICAO</th>
                    <th className="px-3 py-2 font-bold font-mono text-center whitespace-nowrap">QTD</th>
                    <th className="px-3 py-2 font-bold font-mono text-right whitespace-nowrap">PRECO UNIT.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-600 font-mono text-[11px]">
                  <tr className="bg-white">
                    <td className="px-3 py-1.5 text-slate-800 font-semibold">47</td>
                    <td className="px-3 py-1.5 font-sans text-slate-700">Garrafa Térmica Inox 750ml</td>
                    <td className="px-3 py-1.5 text-center font-bold text-slate-900">2</td>
                    <td className="px-3 py-1.5 text-right text-slate-700">129,90</td>
                  </tr>
                  <tr className="bg-slate-50/60">
                    <td className="px-3 py-1.5 text-slate-800 font-semibold">46</td>
                    <td className="px-3 py-1.5 font-sans text-slate-700">Caderno Executivo em Linho</td>
                    <td className="px-3 py-1.5 text-center font-bold text-slate-900">1</td>
                    <td className="px-3 py-1.5 text-right text-slate-700">89,00</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-slate-500">
              <span>• Separe as colunas por <strong className="text-slate-700">Tab</strong> ou espaços (como copiado do Excel/WhatsApp).</span>
              <span>• O código é verificado automaticamente no estoque.</span>
            </div>
          </div>

          {/* Bloco 2: Área para Colar Texto */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                2. Cole o Texto do WhatsApp
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePasteFromClipboard}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-200 hover:border-emerald-300 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ClipboardPaste className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Colar</span>
                </button>
                {rawText && (
                  <button
                    type="button"
                    onClick={() => {
                      setRawText('');
                      setClipboardError(null);
                    }}
                    className="px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Limpar</span>
                  </button>
                )}
              </div>
            </div>

            <textarea
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                if (clipboardError) setClipboardError(null);
              }}
              rows={5}
              placeholder={'47\tGarrafa Térmica Inox 750ml\t2\t129,90\n46\tCaderno Executivo em Linho\t1\t89,00'}
              className="w-full px-3.5 py-2.5 border border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 rounded-xl text-xs sm:text-sm font-mono text-slate-900 outline-none resize-y bg-slate-50/60 focus:bg-white transition-colors"
            />

            {clipboardError && (
              <div className="flex items-center gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-xs font-semibold text-amber-800">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{clipboardError}</span>
              </div>
            )}

            {/* Options row */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-slate-700">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={mergeDuplicates}
                  onChange={(e) => setMergeDuplicates(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>Somar quantidades de códigos repetidos</span>
              </label>
            </div>

            {/* Preview */}
            {parsedRows.length > 0 && (
              <div className="space-y-3 pt-2">
                {/* Summary Bar */}
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 border rounded-lg ${
                    hasBlockedItems
                      ? 'bg-rose-50 border-rose-200'
                      : 'bg-emerald-50 border-emerald-200'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {hasBlockedItems ? (
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                    <span
                      className={`text-xs font-bold ${
                        hasBlockedItems ? 'text-rose-900' : 'text-emerald-900'
                      }`}
                    >
                      {hasBlockedItems
                        ? `Verificação bloqueada — ${unmatchedCount} ${unmatchedCount === 1 ? 'item não encontrado' : 'itens não encontrados'}`
                        : `Todos os ${matchedCount} itens foram encontrados no estoque`}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
                    <span className="text-slate-700">{parsedRows.length} lidos</span>
                    <span className="text-emerald-700">{matchedCount} encontrados</span>
                    {unmatchedCount > 0 && (
                      <span className="text-rose-700">{unmatchedCount} não encontrados</span>
                    )}
                    <span className="font-mono font-bold text-slate-900">
                      Total: {formatBRL(previewTotal)}
                    </span>
                  </div>
                </div>

                {/* Blocking Warning Alert for Not-Found Items */}
                {hasBlockedItems && (
                  <div className="bg-rose-50 border border-rose-300 rounded-xl p-3 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-start gap-2 text-xs text-rose-900">
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-bold">
                            Importação bloqueada: item(ns) não encontrado(s) no estoque.
                          </div>
                          <div className="text-rose-700 mt-0.5">
                            Os seguintes códigos não estão cadastrados e não podem entrar no pedido:{' '}
                            <strong className="font-mono">
                              {unmatchedRows
                                .map((r) => r.code || r.description)
                                .join(', ')}
                            </strong>
                            . Corrija os códigos no texto acima ou remova-os para continuar.
                          </div>
                        </div>
                      </div>
                      {matchedCount > 0 && (
                        <button
                          type="button"
                          onClick={handleRemoveUnmatched}
                          className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 self-start sm:self-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remover não encontrados</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Append vs Replace when order already has items */}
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
                        <div className="text-xs font-bold">
                          Somar aos itens atuais ({existingItemsCount})
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Adiciona os itens colados ao pedido atual
                        </div>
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
                        <div className="text-[11px] text-slate-500">
                          Apaga os {existingItemsCount} atuais e cria o pedido só com estes itens
                        </div>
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
                          <th className="px-2.5 py-2 font-bold text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {parsedRows.map((it, idx) => {
                          return (
                            <tr
                              key={it.id}
                              className={
                                it.matched
                                  ? 'hover:bg-slate-50'
                                  : 'bg-rose-50/60 hover:bg-rose-50'
                              }
                            >
                              <td className="px-2.5 py-2 text-slate-400 font-mono text-[11px]">
                                {idx + 1}
                              </td>
                              <td className="px-2.5 py-2 font-mono text-[11px] text-slate-800 font-semibold whitespace-nowrap">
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
                                {it.matched ? (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                    <Package className="w-3 h-3" />
                                    Estoque
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">
                                    <AlertCircle className="w-3 h-3" />
                                    Não encontrado
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {rawText.trim().length > 0 && parsedRows.length === 0 && (
              <div className="flex items-start gap-2 px-3 py-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs font-semibold text-amber-800">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Nenhum item identificado no texto colado. Informe ao menos o código do produto (ex:{' '}
                  <strong className="font-mono">47 - 10</strong>).
                </span>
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
            disabled={itemsToImport.length === 0 || hasBlockedItems}
            onClick={handleConfirm}
            className={`px-4 py-2 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors ${
              hasBlockedItems
                ? 'bg-rose-600 opacity-60 cursor-not-allowed'
                : 'bg-[#22324a] hover:bg-[#192639] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer'
            }`}
          >
            <span>
              {hasBlockedItems
                ? `Bloqueado (${unmatchedCount} não encontrado${unmatchedCount === 1 ? '' : 's'})`
                : itemsToImport.length > 0
                ? `Criar/Adicionar ${itemsToImport.length} ${itemsToImport.length === 1 ? 'item' : 'itens'} no Pedido`
                : 'Importar no Pedido'}
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-[#f5b718]" />
          </button>
        </div>
      </div>
    </div>
  );
};
