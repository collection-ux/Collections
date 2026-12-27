import { validHook, buildEmails } from '../../../../lib/auth-email';
import { sendEmail, emailConfigured } from '../../../../lib/emailjs';
const fail = (code, message) => Response.json({ error: { http_code: code, message } }, { status: code });

export async function POST(request) {
  const body = await request.text();
  if (!validHook(request.headers, body, process.env.SEND_EMAIL_HOOK_SECRET)) return fail(401, 'Invalid signature');
  if (!emailConfigured(process.env)) { console.error('EmailJS variables are missing'); return fail(500, 'Email is not configured'); }
  try {
    const emails = buildEmails(JSON.parse(body));
    for (const [i, params] of emails.entries()) {
      // EmailJS accepts one request per second.
      if (i) await new Promise((done) => setTimeout(done, 1100));
      await sendEmail(params);
    }
    return Response.json({});
  } catch (error) {
    console.error('Email send failed:', error?.message || error);
    return fail(500, 'Email could not be sent');
  }
}
