import { BrandExperience } from "@/components/home/brand-experience";
import { CallToAction } from "@/components/home/call-to-action";
import { CategoryArches } from "@/components/home/category-arches";
import { FeaturedProducts } from "@/components/home/featured-products";
import { Hero } from "@/components/home/hero";
import { Reassurance } from "@/components/home/reassurance";

/**
 * Home page. The header, navigation and footer come from the root layout;
 * this page holds, in order: main banner, content, call to action.
 */
export default function HomePage() {
  return (
    <>
      {/* Main banner */}
      <Hero />

      {/* Content */}
      <CategoryArches />
      <FeaturedProducts />
      <BrandExperience />
      <Reassurance />

      {/* Call to action */}
      <CallToAction />
    </>
  );
}
