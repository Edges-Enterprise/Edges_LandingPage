import { IoLogoGooglePlaystore } from "react-icons/io5";
import { PLAY_STORE_URL } from "@/constants";

export default function DownloadFromPlayStore() {
  return (
    <a
      href={PLAY_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-3 rounded-3xl bg-[#D7A77F] px-8 py-3 text-base font-semibold text-[#1a1208] transition-colors hover:bg-[#e3b994] active:scale-[0.99]"
    >
      <IoLogoGooglePlaystore size={22} aria-hidden />
      Download from Play Store
    </a>
  );
}
