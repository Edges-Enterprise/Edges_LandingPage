"use client";

// App-wide, themed replacements for window.alert / window.confirm: native
// dialogs render in the operating system's own chrome, which breaks the app's
// look and cannot be styled.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  IoAlertCircle,
  IoCheckmarkCircle,
  IoClose,
  IoInformationCircle,
  IoWarning,
} from "react-icons/io5";

type Variant = "success" | "error" | "info";

interface ToastInput {
  title: string;
  description?: string;
  variant?: Variant;
  duration?: number;
}

interface Toast extends Required<Omit<ToastInput, "description">> {
  id: number;
  description?: string;
}

interface AlertOptions {
  title: string;
  message?: string;
  confirmText?: string;
  variant?: Variant | "warning";
}

interface ConfirmOptions {
  title: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
}

type Dialog =
  | { kind: "alert"; id: number; options: AlertOptions; resolve: () => void }
  | {
      kind: "confirm";
      id: number;
      options: ConfirmOptions;
      resolve: (confirmed: boolean) => void;
    };

interface FeedbackApi {
  toast: (input: ToastInput | string) => void;
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
  alert: (options: AlertOptions | string) => Promise<void>;
  confirm: (options: ConfirmOptions | string) => Promise<boolean>;
}

const FeedbackContext = createContext<FeedbackApi | null>(null);

export function useFeedback() {
  const api = useContext(FeedbackContext);
  if (!api) {
    throw new Error("useFeedback must be used inside <FeedbackProvider>");
  }
  return api;
}

const VARIANT_STYLE: Record<
  Variant,
  { icon: typeof IoCheckmarkCircle; bar: string; text: string }
> = {
  success: {
    icon: IoCheckmarkCircle,
    bar: "bg-emerald-400",
    text: "text-emerald-300",
  },
  error: { icon: IoAlertCircle, bar: "bg-red-500", text: "text-red-300" },
  info: { icon: IoInformationCircle, bar: "bg-[#d7a77f]", text: "text-[#d7a77f]" },
};

