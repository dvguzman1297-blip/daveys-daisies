"use client";

import confetti from "canvas-confetti";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Mail,
  MessageCircle,
  RectangleHorizontal,
  RectangleVertical,
  Send,
  Share2,
  X,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef, useState } from "react";
import { downloadBlob, renderPostcard, type PostcardOrientation } from "@/lib/keepsake";
import type { BouquetFlower, EmailOutcome, VaseStyle } from "@/types/bouquet";

interface ShareModalProps {
  open: boolean;
  url: string;
  recipientName: string;
  /** How the letter is signed: already the nickname when sending anonymously. */
  senderName: string;
  /** The bouquet, drawn onto the shareable postcard. */
  flowers: BouquetFlower[];
  vase: VaseStyle;
  /** What happened when we tried to email the recipient, if the sender asked us to. */
  email?: EmailOutcome | null;
  onClose: () => void;
}

type Postcard = { file: File; src: string } | { failed: true };

const ORIENTATIONS: { id: PostcardOrientation; label: string; icon: typeof RectangleVertical }[] = [
  { id: "portrait", label: "Portrait", icon: RectangleVertical },
  { id: "landscape", label: "Landscape", icon: RectangleHorizontal },
];

const PETAL_COLORS = ["#f3bfc8", "#fbe49e", "#b9cbb0", "#ffffff", "#e48a9b"];

