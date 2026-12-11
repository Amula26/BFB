import { ConnectSection } from '../components/home/ConnectSection';
import { HeroSection } from '../components/home/HeroSection';
import { ProductCard } from '../components/home/ProductCard';
import productGridStyles from '../components/home/ProductCard.module.css';
import { SixDFramework } from '../components/home/SixDFramework';
import { UPCOMING_PRODUCTS } from '../data/products';
import styles from './HomePage.module.css';

export function HomePage() {
  return (
    <div className="page">
      <HeroSection />

      <section className="section" id="our-products" aria-labelledby="products-heading">
        <div className={styles.sectionHead}>
          <h2 id="products-heading" className="section-title">
            Upcoming Apps
          </h2>
        </div>

        <div className={productGridStyles.grid}>
          {UPCOMING_PRODUCTS.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      <SixDFramework />

      <ConnectSection />
    </div>
  );
}
