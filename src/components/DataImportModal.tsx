import { adminFetch } from '../utils/adminApi.js';
import React, { useState } from 'react';
import {
  Upload,
  X,
  Download,
  AlertCircle,
  CheckCircle2,
  FileText,
} from 'lucide-react';
import { getSampleCsvTemplate } from '../utils/dseParser.js';

interface DataImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: (message: string) => void;
}

export const DataImportModal: React.FC<DataImportModalProps> = ({
  isOpen,
  onClose,
  onImportSuccess,
}) => {
  const [csvContent, setCsvContent] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  if (!isOpen) return null;

  const handleDownloadTemplate = () => {
    const template = getSampleCsvTemplate();
    const blob = new Blob([template], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dse_import_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setCsvContent(text);
      setErrorMessage(null);
      setValidationErrors([]);
    };
    reader.readAsText(file);
  };

  const handleSubmit = async () => {
    if (!csvContent.trim()) {
      setErrorMessage('Please paste CSV contents or upload a file.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setValidationErrors([]);

    try {
      const res = await adminFetch('/api/dse/upload-csv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csvContent }),
      });

      const data = await res.json();
      if (!data.success) {
        setErrorMessage(data.message || 'Failed to import CSV.');
        if (data.errors) setValidationErrors(data.errors);
      } else {
        onImportSuccess(data.message);
        onClose();
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Network error uploading dataset.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Upload className="w-5 h-5 text-cyan-400" />
            <h3 className="text-base font-bold text-white">Import Official DSE Market Dataset</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-400">
          Upload official Dhaka Stock Exchange daily quote CSV files or paste formatted historical OHLCV. The platform will automatically calculate technical indicators, 100-point scores, swing targets, and first-hour intraday signals.
        </p>

        {/* Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950 p-3 rounded-xl border border-slate-800">
          <label className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 text-xs font-semibold cursor-pointer transition">
            <Upload className="w-3.5 h-3.5" />
            <span>Choose File (.csv)</span>
            <input
              type="file"
              accept=".csv,.txt"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>

          <button
            onClick={handleDownloadTemplate}
            className="flex items-center gap-1.5 text-xs text-slate-300 hover:text-white"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            <span>Download DSE CSV Template</span>
          </button>
        </div>

        {/* Textarea */}
        <div>
          <label className="text-xs font-medium text-slate-300 block mb-1">
            Raw CSV Text (Header + Records)
          </label>
          <textarea
            rows={8}
            placeholder="TRADING_CODE,DATE,OPEN,HIGH,LOW,CLOSE,VOLUME,TURNOVER_MN&#10;SQURPHARMA,2026-10-26,228.0,231.5,227.0,230.2,1150000,264.7&#10;GP,2026-10-26,285.0,289.5,284.0,288.0,1650000,475.2"
            value={csvContent}
            onChange={(e) => setCsvContent(e.target.value)}
            className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs font-mono text-cyan-200 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
          ></textarea>
        </div>

        {/* Errors Display */}
        {errorMessage && (
          <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-800 text-rose-300 text-xs space-y-1">
            <div className="flex items-center gap-1.5 font-bold">
              <AlertCircle className="w-4 h-4 text-rose-400" />
              <span>{errorMessage}</span>
            </div>
            {validationErrors.length > 0 && (
              <ul className="list-disc list-inside text-[11px] text-rose-200/90 pl-1">
                {validationErrors.slice(0, 5).map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={isLoading}
            className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow transition disabled:opacity-50"
          >
            {isLoading ? 'Processing & Calculating...' : 'Validate & Import Universe'}
          </button>
        </div>
      </div>
    </div>
  );
};
