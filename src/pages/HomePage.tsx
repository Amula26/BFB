import { ConnectSection } from '../components/home/ConnectSection';
import { HeroSection } from '../components/home/HeroSection';
import { ProductCard } from '../components/home/ProductCard';
import productGridStyles from '../components/home/ProductCard.module.css';
import { SixDFramework } from '../components/home/SixDFramework';
import { SectionFeedback } from '../components/ui/SectionFeedback';
import { useHomeContent, useSiteShell } from '../state/SiteContentContext';
import styles from './HomePage.module.css';

export function HomePage() {
  const { settings } = useSiteShell();
  const { data, status, error, reload } = useHomeContent();

  if (status === 'loading' || status === 'idle') {
    return (
      <div className="page">
        <HeroSection trustBenefits={[]} />
        <SectionFeedback mode="loading" message={settings.uiCopy.loadingApp} />
      </div>
    );
  }

  if (status === 'error' || !data) {
    return (
      <div className="page">
        <HeroSection trustBenefits={[]} />
        <SectionFeedback
          mode="error"
          message={error || settings.uiCopy.errorHeading}
          retryLabel={settings.uiCopy.errorRetry}
          onRetry={reload}
        />
      </div>
    );
  }

  return (
    <div className="page">
      <HeroSection trustBenefits={data.heroTrustBenefits} />

      <section className="section" id="our-products" aria-labelledby="products-heading">
        <div className={styles.sectionHead}>
          <h2 id="products-heading" className="section-title">
            {settings.productsSectionTitle}
          </h2>
        </div>

        <div className={productGridStyles.grid}>
          {data.products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      <SixDFramework stages={data.workStages} />

      <ConnectSection />
    </div>
  );
}
