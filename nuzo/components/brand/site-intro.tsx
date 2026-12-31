import { ArchMark } from "./logo";

/**
 * Opening animation on arrival: the arch monogram, then the NUZO wordmark and the
 * baseline, before the veil lifts. Plays on every full page load (arrival, reload),
 * not on in-site navigation, since the root layout stays mounted. Pure CSS (see
 * .site-intro in globals.css): it starts with the first paint and never blocks
 * clicks once it has faded.
 */
export function SiteIntro() {
  return (
    <div aria-hidden="true" className="site-intro fixed inset-0 z-[200] flex items-center justify-center bg-cream">
      <div className="flex flex-col items-center text-ink-soft">
        <ArchMark className="site-intro-mark h-24 w-auto text-ink sm:h-28" />
        <span className="site-intro-name mt-5 pl-[0.34em] font-display text-6xl leading-none font-medium tracking-[0.34em] sm:text-7xl">
          NUZO
        </span>
        <span className="site-intro-baseline mt-5 flex items-center gap-4 text-[0.68rem] tracking-[0.38em] uppercase">
          <span className="h-px w-12 bg-current opacity-60" />
          <span className="pl-[0.38em]">Rangement & Beauté</span>
          <span className="h-px w-12 bg-current opacity-60" />
        </span>
      </div>
    </div>
  );
}
