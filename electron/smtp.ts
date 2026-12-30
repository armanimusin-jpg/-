import nodemailer from 'nodemailer';
import { getSettings, getSmtpPassword } from './db';

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromName: string;
  fromEmail: string;
}

export function getSmtpConfig(): SmtpConfig {
  const s = getSettings();
  return {
    host: s.smtp_host || '',
    port: parseInt(s.smtp_port || '587', 10),
    secure: s.smtp_secure === '1',
    user: s.smtp_login || '',
    pass: getSmtpPassword(),
    fromName: s.smtp_from_name || '',
    fromEmail: s.smtp_from_email || s.smtp_login || '',
  };
}

export function isSmtpConfigured(): boolean {
  const c = getSmtpConfig();
  return !!(c.host && c.port && c.user && c.pass && c.fromEmail);
}

function buildTransport(c: SmtpConfig) {
  return nodemailer.createTransport({
    host: c.host,
    port: c.port,
    secure: c.secure,
    auth: { user: c.user, pass: c.pass },
    tls: { rejectUnauthorized: false },
    connectionTimeout: 15000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
  });
}

export async function testSmtp(): Promise<{ ok: boolean; error?: string }> {
  const c = getSmtpConfig();
  if (!c.host || !c.user || !c.pass) return { ok: false, error: 'Заполните host, login и password' };
  try {
    const t = buildTransport(c);
    await t.verify();
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: String(e?.message || e) };
  }
}

export async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  const c = getSmtpConfig();
  const t = buildTransport(c);
  const from = c.fromName ? `"${c.fromName}" <${c.fromEmail}>` : c.fromEmail;
  await t.sendMail({ from, to, subject, html });
}