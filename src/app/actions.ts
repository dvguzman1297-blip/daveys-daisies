"use server";

import { headers } from "next/headers";
import { userAgent } from "next/server";
import { insertBouquet, markOpened, validateBouquet } from "@/lib/bouquets";
import { sendBouquetEmail } from "@/lib/email/send";
import { RATE_LIMITED_MESSAGE, checkRateLimit } from "@/lib/rate-limit";
import { voiceExists } from "@/lib/voice-storage";
import { parseYouTubeId } from "@/lib/youtube";
import { fetchYouTubeInfo } from "@/lib/youtube-oembed";
import type { CreateBouquetInput, CreateBouquetResult, DeviceKind, EmailOutcome } from "@/types/bouquet";

const UNPLAYABLE = "We couldn't find that video, or its owner doesn't allow it to play on other sites. Try another link.";

/**
 * Creates a bouquet and returns its id (the share slug).
 * Note: Server Actions are publicly reachable POST endpoints. Anonymous creation
 * is intended here, so input is validated strictly and each IP is rate limited.
 */
export async function createBouquet(input: CreateBouquetInput): Promise<CreateBouquetResult> {
  const result = validateBouquet(input);
  if (!result.ok) return result;
  if (!(await checkRateLimit("create_bouquet"))) return { ok: false, error: RATE_LIMITED_MESSAGE };
  const { youtube, recipient_email, ...rest } = result.value;

  let clip = null;
  if (youtube) {
    // Re-check with YouTube: it may have been removed or had embedding disabled since it was picked.
    const info = await fetchYouTubeInfo(youtube.videoId);
    if (!info) return { ok: false, error: UNPLAYABLE };
    clip = { ...youtube, ...info };
  }

  try {
    // The audio was uploaded separately; make sure it really arrived before pointing a letter at it.
    if (rest.voice_path && !(await voiceExists(rest.voice_path))) {
      return { ok: false, error: "Your voice message didn't finish uploading. Please try again." };
    }
    const id = await insertBouquet({ ...rest, youtube: clip, recipient_email });
    // The bouquet is saved either way; a problem with the email never loses it.
    let email: EmailOutcome | undefined;
    if (recipient_email) {
      email = await sendBouquetEmail({
        bouquetId: id,
        to: recipient_email,
        recipientName: rest.recipient_name,
        // Anonymous: the sender's name never goes into the email.
        senderName: rest.anonymous ? null : rest.sender_name,
      });
    }
    return { ok: true, id, email };
  } catch (err) {
    console.error(err);
    return { ok: false, error: "We couldn't save your bouquet. Please try again." };
  }
}

export type LookupYouTubeResult =
  | { ok: true; videoId: string; title: string; author: string }
  | { ok: false; error: string };

/** Resolves a pasted YouTube link to its video id and title for the clip picker. */
export async function lookupYouTube(link: unknown): Promise<LookupYouTubeResult> {
  if (typeof link !== "string" || link.length > 500) return { ok: false, error: "Paste a YouTube link." };
  if (/spotify\.com|spotify:/i.test(link)) {
    return { ok: false, error: "Spotify links can't be trimmed here. Paste the same song from YouTube instead." };
  }
  const videoId = parseYouTubeId(link);
  if (!videoId) return { ok: false, error: "That doesn't look like a YouTube link." };
  if (!(await checkRateLimit("youtube_lookup"))) return { ok: false, error: RATE_LIMITED_MESSAGE };

  const info = await fetchYouTubeInfo(videoId);
  if (!info) return { ok: false, error: UNPLAYABLE };
  return { ok: true, videoId, ...info };
}

/**
 * Called when the recipient taps the envelope. Not on page load: chat apps and
 * email scanners fetch links too, and that isn't someone opening the letter.
 * No rate limit: it's one small update to a row whose unguessable id you already need.
 */
export async function recordOpen(id: unknown, hasTouch: unknown): Promise<void> {
  if (typeof id !== "string") return;
  try {
    const { device, os } = userAgent({ headers: await headers() });
    let kind: DeviceKind = "desktop";
    if (device.type === "mobile" || device.type === "tablet") kind = device.type;
    else if (device.type) kind = "other";
    // iPadOS Safari introduces itself as a Mac; the touchscreen gives it away.
    else if (os.name === "Mac OS" && hasTouch === true) kind = "tablet";
    await markOpened(id, kind);
  } catch (err) {
    // Never let bookkeeping get in the way of the recipient's letter.
    console.error(err);
  }
}
