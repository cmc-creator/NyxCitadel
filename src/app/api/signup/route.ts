import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSmtpReadiness, sendEmail } from '@/lib/email';
import { getOnboardingWelcomeEmail } from '@/lib/email-templates';
import { prisma } from '@/lib/prisma';
import type { DemoRequest } from '@prisma/client';
import { enforceRateLimit } from '@/lib/security/rate-limit';

const schema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email().max(254),
  facility: z.string().min(1).max(200),
  facilityType: z.string().max(50).optional(),
  beds: z.string().max(10).optional(),
  phone: z.string().max(30).optional(),
  message: z.string().max(2000).optional(),
});

export async function POST(req: NextRequest) {
  const limit = enforceRateLimit(req, 'signup', 10, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((limit.resetAt - Date.now()) / 1000)) } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid form data', issues: parsed.error.issues }, { status: 422 });
  }

  const { name, email, facility, facilityType, beds, phone, message } = parsed.data;

  // 1. Save the request first. The database row is the durable record of the
  // lead, so a mail problem can never make a demo request disappear.
  let demoRequest: DemoRequest;
  try {
    demoRequest = await prisma.demoRequest.create({
      data: {
        name,
        email,
        facility,
        facilityType: facilityType ?? null,
        beds: beds ?? null,
        phone: phone ?? null,
        message: message ?? null,
      },
    });
  } catch (error) {
    console.error('Signup request could not be saved:', error);
    return NextResponse.json(
      { error: 'We could not save your request. Please try again, or contact us and we will help you directly.' },
      { status: 500 },
    );
  }

  // 2. Send the emails. Delivery state is written back onto the saved row,
  // and a failed confirmation email is reported honestly to the visitor
  // instead of showing a success screen over a broken send.
  const smtpReadiness = getSmtpReadiness();
  let emailSent = false;
  let adminNotified = false;
  let emailError: string | null = null;

  if (!smtpReadiness.ok) {
    emailError = `SMTP not configured: missing ${smtpReadiness.missing.join(', ')}`;
    console.error(`[Signup] Request ${demoRequest.id} saved, but email is not configured (${emailError}).`);
  } else {
    try {
      const welcome = getOnboardingWelcomeEmail({ facilityName: facility, contactName: name, contactEmail: email });
      await sendEmail({ to: email, subject: welcome.subject, html: welcome.html });
      emailSent = true;
    } catch (error) {
      emailError = error instanceof Error ? error.message : 'Confirmation email failed to send';
      console.error(`[Signup] Request ${demoRequest.id} saved, but the confirmation email failed:`, error);
    }

    if (emailSent) {
      const adminEmail = process.env.ADMIN_EMAIL;
      if (adminEmail) {
        try {
          await sendEmail({
            to: adminEmail,
            subject: `New demo request from ${name} - ${facility}`,
            html: `
            <p><strong>Name:</strong> ${name}</p>
            <p><strong>Email:</strong> ${email}</p>
            <p><strong>Facility:</strong> ${facility}</p>
            ${facilityType ? `<p><strong>Type:</strong> ${facilityType}</p>` : ''}
            ${beds ? `<p><strong>Beds:</strong> ${beds}</p>` : ''}
            ${phone ? `<p><strong>Phone:</strong> ${phone}</p>` : ''}
            ${message ? `<p><strong>Message:</strong><br>${message.replace(/\n/g, '<br>')}</p>` : ''}
          `,
          });
          adminNotified = true;
        } catch (error) {
          console.error(`[Signup] Request ${demoRequest.id} saved, but the admin notification failed:`, error);
        }
      } else {
        console.error(`[Signup] Request ${demoRequest.id} saved, but ADMIN_EMAIL is not set, so no admin notification was sent.`);
      }
    }
  }

  try {
    await prisma.demoRequest.update({
      where: { id: demoRequest.id },
      data: { emailSent, adminNotified, emailError },
    });
  } catch (error) {
    console.error(`[Signup] Could not record email status for request ${demoRequest.id}:`, error);
  }

  if (!emailSent) {
    return NextResponse.json(
      {
        error:
          'Your request was saved, but the confirmation email could not be sent. We have your details and will be in touch within 1 business day.',
      },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true, message: 'Signup request registered successfully' });
}
