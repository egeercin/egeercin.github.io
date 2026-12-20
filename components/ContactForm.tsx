"use client";

import { useState } from "react";

/**
 * Message form for the Contact page. "Send" opens the visitor's mail client
 * pre-filled (subject = name, body = message).
 */
export default function ContactForm({ email }: { email: string }) {
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");

  const sendEmail = () => {
    const params = new URLSearchParams();
    if (name) params.set("subject", name);
    if (message) params.set("body", message);
    const query = params.toString();
    window.location.href = `mailto:${email}${query ? `?${query}` : ""}`;
  };

  return (
    <div>
      <h2 className="subhead">send a message</h2>
      <div className="flex flex-col gap-4">
        <div>
          <label htmlFor="cf-name" className="field-label">
            name
          </label>
          <input
            id="cf-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            className="field"
          />
        </div>
        <div>
          <label htmlFor="cf-message" className="field-label">
            message
          </label>
          <textarea
            id="cf-message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={5}
            placeholder="What's on your mind?"
            className="field resize-none"
          />
        </div>

        <button type="button" onClick={sendEmail} className="btn-plain self-start mt-1">
          send via email <span aria-hidden="true">→</span>
        </button>
      </div>
      <p className="field-note">
        Opens your email client with the message filled in.
      </p>
    </div>
  );
}
