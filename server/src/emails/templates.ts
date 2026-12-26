import { CODE_TTL_MINUTES } from '../services/codeService.js';

type Email = { subject: string; html: string; text: string };

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? 'there';

/** Table layout with inline styles: the form email clients render most reliably. Colours from the PIVERSE brand tokens. */
function layout(o: { preheader: string; greeting: string; lead: string; code: string; note: string }): string {
  const digits = o.code.split('').join('&#8202;');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>PIVERSE</title></head>
<body style="margin:0;padding:0;background:#EEEDF9;">
<span style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(o.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EEEDF9;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#FFFFFF;border-radius:16px;overflow:hidden;font-family:'Plus Jakarta Sans',Segoe UI,Arial,sans-serif;color:#17205A;">
<tr><td style="background:#17205A;padding:20px 28px;">
<span style="font-family:'Space Grotesk',Segoe UI,Arial,sans-serif;font-size:22px;font-weight:700;letter-spacing:.5px;color:#FFFFFF;">PIVERSE</span>
</td></tr>
<tr><td style="padding:28px;">
<p style="margin:0 0 12px;font-size:18px;font-weight:700;">${escapeHtml(o.greeting)}</p>
<p style="margin:0 0 20px;font-size:15px;line-height:1.55;color:#4B5480;">${escapeHtml(o.lead)}</p>
<div style="background:#FFB534;border-radius:12px;padding:18px 12px;text-align:center;font-family:'Space Grotesk',Consolas,monospace;font-size:34px;font-weight:700;letter-spacing:8px;color:#17205A;">${digits}</div>
<p style="margin:18px 0 0;font-size:14px;line-height:1.55;color:#4B5480;">This code works for ${CODE_TTL_MINUTES} minutes and only once. Never share it with anyone, including anyone claiming to be from PIVERSE.</p>
<p style="margin:12px 0 0;font-size:14px;line-height:1.55;color:#4B5480;">${escapeHtml(o.note)}</p>
</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #D6D5EC;font-size:12px;color:#4B5480;">PIVERSE · Learning routes for Nepali students</td></tr>
</table>
</td></tr></table>
</body></html>`;
}

export function verifyEmailMessage(name: string, code: string): Email {
  const greeting = `Namaste, ${firstName(name)}!`;
  const lead = 'Here is your code to confirm your email and start your first ride on PIVERSE.';
  const note = 'If you didn’t sign up for PIVERSE, you can ignore this email.';
  return {
    subject: `${code} is your PIVERSE code`,
    html: layout({ preheader: `Your code is ${code}`, greeting, lead, code, note }),
    text: `${greeting}\n\n${lead}\n\n${code}\n\nThis code works for ${CODE_TTL_MINUTES} minutes and only once. Never share it.\n${note}\n`,
  };
}

export function resetPasswordMessage(name: string, code: string): Email {
  const greeting = `Namaste, ${firstName(name)}.`;
  const lead = 'Someone asked to reset your PIVERSE password. Enter this code to choose a new one.';
  const note = 'If this wasn’t you, ignore this email. Your password stays the same.';
  return {
    subject: `${code} is your PIVERSE reset code`,
    html: layout({ preheader: `Your reset code is ${code}`, greeting, lead, code, note }),
    text: `${greeting}\n\n${lead}\n\n${code}\n\nThis code works for ${CODE_TTL_MINUTES} minutes and only once. Never share it.\n${note}\n`,
  };
}

const ROLE_WORDS: Record<string, string> = {
  admin: 'an admin (runs the panel and the team)',
  editor: 'an editor (adds and edits content)',
  reviewer: 'a reviewer (checks and publishes content)',
};

/** Invitation to the admin panel: a button with the link, which works once and for a limited time. */
export function staffInviteMessage(o: { inviter: string | null; role: string; link: string; days: number }): Email {
  const who = o.inviter ? `${o.inviter} has invited you` : 'You have been invited';
  const lead = `${who} to the PIVERSE admin panel as ${ROLE_WORDS[o.role] ?? o.role}. Open the link to choose your password and sign in.`;
  const note = `The link works once, for ${o.days} days. If you weren’t expecting this, you can ignore this email.`;
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>PIVERSE admin</title></head>
<body style="margin:0;padding:0;background:#EEEDF9;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EEEDF9;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#FFFFFF;border-radius:16px;overflow:hidden;font-family:'Plus Jakarta Sans',Segoe UI,Arial,sans-serif;color:#17205A;">
<tr><td style="background:#17205A;padding:20px 28px;">
<span style="font-size:22px;font-weight:700;letter-spacing:.5px;color:#FFFFFF;">PIVERSE</span>
<span style="font-size:14px;color:#C9CEEA;"> &nbsp;Admin</span>
</td></tr>
<tr><td style="padding:28px;">
<p style="margin:0 0 12px;font-size:18px;font-weight:700;">Namaste!</p>
<p style="margin:0 0 22px;font-size:15px;line-height:1.55;color:#4B5480;">${escapeHtml(lead)}</p>
<a href="${escapeHtml(o.link)}" style="display:inline-block;background:#17205A;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:15px;padding:13px 22px;border-radius:10px;">Accept the invitation</a>
<p style="margin:22px 0 0;font-size:13px;line-height:1.55;color:#4B5480;">Or paste this link into your browser:<br><span style="word-break:break-all;">${escapeHtml(o.link)}</span></p>
<p style="margin:12px 0 0;font-size:13px;line-height:1.55;color:#4B5480;">${escapeHtml(note)}</p>
</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #D6D5EC;font-size:12px;color:#4B5480;">PIVERSE · Admin panel</td></tr>
</table>
</td></tr></table>
</body></html>`;
  return { subject: 'You’re invited to the PIVERSE admin panel', html, text: `Namaste!\n\n${lead}\n\n${o.link}\n\n${note}\n` };
}
