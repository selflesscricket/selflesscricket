import "server-only";
import { Resend } from "resend";
import { integrations } from "@/lib/env";

export class EmailNotConfiguredError extends Error {
  constructor() {
    super("Email delivery is not configured (RESEND_API_KEY / EMAIL_FROM).");
  }
}

type Mail = { to: string | string[]; subject: string; html: string; text: string; replyTo?: string };

export async function sendEmail(mail: Mail): Promise<void> {
  if (!integrations.email()) throw new EmailNotConfiguredError();
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { error } = await resend.emails.send({
    from: process.env.EMAIL_FROM!,
    to: mail.to,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    replyTo: mail.replyTo,
  });
  if (error) throw new Error(`Email send failed: ${error.message}`);
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function otpEmail(code: string, minutes: number) {
  return {
    subject: `${code} is your Selfless Cricket admin code`,
    text: `Your Selfless Cricket admin sign-in code is ${code}. It expires in ${minutes} minutes. If you did not request it, ignore this email.`,
    html: `<div style="font-family:system-ui,sans-serif;max-width:420px;margin:auto;padding:24px">
<p style="font-weight:700;letter-spacing:.08em">SELFLESS CRICKET</p>
<p>Your admin sign-in code:</p>
<p style="font-size:32px;font-weight:700;letter-spacing:.3em;margin:16px 0">${esc(code)}</p>
<p style="color:#555">It expires in ${minutes} minutes and can be used once. If you did not request it, you can ignore this email.</p>
</div>`,
  };
}

export function inquiryEmail(i: { kind: string; name: string; email: string; company?: string | null; message: string }) {
  const label = i.kind === "work" ? "Work inquiry" : "Contact message";
  return {
    subject: `${label} from ${i.name}`,
    text: `${label}\n\nName: ${i.name}\nEmail: ${i.email}\n${i.company ? `Company: ${i.company}\n` : ""}\n${i.message}`,
    html: `<div style="font-family:system-ui,sans-serif"><h2>${label}</h2><p><b>Name:</b> ${esc(i.name)}<br><b>Email:</b> ${esc(i.email)}${
      i.company ? `<br><b>Company:</b> ${esc(i.company)}` : ""
    }</p><p style="white-space:pre-wrap">${esc(i.message)}</p></div>`,
  };
}
