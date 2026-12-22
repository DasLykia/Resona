import type { UpdateInfo } from 'velopack';

export interface IVelopackAPI {
  getVersion: () => Promise<string>;
  checkForUpdates: () => Promise<UpdateInfo | null>;
  downloadUpdates: (updateInfo: UpdateInfo) => Promise<void>;
  applyUpdates: (updateInfo: UpdateInfo) => Promise<void>;
  clearAppData: () => void; // Kept for app reset functionality
}

// What the main process needs to run the tray and the reminder while no page is loaded
export interface BackgroundConfig {
  openAtLogin: boolean;
  tray: boolean;
  reminder: { on: boolean; time: string }; // "HH:MM"
  plan: (string | null)[]; // routine name per weekday (getDay index), null = rest
  override: { date: string; name: string } | null; // "just today" routine pick
  skip: string[]; // YYYY-MM-DD: rest and time-off days, and today once trained
}

export interface BackupInfo {
  dir: string;
  last: { day: string; bytes: number } | null;
  count: number;
  due: boolean;
}

declare global {
  interface Window {
    velopackApi: IVelopackAPI;
    // Only present inside Electron
    resonaWindow?: {
      setTheme: (source: 'system' | 'light' | 'dark') => void;
      setZoom: (factor: number) => void;
      minimize: () => void;
      toggleMaximize: () => void;
      close: () => void;
      onMaximized: (cb: (maximized: boolean) => void) => () => void;
      setBackground: (config: BackgroundConfig) => void;
      setBusy: (busy: boolean) => void;
      closeNow: () => void;
      onCloseRequested: (cb: () => void) => () => void;
      onGo: (cb: (to: { section: 'today' }) => void) => () => void;
    };
    resonaFiles?: {
      chooseExportFolder: () => Promise<string | null>;
      writeExport: (name: string, data: ArrayBuffer) => Promise<void>;
      // Automatic backups: begin, append in pieces, finish; finishing deletes backups older than keepDays (0 = keep all)
      backupInfo: (everyDays: number) => Promise<BackupInfo>;
      chooseBackupFolder: () => Promise<void>;
      openBackupFolder: () => Promise<void>;
      beginBackup: () => Promise<void>;
      appendBackup: (data: ArrayBuffer) => Promise<void>;
      finishBackup: (bytes: number, keepDays: number) => Promise<{ deleted: number }>;
    };
  }
}
