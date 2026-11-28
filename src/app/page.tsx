import { Metadata } from "next";
import Hero from '@/components/Hero';
import Features from '@/components/Features';
import Footer from '@/components/Footer';
import Header from '@/components/Header';

export const metadata: Metadata = {
  title: {
    absolute:
      "Edges Network - Nigeria's #1 Platform for Data Bundles & Airtime | Download Now",
  },
  description:
    "Download Edges Network app for MTN, Airtel, Glo, and 9mobile data bundles in Nigeria. Get discounted airtime, pay utility bills, and buy WAEC/NECO pins instantly. Save up to 60% with guaranteed delivery.",
  alternates: { canonical: "/" },
};

export default function LandingPage() {
  return (
      <div className="min-h-screen bg-black dark:bg-black text-gray-900 dark:text-white transition-colors duration-300">
        <Header />
        <Hero />
        <Features />
        <Footer />
      </div>
  );
}
