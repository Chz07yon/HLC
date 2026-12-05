import type { ZoneType } from '../types';
import { ZONE_COLORS, ZONE_LABELS, ZONE_ICONS } from '../constants';
import { useLayoutStore } from '../store/useLayoutStore';
import { memo } from 'react';

interface GridCellProps {
  x: number;
  y: number;
  zone: ZoneType | null | 'void';
  highlighted?: boolean;
}

export const GridCell = memo(function GridCell({ x, y, zone, highlighted = false }: GridCellProps) {
  const { selectedZone } = useLayoutStore();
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

  return (
    <div
      className={`relative w-full h-full transition-all duration-100 ${
        isVoid
          ? 'cursor-not-allowed opacity-50'
          : 'cursor-crosshair'
      } ${isSelected ? 'ring-2 ring-white ring-offset-2 ring-offset-space-bg' : ''} ${highlighted ? 'highlighted-cell' : ''}`}
      style={{
        backgroundColor: zone ? backgroundColor : backgroundColor + '40',
        borderColor: zone ? 'transparent' : '#333344',
        borderWidth: zone ? 0 : 1,
        borderStyle: 'solid',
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
      {highlighted && (
        <div className="absolute inset-0 border-2 rounded pointer-events-none" style={{ borderColor: '#f39c12' }}>
          <div className="absolute inset-1 border-2 rounded" style={{ borderColor: '#f39c12', animation: 'pulse-ring 1.5s ease-out infinite' }} />
        </div>
      )}
    </div>
  );
});

GridCell.displayName = 'GridCell';

// Add CSS for pulse animation
if (typeof document !== 'undefined' && !document.getElementById('grid-cell-styles')) {
  const style = document.createElement('style');
  style.id = 'grid-cell-styles';
  style.textContent = `
    @keyframes pulse-ring {
      0% { transform: scale(1); opacity: 0.8; }
      50% { transform: scale(1.1); opacity: 0.4; }
      100% { transform: scale(1); opacity: 0.8; }
    }
    .highlighted-cell {
      position: relative;
      z-index: 10;
    }
  `;
  document.head.appendChild(style);
}