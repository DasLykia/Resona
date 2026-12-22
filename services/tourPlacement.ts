export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const GAP = 16;
const EDGE = 16;
const TOP = 48; // TOP keeps clear of the window buttons

// Where the tour's card goes: beside the highlighted box on a side with room, kept inside the window.
// Without a box it sits in the middle; if no side has room, in the bottom right corner.
export const placeCard = (
  box: Box | null,
  card: { width: number; height: number },
  win: { width: number; height: number },
) => {
  const maxX = win.width - card.width - EDGE;
  const maxY = win.height - card.height - EDGE;
  if (!box)
    return {
      left: Math.round((win.width - card.width) / 2),
      top: Math.max(TOP, Math.round((win.height - card.height) / 2)),
    };
  const right = box.left + box.width + GAP;
  const below = box.top + box.height + GAP;
  const x = Math.max(EDGE, Math.min(box.left, maxX));
  const y = Math.max(TOP, Math.min(box.top, maxY));
  const sides = {
    right: right <= maxX && { left: right, top: y },
    below: below <= maxY && { left: x, top: Math.max(TOP, below) },
    above: box.top - GAP - card.height >= TOP && { left: x, top: box.top - GAP - card.height },
    left: box.left - GAP - card.width >= EDGE && { left: box.left - GAP - card.width, top: y },
  };
  // Small things (a sidebar row) read best with the card beside them, wide ones with it underneath
  const beside = box.width < card.width && box.left < win.width / 2;
  return (
    (beside && sides.right) ||
    sides.below ||
    sides.above ||
    sides.right ||
    sides.left || { left: maxX, top: Math.max(TOP, maxY) }
  );
};
