import { BrandExperience } from "@/components/home/brand-experience";
import { CallToAction } from "@/components/home/call-to-action";
import { FeaturedProducts } from "@/components/home/featured-products";
import { Hero } from "@/components/home/hero";
import { WhyNuzo } from "@/components/home/why-nuzo";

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
      <WhyNuzo />
      <FeaturedProducts />
      <BrandExperience />

      {/* Call to action */}
      <CallToAction />
    </>
  );
}