export function ShareModal({ open, url, recipientName, senderName, flowers, vase, email, onClose }: ShareModalProps) {
  const [copied, setCopied] = useState(false);
  // Portrait first: most people share from, and look at, a phone.
  const [orientation, setOrientation] = useState<PostcardOrientation>("portrait");
  const [postcards, setPostcards] = useState<Record<string, Postcard>>({});
  const madeUrls = useRef<string[]>([]);
  const closeRef = useRef<HTMLButtonElement>(null);
  // The modal only renders after a client interaction, so reading navigator here is hydration-safe.
  const canNativeShare = typeof navigator !== "undefined" && "share" in navigator;

  const text = `I made a bouquet for you, ${recipientName} 💐`;

  // Postcards are drawn as soon as the modal opens (the one on show first, then the other
  // orientation), so one is ready when tapped: browsers, Safari especially, only open the
  // share sheet straight after a tap, not after a wait.
  const bouquetKey = `${url}|${recipientName}|${senderName}|${vase}|${flowers.map((f) => `${f.id}:${f.count}`).join()}`;
  const keyFor = (o: PostcardOrientation) => `${bouquetKey}|${o}`;
  const pending = [orientation, orientation === "portrait" ? "landscape" : "portrait"].find(
    (o) => !postcards[`${bouquetKey}|${o}`],
  ) as PostcardOrientation | undefined;
  useEffect(() => {
    if (!open || !url || !pending) return;
    let cancelled = false;
    const key = `${bouquetKey}|${pending}`;
    renderPostcard({ flowers, vase, to: recipientName, from: senderName, url, orientation: pending })
      .then((blob) => {
        if (cancelled) return;
        const src = URL.createObjectURL(blob);
        madeUrls.current.push(src);
        const name = recipientName.trim().replace(/[^\w-]+/g, "-") || "you";
        const file = new File([blob], `a-bouquet-for-${name}-${pending}.png`, { type: "image/png" });
        setPostcards((all) => ({ ...all, [key]: { file, src } }));
      })
      .catch(() => {
        if (!cancelled) setPostcards((all) => ({ ...all, [key]: { failed: true } }));
      });
    return () => {
      cancelled = true;
    };
  }, [open, url, recipientName, senderName, vase, flowers, bouquetKey, pending]);
  useEffect(() => () => madeUrls.current.forEach((u) => URL.revokeObjectURL(u)), []);
  const card = postcards[keyFor(orientation)];
  const ready = card && "file" in card ? card : null;
  // Phones can hand an image to WhatsApp, Messages and the like; desktops get a download instead.
  const canShareFiles =
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [new File([""], "postcard.png", { type: "image/png" })] });

  const sharePostcard = async () => {
    if (!ready) return;
    if (canShareFiles) {
      // The QR code on the card carries the link, in case the app the card goes to drops the text.
      await navigator.share({ files: [ready.file], title: "A bouquet for you", text: `${text} ${url}` }).catch(() => {});
    } else {
      downloadBlob(ready.file, ready.file.name);
    }
  };
  const enc = encodeURIComponent;
  const fbAppId = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID;
  const links = [
    {
      label: "WhatsApp",
      href: `https://wa.me/?text=${enc(`${text} ${url}`)}`,
      icon: MessageCircle,
      className: "bg-[#25D366]/15 text-[#128C4B] hover:bg-[#25D366]/25",
    },
    {
      label: "X / Twitter",
      href: `https://twitter.com/intent/tweet?text=${enc(text)}&url=${enc(url)}`,
      icon: XLogo,
      className: "bg-ink/10 text-ink hover:bg-ink/15",
    },
    {
      label: "Messenger",
      // The web Send dialog requires a Facebook App ID; otherwise fall back to the mobile app scheme.
      href: fbAppId
        ? `https://www.facebook.com/dialog/send?app_id=${fbAppId}&link=${enc(url)}&redirect_uri=${enc(url)}`
        : `fb-messenger://share/?link=${enc(url)}`,
      icon: Send,
      className: "bg-[#0084FF]/15 text-[#0062C2] hover:bg-[#0084FF]/25",
    },
  ];

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();

    const burst = (originX: number) =>
      confetti({
        particleCount: 70,
        spread: 70,
        startVelocity: 38,
        origin: { x: originX, y: 0.7 },
        colors: PETAL_COLORS,
        shapes: ["circle"],
        scalar: 1.1,
        disableForReducedMotion: true,
      });
    burst(0.25);
    const t = setTimeout(() => burst(0.75), 180);

    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Clipboard API unavailable (e.g. insecure context) — fall back to a selection copy.
      const input = document.getElementById("share-url") as HTMLInputElement | null;
      input?.select();
      document.execCommand?.("copy");
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 grid place-items-end bg-ink/40 backdrop-blur-sm sm:place-items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-title"
            className="relative max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-cream p-6 shadow-2xl sm:max-w-md sm:rounded-3xl"
            initial={{ y: 60, scale: 0.96, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute right-4 top-4 grid size-9 place-items-center rounded-full text-ink-soft transition hover:bg-sage-100 focus-visible:outline-2 focus-visible:outline-sage-500"
            >
              <X className="size-5" aria-hidden="true" />
            </button>

            <h2 id="share-title" className="pr-10 font-display text-2xl text-ink">
              Your bouquet is ready!
            </h2>
            <p className="mt-1 text-sm text-ink-soft">
              Send this link to {recipientName}. Anyone with the link can open it.
            </p>
            {email && (
              <p
                role="status"
                className={`mt-3 rounded-xl px-3 py-2 text-sm font-semibold ${
                  email.status === "sent" ? "bg-sage-100 text-sage-700" : "bg-blush-100 text-blush-700"
                }`}
              >
                {email.status === "sent" && `We emailed ${email.to} with a link to open it.`}
                {email.status === "blocked" &&
                  "That address has asked not to get emails from us, so we didn't send one. You can still share the link yourself."}
                {email.status === "limited" &&
                  "We've sent a lot of emails recently, so we didn't send this one. You can still share the link yourself."}
                {email.status === "failed" && "We couldn't send the email, but your link is ready to share yourself."}
              </p>
            )}

            <div className="mt-5 flex gap-2">
              <label htmlFor="share-url" className="sr-only">
                Shareable link
              </label>
              <input
                id="share-url"
                readOnly
                value={url}
                onFocus={(e) => e.currentTarget.select()}
                className="min-w-0 flex-1 rounded-xl border border-sage-200 bg-white px-3 py-2.5 text-sm text-ink outline-none focus:border-sage-500"
              />
              <button
                type="button"
                onClick={copy}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-sage-700 px-4 text-sm font-bold text-white transition hover:bg-sage-700/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage-500"
              >
                {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                <span aria-live="polite">{copied ? "Copied!" : "Copy"}</span>
              </button>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              {links.map(({ label, href, icon: Icon, className }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`flex flex-col items-center gap-1 rounded-xl px-2 py-3 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-sage-500 ${className}`}
                >
                  <Icon className="size-5" aria-hidden="true" />
                  {label}
                </a>
              ))}
            </div>

            {canNativeShare && (
              <button
                type="button"
                onClick={() => navigator.share({ title: "A bouquet for you", text, url }).catch(() => {})}
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-sage-200 bg-white py-2.5 text-sm font-bold text-sage-700 transition hover:bg-sage-100 focus-visible:outline-2 focus-visible:outline-sage-500"
              >
                <Share2 className="size-4" aria-hidden="true" />
                More sharing options
              </button>
            )}

            <div className="mt-6 rounded-2xl bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-bold text-ink">Share as a postcard</p>
                <div role="radiogroup" aria-label="Postcard shape" className="inline-flex rounded-full bg-sage-100 p-1">
                  {ORIENTATIONS.map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={orientation === id}
                      onClick={() => setOrientation(id)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-sage-500 ${
                        orientation === id ? "bg-white text-sage-700 shadow-sm" : "text-ink-soft hover:text-ink"
                      }`}
                    >
                      <Icon className="size-3.5" aria-hidden="true" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="relative mt-3 h-72 overflow-hidden rounded-xl bg-[#f1ebe0]">
                {ready ? (
                  // A blob URL: next/image can't optimise it, and it's already the exact image being shared.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={ready.src}
                    alt={`${orientation === "portrait" ? "Portrait" : "Landscape"} postcard preview: your bouquet with a QR code that opens it`}
                    className="absolute inset-0 size-full object-contain p-2 drop-shadow-md"
                  />
                ) : (
                  <div className="grid size-full place-items-center text-sm text-ink-soft">
                    {card ? (
                      "We couldn't make the postcard. You can still share the link."
                    ) : (
                      <span className="inline-flex items-center gap-2">
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                        Making your postcard…
                      </span>
                    )}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={sharePostcard}
                disabled={!ready}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blush-700 py-2.5 text-sm font-bold text-white transition hover:bg-blush-700/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blush-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {canShareFiles ? <Mail className="size-4" aria-hidden="true" /> : <Download className="size-4" aria-hidden="true" />}
                {canShareFiles ? "Share as a postcard" : "Download postcard"}
              </button>
              <p className="mt-2 text-center text-xs text-ink-soft">
                Your bouquet with a short caption and a QR code that opens it. Your letter stays private, behind the link.
              </p>
            </div>

            <div className="mt-4 flex items-center gap-4 rounded-2xl bg-white p-4">
              <QRCodeSVG
                value={url}
                size={112}
                bgColor="#ffffff"
                fgColor="#3b3530"
                level="M"
                marginSize={0}
                title="QR code for your bouquet link"
                className="shrink-0"
              />
              <div className="text-sm text-ink-soft">
                <p className="font-bold text-ink">Scan to open on mobile</p>
                <p className="mt-1">Point a phone camera at the code to view the bouquet.</p>
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1 font-bold text-blush-700 underline-offset-2 hover:underline"
                >
                  Preview <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function XLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
    </svg>
  );
}
