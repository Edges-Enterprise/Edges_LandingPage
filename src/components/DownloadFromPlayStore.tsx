"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { IoLogoGooglePlaystore } from "react-icons/io5";
import { SUPPORT_EMAIL } from "@/constants/support";

export default function DownloadFromPlayStore() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, close]);

  const mailto = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
    "Send me the Edges Network app install link",
  )}`;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-3 rounded-3xl bg-[#D7A77F] px-8 py-3 text-base font-semibold text-[#1a1208] transition-colors hover:bg-[#e3b994] active:scale-[0.99]"
      >
        <IoLogoGooglePlaystore size={22} aria-hidden />
        Download from Play Store
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[130] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) close();
            }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="play-store-coming-soon"
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 340, damping: 28 }}
              className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#101014] p-6 text-center shadow-2xl shadow-black/70"
            >
              <Image
                src="/edgesnetworkicon.png"
                alt="Edges Network"
                width={64}
                height={64}
                className="mx-auto rounded-2xl"
              />
              <h2
                id="play-store-coming-soon"
                className="mt-4 text-lg font-bold text-white"
              >
                Coming soon to Google Play
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-gray-400">
                The Edges Network Android app has been with Google for review
                since the 24th. As soon as it clears review, this button opens
                the Play Store listing.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-gray-400">
                Need it today? Message us and we&apos;ll send you the install
                link directly.
              </p>

              <div className="mt-6 flex flex-col gap-2">
                <a
                  href={mailto}
                  className="rounded-xl bg-[#D7A77F] py-3 text-sm font-semibold text-[#1a1208] transition-colors hover:bg-[#e3b994]"
                >
                  Email me the install link
                </a>
                <button
                  type="button"
                  onClick={close}
                  className="rounded-xl border border-white/10 bg-white/5 py-3 text-sm font-semibold text-gray-200 transition-colors hover:bg-white/10"
                >
                  Got it
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
