import type { ZoneType } from '../types';
import { GOV_COLORS, ZONE_LABELS } from '../constants';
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
    backgroundColor = GOV_COLORS.zone.void;
    icon = GOV_COLORS.zoneIcon.void;
    label = ZONE_LABELS.void;
  } else if (zone) {
    backgroundColor = GOV_COLORS.zone[zone];
    icon = GOV_COLORS.zoneIcon[zone];
    label = ZONE_LABELS[zone];
  } else {
    backgroundColor = GOV_COLORS.zone.empty;
    icon = GOV_COLORS.zoneIcon.empty;
    label = ZONE_LABELS.empty;
  }

  const isSelected = selectedZone && zone === selectedZone;

  return (
    <div
      className={`relative w-full h-full transition-all duration-100 ${
        isVoid
          ? 'cursor-not-allowed opacity-50'
          : 'cursor-crosshair'
      } ${isSelected ? 'ring-2 ring-blue-600 ring-offset-2 ring-offset-white' : ''} ${highlighted ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-white' : ''}`}
      style={{
        backgroundColor: zone ? backgroundColor : backgroundColor + '40',
        borderColor: zone ? 'transparent' : '#E2E8F0',
        borderWidth: zone ? 0 : 1,
        borderStyle: 'solid',
      }}
      title={isVoid ? 'Void - cannot paint' : `${label} at ${x},${y}`}
      data-cell={`${x},${y}`}
    >
      <span className="text-xs opacity-80 pointer-events-none">{icon}</span>
      {zone && !isVoid && (
        <div className="absolute -top-10 left-1/2 -translate-x-1/2 px-2 py-1 bg-white border border-gray-300 rounded text-xs whitespace-nowrap opacity-0 transition-opacity pointer-events-none z-10 shadow-sm">
          {label}
        </div>
      )}
      {highlighted && (
        <div className="absolute inset-0 border-2 rounded pointer-events-none" style={{ borderColor: '#F59E0B' }}>
          <div className="absolute inset-1 border-2 rounded" style={{ borderColor: '#F59E0B', animation: 'pulse 1.5s ease-in-out infinite' }} />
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
    @keyframes pulse {
      0% { transform: scale(1); opacity: 0.8; }
      50% { transform: scale(1.1); opacity: 0.4; }
      100% { transform: scale(1); opacity: 0.8; }
    }
  `;
  document.head.appendChild(style);
}