import type { TourStep } from './Tour';

// The stops of the tour. `target` is the data-tour name of the element to point at.
export const tourSteps = ({
  resting,
  routineId,
  recordingOn,
}: {
  resting: boolean;
  routineId: string; // opened to show how exercises are edited
  recordingOn: boolean;
}): TourStep[] => [
  {
    go: { section: 'today', sub: '' },
    title: 'Take a look around',
    text: (
      <p>
        Resona listens while you practise and shows how your voice changes over the weeks. Here’s a
        one-minute look at where everything is.
      </p>
    ),
  },
  {
    go: { section: 'today', sub: '' },
    target: 'start',
    title: 'Start training here',
    text: (
      <>
        {resting && (
          <p>
            Today is a rest day. On training days, <b>Start session</b> is here.
          </p>
        )}
        <p>
          {!resting && (
            <>
              <b>Start session</b> runs today’s routine.{' '}
            </>
          )}
          First comes a quick microphone check, then each exercise with its timer and your pitch
          live, and a summary at the end.
        </p>
        <p>
          <b>Free session</b> is the same without exercises.
        </p>
      </>
    ),
  },
  {
    go: { section: 'today', sub: '' },
    target: 'week',
    title: 'Your week',
    text: (
      <p>
        Which days are planned and which you’ve trained. Need a break? Click a day to mark it as
        rest. Rest never breaks your streak.
      </p>
    ),
  },
  {
    go: { section: 'progress', sub: 'overview' },
    target: 'tabs',
    title: 'See how your voice changes',
    text: (
      <>
        <p>
          <b>Overview</b>: your pitch over time, target range, goals and calendar.
        </p>
        <p>
          <b>Then and now</b>: play an early recording against a recent one.
        </p>
        <p>
          <b>Sessions</b>: every session with its recording and notes.
        </p>
        <p>
          <b>Journey</b>: month by month.
        </p>
      </>
    ),
  },
  {
    go: { section: 'progress', sub: 'compare' },
    target: 'voice-check',
    title: 'A voice check each week',
    text: (
      <p>
        Read the same short text once a week, about 30 seconds. It’s the clearest way to hear the
        difference later. Today reminds you when it’s time.
      </p>
    ),
  },
  {
    go: { section: 'routines', sub: routineId },
    target: 'exercise',
    title: 'Change your exercises',
    text: (
      <>
        <p>Click an exercise to change its name, length or instructions, and drag it to reorder.</p>
        {recordingOn && <p>The microphone symbol leaves an exercise out of the recording.</p>}
      </>
    ),
  },
  {
    go: { section: 'routines', sub: '' },
    target: 'week-plan',
    title: 'Plan your days',
    text: (
      <p>
        Pick a routine for each day. Days set to Rest are free, and Today always shows the right
        one.
      </p>
    ),
  },
  {
    go: { section: 'settings', sub: '' },
    target: 'nav-settings',
    title: 'Make it yours',
    text: (
      <>
        <p>Your name, colors, microphone and a training reminder are in Settings.</p>
        <p>
          Everything stays on this computer, so save a <b>backup</b> there now and then.
        </p>
      </>
    ),
  },
  {
    go: { section: 'today', sub: '' },
    target: 'search',
    title: 'Can’t find something?',
    text: (
      <p>
        Search opens any page, routine or session. <b>Ctrl K</b> does the same. You can take this
        tour again in Settings.
      </p>
    ),
  },
];
