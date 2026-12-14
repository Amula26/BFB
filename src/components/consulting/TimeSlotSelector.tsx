import type { AvailabilitySlot } from '../../services/bookingService';
import type { UiCopyMap } from '../../types/cms';
import styles from './TimeSlotSelector.module.css';

interface TimeSlotSelectorProps {
  heading: string;
  hintText: string;
  slots: AvailabilitySlot[];
  selectedSlot: string;
  disabled: boolean;
  loading?: boolean;
  uiCopy: UiCopyMap;
  onSelect: (slotLabel: string) => void;
}

export function TimeSlotSelector({
  heading,
  hintText,
  slots,
  selectedSlot,
  disabled,
  loading = false,
  uiCopy,
  onSelect,
}: TimeSlotSelectorProps) {
  const showEmptyClosedNote =
    !disabled && !loading && slots.length > 0 && slots.every((s) => !s.isAvailable);

  return (
    <div>
      <div className={styles.headerRow}>
        <h4 className={styles.heading}>{heading}</h4>
        {loading ? (
          <span className={styles.hint}>{uiCopy.slotCheckingHint}</span>
        ) : disabled ? (
          <span className={styles.hint}>{hintText}</span>
        ) : showEmptyClosedNote ? (
          <span className={styles.hint}>{uiCopy.slotClosedHint}</span>
        ) : null}
      </div>

      <div className={styles.grid} role="group" aria-label={heading}>
        {slots.map((slot) => {
          const isSelected = selectedSlot === slot.label;
          const slotDisabled = disabled || loading || !slot.isAvailable;

          return (
            <button
              key={slot.slotTime}
              type="button"
              className={[styles.slotBtn, isSelected ? styles.selected : ''].filter(Boolean).join(' ')}
              disabled={slotDisabled}
              aria-pressed={isSelected}
              onClick={() => onSelect(slot.label)}
            >
              <span>{slot.label}</span>
              {isSelected ? (
                <span className={styles.slotSub}>{uiCopy.slotSelectedLabel}</span>
              ) : !slot.isAvailable && !disabled ? (
                <span className={styles.slotSub}>
                  {slot.reason === 'booked'
                    ? uiCopy.slotBookedLabel
                    : uiCopy.slotUnavailableLabel}
                </span>
              ) : slot.isPopular ? (
                <span className={styles.slotSub}>{uiCopy.slotPopularLabel}</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
