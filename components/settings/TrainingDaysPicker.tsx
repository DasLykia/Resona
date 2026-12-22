import React from 'react';
import { MONDAY_FIRST, weekdayName } from '../../services/dates';

// One toggle per weekday, used by the first-launch setup
export const TrainingDaysPicker: React.FC<{
  days: number[];
  onChange: (days: number[]) => void;
}> = ({ days, onChange }) => (
  <div role="group" aria-label="Training days" className="flex gap-1">
    {MONDAY_FIRST.map(day => {
      const on = days.includes(day);
      return (
        <button
          key={day}
          aria-pressed={on}
          aria-label={weekdayName(day)}
          onClick={() => onChange(on ? days.filter(d => d !== day) : [...days, day].sort())}
          className={`relative w-9 h-8 rounded-lg text-[12.5px] transition-[background-color,color,transform] duration-150 active:scale-[0.97] before:absolute before:-inset-0.5 before:content-['']
            ${on ? 'bg-primary text-on-primary' : 'bg-text/[0.05] text-text-muted hover:text-text hover:bg-text/[0.09]'}`}
        >
          {weekdayName(day).slice(0, 2)}
        </button>
      );
    })}
  </div>
);
