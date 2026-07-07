import type { Metadata } from "next";
import Backdrop from "./Backdrop";
import Nav from "./Nav";
import Hero from "./Hero";
import HeroArt from "./HeroArt";
import HubGrid from "./HubGrid";
import SectionLabel from "./SectionLabel";

// Unlisted by design — there is intentionally no nav/footer link to this section.
// Keep it out of search results for now; flip these to true if it ever goes public.
export const metadata: Metadata = {
  title: "The Break Room",
  description:
    "A no-consequences corner of the internet. Take a break, blow off steam, get back to your day.",
  robots: { index: false, follow: false },
};

export default function BreakRoomPage() {
  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-[#100702] text-white">
      <Backdrop />
      <Nav />

      <section className="container relative z-10 mx-auto pt-24 pb-16">
        {/* header: hero text left, animated vibe dial fills the space on the right */}
        <div className="grid items-center gap-8 lg:grid-cols-[1fr_minmax(0,300px)]">
          <Hero />
          <div className="hidden lg:block">
            <HeroArt />
          </div>
        </div>

        <div className="mt-10">
          <SectionLabel />
          <HubGrid />
        </div>
      </section>
    </main>
  );
}
