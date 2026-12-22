import React from 'react';
import { plural } from '../../services/text';

// "3 sessions", with the number set in the figures font
export const Count: React.FC<{ of: string; n: number }> = ({ of, n }) => (
  <>
    <span className="font-mono tabular-nums">{n}</span> {plural(n, of)}
  </>
);
