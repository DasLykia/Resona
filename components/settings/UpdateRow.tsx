import React, { useState } from 'react';
import type { UpdateInfo } from 'velopack';
import { Button } from '../Button';
import { Row } from './SettingsRow';

export const UpdateRow: React.FC<{ appVersion: string; onInstall: (u: UpdateInfo) => void }> = ({
  appVersion,
  onInstall,
}) => {
  const [state, setState] = useState<
    | { kind: 'idle' | 'checking' | 'latest' | 'error' | 'web' }
    | { kind: 'found'; update: UpdateInfo }
  >({ kind: 'idle' });
  const check = async () => {
    if (!window.velopackApi) {
      setState({ kind: 'web' });
      return;
    }
    setState({ kind: 'checking' });
    try {
      const update = await window.velopackApi.checkForUpdates();
      setState(update ? { kind: 'found', update } : { kind: 'latest' });
    } catch {
      setState({ kind: 'error' });
    }
  };
  const hint = {
    idle: null,
    checking: 'Checking…',
    latest: 'You’re on the latest version.',
    error: 'Couldn’t reach the update server. Check your internet connection and try again.',
    web: 'Updates only work in the installed app.',
    found:
      state.kind === 'found'
        ? `Version ${state.update.TargetFullRelease.Version} is available.`
        : null,
  }[state.kind];
  return (
    <Row
      label="Version"
      hint={
        <>
          <span className="font-mono tabular-nums">{appVersion}</span>
          {hint && <> · {hint}</>}
        </>
      }
    >
      {state.kind === 'found' ? (
        <Button size="sm" onClick={() => onInstall(state.update)}>
          Install and restart
        </Button>
      ) : (
        <Button variant="secondary" size="sm" onClick={check} isLoading={state.kind === 'checking'}>
          Check for updates
        </Button>
      )}
    </Row>
  );
};
