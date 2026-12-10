import styles from './Stepper.module.css';

export interface StepItem {
  step: number;
  label: string;
}

interface StepperProps {
  steps: StepItem[];
  currentStep: number;
}

export function Stepper({ steps, currentStep }: StepperProps) {
  return (
    <ol className={styles.stepper} aria-label="Booking progress">
      {steps.map(({ step, label }) => {
        const isCurrent = step === currentStep;
        const isCompleted = step < currentStep;
        const stateClass = isCurrent ? styles.active : isCompleted ? styles.completed : '';

        return (
          <li
            key={step}
            className={[styles.step, stateClass].filter(Boolean).join(' ')}
            aria-current={isCurrent ? 'step' : undefined}
          >
            <span className={styles.badge} aria-hidden="true">
              {isCompleted ? '✓' : step}
            </span>
            <span>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
