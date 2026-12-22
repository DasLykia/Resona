import React, { useState } from 'react';
import { Button } from '../Button';

// The user's standing reminder, a chip under the exercise; click to edit it in place
export const FocusNote: React.FC<{ text: string; onChange: (t: string) => void }> = ({
  text,
  onChange,
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(text);
  if (editing) {
    const save = () => {
      onChange(draft.trim());
      setEditing(false);
    };
    return (
      <div className="flex items-start gap-2 max-w-[80ch]">
        <textarea
          autoFocus
          value={draft}
          onChange={e => setDraft(e.target.value)}
          aria-label="Your focus for sessions"
          onKeyDown={e => {
            if (e.key === 'Escape') setEditing(false);
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save();
          }}
          className="flex-1 resize-none [field-sizing:content] min-h-[2.5rem] field px-3.5 py-2 text-[13.5px] leading-relaxed outline-none transition-colors"
        />
        <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
          Cancel
        </Button>
        <Button size="sm" onClick={save}>
          Save
        </Button>
      </div>
    );
  }
  return (
    <button
      onClick={() => {
        setDraft(text);
        setEditing(true);
      }}
      title="Edit your focus"
      className="inline-flex items-baseline gap-2 max-w-[80ch] 2xl:max-w-[150ch] text-left text-[13px] rounded-2xl px-3.5 py-2 bg-text/[0.06] hover:bg-text/[0.09] transition-colors"
    >
      <span className="shrink-0 font-semibold text-primary">Focus</span>
      <span className="text-text-muted line-clamp-1">
        {text || 'Add something to keep in mind while you train'}
      </span>
    </button>
  );
};
