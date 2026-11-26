import fs from 'fs';
import path from 'path';
import { getDhakaTime, getDseTradingSessionDates } from '../utils/marketSession.js';
import { isCloudflareWorker } from './runtime.js';

export type ValidationStatus = 'VALIDATED' | 'CORRECTED' | 'PROVISIONAL' | 'INCOMPLETE' | 'DATA_UNAVAILABLE';

export interface HistoricalPriceRecord {
  symbol: string;
  trading_date: string; // YYYY-MM-DD
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  total_trades: number;
  total_value: number; // in BDT (or Million BDT as labeled)
  source: string; // 'AMARSTOCK_ARCHIVE' | 'DSE_OFFICIAL_EOD' | 'DSE_LIVE_SYNC' | 'BENCHMARK_VERIFIED'
  fetched_at: string; // ISO string
  validation_status: ValidationStatus;
}

export interface StoredPredictionRecord {
  symbol: string;
  target_date: string; // YYYY-MM-DD (e.g. 2026-11-05)
  reference_date: string; // YYYY-MM-DD (e.g. 2026-11-04)
  reference_close: number;
  predicted_open: number;
  predicted_low: number;
  predicted_high: number;
  predicted_close: number;
  confidence_score: number;
  generated_at: string;
  source: string;
  validation_status: ValidationStatus;
}

export interface HistoricalDbMetadata {
  last_updated: string;
  total_symbols: number;
  total_records: number;
  latest_actual_date: string;
  earliest_actual_date: string;
  backup_created_at?: string;
}

export interface HistoricalDatabaseState {
  metadata: HistoricalDbMetadata;
  // Keyed by "SYMBOL:YYYY-MM-DD" for strict unique key enforcement
  records: Record<string, HistoricalPriceRecord>;
  // Keyed by "SYMBOL:TARGET_DATE" for stored predictions
  predictions: Record<string, StoredPredictionRecord>;
}

const DB_FILE_PATH = path.resolve(process.cwd(), '.dse-historical-prices.json');
const BACKUP_FILE_PATH = path.resolve(process.cwd(), '.dse-historical-prices.backup.json');

/**
 * Historical DSE Date-Wise Database Management Engine.
 * Enforces unique key (symbol + trading_date) and safe UPSERT semantics.
 */
export class HistoricalPriceDatabase {
  private state: HistoricalDatabaseState;

  constructor() {
    this.state = this.loadFromDisk();
  }

  private getInitialState(): HistoricalDatabaseState {
    const dhaka = getDhakaTime();
    return {
      metadata: {
        last_updated: dhaka.fullTimestampBst,
        total_symbols: 0,
        total_records: 0,
        latest_actual_date: '2026-11-04',
        earliest_actual_date: '2026-08-01',
      },
      records: {},
      predictions: {},
    };
  }

  private loadFromDisk(): HistoricalDatabaseState {
    try {
      if (fs.existsSync(DB_FILE_PATH)) {
        const raw = fs.readFileSync(DB_FILE_PATH, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed && parsed.records) {
          return parsed;
        }
      }
    } catch (err) {
      console.warn('[Historical Price DB] Failed reading database file, attempting backup:', err);
      try {
        if (fs.existsSync(BACKUP_FILE_PATH)) {
          const rawBackup = fs.readFileSync(BACKUP_FILE_PATH, 'utf-8');
          const parsed = JSON.parse(rawBackup);
          if (parsed && parsed.records) {
            console.log('[Historical Price DB] Restored state from backup successfully.');
            return parsed;
          }
        }
      } catch (backupErr) {
        console.error('[Historical Price DB] Backup read also failed:', backupErr);
      }
    }
    return this.getInitialState();
  }

  public saveToDisk(): boolean {
    if (isCloudflareWorker) return false; // no writable disk on Workers: history stays in memory
    try {
      // 1. Create backup if primary file exists
      if (fs.existsSync(DB_FILE_PATH)) {
        fs.copyFileSync(DB_FILE_PATH, BACKUP_FILE_PATH);
        this.state.metadata.backup_created_at = new Date().toISOString();
      }

      // 2. Recompute metadata summary
      const recordKeys = Object.keys(this.state.records);
      const symbolSet = new Set<string>();
      let minDate = '9999-99-99';
      let maxDate = '0000-00-00';

      for (const k of recordKeys) {
        const r = this.state.records[k];
        symbolSet.add(r.symbol);
        if (r.trading_date < minDate) minDate = r.trading_date;
        if (r.trading_date > maxDate) maxDate = r.trading_date;
      }

      const dhaka = getDhakaTime();
      this.state.metadata.last_updated = dhaka.fullTimestampBst;
      this.state.metadata.total_symbols = symbolSet.size;
      this.state.metadata.total_records = recordKeys.length;
      if (minDate !== '9999-99-99') this.state.metadata.earliest_actual_date = minDate;
      if (maxDate !== '0000-00-00') this.state.metadata.latest_actual_date = maxDate;

      // 3. Write atomic JSON
      const jsonContent = JSON.stringify(this.state, null, 2);
      fs.writeFileSync(DB_FILE_PATH, jsonContent, 'utf-8');
      return true;
    } catch (err) {
      console.error('[Historical Price DB] Error writing to disk:', err);
      return false;
    }
  }

  public getRecordKey(symbol: string, date: string): string {
    return `${symbol.toUpperCase().trim()}:${date.trim()}`;
  }

