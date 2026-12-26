import { ZoneType } from '../types';
import { ZONE_COLORS, ZONE_LABELS, ZONE_ICONS } from '../constants';
import { useLayoutStore } from '../store/useLayoutStore';
import { memo } from 'react';

interface GridCellProps {
  x: number;
  y: number;
  zone: ZoneType | null | 'void';
  hovered: boolean;
}

export const GridCell = memo(function GridCell({ x, y, zone, hovered }: GridCellProps) {
  const selectedZone = useLayoutStore((state) => state.selectedZone);
  const highlightedCells = useLayoutStore((state) => state.highlightedCells);
  const isVoid = zone === 'void';

  let backgroundColor: string;
  let icon: string;
  let label: string;

  if (isVoid) {
    backgroundColor = ZONE_COLORS.void;
    icon = ZONE_ICONS.void;
    label = ZONE_LABELS.void;
  } else if (zone) {
    backgroundColor = ZONE_COLORS[zone];
    icon = ZONE_ICONS[zone];
    label = ZONE_LABELS[zone];
  } else {
    backgroundColor = ZONE_COLORS.null;
    icon = ZONE_ICONS.null;
    label = ZONE_LABELS.null;
  }

  const isSelected = selectedZone && zone === selectedZone;
  const isHighlighted = highlightedCells.has(`${y},${x}`);

  return (
    <div
      className={`relative w-full h-full transition-all duration-100 ${
        isVoid
          ? 'cursor-not-allowed opacity-50'
          : 'cursor-crosshair'
      } ${isSelected ? 'ring-2 ring-white ring-offset-2 ring-offset-space-bg' : ''}${
        isHighlighted ? 'ring-2 ring-yellow-500 ring-offset-2 ring-offset-space-bg' : ''
      }`}
      style={{
        backgroundColor: zone ? backgroundColor : backgroundColor + '40',
        borderColor: zone ? 'transparent' : '#333344',
        borderWidth: zone ? 0 : 1,
        borderStyle: 'solid',
        // Ghost overlay when hovered: show a lighter tint of the hovered zone
        ...(hovered && {
          backgroundColor: hovered && selectedZone
            ? ZONE_COLORS[selectedZone] + '80'
            : hovered
              ? '#4a90d980'
              : backgroundColor === ZONE_COLORS.null
                ? ZONE_COLORS.null + '40'
                : backgroundColor,
        }),
      }}
      title={isVoid ? 'Void - cannot paint' : `${label} at ${x},${y}`}
      data-cell={`${x},${y}`}
    >
      <span className="text-xs opacity-80 pointer-events-none">{icon}</span>
      {zone && !isVoid && (
        <div className="absolute -top-10 left-1/2 -translate-x-1/2 px-2 py-1 bg-space-card border border-space-border rounded text-xs whitespace-nowrap opacity-0 transition-opacity pointer-events-none z-10">
          {label}
        </div>
      )}
      {hovered && selectedZone && zone !== selectedZone && zone !== null && zone !== 'void' && (
        <div className="absolute inset-0 border-2 border-white/50 rounded pointer-events-none" />
      )}
      {hovered && selectedZone === null && !isVoid && (
        <div className="absolute inset-0 border-2 border-red-500/50 rounded pointer-events-none" />
      )}
    </div>
  );
});

GridCell.displayName = 'GridCell';
