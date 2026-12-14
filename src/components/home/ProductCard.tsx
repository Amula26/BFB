import type { ProductItem } from '../../types/cms';
import { StatusPill } from '../ui/StatusPill';
import styles from './ProductCard.module.css';

interface ProductCardProps {
  product: ProductItem;
}

export function ProductCard({ product }: ProductCardProps) {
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
        </div>
      </div>
    </article>
  );
}
