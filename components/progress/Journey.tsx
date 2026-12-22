import React, { useState } from 'react';
import { recordedSeconds } from '../../services/recordingTime';
import type { TrainingSession } from '../../types';
import type { MonthRecap } from '../../services/recap';
import { StoredRecording } from '../RecordingPlayer';
import { Sparkline } from '../Lively';

const monthKey = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
const monthName = (m: string) => {
  const [y, mo] = m.split('-').map(Number);
  return new Date(y, mo - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
};
const Fact: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex flex-col-reverse">
    <dt className="text-[13px] text-text-muted">{label}</dt>
    <dd className="text-[22px] font-bold tabular-nums tracking-[-0.02em] leading-tight">
      {children}
    </dd>
  </div>
);

// Month by month, newest first: what you did, how your pitch moved, and the milestones you marked
export const Journey: React.FC<{
  recaps: MonthRecap[];
  sessions: TrainingSession[];
  title: (s: TrainingSession) => string;
  onOpenSession: (id: string) => void;
  achievements: React.ReactNode; // shown beside the timeline on wide windows, below it otherwise
}> = ({ recaps, sessions, title, onOpenSession, achievements }) => {
  const [playing, setPlaying] = useState<string | null>(null);
  const current = monthKey(Date.now());
  const milestones = sessions.filter(s => s.milestone).sort((a, b) => b.startTime - a.startTime);

  if (!recaps.length) {
    return (
      <div className="space-y-5">
        <p className="glass rounded-3xl p-5 text-[14px] text-text-muted">
          After your first session, each month gets a recap here. Mark a session as a milestone in
          Sessions and it shows up too.
        </p>
        <div className="glass rounded-3xl p-5 max-w-[860px]">{achievements}</div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_24rem] gap-5 items-start">
      <div className="grid grid-cols-1 min-[1900px]:grid-cols-2 gap-5">
        {milestones.length === 0 && (
          <p className="col-span-full rounded-3xl bg-primary/[0.08] px-5 py-3.5 text-[13.5px] text-text-muted">
            Tip: open a session in Sessions and choose “Mark as milestone” to keep moments like your
            first time in range here.
          </p>
        )}
        {recaps.map(r => {
          const inMonth = milestones.filter(s => monthKey(s.startTime) === r.month);
          const diff =
            r.startMedian !== null && r.endMedian !== null ? r.endMedian - r.startMedian : null;
          // Small changes in the estimate are noise; only call a direction past ~3%
          const bChange =
            r.startBrightness && r.endBrightness ? r.endBrightness / r.startBrightness - 1 : null;
          return (
            <section key={r.month} className="glass rounded-3xl p-6">
              <div className="flex items-start justify-between gap-6">
                <h2 className="flex items-baseline gap-2 text-[20px] font-bold tracking-[-0.02em]">
                  {monthName(r.month)}
                  {r.month === current && (
                    <span className="px-2 py-0.5 rounded-full bg-primary/[0.13] text-primary text-[12px] font-semibold tracking-normal">
                      so far
                    </span>
                  )}
                </h2>
                <Sparkline values={r.medians} className="w-[180px] h-12 shrink-0" />
              </div>
              <div>
                <dl className="mt-3 flex flex-wrap gap-x-10 gap-y-3">
                  <Fact label={r.daysTrained === 1 ? 'day trained' : 'days trained'}>
                    {r.daysTrained}
                  </Fact>
                  <Fact label="of training">
                    {r.minutes >= 60
                      ? `${Math.floor(r.minutes / 60)} h ${r.minutes % 60} min`
                      : `${r.minutes} min`}
                  </Fact>
                  {diff !== null && (
                    <Fact label={`median, ${r.startMedian} → ${r.endMedian} Hz`}>
                      {diff > 0 ? '+' : diff < 0 ? '−' : ''}
                      {Math.abs(diff)} Hz
                    </Fact>
                  )}
                  {bChange !== null && (
                    <Fact label="resonance">
                      {Math.abs(bChange) < 0.03 ? 'Steady' : bChange > 0 ? 'Brighter' : 'Darker'}
                    </Fact>
                  )}
                </dl>
                {inMonth.length > 0 && (
                  <ul className="mt-4 space-y-1.5">
                    {inMonth.map(s => (
                      <li key={s.id} className="px-4 py-3 rounded-2xl bg-text/[0.05]">
                        <div className="flex items-baseline gap-4 text-[13.5px]">
                          <span className="w-14 shrink-0 font-mono tabular-nums text-[12.5px] text-text-muted">
                            {new Date(s.startTime).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                            })}
                          </span>
                          <span className="flex-1 min-w-0 truncate">
                            <span className="text-primary font-medium">{s.milestone}</span>
                            <span className="text-text-muted"> · {title(s)}</span>
                          </span>
                          {s.recordingId && (
                            <button
                              onClick={() => setPlaying(p => (p === s.id ? null : s.id))}
                              className="text-[12.5px] text-text-muted hover:text-text transition-colors"
                            >
                              {playing === s.id ? 'Close' : 'Play'}
                            </button>
                          )}
                          <button
                            onClick={() => onOpenSession(s.id)}
                            className="text-[12.5px] text-text-muted hover:text-text transition-colors"
                          >
                            Open session
                          </button>
                        </div>
                        {playing === s.id && s.recordingId && (
                          <div className="mt-3">
                            <StoredRecording
                              id={s.recordingId}
                              fallbackLength={recordedSeconds(s)}
                            />
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          );
        })}
      </div>
      <div className="glass rounded-3xl p-5">{achievements}</div>
    </div>
  );
};
