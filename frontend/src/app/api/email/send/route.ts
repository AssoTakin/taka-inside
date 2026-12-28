import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'crypto';
import { Resend } from 'resend';

const FROM_EMAIL = 'Taka Inside <commandes@takainside.org>';

function getResend() {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error('RESEND_API_KEY manquante');
  return new Resend(key);
}

/**
 * Compare le secret partagé en temps constant.
 * Sans INTERNAL_EMAIL_SECRET, la route refuse de servir : pas de relais ouvert.
 */
function isAuthorized(req: NextRequest): boolean {
  const expected = process.env.INTERNAL_EMAIL_SECRET;
  if (!expected || expected.length < 16) return false;
  const provided = req.headers.get('x-internal-secret') ?? '';
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  }

  try {
    const { to, subject, html, text, attachments } = await req.json();

    if (!to || !subject || (!html && !text)) {
      return NextResponse.json(
        { error: 'Champs requis: to, subject, et html ou text' },
        { status: 400 }
      );
    }

    const resend = getResend();
    const files = Array.isArray(attachments)
      ? attachments
          .filter((a: any) => a && typeof a.filename === "string" && typeof a.content === "string")
          .map((a: any) => ({
            filename: a.filename,
            content: a.content,
            ...(a.contentType ? { contentType: a.contentType } : {}),
          }))
      : undefined;

    const { data, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to,
      subject,
      html,
      text,
      ...(files && files.length ? { attachments: files } : {}),
    });

    if (error) {
      console.error('[Resend] Error:', error);
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, id: data?.id });
  } catch (err: unknown) {
    console.error('[Email] Error:', err);
    return NextResponse.json(
      { error: (err instanceof Error ? err.message : 'Erreur serveur') },
      { status: 500 }
    );
  }
}
