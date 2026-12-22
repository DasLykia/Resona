import React, { useRef, useState } from 'react';
import type { AppSettings, UserStats } from '../../types';
import { THEMES } from '../../constants';
import { Button } from '../Button';
import { Popover } from '../Popover';
import { Switch } from '../Switch';

// Turning leveling off or back on has consequences, so the switch asks first, from itself
export const LevelingSwitch: React.FC<{
  settings: AppSettings;
  stats: UserStats;
  update: (p: Partial<AppSettings>) => void;
}> = ({ settings, stats, update }) => {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const next = !settings.disableLeveling;
  const apply = () => {
    const patch: Partial<AppSettings> = { disableLeveling: next };
    // Back to leveling: fall back to Violet if the chosen accent isn't earned yet
    if (!next && stats.level < (THEMES[settings.colorTheme]?.unlockLevel ?? 1))
      patch.colorTheme = 'violet';
    update(patch);
    setOpen(false);
  };
  return (
    <>
      <Switch
        ref={anchor}
        label="Unlock all rewards"
        checked={settings.disableLeveling}
        onChange={() => setOpen(true)}
      />
      <Popover
        open={open}
        onClose={() => setOpen(false)}
        anchor={anchor}
        label="Unlock all rewards"
      >
        <div className="w-72">
          <p className="text-[13.5px] leading-relaxed">
            {next
              ? 'Unlock every accent color now? You stop earning XP and levels until you turn this off.'
              : 'Earn XP and levels again? If your accent color isn’t unlocked at your level yet, it switches back to Violet.'}
          </p>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)} autoFocus>
              Cancel
            </Button>
            <Button size="sm" onClick={apply}>
              {next ? 'Unlock all' : 'Turn leveling on'}
            </Button>
          </div>
        </div>
      </Popover>
    </>
  );
};
