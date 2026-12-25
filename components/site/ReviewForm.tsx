"use client";

import { useState, type FormEvent } from "react";
import { Done, Field, messageOf, send } from "./form";

const WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

export default function ReviewForm({ token, country: initialCountry }: { token: string; country: string }) {
  const [rating, setRating] = useState(0);
  const [content, setContent] = useState("");
  const [country, setCountry] = useState(initialCountry);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!rating) { setError("Choose a star rating first."); return; }
    setError("");
    setState("sending");
    try {
      await send(`/api/reviews/${token}`, "POST", { rating, content, guestCountry: country });
      setState("sent");
    } catch (err) {
      setError(messageOf(err));
      setState("idle");
    }
  };

  if (state === "sent") return <Done><div className="note good"><strong>Thank you.</strong> Your review appears on the website once it&apos;s been checked.</div></Done>;
  return (
    <form onSubmit={submit}>
      <div className="field">
        <span className="label">Your rating{rating > 0 && `: ${WORDS[rating]}`}</span>
        <div className="rate" role="group" aria-label="Your rating">
          {[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} className={n <= rating ? "on" : ""} aria-pressed={n === rating} aria-label={`${n} out of 5, ${WORDS[n]}`} onClick={() => setRating(n)}>★</button>)}
        </div>
      </div>
      <Field label="How was your stay?">{(id) => <textarea id={id} rows={6} required minLength={10} maxLength={3000} value={content} onChange={(e) => setContent(e.target.value)} />}</Field>
      <Field label="Country" optional>{(id) => <input id={id} maxLength={100} autoComplete="country-name" value={country} onChange={(e) => setCountry(e.target.value)} />}</Field>
      {error && <div className="note bad" role="alert">{error}</div>}
      <button className="btn green" disabled={state === "sending"}>{state === "sending" ? "Sending" : "Send review"}</button>
    </form>
  );
}
