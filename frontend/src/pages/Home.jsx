import { Nav } from "@/components/Nav";
import { Hero } from "@/components/Hero";
import { Marquee } from "@/components/Marquee";
import { Manifesto } from "@/components/Manifesto";
import { PrayerTimes } from "@/components/PrayerTimes";
import { Programs } from "@/components/Programs";
import { Agenda } from "@/components/Agenda";
import { News } from "@/components/News";
import { Gallery } from "@/components/Gallery";
import { Donation } from "@/components/Donation";
import { Contact } from "@/components/Contact";
import { Footer } from "@/components/Footer";
import { WhatsAppFloating } from "@/components/WhatsAppFloating";

export default function Home() {
  return (
    <main className="bg-sand-50" data-testid="home-page">
      <Nav />
      <Hero />
      <Marquee />
      <Manifesto />
      <PrayerTimes />
      <Programs />
      <Agenda />
      <News />
      <Gallery />
      <Donation />
      <Contact />
      <Footer />
      <WhatsAppFloating />
    </main>
  );
}
