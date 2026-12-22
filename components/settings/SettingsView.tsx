import React, { useEffect, useState } from 'react';
import type { UpdateInfo } from 'velopack';
import type { AppSettings, ColorTheme, UserStats } from '../../types';
import { DEFAULT_SETTINGS, THEMES } from '../../constants';
import { AudioService } from '../../services/audio';
import { Button } from '../Button';
import { ConfirmButton } from '../ConfirmButton';
import { Segmented } from '../Segmented';
import { Switch } from '../Switch';
import { ColorPicker } from '../ColorPicker';
import { plural } from '../../services/text';
import { Group, Row, Slider } from './SettingsRow';
import { BackgroundGroup } from './BackgroundGroup';
import { LevelingSwitch } from './LevelingSwitch';
import { UpdateRow } from './UpdateRow';
import { AutoBackupRows } from './AutoBackupRows';
import { BackupRows } from './BackupRows';

const DEFAULT_CUSTOM_COLORS = { primary: '#8b5cf6', secondary: '#10b981' };

interface SettingsViewProps {
  settings: AppSettings;
  update: (patch: Partial<AppSettings>) => void;
  stats: UserStats;
  appVersion: string;
  onReset: () => void;
  onInstallUpdate: (u: UpdateInfo) => void;
  onShowHintsAgain: () => void;
  onTour: () => void;
  backupRun: { at: number; problem: string | null }; // the last automatic backup since Resona opened
  onBackupFolder: () => void;
  onOpenWeekPlan: () => void;
  recordingCount: number;
  onExportAll: () => Promise<string | null>; // result line, or null when cancelled
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  update,
  stats,
  appVersion,
  onReset,
  onInstallUpdate,
  onShowHintsAgain,
  backupRun,
  onBackupFolder,
  onTour,
  onOpenWeekPlan,
  recordingCount,
  onExportAll,
}) => {
  const [exportState, setExportState] = useState<{ busy: boolean; result: string | null }>({
    busy: false,
    result: null,
  });
  const exportAll = async () => {
    setExportState({ busy: true, result: null });
    const result = await onExportAll().catch(() => 'Export failed. Try again.');
    setExportState({ busy: false, result });
  };
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  useEffect(() => {
    AudioService.getDevices()
      .then(setDevices)
      .catch(() => setDevices([]));
  }, []);

  const unlockedAll = settings.disableLeveling;
  const customColors = { ...DEFAULT_CUSTOM_COLORS, ...settings.customColors };

  return (
    <div className="xl:columns-2 gap-5">
      <Group id="appearance" title="Appearance">
        <Row label="Your name" htmlFor="user-name" hint="Optional. Today greets you with it.">
          <input
            id="user-name"
            value={settings.userName === DEFAULT_SETTINGS.userName ? '' : (settings.userName ?? '')}
            maxLength={40}
            placeholder="Name"
            onChange={e => update({ userName: e.target.value })}
            className="h-9 w-52 rounded-full border border-border bg-text/[0.04] px-3.5 text-[13px] outline-none focus:border-primary transition-colors placeholder:text-text-muted"
          />
        </Row>
        <Row
          label="Interface size"
          hint={
            window.resonaWindow
              ? 'Auto makes everything larger on very wide (4K) windows. Ctrl + and Ctrl − change it, Ctrl 0 goes back to Auto.'
              : 'Only works in the installed app.'
          }
        >
          <Segmented
            label="Interface size"
            value={settings.uiScale ?? 'auto'}
            onChange={uiScale => update({ uiScale })}
            options={[
              { value: 'auto', label: 'Auto' },
              { value: '1', label: '100%' },
              { value: '1.15', label: '115%' },
              { value: '1.3', label: '130%' },
            ]}
          />
        </Row>
        <Row label="Color mode" hint="System follows your Windows light or dark setting.">
          <Segmented
            label="Color mode"
            value={settings.theme}
            onChange={theme => update({ theme })}
            options={[
              { value: 'system', label: 'System' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
          />
        </Row>
        <Row
          label="Accent color"
          hint={unlockedAll ? 'All colors are unlocked.' : 'More colors unlock as you level up.'}
        >
          <AccentColors settings={settings} level={stats.level} update={update} />
        </Row>
        {(unlockedAll || stats.level >= THEMES.custom.unlockLevel) && (
          <Row label="Custom colors" hint="Your own accent pair, unlocked at level 50.">
            {(['primary', 'secondary'] as const).map(which => (
              <ColorPicker
                key={which}
                label={which === 'primary' ? 'Accent' : 'Second'}
                value={customColors[which]}
                onChange={hex =>
                  update({
                    colorTheme: 'custom',
                    customColors: { ...customColors, [which]: hex },
                  })
                }
              />
            ))}
          </Row>
        )}
        <Row
          label="Page hints"
          hint="The one-line explanations shown the first time you open each page."
        >
          <Button variant="secondary" size="sm" onClick={onShowHintsAgain}>
            Show them again
          </Button>
        </Row>
        <Row
          label="Tour of Resona"
          hint="A short walk through the app: where to start and where to find things."
        >
          <Button variant="secondary" size="sm" onClick={onTour}>
            Take the tour
          </Button>
        </Row>
      </Group>

      <Group id="training" title="Training">
        <Row
          label="Week plan"
          hint="Which routine runs on each day. Days set to Rest never break your streak."
        >
          <Button variant="secondary" size="sm" onClick={onOpenWeekPlan}>
            Open week plan
          </Button>
        </Row>
        <Row label="Chime between exercises" htmlFor="beep" hint="Plays when an exercise ends.">
          <Slider
            id="beep"
            value={settings.beepVolume}
            min={0}
            max={1}
            step={0.1}
            onChange={v => update({ beepVolume: v })}
            display={
              settings.beepVolume === 0 ? 'Off' : `${Math.round(settings.beepVolume * 100)}%`
            }
          />
        </Row>
        <Row label="Check the microphone before each session">
          <Switch
            label="Check the microphone before each session"
            checked={!settings.skipPreflight}
            onChange={v => update({ skipPreflight: !v })}
          />
        </Row>
      </Group>

      <BackgroundGroup settings={settings} update={update} />

      <Group id="microphone" title="Microphone">
        <Row label="Input device" htmlFor="mic">
          <select
            id="mic"
            value={settings.inputDeviceId}
            onChange={e => update({ inputDeviceId: e.target.value })}
            className="h-9 w-64 rounded-full border border-border bg-solid/70 px-3.5 text-[13px] font-medium outline-none focus:border-primary transition-colors"
          >
            <option value="default">System default</option>
            {devices
              .filter(d => d.deviceId && d.deviceId !== 'default')
              .map(d => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || `Microphone ${d.deviceId.slice(0, 4)}`}
                </option>
              ))}
          </select>
        </Row>
        <Row
          label="Input gain"
          htmlFor="gain"
          hint="Raise it if Resona often shows Listening while you speak."
        >
          <Slider
            id="gain"
            value={settings.micGain}
            min={0}
            max={2}
            step={0.1}
            onChange={v => update({ micGain: v })}
            display={`${settings.micGain.toFixed(1)}×`}
          />
        </Row>
        <Row label="Record sessions" hint="Recordings stay on this computer.">
          <Switch
            label="Record sessions"
            checked={settings.enableRecording}
            onChange={v => update({ enableRecording: v })}
          />
        </Row>
      </Group>

      <Group id="data" title="Progress and data">
        <Row
          label="Unlock all rewards"
          hint="All accent colors right away, but you stop earning XP and levels while this is on."
        >
          <LevelingSwitch settings={settings} stats={stats} update={update} />
        </Row>
        <Row
          label="Export all recordings"
          hint={
            exportState.result ?? (
              <>
                Saves <span className="font-mono tabular-nums">{recordingCount}</span>{' '}
                {plural(recordingCount, 'recording')} as WAV files into a folder you choose.
              </>
            )
          }
        >
          <Button
            variant="secondary"
            size="sm"
            onClick={exportAll}
            isLoading={exportState.busy}
            disabled={recordingCount === 0}
          >
            Export all
          </Button>
        </Row>
        <Row
          label="Delete recordings with their session"
          hint="When you delete a session, its recording goes too."
        >
          <Switch
            label="Delete recordings with their session"
            checked={settings.deleteSessionWithRecording}
            onChange={v => update({ deleteSessionWithRecording: v })}
          />
        </Row>
        <Row
          label="Keep strain history"
          hint="Strain from deleted sessions stays on the Progress chart."
        >
          <Switch
            label="Keep strain history"
            checked={settings.retainAnalytics}
            onChange={v => update({ retainAnalytics: v })}
          />
        </Row>
      </Group>

      <Group id="backup" title="Backup">
        <BackupRows>
          <AutoBackupRows
            auto={settings.autoBackup ?? { everyDays: 0, keepDays: 0, recordings: true }}
            run={backupRun}
            onFolder={onBackupFolder}
            onChange={autoBackup => update({ autoBackup })}
          />
        </BackupRows>
      </Group>

      <Group id="updates" title="Updates">
        <Row label="Check for updates when Resona starts">
          <Switch
            label="Check for updates when Resona starts"
            checked={settings.checkUpdatesOnStartup}
            onChange={v => update({ checkUpdatesOnStartup: v })}
          />
        </Row>
        <UpdateRow appVersion={appVersion} onInstall={onInstallUpdate} />
      </Group>

      <Group title="Reset">
        <Row
          label="Delete all data"
          hint="Removes every session, recording, goal and setting from this computer."
        >
          <ConfirmButton
            variant="danger"
            confirmLabel="Delete everything"
            message="Delete all sessions, recordings, goals and settings? Resona restarts empty. This can’t be undone."
            onConfirm={onReset}
          >
            Delete all data
          </ConfirmButton>
        </Row>
      </Group>
    </div>
  );
};

const AccentColors: React.FC<{
  settings: AppSettings;
  level: number;
  update: (patch: Partial<AppSettings>) => void;
}> = ({ settings, level, update }) => (
  <div role="radiogroup" aria-label="Accent color" className="flex gap-2">
    {(Object.keys(THEMES) as ColorTheme[])
      .filter(key => key !== 'custom')
      .map(key => {
        const { name, primary, unlockLevel } = THEMES[key];
        const unlocked = settings.disableLeveling || level >= unlockLevel;
        const selected = settings.colorTheme === key;
        const color = `oklch(from ${primary} 0.6 min(c, 0.16) h)`;
        return (
          <button
            key={key}
            role="radio"
            aria-checked={selected}
            disabled={!unlocked}
            onClick={() => update({ colorTheme: key })}
            title={unlocked ? name : `${name}: unlocks at level ${unlockLevel}`}
            aria-label={unlocked ? name : `${name}, unlocks at level ${unlockLevel}`}
            className={`relative w-6 h-6 rounded-full border-2 transition-[transform,box-shadow] duration-150 active:scale-[0.97] before:absolute before:-inset-1 before:content-[''] disabled:cursor-not-allowed
                    ${selected ? 'ring-2 ring-offset-2 ring-offset-background ring-text' : ''}`}
            // Locked colors are an empty ring in their color, so they never read as a pastel option
            style={{ borderColor: color, backgroundColor: unlocked ? color : 'transparent' }}
          />
        );
      })}
  </div>
);