export default function FeedbackProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dialogs, setDialogs] = useState<Dialog[]>([]);
  const nextId = useRef(0);
  const toastTimers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const primaryButton = useRef<HTMLButtonElement | null>(null);

  const dismissToast = useCallback((id: number) => {
    const timer = toastTimers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      toastTimers.current.delete(id);
    }
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const toast = useCallback(
    (input: ToastInput | string) => {
      const data: ToastInput = typeof input === "string" ? { title: input } : input;
      const id = nextId.current++;
      const variant = data.variant ?? "info";
      setToasts((current) => [
        ...current.slice(-2),
        {
          id,
          title: data.title,
          description: data.description,
          variant,
          duration: data.duration ?? (variant === "error" ? 6000 : 4500),
        },
      ]);
      toastTimers.current.set(
        id,
        setTimeout(() => dismissToast(id), data.duration ?? (variant === "error" ? 6000 : 4500)),
      );
    },
    [dismissToast],
  );

  const alert = useCallback(
    (options: AlertOptions | string) =>
      new Promise<void>((resolve) => {
        const normalized =
          typeof options === "string" ? { title: options } : options;
        setDialogs((current) => [
          ...current,
          { kind: "alert", id: nextId.current++, options: normalized, resolve },
        ]);
      }),
    [],
  );

  const confirm = useCallback(
    (options: ConfirmOptions | string) =>
      new Promise<boolean>((resolve) => {
        const normalized =
          typeof options === "string" ? { title: options } : options;
        setDialogs((current) => [
          ...current,
          { kind: "confirm", id: nextId.current++, options: normalized, resolve },
        ]);
      }),
    [],
  );

  const api = useMemo<FeedbackApi>(
    () => ({
      toast,
      success: (title, description) => toast({ title, description, variant: "success" }),
      error: (title, description) => toast({ title, description, variant: "error" }),
      info: (title, description) => toast({ title, description, variant: "info" }),
      alert,
      confirm,
    }),
    [toast, alert, confirm],
  );

  const active = dialogs[0];

  const settle = useCallback((confirmed: boolean) => {
    setDialogs((current) => {
      const [head, ...rest] = current;
      if (!head) return current;
      if (head.kind === "confirm") head.resolve(confirmed);
      else head.resolve();
      return rest;
    });
  }, []);

  useEffect(() => {
    if (!active) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    primaryButton.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") settle(false);
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [active, settle]);

  useEffect(
    () => () => {
      toastTimers.current.forEach((timer) => clearTimeout(timer));
      toastTimers.current.clear();
    },
    [],
  );

  return (
    <FeedbackContext.Provider value={api}>
      {children}

      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[120] flex flex-col items-center gap-2 p-4 sm:items-end sm:p-6"
      >
        <AnimatePresence initial={false}>
          {toasts.map((item) => {
            const style = VARIANT_STYLE[item.variant];
            const Icon = style.icon;
            return (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: 16, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.98 }}
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
                role={item.variant === "error" ? "alert" : "status"}
                className="pointer-events-auto w-full max-w-sm overflow-hidden rounded-2xl border border-white/10 bg-[#101014]/95 shadow-2xl shadow-black/60 backdrop-blur"
              >
                <div className="flex items-start gap-3 p-4">
                  <span className={`mt-1 h-8 w-1 shrink-0 rounded-full ${style.bar}`} />
                  <Icon size={22} className={`mt-0.5 shrink-0 ${style.text}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white">{item.title}</p>
                    {item.description && (
                      <p className="mt-1 text-sm leading-relaxed text-gray-400">
                        {item.description}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="Dismiss notification"
                    onClick={() => dismissToast(item.id)}
                    className="shrink-0 rounded-lg p-1 text-gray-500 transition-colors hover:bg-white/5 hover:text-white"
                  >
                    <IoClose size={18} />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {active && (
          <motion.div
            key={active.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[130] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) settle(false);
            }}
          >
            <motion.div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby={`feedback-title-${active.id}`}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 340, damping: 28 }}
              className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#101014] p-6 shadow-2xl shadow-black/70"
            >
              <DialogBody dialog={active} />

              <div className="mt-6 flex gap-3">
                {active.kind === "confirm" && (
                  <button
                    type="button"
                    onClick={() => settle(false)}
                    className="flex-1 rounded-xl border border-white/10 bg-white/5 py-3 text-sm font-semibold text-gray-200 transition-colors hover:bg-white/10"
                  >
                    {active.options.cancelText ?? "Cancel"}
                  </button>
                )}
                <button
                  ref={primaryButton}
                  type="button"
                  onClick={() => settle(true)}
                  className={`flex-1 rounded-xl py-3 text-sm font-semibold transition-colors ${
                    active.kind === "confirm" && active.options.destructive
                      ? "bg-red-600 text-white hover:bg-red-500"
                      : "bg-[#d7a77f] text-[#1a1208] hover:bg-[#e3b994]"
                  }`}
                >
                  {active.kind === "confirm"
                    ? active.options.confirmText ?? "Confirm"
                    : active.options.confirmText ?? "Got it"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </FeedbackContext.Provider>
  );
}

function DialogBody({ dialog }: { dialog: Dialog }) {
  const { options } = dialog;
  const variant: Variant | "warning" =
    dialog.kind === "confirm"
      ? dialog.options.destructive
        ? "warning"
        : "info"
      : dialog.options.variant ?? "info";

  const Icon =
    variant === "warning" ? IoWarning : VARIANT_STYLE[variant].icon;
  const tone =
    variant === "warning" ? "text-amber-300" : VARIANT_STYLE[variant].text;
  const ring =
    variant === "warning"
      ? "bg-amber-400/10 border-amber-400/20"
      : variant === "success"
        ? "bg-emerald-400/10 border-emerald-400/20"
        : variant === "error"
          ? "bg-red-500/10 border-red-500/20"
          : "bg-[#d7a77f]/10 border-[#d7a77f]/20";

  return (
    <div className="text-center">
      <div
        className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border ${ring}`}
      >
        <Icon size={28} className={tone} />
      </div>
      <h2
        id={`feedback-title-${dialog.id}`}
        className="mt-4 text-lg font-bold text-white"
      >
        {options.title}
      </h2>
      {"message" in options && options.message && (
        <p className="mt-2 text-sm leading-relaxed text-gray-400">
          {options.message}
        </p>
      )}
    </div>
  );
}
