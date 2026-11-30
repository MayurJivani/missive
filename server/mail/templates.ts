import type { Mail } from './mailer.js';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * The reset mail, written as a letter from the court: plum envelope, antique paper, a seal for the button.
 * Tables and inline styles only, since mail clients ignore stylesheets; the art is a hosted PNG (no SVG in Gmail).
 */
export function resetLetter({ url, name, minutes }: { url: string; name: string; minutes: number }): Mail {
  const origin = new URL(url).origin;
  const who = esc(name || 'dear suitor');
  const subject = 'A letter from the court: reset your password';
  const serif = "'IM Fell English', Georgia, 'Times New Roman', serif";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><title>${subject}</title></head>
<body style="margin:0;padding:0;background:#2e1a2c;">
<div style="display:none;max-height:0;overflow:hidden;">Choose a new password for Love Letter. The link works for ${minutes} minutes.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#2e1a2c;">
<tr><td align="center" style="padding:32px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
    <tr><td align="center" style="padding-bottom:18px;">
      <img src="${origin}/mail-letter.png" width="110" height="154" alt="A sealed love letter tied with twine" style="display:block;border:0;width:110px;height:auto;border-radius:8px;">
    </td></tr>
    <tr><td style="background:#f3e9d8;border:1px solid #e6d3ac;border-radius:14px;padding:6px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #c9b6d6;border-radius:10px;">
        <tr><td style="padding:34px 32px 30px;font-family:${serif};color:#4a2b45;">
          <p style="margin:0;font-size:30px;line-height:1.1;text-align:center;">Love Letter</p>
          <p style="margin:6px 0 22px;font-size:15px;text-align:center;color:#8d78a8;letter-spacing:.08em;">~ by courier, from the palace ~</p>
          <p style="margin:0 0 14px;font-size:19px;font-style:italic;">My dear ${who},</p>
          <p style="margin:0 0 14px;font-size:17px;line-height:1.55;">The Handmaid tells me you have mislaid the key to your ledger. It happens to the best of suitors. Follow the seal below to choose a new password, and you will be back at the table before the next round is dealt.</p>
          <table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:26px auto;">
            <tr><td align="center" bgcolor="#b8737d" style="border-radius:999px;">
              <a href="${esc(url)}" style="display:inline-block;padding:14px 30px;font-family:${serif};font-size:18px;color:#fbf5ea;text-decoration:none;border-radius:999px;">Choose a new password</a>
            </td></tr>
          </table>
          <p style="margin:0 0 14px;font-size:15px;line-height:1.5;color:#6b4a66;">The seal holds for ${minutes} minutes and opens only once. If you did not ask for this, burn this letter: your password stays exactly as it was.</p>
          <p style="margin:22px 0 0;font-size:17px;font-style:italic;text-align:right;">With affection,<br>the Court of Love Letter</p>
        </td></tr>
      </table>
    </td></tr>
    <tr><td style="padding:16px 8px;font-family:Georgia,serif;font-size:12px;line-height:1.5;color:#b9a7c9;text-align:center;">
      If the button does not open, paste this into your browser:<br><span style="color:#e6d3ac;word-break:break-all;">${esc(url)}</span>
    </td></tr>
  </table>
</td></tr></table></body></html>`;
  const text = `My dear ${name || 'dear suitor'},

Choose a new password for your Love Letter account here:
${url}

The link works for ${minutes} minutes and only once. If you did not ask for this, ignore this letter: your password stays as it is.

With affection,
the Court of Love Letter`;
  return { subject, html, text };
}
