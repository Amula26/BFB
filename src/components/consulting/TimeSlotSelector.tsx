import { BOOKING_TIME_SLOTS, POPULAR_TIME_SLOT } from '../../data/consulting';
import styles from './TimeSlotSelector.module.css';

interface TimeSlotSelectorProps {
  selectedSlot: string;
  disabled: boolean;
  onSelect: (slot: string) => void;
}

export function TimeSlotSelector({ selectedSlot, disabled, onSelect }: TimeSlotSelectorProps) {
  return (
    <div>
      <div className={styles.headerRow}>
        <h4 className={styles.heading}>Available time slots</h4>
        {disabled ? <span className={styles.hint}>Choose a date first</span> : null}
      </div>

      <div className={styles.grid} role="group" aria-label="Available time slots">
        {BOOKING_TIME_SLOTS.map((slot) => {
          const isSelected = selectedSlot === slot;
          const isPopular = slot === POPULAR_TIME_SLOT;

          return (
            <button
              key={slot}
              type="button"
              className={[styles.slotBtn, isSelected ? styles.selected : ''].filter(Boolean).join(' ')}
              disabled={disabled}
              aria-pressed={isSelected}
              onClick={() => onSelect(slot)}
            >
              <span>{slot}</span>
              {isSelected ? (
                <span className={styles.slotSub}>Selected</span>
              ) : isPopular ? (
                <span className={styles.slotSub}>Popular</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
