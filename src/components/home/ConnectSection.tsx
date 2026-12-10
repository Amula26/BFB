import { CONTACT_INFO } from '../../data/products';
import styles from './ConnectSection.module.css';

export function ConnectSection() {
  return (
    <section className={styles.connect} aria-labelledby="connect-heading">
      <h2 id="connect-heading" className={styles.heading}>
        {CONTACT_INFO.heading}
      </h2>
      <p className={styles.intro}>{CONTACT_INFO.intro}</p>
      <p className={styles.emailLine}>
        Email me at{' '}
        <a className={styles.emailLink} href={`mailto:${CONTACT_INFO.email}`}>
          {CONTACT_INFO.email}
        </a>
      </p>
    </section>
  );
}
