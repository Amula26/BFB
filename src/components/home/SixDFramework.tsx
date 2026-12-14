import { useSiteShell } from '../../state/SiteContentContext';
import type { ProcessStage, ProcessStageKey } from '../../types/cms';
import { RemoteSvgIcon } from '../ui/RemoteSvgIcon';
import styles from './SixDFramework.module.css';

function StageIcon({ id }: { id: ProcessStageKey }) {
  switch (id) {
    case 'discover':
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="20" cy="20" r="12" />
          <path d="m29 29 11 11" />
        </svg>
      );
    case 'define':
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="21" cy="25" r="14" />
          <circle cx="21" cy="25" r="8" />
          <circle cx="21" cy="25" r="2" />
          <path d="m26 20 15-15m-10 0h10v10" />
        </svg>
      );
    case 'design':
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="m24 5 19 10-19 10L5 15zM5 24l19 10 19-10M5 33l19 10 19-10" />
        </svg>
      );
    case 'demo':
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M7 34h34l-4-6H11zM13 28V9h22v19" />
          <path d="m21 14 9 5-9 5z" />
        </svg>
      );
    case 'development':
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="m17 10-10 14 10 14M31 10l10 14-10 14M27 7l-6 34" />
        </svg>
      );
    case 'delivery':
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M27 7c7-4 13-3 15-2 1 2 2 8-2 15L25 35l-12-12z" />
          <path d="m13 23-7 2-3 9 11-5M25 35l-2 8-9 3 3-11" />
          <circle cx="31" cy="15" r="3" />
        </svg>
      );
  }
}

interface SixDFrameworkProps {
  stages: ProcessStage[];
}

export function SixDFramework({ stages }: SixDFrameworkProps) {
  const { settings } = useSiteShell();
  const useStorage = settings.uiCopy.mediaBaseMode === 'supabase_storage';

  return (
    <section className="section" aria-labelledby="work-heading">
      <div className={styles.sectionHead}>
        <h2 id="work-heading" className="section-title">
          {settings.workSectionTitle}
        </h2>
      </div>

      <div className={styles.process} aria-label={settings.workSectionTitle}>
        {stages.map((stage) => (
          <article key={stage.id} className={styles.step}>
            <div className={styles.visual}>
              <span className={styles.badge} aria-hidden="true">
                {stage.step}
              </span>
              <span className={styles.iconTile} aria-hidden="true">
                <RemoteSvgIcon
                  asset={stage.iconAsset}
                  useStorage={useStorage}
                  size={30}
                  color="var(--color-text)"
                  fallback={<StageIcon id={stage.id} />}
                />
              </span>
            </div>
            <h3 className={styles.title}>{stage.title}</h3>
            <p className={styles.description}>{stage.description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