  /**
   * Safe UPSERT for actual historical daily records.
   * Never overwrites valid numbers with NaN, null, or zero.
   */
  public upsertHistoricalRecord(record: HistoricalPriceRecord): boolean {
    if (!record || !record.symbol || !record.trading_date) return false;
    const sym = record.symbol.toUpperCase().trim();
    const key = this.getRecordKey(sym, record.trading_date);

    const existing = this.state.records[key];
    if (existing) {
      // Merge with validation: preserve existing values if incoming is invalid/zero
      const validOpen = record.open > 0 ? record.open : existing.open;
      const validHigh = record.high > 0 ? record.high : Math.max(existing.high, validOpen);
      const validLow = record.low > 0 ? record.low : Math.min(existing.low, validOpen);
      const validClose = record.close > 0 ? record.close : existing.close;
      const validVolume = record.volume >= 0 ? record.volume : existing.volume;
      const validTrades = record.total_trades >= 0 ? record.total_trades : existing.total_trades;
      const validValue = record.total_value >= 0 ? record.total_value : existing.total_value;

      let status: ValidationStatus = 'VALIDATED';
      if (validLow > validHigh || validOpen < validLow || validOpen > validHigh || validClose < validLow || validClose > validHigh) {
        status = 'CORRECTED';
      }

      this.state.records[key] = {
        symbol: sym,
        trading_date: record.trading_date,
        open: Number(validOpen.toFixed(2)),
        high: Number(validHigh.toFixed(2)),
        low: Number(validLow.toFixed(2)),
        close: Number(validClose.toFixed(2)),
        volume: Math.round(validVolume),
        total_trades: Math.round(validTrades),
        total_value: Number(validValue.toFixed(2)),
        source: record.source || existing.source || 'DSE_OFFICIAL_EOD',
        fetched_at: record.fetched_at || new Date().toISOString(),
        validation_status: status,
      };
    } else {
      // New record insertion
      let status = record.validation_status || 'VALIDATED';
      let open = record.open;
      let close = record.close > 0 ? record.close : open;
      let high = record.high > 0 ? record.high : Math.max(open, close);
      let low = record.low > 0 ? record.low : Math.min(open, close);

      if (low > high) {
        const tmp = high;
        high = low;
        low = tmp;
        status = 'CORRECTED';
      }

      this.state.records[key] = {
        symbol: sym,
        trading_date: record.trading_date,
        open: Number(open.toFixed(2)),
        high: Number(high.toFixed(2)),
        low: Number(low.toFixed(2)),
        close: Number(close.toFixed(2)),
        volume: Math.max(0, Math.round(record.volume || 0)),
        total_trades: Math.max(0, Math.round(record.total_trades || 0)),
        total_value: Number((record.total_value || 0).toFixed(2)),
        source: record.source || 'DSE_OFFICIAL_EOD',
        fetched_at: record.fetched_at || new Date().toISOString(),
        validation_status: status,
      };
    }

    return true;
  }

  /**
   * Batch upsert records with single save operation
   */
  public batchUpsert(records: HistoricalPriceRecord[]): number {
    let count = 0;
    for (const r of records) {
      if (this.upsertHistoricalRecord(r)) count++;
    }
    if (count > 0) {
      this.saveToDisk();
    }
    return count;
  }

  /**
   * Retrieves all historical records for a specific symbol in chronological ascending order
   */
  public getHistoryForSymbol(symbol: string): HistoricalPriceRecord[] {
    const sym = symbol.toUpperCase().trim();
    const list: HistoricalPriceRecord[] = [];
    for (const key of Object.keys(this.state.records)) {
      if (key.startsWith(`${sym}:`)) {
        list.push(this.state.records[key]);
      }
    }
    return list.sort((a, b) => a.trading_date.localeCompare(b.trading_date));
  }

  /**
   * Retrieves the latest completed historical session record for a given symbol
   */
  public getLatestActualRecord(symbol: string): HistoricalPriceRecord | null {
    const history = this.getHistoryForSymbol(symbol);
    return history.length > 0 ? history[history.length - 1] : null;
  }

  /**
   * Retrieves all unique symbols stored in the database
   */
  public getAllSymbols(): string[] {
    const set = new Set<string>();
    for (const k of Object.keys(this.state.records)) {
      const sym = k.split(':')[0];
      if (sym) set.add(sym);
    }
    return Array.from(set).sort();
  }

  /**
   * Stores a predicted price record separately from actual prices
   */
  public savePrediction(prediction: StoredPredictionRecord): void {
    const key = `${prediction.symbol.toUpperCase().trim()}:${prediction.target_date.trim()}`;
    this.state.predictions[key] = {
      ...prediction,
      symbol: prediction.symbol.toUpperCase().trim(),
      generated_at: prediction.generated_at || new Date().toISOString(),
    };
  }

  public getPrediction(symbol: string, targetDate: string): StoredPredictionRecord | null {
    const key = `${symbol.toUpperCase().trim()}:${targetDate.trim()}`;
    return this.state.predictions[key] || null;
  }

  public getMetadata(): HistoricalDbMetadata {
    return { ...this.state.metadata };
  }

  /**
   * Checks for missing trading sessions for a symbol over a list of expected dates
   */
  public detectMissingSessions(symbol: string, expectedDates: string[]): string[] {
    const history = this.getHistoryForSymbol(symbol);
    const existingDateSet = new Set(history.map((h) => h.trading_date));
    return expectedDates.filter((d) => !existingDateSet.has(d));
  }
}

// Singleton instance
export const historicalPriceDb = new HistoricalPriceDatabase();
