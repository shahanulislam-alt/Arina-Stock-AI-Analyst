import { adminFetch } from '../utils/adminApi.js';
import React, { useState, useEffect } from 'react';
import {
  X,
  Clock,
  Calendar,
  Settings2,
  CheckCircle2,
  AlertCircle,
  Play,
  Pause,
  RefreshCw,
  Sliders,
  ShieldAlert,
} from 'lucide-react';
import { MarketStatusIndicator, TradingScheduleConfig } from '../types/dse.js';

interface TradingScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  marketStatus: MarketStatusIndicator;
  lastUpdatedBst: string;
  nextUpdateSec: number;
  onForceRefresh: () => void;
}

export const TradingScheduleModal: React.FC<TradingScheduleModalProps> = ({
  isOpen,
  onClose,
  marketStatus,
  lastUpdatedBst,
  nextUpdateSec,
  onForceRefresh,
}) => {
  const [config, setConfig] = useState<TradingScheduleConfig>({
    daysOfWeek: [0, 1, 2, 3, 4],
    openHour: 10,
    openMinute: 0,
    closeHour: 14,
    closeMinute: 30,
    pollIntervalSec: 60,
    allowSimulationWhenClosed: false,
    autoUpdateEnabled: true,
    timeZone: 'Asia/Dhaka',
  });
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      fetch('/api/dse/schedule-config')
        .then((r) => r.json())
        .then((data) => {
          if (data.config) {
            setConfig(data.config);
          }
        })
        .catch((e) => console.warn('Failed to load schedule config:', e));
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = async () => {
    setIsSaving(true);
    setSaveMessage(null);
    try {
      const res = await adminFetch('/api/dse/schedule-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      const data = await res.json();
      if (data.success) {
        setSaveMessage('Trading calendar & scheduler saved successfully!');
        setTimeout(() => setSaveMessage(null), 3000);
      }
    } catch {
      setSaveMessage('Error saving configuration.');
    } finally {
      setIsSaving(false);
    }
  };

  const toggleDay = (day: number) => {
    const exists = config.daysOfWeek.includes(day);
    const updated = exists
      ? config.daysOfWeek.filter((d) => d !== day)
      : [...config.daysOfWeek, day].sort();
    setConfig({ ...config, daysOfWeek: updated });
  };

  const dayNames = [
    { id: 0, label: 'Sun', official: true },
    { id: 1, label: 'Mon', official: true },
    { id: 2, label: 'Tue', official: true },
    { id: 3, label: 'Wed', official: true },
    { id: 4, label: 'Thu', official: true },
    { id: 5, label: 'Fri', official: false },
    { id: 6, label: 'Sat', official: false },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="relative w-full max-w-xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-4 px-6 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-white text-base">DSE Trading Schedule & Auto-Polling</h3>
              <p className="text-xs text-slate-400">Configure market sessions, polling intervals, and SSE sync</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto text-xs text-slate-300">
          {/* Current Live Status Box */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] text-slate-400 font-medium">Session Status</div>
              <div className="flex items-center gap-2 mt-1">
                <span
                  className={`px-2 py-0.5 rounded font-bold text-xs uppercase ${
                    marketStatus === 'LIVE'
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      : marketStatus === 'DELAYED'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      : 'bg-slate-800 text-slate-300 border border-slate-700'
                  }`}
                >
                  {marketStatus}
                </span>
                <span className="text-[11px] text-slate-400 font-mono">
                  Last Updated: {lastUpdatedBst}
                </span>
              </div>
            </div>

            <div className="text-right">
              <div className="text-[11px] text-slate-400 font-medium">Next Auto-Update</div>
              <div className="font-mono text-cyan-400 font-bold text-sm mt-0.5">
                {config.autoUpdateEnabled ? `${nextUpdateSec}s` : 'Paused'}
              </div>
            </div>
          </div>

          {/* Polling Interval Setting */}
          <div>
            <label className="block text-xs font-semibold text-white mb-1.5 flex items-center justify-between">
              <span>Automatic Polling Frequency</span>
              <span className="font-mono text-cyan-400">{config.pollIntervalSec} seconds</span>
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[30, 60, 120, 300].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setConfig({ ...config, pollIntervalSec: sec })}
                  className={`py-2 px-3 rounded-lg border font-mono text-xs transition ${
                    config.pollIntervalSec === sec
                      ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500 font-bold'
                      : 'bg-slate-800/60 border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {sec === 60 ? '60s (Default)' : `${sec}s`}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Official DSE guidelines recommend 60s during continuous trading to preserve server bandwidth.
            </p>
          </div>

          {/* Active Days */}
          <div>
            <label className="block text-xs font-semibold text-white mb-1.5">
              Active Trading Days (Dhaka Stock Exchange Calendar)
            </label>
            <div className="flex flex-wrap gap-2">
              {dayNames.map((d) => {
                const isSelected = config.daysOfWeek.includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => toggleDay(d.id)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition ${
                      isSelected
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 font-bold'
                        : 'bg-slate-800/40 text-slate-400 border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    {d.label} {d.official ? '(Official)' : '(Weekend)'}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              DSE standard trading week is Sunday through Thursday. Friday and Saturday are official weekends.
            </p>
          </div>

          {/* Trading Hours */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-white mb-1">
                Continuous Session Start (BST)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  max="23"
                  value={config.openHour}
                  onChange={(e) => setConfig({ ...config, openHour: parseInt(e.target.value) || 0 })}
                  className="w-16 px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white font-mono"
                />
                <span className="text-slate-400">:</span>
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={config.openMinute}
                  onChange={(e) => setConfig({ ...config, openMinute: parseInt(e.target.value) || 0 })}
                  className="w-16 px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white font-mono"
                />
                <span className="text-slate-400">AM</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-white mb-1">
                Continuous Session Close (BST)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  max="23"
                  value={config.closeHour}
                  onChange={(e) => setConfig({ ...config, closeHour: parseInt(e.target.value) || 0 })}
                  className="w-16 px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white font-mono"
                />
                <span className="text-slate-400">:</span>
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={config.closeMinute}
                  onChange={(e) => setConfig({ ...config, closeMinute: parseInt(e.target.value) || 0 })}
                  className="w-16 px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white font-mono"
                />
                <span className="text-slate-400">BST (14:00)</span>
              </div>
            </div>
          </div>

          {/* Off-Hours Simulation Toggle */}
          {/* Auto-Update Enabled Toggle */}
          <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold text-white">Enable Real-Time Server-Sent Events (SSE)</div>
                <div className="text-[11px] text-slate-400">
                  Pushes live prices & market updates directly into the browser without page reload
                </div>
              </div>
              <input
                type="checkbox"
                checked={config.autoUpdateEnabled}
                onChange={(e) => setConfig({ ...config, autoUpdateEnabled: e.target.checked })}
                className="w-4 h-4 rounded text-cyan-500 bg-slate-900 border-slate-700"
              />
            </div>
          </div>

          {saveMessage && (
            <div className="p-2.5 rounded-lg bg-emerald-950/80 border border-emerald-800 text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>{saveMessage}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 px-6 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              onForceRefresh();
              onClose();
            }}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Force Refresh Now</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-300 text-xs font-semibold transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-500 hover:from-cyan-500 hover:to-teal-400 text-slate-950 text-xs font-bold transition shadow-md"
            >
              {isSaving ? 'Saving...' : 'Save Configuration'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
