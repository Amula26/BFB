import type { ProductItem } from '../../data/products';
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
          width={112}
          height={112}
          loading="lazy"
        />
      </div>

      <div className={styles.body}>
        <h3 className={styles.title}>{product.name}</h3>
        <p className={styles.description}>{product.description}</p>
        <div className={styles.statusWrap}>
          <StatusPill label={product.status} tone="brand" />
        </div>
      </div>
    </article>
  );
}
