"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Button from "@/components/Button/Button";
import {
  GOOGLE_FORM_ACTION,
  GOOGLE_FORM_ENTRIES,
} from "@/lib/contact";
import styles from "./ContactForm.module.scss";

type Status = "idle" | "submitting" | "success" | "error" | "invalid";

/** Humans need more than this to fill the form (ms). */
const MIN_FILL_TIME = 3000;
const NAME_RE = /^[\p{L}][\p{L}' .-]{1,39}$/u;
/** 5+ letters with no vowel (Latin/Cyrillic) — keyboard mash like "xkqtpz". */
const NO_VOWEL_WORD_RE = /(?:^|[^\p{L}])[^\P{L}aeiouyаеёиоуыэюяіїє]{5,}(?:$|[^\p{L}])/iu;

/** Cheap content checks for random-string spam. */
function looksLikeSpam(name: string, subject: string, message: string) {
  return (
    !NAME_RE.test(name) ||
    // more than one inner capital: "vBWJFbOrd" (but "McDonald" is fine)
    (name.match(/\p{Ll}\p{Lu}/gu)?.length ?? 0) > 1 ||
    NO_VOWEL_WORD_RE.test(`${name} ${subject}`) ||
    message.length < 15 ||
    !/\s/.test(message) ||
    (message.match(/https?:\/\//g)?.length ?? 0) > 2
  );
}

export default function ContactForm() {
  const [status, setStatus] = useState<Status>("idle");
  const [consent, setConsent] = useState(false);
  const openedAt = useRef(0);

  useEffect(() => {
    openedAt.current = Date.now();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const field = (key: string) => String(data.get(key) ?? "").trim();

    // Bots: honeypot filled or submitted too fast → pretend it worked.
    if (field("website") || Date.now() - openedAt.current < MIN_FILL_TIME) {
      setStatus("success");
      form.reset();
      setConsent(false);
      return;
    }

    if (
      looksLikeSpam(
        `${field("firstName")} ${field("lastName")}`,
        field("subject"),
        field("message"),
      )
    ) {
      setStatus("invalid");
      return;
    }

    const body = new URLSearchParams();
    body.append(
      GOOGLE_FORM_ENTRIES.firstName,
      String(data.get("firstName") ?? "").trim(),
    );
    body.append(
      GOOGLE_FORM_ENTRIES.lastName,
      String(data.get("lastName") ?? "").trim(),
    );
    body.append(
      GOOGLE_FORM_ENTRIES.email,
      String(data.get("email") ?? "").trim(),
    );
    body.append(
      GOOGLE_FORM_ENTRIES.subject,
      String(data.get("subject") ?? "").trim(),
    );
    body.append(
      GOOGLE_FORM_ENTRIES.message,
      String(data.get("message") ?? "").trim(),
    );

    setStatus("submitting");

    try {
      await fetch(GOOGLE_FORM_ACTION, {
        method: "POST",
        mode: "no-cors",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: body.toString(),
      });
      // no-cors → opaque response; treat as success if request completed
      setStatus("success");
      form.reset();
      setConsent(false);
    } catch {
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <div className={styles.success} role="status" aria-live="polite">
        <p className={styles.successTitle}>Message sent</p>
        <p className={styles.successText}>
          Thanks for reaching out — I&apos;ll get back to you personally,
          usually within 1–2 business days.
        </p>
        <Button type="button" variant="secondary" onClick={() => setStatus("idle")}>
          Send another message
        </Button>
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate={false}>
      <div className={styles.row}>
        <label className={styles.field}>
          <span className={styles.label}>First name</span>
          <input
            className={styles.input}
            suppressHydrationWarning
            type="text"
            name="firstName"
            autoComplete="given-name"
            required
            disabled={status === "submitting"}
          />
        </label>
        <label className={styles.field}>
          <span className={styles.label}>Last name</span>
          <input
            className={styles.input}
            suppressHydrationWarning
            type="text"
            name="lastName"
            autoComplete="family-name"
            required
            disabled={status === "submitting"}
          />
        </label>
      </div>

      <label className={styles.field}>
        <span className={styles.label}>Email</span>
        <input
          className={styles.input}
          suppressHydrationWarning
          type="email"
          name="email"
          autoComplete="email"
          required
          disabled={status === "submitting"}
        />
      </label>

      <label className={styles.field}>
        <span className={styles.label}>Subject</span>
        <input
          className={styles.input}
          suppressHydrationWarning
          type="text"
          name="subject"
          required
          disabled={status === "submitting"}
        />
      </label>

      <label className={styles.field}>
        <span className={styles.label}>Message</span>
        <textarea
          className={styles.textarea}
          name="message"
          rows={5}
          required
          disabled={status === "submitting"}
        />
      </label>

      {/* Honeypot: hidden from people, bots fill it in */}
      <input
        className={styles.honeypot}
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
      />

      <label className={styles.consent}>
        <input
          className={styles.consentInput}
          type="checkbox"
          name="consent"
          required
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          disabled={status === "submitting"}
        />
        <span className={styles.consentBox} aria-hidden />
        <span>
          I agree to the processing of my data as described in the{" "}
          <Link href="/privacy">Privacy Policy</Link>.
        </span>
      </label>

      {status === "error" && (
        <p className={styles.error} role="alert">
          Something went wrong. Please try again in a moment.
        </p>
      )}

      {status === "invalid" && (
        <p className={styles.error} role="alert">
          Please use your real name and write a short message (a sentence or
          two).
        </p>
      )}

      <Button type="submit" disabled={!consent || status === "submitting"}>
        {status === "submitting" ? "Sending…" : "Send message"}
      </Button>

    </form>
  );
}
