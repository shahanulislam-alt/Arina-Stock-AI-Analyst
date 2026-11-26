import React, { useState, useMemo } from 'react';
import {
  X,
  Bell,
  BellRing,
  Sliders,
  Check,
  Trash2,
  Volume2,
  VolumeX,
  Sparkles,
  TrendingDown,
  TrendingUp,
  AlertTriangle,
  Flame,
  ArrowRight,
  RefreshCw,
  PlusCircle,
  HelpCircle,
} from 'lucide-react';
import { DseCompanyData } from '../types/dse.js';
import { RsiAlertConfig, RsiAlertType, RsiTriggeredAlert } from '../types/rsiAlert.js';
import {
  loadRsiAlerts,
  saveRsiAlerts,
  addOrUpdateRsiAlert,
  deleteRsiAlert,
  toggleRsiAlert,
  playRsiAlertTone,
  DEFAULT_RSI_ALERTS,
} from '../utils/rsiAlertStorage.js';

interface RsiAlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  companies: DseCompanyData[];
  selectedCode: string;
  onSelectCode: (code: string) => void;
  triggeredAlerts: RsiTriggeredAlert[];
  onAlertSaved?: (msg: string) => void;
}

export const RsiAlertModal: React.FC<RsiAlertModalProps> = ({
  isOpen,
  onClose,
  companies,
  selectedCode,
  onSelectCode,
  triggeredAlerts,
  onAlertSaved,
}) => {
  const [activeTab, setActiveTab] = useState<'CREATE' | 'LIST'>('CREATE');

  // Form State
  const [targetCode, setTargetCode] = useState<string>(selectedCode || 'SQURPHARMA');
  const [alertType, setAlertType] = useState<RsiAlertType>('OVERSOLD');
  const [threshold, setThreshold] = useState<number>(30);
  const [note, setNote] = useState<string>('');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Loaded alerts list
  const [alerts, setAlerts] = useState<RsiAlertConfig[]>(() => loadRsiAlerts());

  // Current company lookup
  const currentCompany = useMemo(() => {
    return companies.find((c) => c.tradingCode === targetCode);
  }, [companies, targetCode]);

  const currentRsi = currentCompany?.technicals?.rsi14 ?? null;

  if (!isOpen) return null;

  const handleSetPreset = (presetType: RsiAlertType, presetValue: number) => {
    setAlertType(presetType);
    setThreshold(presetValue);
  };

  const handleSaveAlert = (e: React.FormEvent) => {
    e.preventDefault();

    const companyName =
      targetCode === 'ALL'
        ? 'All Equities (Universe-Wide)'
        : companies.find((c) => c.tradingCode === targetCode)?.companyName || targetCode;

    const { alert, alerts: updatedAlerts } = addOrUpdateRsiAlert({
      tradingCode: targetCode,
      companyName,
      type: alertType,
      threshold: Number(threshold),
      enabled: true,
      note: note.trim() || undefined,
      soundEnabled,
    });

    setAlerts(updatedAlerts);
    setSuccessToast(`RSI ${alertType} alert (threshold: ${threshold}) saved for ${targetCode}!`);
    if (onAlertSaved) {
      onAlertSaved(`Alert set for ${targetCode}: RSI ${alertType === 'OVERSOLD' ? '≤' : '≥'} ${threshold}`);
    }

    if (soundEnabled) {
      playRsiAlertTone(alertType === 'OVERBOUGHT');
    }

    setTimeout(() => {
      setSuccessToast(null);
      setActiveTab('LIST');
    }, 1000);
  };

  const handleDelete = (id: string) => {
    const updated = deleteRsiAlert(id);
    setAlerts(updated);
  };

  const handleToggle = (id: string) => {
    const updated = toggleRsiAlert(id);
    setAlerts(updated);
  };

  const handleResetDefaults = () => {
    saveRsiAlerts(DEFAULT_RSI_ALERTS);
    setAlerts([...DEFAULT_RSI_ALERTS]);
    setSuccessToast('Reset to default benchmark RSI alerts.');
    setTimeout(() => setSuccessToast(null), 2500);
  };

  const handleTestSound = (isOverbought: boolean) => {
    playRsiAlertTone(isOverbought);
  };

  // Find if current alert is triggered
  const isTargetTriggered = triggeredAlerts.some((t) =>
    (t.alert.tradingCode === targetCode || t.alert.tradingCode === 'ALL') &&
    t.alert.type === alertType
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-5 border-b border-slate-800 bg-slate-950 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-600 to-emerald-500 flex items-center justify-center text-slate-950 shadow-md">
              <BellRing className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <span>RSI Threshold Alert Manager</span>
                {triggeredAlerts.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse">
                    {triggeredAlerts.length} Active Trigger{triggeredAlerts.length > 1 ? 's' : ''}
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-400">
                Automated Wilder's 14-period RSI boundary alerts & notifications
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800/60 hover:bg-slate-800 text-slate-400 hover:text-white transition"
            aria-label="Close RSI Alert Manager"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-800 bg-slate-950/60 px-5 pt-3 gap-2">
          <button
            onClick={() => setActiveTab('CREATE')}
            className={`pb-3 px-3 text-xs font-semibold flex items-center gap-2 border-b-2 transition ${
              activeTab === 'CREATE'
                ? 'border-cyan-400 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            <span>Set New Threshold Alert</span>
          </button>
          <button
            onClick={() => setActiveTab('LIST')}
            className={`pb-3 px-3 text-xs font-semibold flex items-center gap-2 border-b-2 transition ${
              activeTab === 'LIST'
                ? 'border-cyan-400 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>Configured Alerts ({alerts.length})</span>
            {triggeredAlerts.length > 0 && (
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>
            )}
          </button>
        </div>

        {/* Toast */}
        {successToast && (
          <div className="mx-5 mt-4 p-3 rounded-xl bg-emerald-950/80 border border-emerald-800 text-emerald-300 text-xs flex items-center gap-2 animate-fade-in shadow">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-medium">{successToast}</span>
          </div>
        )}

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {activeTab === 'CREATE' ? (
            <form onSubmit={handleSaveAlert} className="space-y-5">
              {/* Target Stock Selection */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                  <span>Target Stock / Universe</span>
                  {currentRsi !== null && targetCode !== 'ALL' && (
                    <span className="text-[11px] font-mono text-cyan-300">
                      Current RSI(14): <strong className="text-white">{currentRsi.toFixed(1)}</strong>
                    </span>
                  )}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2">
                    <select
                      value={targetCode}
                      onChange={(e) => setTargetCode(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-cyan-500 transition font-mono"
                    >
                      <option value="ALL">🌐 All Equities (Universe-Wide Alert)</option>
                      {companies.map((c) => (
                        <option key={c.tradingCode} value={c.tradingCode}>
                          {c.tradingCode} — {c.companyName} (RSI: {c.technicals?.rsi14 ?? 'N/A'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => setTargetCode(selectedCode)}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition flex items-center justify-center gap-1.5"
                  >
                    <span>Use Selected ({selectedCode})</span>
                  </button>
                </div>
              </div>

              {/* Alert Type (Oversold vs Overbought) */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">
                  Alert Direction & Condition
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setAlertType('OVERSOLD');
                      if (threshold > 45) setThreshold(30);
                    }}
                    className={`p-3.5 rounded-xl border text-left transition flex items-start gap-3 ${
                      alertType === 'OVERSOLD'
                        ? 'bg-emerald-950/40 border-emerald-500 text-white shadow-lg ring-1 ring-emerald-500/50'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 mt-0.5">
                      <TrendingDown className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-emerald-300">
                        Oversold Reversal (≤ Threshold)
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                        Trigger alert when stock drops into exhaustion or discount zone for potential bounce.
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAlertType('OVERBOUGHT');
                      if (threshold < 55) setThreshold(70);
                    }}
                    className={`p-3.5 rounded-xl border text-left transition flex items-start gap-3 ${
                      alertType === 'OVERBOUGHT'
                        ? 'bg-rose-950/40 border-rose-500 text-white shadow-lg ring-1 ring-rose-500/50'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="p-2 rounded-lg bg-rose-500/10 text-rose-400 mt-0.5">
                      <TrendingUp className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-rose-300">
                        Overbought Exhaustion (≥ Threshold)
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                        Trigger alert when stock runs hot into overbought or distribution resistance territory.
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Threshold Presets */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-300">
                    Quick Preset Thresholds
                  </label>
                  <span className="text-[11px] text-slate-400">Click to auto-populate</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {alertType === 'OVERSOLD' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleSetPreset('OVERSOLD', 20)}
                        className={`py-2 px-2.5 rounded-lg text-xs font-mono font-semibold transition border ${
                          threshold === 20
                            ? 'bg-emerald-600 text-slate-950 border-emerald-400 font-bold shadow'
                            : 'bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-800'
                        }`}
                      >
                        ≤ 20 (Deep Value)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetPreset('OVERSOLD', 25)}
                        className={`py-2 px-2.5 rounded-lg text-xs font-mono font-semibold transition border ${
                          threshold === 25
                            ? 'bg-emerald-600 text-slate-950 border-emerald-400 font-bold shadow'
                            : 'bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-800'
                        }`}
                      >
                        ≤ 25 (Extreme Oversold)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetPreset('OVERSOLD', 30)}
                        className={`py-2 px-2.5 rounded-lg text-xs font-mono font-semibold transition border ${
                          threshold === 30
                            ? 'bg-emerald-600 text-slate-950 border-emerald-400 font-bold shadow'
                            : 'bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-800'
                        }`}
                      >
                        ≤ 30 (Wilder Benchmark)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetPreset('OVERSOLD', 35)}
                        className={`py-2 px-2.5 rounded-lg text-xs font-mono font-semibold transition border ${
                          threshold === 35
                            ? 'bg-emerald-600 text-slate-950 border-emerald-400 font-bold shadow'
                            : 'bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-800'
                        }`}
                      >
                        ≤ 35 (Early Accumulation)
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => handleSetPreset('OVERBOUGHT', 65)}
                        className={`py-2 px-2.5 rounded-lg text-xs font-mono font-semibold transition border ${
                          threshold === 65
                            ? 'bg-rose-600 text-white border-rose-400 font-bold shadow'
                            : 'bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-800'
                        }`}
                      >
                        ≥ 65 (Early Caution)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetPreset('OVERBOUGHT', 70)}
                        className={`py-2 px-2.5 rounded-lg text-xs font-mono font-semibold transition border ${
                          threshold === 70
                            ? 'bg-rose-600 text-white border-rose-400 font-bold shadow'
                            : 'bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-800'
                        }`}
                      >
                        ≥ 70 (Wilder Benchmark)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetPreset('OVERBOUGHT', 75)}
                        className={`py-2 px-2.5 rounded-lg text-xs font-mono font-semibold transition border ${
                          threshold === 75
                            ? 'bg-rose-600 text-white border-rose-400 font-bold shadow'
                            : 'bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-800'
                        }`}
                      >
                        ≥ 75 (Extreme Hot)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetPreset('OVERBOUGHT', 80)}
                        className={`py-2 px-2.5 rounded-lg text-xs font-mono font-semibold transition border ${
                          threshold === 80
                            ? 'bg-rose-600 text-white border-rose-400 font-bold shadow'
                            : 'bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-800'
                        }`}
                      >
                        ≥ 80 (Hyper Exhaustion)
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Slider & Fine Precision Input */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-300">
                    Defined RSI Trigger Level:
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400 font-mono">
                      {alertType === 'OVERSOLD' ? 'RSI ≤' : 'RSI ≥'}
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={threshold}
                      onChange={(e) => setThreshold(Number(e.target.value))}
                      className="w-16 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-sm font-bold text-cyan-300 font-mono text-center focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                </div>

                {/* Range Slider */}
                <input
                  type="range"
                  min={alertType === 'OVERSOLD' ? 10 : 50}
                  max={alertType === 'OVERSOLD' ? 50 : 90}
                  step={1}
                  value={threshold}
                  onChange={(e) => setThreshold(Number(e.target.value))}
                  className="w-full accent-cyan-500 cursor-pointer"
                />

                {/* Visual RSI Spectrum Bar */}
                <div className="relative pt-2">
                  <div className="h-3 w-full rounded-full bg-gradient-to-r from-emerald-500 via-slate-700 to-rose-500 relative overflow-hidden">
                    {/* Oversold zone label */}
                    <div className="absolute left-0 top-0 bottom-0 w-[30%] bg-emerald-500/20 border-r border-emerald-400/50"></div>
                    {/* Overbought zone label */}
                    <div className="absolute right-0 top-0 bottom-0 w-[30%] bg-rose-500/20 border-l border-rose-400/50"></div>
                  </div>

                  {/* Marker for Current Stock RSI */}
                  {currentRsi !== null && (
                    <div
                      className="absolute top-0 transform -translate-x-1/2 flex flex-col items-center"
                      style={{ left: `${Math.min(Math.max(currentRsi, 0), 100)}%` }}
                    >
                      <div className="w-2.5 h-2.5 rounded-full bg-cyan-400 border border-slate-950 shadow-md"></div>
                      <span className="text-[9px] font-mono font-bold text-cyan-300 bg-slate-900 px-1 rounded shadow mt-0.5">
                        Now {currentRsi.toFixed(1)}
                      </span>
                    </div>
                  )}

                  {/* Spectrum labels */}
                  <div className="flex justify-between text-[10px] font-mono text-slate-500 pt-3">
                    <span className="text-emerald-400">0 (Oversold)</span>
                    <span>30</span>
                    <span>50 (Mid)</span>
                    <span>70</span>
                    <span className="text-rose-400">100 (Overbought)</span>
                  </div>
                </div>
              </div>

              {/* Note & Sound Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-semibold text-slate-300">
                    Action Plan / Trade Note (Optional)
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="e.g. Accumulate first swing tranche on pullback..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                    <span>Audio Chime</span>
                    <button
                      type="button"
                      onClick={() => handleTestSound(alertType === 'OVERBOUGHT')}
                      className="text-[10px] text-cyan-400 hover:underline"
                    >
                      Test Tone
                    </button>
                  </label>
                  <button
                    type="button"
                    onClick={() => setSoundEnabled(!soundEnabled)}
                    className={`w-full py-2 px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-2 transition ${
                      soundEnabled
                        ? 'bg-slate-800 border-cyan-500/40 text-cyan-300'
                        : 'bg-slate-950 border-slate-800 text-slate-500'
                    }`}
                  >
                    {soundEnabled ? (
                      <>
                        <Volume2 className="w-4 h-4 text-cyan-400" />
                        <span>Enabled</span>
                      </>
                    ) : (
                      <>
                        <VolumeX className="w-4 h-4" />
                        <span>Muted</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-600 via-teal-500 to-emerald-500 hover:from-cyan-500 hover:to-emerald-400 text-slate-950 font-bold text-xs shadow-lg transition flex items-center justify-center gap-2"
                >
                  <BellRing className="w-4 h-4 stroke-[2.5]" />
                  <span>
                    Arm RSI Alert ({targetCode} {alertType === 'OVERSOLD' ? '≤' : '≥'} {threshold})
                  </span>
                </button>
              </div>
            </form>
          ) : (
            /* TAB 2: ACTIVE & CONFIGURED ALERTS */
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-400 pb-1">
                <span>Manage and monitor your active RSI alert triggers</span>
                <button
                  onClick={handleResetDefaults}
                  className="flex items-center gap-1 text-[11px] text-cyan-400 hover:text-cyan-300 transition"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Restore Benchmark Defaults</span>
                </button>
              </div>

              {alerts.length === 0 ? (
                <div className="p-8 text-center bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                  <Bell className="w-8 h-8 text-slate-600 mx-auto" />
                  <p className="text-xs text-slate-400">No active RSI threshold alerts configured yet.</p>
                  <button
                    onClick={() => setActiveTab('CREATE')}
                    className="px-3.5 py-1.5 rounded-lg bg-cyan-600 text-slate-950 font-bold text-xs"
                  >
                    Create Your First Alert
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {alerts.map((alert) => {
                    const comp = companies.find((c) => c.tradingCode === alert.tradingCode);
                    const compRsi = comp?.technicals?.rsi14 ?? null;
                    const isTriggered =
                      alert.enabled &&
                      compRsi !== null &&
                      (alert.type === 'OVERSOLD'
                        ? compRsi <= alert.threshold
                        : compRsi >= alert.threshold);

                    return (
                      <div
                        key={alert.id}
                        className={`p-3.5 rounded-xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isTriggered
                            ? alert.type === 'OVERSOLD'
                              ? 'bg-emerald-950/40 border-emerald-500 shadow-md ring-1 ring-emerald-500/30'
                              : 'bg-rose-950/40 border-rose-500 shadow-md ring-1 ring-rose-500/30'
                            : alert.enabled
                            ? 'bg-slate-950 border-slate-800'
                            : 'bg-slate-950/40 border-slate-800/40 opacity-60'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white text-xs font-mono">
                              {alert.tradingCode}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono ${
                                alert.type === 'OVERSOLD'
                                  ? 'bg-emerald-900/60 text-emerald-300 border border-emerald-700'
                                  : 'bg-rose-900/60 text-rose-300 border border-rose-700'
                              }`}
                            >
                              {alert.type} ({alert.type === 'OVERSOLD' ? '≤' : '≥'} {alert.threshold})
                            </span>

                            {isTriggered ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse flex items-center gap-1">
                                <Flame className="w-3 h-3 text-amber-400" />
                                TRIGGERED NOW (RSI: {compRsi?.toFixed(1)})
                              </span>
                            ) : compRsi !== null ? (
                              <span className="text-[11px] text-slate-400 font-mono">
                                Live RSI: <strong className="text-slate-200">{compRsi.toFixed(1)}</strong>
                              </span>
                            ) : null}
                          </div>

                          <div className="text-[11px] text-slate-400 flex items-center gap-2">
                            <span>{alert.companyName || alert.tradingCode}</span>
                            {alert.note && (
                              <span className="text-cyan-300/80 italic">• "{alert.note}"</span>
                            )}
                          </div>
                        </div>

                        {/* Action buttons */}
                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                          {alert.tradingCode !== 'ALL' && (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectCode(alert.tradingCode);
                                onClose();
                              }}
                              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[11px] font-semibold transition flex items-center gap-1 border border-slate-700"
                              title="Inspect in Technical View"
                            >
                              <span>Inspect</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleToggle(alert.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition border ${
                              alert.enabled
                                ? 'bg-cyan-950 text-cyan-300 border-cyan-800 hover:bg-cyan-900'
                                : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
                            }`}
                          >
                            {alert.enabled ? 'Active' : 'Muted'}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDelete(alert.id)}
                            className="p-1.5 rounded-lg bg-slate-800/60 hover:bg-rose-950 hover:text-rose-400 text-slate-400 transition"
                            title="Delete Alert"
                            aria-label={`Delete alert for ${alert.tradingCode}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-1.5 text-[11px]">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            <span>Alerts update continuously as market quotes update</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
