import { Link } from 'react-router-dom';
import type { ProductItem } from '../../types/cms';
import { StatusPill } from '../ui/StatusPill';
import styles from './ProductCard.module.css';

interface ProductCardProps {
  product: ProductItem;
}

export function ProductCard({ product }: ProductCardProps) {
  const hasCta = Boolean(product.ctaLabel?.trim() && product.ctaHref?.trim());
  const isInternal = hasCta && product.ctaHref!.startsWith('/');

  return (
    <article className={styles.card}>
      <div
        className={[styles.artwork, product.hasLightTile ? styles.artworkTile : '']
          .filter(Boolean)
          .join(' ')}
      >
        <img
          src={product.imageSrc}
          alt={product.imageAlt}
          width={product.imageWidth}
          height={product.imageHeight}
          loading="lazy"
        />
      </div>

      <div className={styles.body}>
        <h3 className={styles.title}>{product.name}</h3>
        <p className={styles.description}>{product.description}</p>
        <div className={styles.statusWrap}>
          <StatusPill label={product.status} tone={product.statusTone} />
          {hasCta ? (
            isInternal ? (
              <Link className={styles.ctaLink} to={product.ctaHref!}>
                {product.ctaLabel} →
              </Link>
            ) : (
              <a
                className={styles.ctaLink}
                href={product.ctaHref!}
                target="_blank"
                rel="noopener noreferrer"
              >
                {product.ctaLabel} ↗
              </a>
            )
          ) : null}
        </div>
      </div>
    </article>
  );
}
