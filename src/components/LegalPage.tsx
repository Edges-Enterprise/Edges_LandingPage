import Header from "@/components/Header";
import Footer from "@/components/Footer";
import {
  LEGAL_LAST_UPDATED,
  SUPPORT_EMAIL,
  SUPPORT_WHATSAPP,
  SUPPORT_WHATSAPP_LINK,
} from "@/constants/support";

export default function LegalPage({
  eyebrow,
  title,
  intro,
  updated = LEGAL_LAST_UPDATED,
  children,
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  updated?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-black">
      <Header />
      <main className="mx-auto w-full max-w-3xl px-4 pb-24 pt-10">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D7A77F]">
          {eyebrow}
        </p>
        <h1 className="mt-3 text-3xl font-bold leading-tight text-white md:text-4xl">
          {title}
        </h1>
        {intro && (
          <p className="mt-4 text-sm leading-relaxed text-gray-400 md:text-base">
            {intro}
          </p>
        )}
        <p className="mt-4 text-xs text-gray-500">Last updated {updated}</p>

        <div className="mt-10 space-y-5">{children}</div>

        <ContactStrip />
      </main>
      <Footer />
    </div>
  );
}

export function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#0b0b0e] p-5 md:p-6">
      <h2 className="text-base font-semibold text-[#D7A77F] md:text-lg">
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-gray-300">
        {children}
      </div>
    </section>
  );
}

export function Bullets({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item, index) => (
        <li key={index} className="flex gap-3">
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D7A77F]" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function ContactStrip() {
  return (
    <div className="mt-12 rounded-2xl border border-[#D7A77F]/30 bg-[#120d08] p-5 md:p-6">
      <h2 className="text-base font-semibold text-white md:text-lg">
        Questions about this page?
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-gray-400">
        Our customer care desk replies within 3 business days.
      </p>
      <div className="mt-4 flex flex-col gap-2 text-sm sm:flex-row sm:gap-6">
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="font-semibold text-[#D7A77F] hover:text-[#e3b994]"
        >
          {SUPPORT_EMAIL}
        </a>
        <a
          href={SUPPORT_WHATSAPP_LINK}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-[#D7A77F] hover:text-[#e3b994]"
        >
          WhatsApp {SUPPORT_WHATSAPP}
        </a>
      </div>
    </div>
  );
}
