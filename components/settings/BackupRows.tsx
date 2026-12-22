import React, { useRef, useState } from 'react';
import { Button } from '../Button';
import {
  applyBackup,
  createBackup,
  ParsedBackup,
  readBackup,
  summarize,
} from '../../services/backup';
import { formatDate } from '../../services/dates';
import { megabytes } from '../../services/text';
import { Row } from './SettingsRow';
import { Count } from './Count';

// Back up to one .resona file; restore replaces everything here after an inline confirm
export const BackupRows: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [withAudio, setWithAudio] = useState(true);
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<React.ReactNode>(null);
  const [restore, setRestore] = useState<{ parsed: ParsedBackup } | { error: string } | null>(null);
  const [applying, setApplying] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const backUp = async () => {
    setBusy(true);
    setMade(null);
    try {
      const result = await createBackup(withAudio);
      setMade(
        <>
          Saved <Count n={result.sessions} of="session" />
          {withAudio && (
            <>
              {' '}
              and <Count n={result.recordings} of="recording" />
            </>
          )}{' '}
          ({megabytes(result.bytes)}).
        </>,
      );
    } catch (e) {
      console.error('Backup failed', e);
      setMade('Backup failed. Try again.');
    }
    setBusy(false);
  };
  const choose = async (file?: File) => {
    if (!file) return;
    try {
      setRestore({ parsed: await readBackup(file) });
    } catch (e) {
      setRestore({ error: e instanceof Error ? e.message : 'This file can’t be restored.' });
    }
    if (fileInput.current) fileInput.current.value = '';
  };
  const replaceEverything = async (backup: ParsedBackup) => {
    setApplying(true);
    try {
      await applyBackup(backup); // reloads the page
    } catch (e) {
      setApplying(false);
      setRestore({
        error: e instanceof Error ? `Restore failed: ${e.message}` : 'Restore failed.',
      });
    }
  };

  const parsed = restore && 'parsed' in restore ? restore.parsed : null;
  const summary = parsed && summarize(parsed);

  return (
    <>
      <Row
        label="Back up"
        hint={
          made ??
          'Saves your sessions, routines, goals and settings as one file, for moving to another PC or keeping safe.'
        }
      >
        <label className="flex items-center gap-2 text-[12.5px] text-text-muted cursor-pointer">
          <input
            type="checkbox"
            checked={withAudio}
            onChange={e => setWithAudio(e.target.checked)}
          />
          Include recordings
        </label>
        <Button variant="secondary" size="sm" onClick={backUp} isLoading={busy}>
          Back up
        </Button>
      </Row>
      {children}
      <Row
        label="Restore from backup"
        hint={
          restore && 'error' in restore ? (
            <span className="text-danger">{restore.error}</span>
          ) : (
            'Replaces everything on this computer with a backup file.'
          )
        }
      >
        <input
          ref={fileInput}
          type="file"
          accept=".resona"
          className="hidden"
          onChange={e => choose(e.target.files?.[0])}
        />
        <Button variant="secondary" size="sm" onClick={() => fileInput.current?.click()}>
          Choose file…
        </Button>
      </Row>
      {parsed && summary && (
        <div className="py-3.5 border-b border-border">
          <p className="text-[13.5px] leading-relaxed max-w-[60ch]">
            Replace everything on this computer with the backup from{' '}
            {formatDate(summary.createdAt, 'long')}? It has{' '}
            <Count n={summary.sessions} of="session" />
            {summary.includesRecordings ? (
              <>
                {' '}
                and <Count n={summary.recordings} of="recording" />
              </>
            ) : (
              <>, without recordings, so the recordings already here stay</>
            )}
            . This can’t be undone.
          </p>
          <div className="mt-3 flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => setRestore(null)} disabled={applying}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={applying}
              onClick={() => replaceEverything(parsed)}
            >
              Replace everything
            </Button>
          </div>
        </div>
      )}
    </>
  );
};
