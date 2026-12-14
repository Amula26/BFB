import { useSiteShell } from '../../state/SiteContentContext';
import styles from './ConnectSection.module.css';

export function ConnectSection() {
  const { settings } = useSiteShell();

  return (
    <section className={styles.connect} aria-labelledby="connect-heading">
      <h2 id="connect-heading" className={styles.heading}>
        {settings.connectHeading}
      </h2>
      <p className={styles.intro}>{settings.connectIntro}</p>
      <p className={styles.emailLine}>
        {settings.connectEmailPrefix}{' '}
        <a className={styles.emailLink} href={`mailto:${settings.connectEmail}`}>
          {settings.connectEmail}
        </a>
      </p>
    </section>
  );
}
