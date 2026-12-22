import React from 'react';
import type { Undoable } from '../../hooks/useUndo';
import { dayKey } from '../../services/dates';
import { withTargetRange } from '../../services/settings';
import { monthSummary, recentWeeks, toggleRestDay } from '../../services/stats';
import { plural } from '../../services/text';
import { Card } from '../Card';
import { celebrate } from '../celebrate';
import { MiniBars, Sparkline } from '../Lively';
import { RangeBand } from '../session/RangeBand';
import { RangeEditor } from '../session/RangeEditor';
import type { PageProps } from '../shell/PageFrame';
import { ActivityCalendar } from './ActivityCalendar';
import { Goals } from './GoalsAndAchievements';
import { PitchTrend } from './PitchTrend';
import { StatTile } from './StatTile';

type OverviewProps = Pick<PageProps, 'data' | 'voice' | 'onOpenSession'> & { undoable: Undoable };

// Four numbers on top, then the pitch trend with the target range and goals beside it, then the calendar
export const Overview: React.FC<OverviewProps> = ({ data, voice, undoable, onOpenSession }) => {
  const { settings, setSettings, stats, setStats, training } = data;
  const { recent, trend } = voice;
  const { targetRange } = settings;
  const [latest] = recent;

  const openDay = (day: string) => {
    const session = training.find(s => dayKey(new Date(s.startTime)) === day);
    if (session) onOpenSession(session.id);
  };

  return (
    <div className="space-y-5">
      <NumberTiles data={data} voice={voice} />
      {/* The goals card stretches, so both columns end together */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Card title="Pitch over time" className="min-w-0 !p-6 xl:col-span-2">
          <PitchTrend points={trend} range={targetRange} onSelect={onOpenSession} />
        </Card>
        <div className="flex flex-col gap-5 min-w-0">
          <Card
            title="Your target range"
            action={
              <RangeEditor
                range={targetRange}
                onChange={range => setSettings(s => withTargetRange(s, range))}
              />
            }
          >
            <RangeBand
              range={targetRange}
              markers={recent
                .map(({ median }, i) => ({
                  hz: median,
                  current: i === 0,
                  label: i === 0 ? String(median) : undefined,
                }))
                .reverse()}
            />
            <p className="mt-3 text-[13px] text-text-muted">
              {latest ? (
                <>
                  Last session: median{' '}
                  <span className="font-mono tabular-nums text-text">{latest.median}</span> Hz,{' '}
                  <span className="font-mono tabular-nums text-text">{latest.inRangePct}%</span> in
                  range.{recent.length > 1 && ' Grey marks are the sessions before.'}
                </>
              ) : (
                'After your first session, your median pitch shows on this scale.'
              )}
            </p>
          </Card>
          <div className="glass rounded-3xl p-5 flex-1">
            <GoalsCard data={data} undoable={undoable} />
          </div>
        </div>
        <Card className="xl:col-span-3">
          <ActivityCalendar
            secondsByDay={stats.history}
            restDays={stats.sickDays}
            trainingDays={settings.trainingDays}
            onToggleRest={day => setStats(prev => toggleRestDay(prev, day))}
            onOpenDay={openDay}
          />
        </Card>
      </div>
    </div>
  );
};

const NumberTiles: React.FC<Pick<PageProps, 'data' | 'voice'>> = ({ data, voice }) => {
  const { stats, settings } = data;
  const { recent, longestStreak } = voice;
  const { low, high } = settings.targetRange;
  const [latest] = recent;
  const oldestFirst = [...recent].reverse();
  const month = monthSummary(stats.history);
  const weeks = recentWeeks(stats.history, 8);
  const totalMinutes = Math.round(stats.totalTrainingTime / 60);
  const totalHours = Math.floor(totalMinutes / 60);
  return (
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-5">
      <StatTile
        label="Last session"
        value={latest?.median ?? '–'}
        unit="Hz"
        note={`Range ${low}–${high} Hz`}
        chart={<Sparkline values={oldestFirst.map(s => s.median)} />}
      />
      <StatTile
        label="Time in range"
        value={latest?.inRangePct ?? '–'}
        unit="%"
        note="Last session"
        chart={<Sparkline values={oldestFirst.map(s => s.inRangePct)} />}
      />
      <StatTile
        label="This month"
        value={month.days}
        unit={plural(month.days, 'day')}
        note={
          longestStreak >= 2
            ? `Longest streak ${longestStreak} days`
            : `${month.minutes} min trained`
        }
        chart={<MiniBars values={weeks.map(days => days.filter(Boolean).length)} />}
      />
      <StatTile
        label="Total training"
        value={totalHours || totalMinutes}
        unit={totalHours ? 'h' : 'min'}
        note={`${stats.totalSessions} ${plural(stats.totalSessions, 'session')}`}
        chart={<MiniBars values={weeks.map(days => days.reduce((sum, s) => sum + s, 0) / 60)} />}
      />
    </div>
  );
};

const GoalsCard: React.FC<Pick<OverviewProps, 'data' | 'undoable'>> = ({ data, undoable }) => {
  const { goals, setGoals, stats, setStats } = data;

  // A finished goal moves to the history
  const claim = (id: string) => {
    const goal = goals.find(g => g.id === id);
    if (!goal) return;
    celebrate({ particleCount: 120, spread: 80, origin: { y: 0.7 } });
    const completed = { ...goal, completedAt: Date.now() };
    setStats(prev => ({ ...prev, goalHistory: [completed, ...(prev.goalHistory || [])] }));
    setGoals(prev => prev.filter(g => g.id !== id));
  };
  const remove = (id: string) =>
    undoable('Goal removed', () => setGoals(prev => prev.filter(g => g.id !== id)));
  const removeFromHistory = (id: string) =>
    undoable('Goal removed from history', () =>
      setStats(prev => ({
        ...prev,
        goalHistory: (prev.goalHistory || []).filter(g => g.id !== id),
      })),
    );

  return (
    <Goals
      goals={goals}
      stats={stats}
      onAdd={goal => setGoals(prev => [...prev, goal])}
      onRemove={remove}
      onClaim={claim}
      onRemoveHistory={removeFromHistory}
    />
  );
};
