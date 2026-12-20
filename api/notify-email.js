import nodemailer from 'nodemailer';
import aiFetchHandler from '../lib/aiFetchHandler.js';

export default async function handler(req, res) {
  if (req.query?.aiFetchAction) {
    return aiFetchHandler(req, res);
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const { type, subject, details, userEmail, userName, text } = req.body || {};
    const officialEmail = (process.env.GMAIL_USER || 'livetournaments.in@gmail.com').trim();
    const pass = (process.env.GMAIL_APP_PASSWORD || 'ngdrnjgwbjfglfga').trim().replace(/\s+/g, '');

    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 587,
      secure: false,
      requireTLS: true,
      auth: { user: officialEmail, pass },
      tls: { rejectUnauthorized: false }
    });

    const cleanType = String(type || 'PLATFORM_ALERT').toUpperCase();
    const detailLines =
      text ||
      (details && typeof details === 'object'
        ? Object.entries(details)
            .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`)
            .join('\n')
        : String(details || ''));

    await transporter.sendMail({
      from: `"LiveTournaments.in Alerts" <${officialEmail}>`,
      to: officialEmail,
      subject: subject || `[LT.IN ${cleanType}] Update from ${userName || userEmail || 'Platform'}`,
      text: `LiveTournaments.in Automated Alert\n\nType: ${cleanType}\nUser: ${userName || 'N/A'} (${userEmail || 'N/A'})\nTime: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST\n\n${detailLines}`
    });

    return res.status(200).json({ success: true, deliveredTo: officialEmail });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}
