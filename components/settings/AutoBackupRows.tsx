import React, { useEffect, useState } from 'react';
import type { AutoBackup } from '../../types';
import type { BackupInfo } from '../../electron';
import { Button } from '../Button';
import { Segmented } from '../Segmented';
import { Switch } from '../Switch';
import { backupProblem } from '../../services/backup';
import { formatDate, parseDay } from '../../services/dates';
import { megabytes } from '../../services/text';
import { Row } from './SettingsRow';
import { Count } from './Count';

// Optional: a backup into a folder every so often, and old ones cleared away. The main process does the writing.
export const AutoBackupRows: React.FC<{
  auto: AutoBackup;
  run: { at: number; problem: string | null };
  onFolder: () => void;
  onChange: (a: AutoBackup) => void;
}> = ({ auto, run, onFolder, onChange }) => {
  const files = window.resonaFiles;
  const on = auto.everyDays > 0;
  const [info, setInfo] = useState<BackupInfo | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const load = () =>
    files?.backupInfo?.(auto.everyDays).then(
      loaded => {
        setInfo(loaded);
        setProblem(null);
      },
      e => setProblem(backupProblem(e)),
    );
  useEffect(() => {
    if (on) load();
  }, [on, auto.everyDays, run.at]);
  if (!files?.backupInfo)
    return (
      <Row label="Automatic backup" hint="Only works in the installed app.">
        <></>
      </Row>
    );
  return (
    <>
      <Row
        label="Automatic backup"
        hint={
          on ? (
            <BackupStatus info={info} problem={run.problem ?? problem} />
          ) : (
            'Saves a backup by itself while Resona is open.'
          )
        }
      >
        <Segmented
          label="Automatic backup"
          value={String(auto.everyDays)}
          onChange={v => onChange({ ...auto, everyDays: Number(v) })}
          options={[
            { value: '0', label: 'Off' },
            { value: '1', label: 'Daily' },
            { value: '7', label: 'Weekly' },
            { value: '30', label: 'Monthly' },
          ]}
        />
      </Row>
      {on && (
        <>
          <Row
            label="Delete old backups"
            hint="Automatic backups older than this are deleted for good once a new one is saved. The newest one always stays, and so do backups you made yourself."
          >
            <Segmented
              label="Delete old backups"
              value={String(auto.keepDays)}
              onChange={v => onChange({ ...auto, keepDays: Number(v) })}
              options={[
                { value: '0', label: 'Never' },
                { value: '14', label: '2 weeks' },
                { value: '30', label: '1 month' },
                { value: '90', label: '3 months' },
              ]}
            />
          </Row>
          <Row
            label="Recordings in automatic backups"
            hint="Without them the files are much smaller, but your recordings exist only on this computer."
          >
            <Switch
              label="Recordings in automatic backups"
              checked={auto.recordings}
              onChange={recordings => onChange({ ...auto, recordings })}
            />
          </Row>
          <Row label="Backup folder" hint={info && <span className="break-all">{info.dir}</span>}>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => files.openBackupFolder().catch(e => setProblem(backupProblem(e)))}
            >
              Open
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => files.chooseBackupFolder().then(onFolder)}
            >
              Change…
            </Button>
          </Row>
        </>
      )}
    </>
  );
};

const BackupStatus: React.FC<{ info: BackupInfo | null; problem: string | null }> = ({
  info,
  problem,
}) => {
  if (problem) return <span className="text-danger">{problem}</span>;
  if (!info?.last) return 'The first one is saved in a moment.';
  const { day, bytes } = info.last;
  return (
    <>
      Last one: {formatDate(parseDay(day), 'long')}, {megabytes(bytes)}.{' '}
      <Count n={info.count} of="backup" /> kept.
    </>
  );
};
