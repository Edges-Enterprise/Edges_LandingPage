import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import {
  LEGAL_LAST_UPDATED,
  SUPPORT_EMAIL,
  SUPPORT_WHATSAPP,
  SUPPORT_WHATSAPP_LINK,
} from "@/constants/support";

export const metadata: Metadata = {
  title: { absolute: "Contact Us - Edges Network" },
  description:
    "Reach the Edges Network customer care desk by email or WhatsApp. Replies within 3 business days; deposits missing after 3 hours are traced.",
  alternates: { canonical: "/contact" },
};

const channels = [
  {
    label: "Email",
    value: SUPPORT_EMAIL,
    href: `mailto:${SUPPORT_EMAIL}`,
    hint: "Best for account deletion, refunds and anything you need in writing.",
  },
  {
    label: "WhatsApp",
    value: SUPPORT_WHATSAPP,
    href: SUPPORT_WHATSAPP_LINK,
    hint: "Fastest for failed transactions and deposits that have not landed.",
  },
];

const expectations = [
  {
    title: "3 business days",
    body: "Our customer care desk replies to every message within 3 business days.",
  },
  {
    title: "Deposits: 3 hours",
    body: "A deposit normally lands in your wallet within 3 hours. If it has not after 3 hours, send us the payment reference and we will trace it.",
  },
  {
    title: "Failed orders",
    body: "Genuinely failed transactions are refunded to your wallet. If a refund looks missing, report it within 7 days with the transaction reference.",
  },
];

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-black">
      <Header />
      <main className="mx-auto w-full max-w-3xl px-4 pb-24 pt-10">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D7A77F]">
          Edges Network · Support
        </p>
        <h1 className="mt-3 text-3xl font-bold leading-tight text-white md:text-4xl">
          Contact us
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-gray-400 md:text-base">
          Talk to a person, not a form. Reach the customer care desk on email or
          WhatsApp and we will pick it up within 3 business days.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {channels.map((channel) => (
            <a
              key={channel.label}
              href={channel.href}
              target={channel.href.startsWith("http") ? "_blank" : undefined}
              rel={channel.href.startsWith("http") ? "noopener noreferrer" : undefined}
              className="group rounded-2xl border border-white/10 bg-[#0b0b0e] p-5 transition-colors hover:border-[#D7A77F]/40"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">
                {channel.label}
              </p>
              <p className="mt-2 text-base font-semibold text-[#D7A77F] group-hover:text-[#e3b994]">
                {channel.value}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-gray-400">
                {channel.hint}
              </p>
            </a>
          ))}
        </div>

        <div className="mt-10 space-y-4">
          {expectations.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-white/10 bg-[#0b0b0e] p-5"
            >
              <p className="text-base font-semibold text-white">{item.title}</p>
              <p className="mt-2 text-sm leading-relaxed text-gray-400">
                {item.body}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-2xl border border-[#D7A77F]/30 bg-[#120d08] p-5">
          <h2 className="text-base font-semibold text-white">
            Before you write to us
          </h2>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-gray-300">
            <li>• The transaction reference or the amount and time of the payment.</li>
            <li>• The phone number, meter number or smartcard number you paid for.</li>
            <li>• The email address on your Edges Network account.</li>
          </ul>
          <p className="mt-3 text-sm leading-relaxed text-gray-400">
            Those three details usually let us fix an issue on the first reply.
          </p>
        </div>

        <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <Link href="/terms" className="text-[#D7A77F] hover:text-[#e3b994]">
            Terms of Service
          </Link>
          <Link href="/privacy" className="text-[#D7A77F] hover:text-[#e3b994]">
            Privacy Policy
          </Link>
        </div>
        <p className="mt-6 text-xs text-gray-500">
          Policies last updated {LEGAL_LAST_UPDATED}.
        </p>
      </main>
      <Footer />
    </div>
  );
}
