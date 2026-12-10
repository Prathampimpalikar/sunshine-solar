const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const tls = require('tls');

/** Load key=value pairs from .env into process.env if present. */
function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

loadEnvFile(path.join(ROOT_DIR, '.env'));

const PORT = Number(process.env.PORT) || 3000;

const BUSINESS_CONFIG = {
  businessName: process.env.BUSINESS_NAME || 'Sunshine Electrical & Solar',
  groupName: process.env.GROUP_NAME || 'Sunshine Group',
  whatsappNumber: (process.env.WHATSAPP_NUMBER || '919168508537').replace(/\D/g, ''),
  contactEmail: process.env.CONTACT_EMAIL || 'Sunshineelectricalandsolar358@gmail.com',
};

const DATA_DIR = process.env.VERCEL ? path.join('/tmp', 'sunshine-data') : path.join(ROOT_DIR, 'data');
const ENQUIRIES_FILE = path.join(DATA_DIR, 'enquiries.json');
const NEWSLETTER_FILE = path.join(DATA_DIR, 'newsletter.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
};

const BLOCKED_PREFIXES = ['/data', '/node_modules', '/.env', '/server.js', '/package.json', '/package-lock.json', '/.git'];

/** Ensure local enquiry storage directory and file exist. */
function ensureStorage() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(ENQUIRIES_FILE)) {
    fs.writeFileSync(ENQUIRIES_FILE, '[]\n', 'utf8');
  }
}

/** Read stored enquiries safely. */
function readEnquiries() {
  ensureStorage();
  try {
    const raw = fs.readFileSync(ENQUIRIES_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Save a new enquiry record at the top of enquiries.json. */
function saveEnquiry(record) {
  const list = readEnquiries();
  list.unshift(record);
  fs.writeFileSync(ENQUIRIES_FILE, JSON.stringify(list, null, 2) + '\n', 'utf8');
}

/** Format an enquiry into a structured message for WhatsApp and Email. */
function formatEnquiryMessage(enquiry) {
  const lines = [
    `Hello ${BUSINESS_CONFIG.groupName} (${BUSINESS_CONFIG.businessName}),`,
    `New Website Request (Ref: ${enquiry.id})`,
    '',
    `Name: ${enquiry.name}`,
  ];
  if (enquiry.phone) lines.push(`Mobile / WhatsApp: ${enquiry.phone}`);
  if (enquiry.email) lines.push(`Email: ${enquiry.email}`);
  if (enquiry.service) lines.push(`Service: ${enquiry.service}`);
  if (enquiry.subject) lines.push(`Subject: ${enquiry.subject}`);
  lines.push(`Message: ${enquiry.message}`);
  lines.push('');
  lines.push(`Sent via ${BUSINESS_CONFIG.businessName} Website`);
  return lines.join('\n');
}

/** Send a JSON response with proper headers. */
function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

/** Read request body up to a safe byte limit. */
function readRequestBody(req, maxBytes = 100 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

/** Escape text for safe HTML email output. */
function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Build branded HTML body with embedded Sunshine logo (cid:sunshine-logo). */
function buildBrandedEmailHtml({ title, subtitle, intro, enquiry }) {
  return [
    '<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #ede6df;border-radius:12px;overflow:hidden;background:#ffffff">',
    '  <div style="background:#ffffff;padding:18px 24px;border-bottom:3px solid #f47a25;text-align:center">',
    '    <img src="cid:sunshine-logo" alt="Sunshine Electrical Solar" style="height:64px;width:auto;display:inline-block">',
    '  </div>',
    '  <div style="background:#131f36;color:#ffffff;padding:14px 24px">',
    `    <div style="font-size:18px;font-weight:700">${escapeHtml(title)}</div>`,
    `    <div style="font-size:13px;color:#fbad38;margin-top:2px">${escapeHtml(subtitle)}</div>`,
    '  </div>',
    '  <div style="padding:20px 24px;color:#16233f;font-size:15px;line-height:1.6">',
    intro ? `    <p style="margin:0 0 14px">${escapeHtml(intro)}</p>` : '',
    `    <p style="margin:6px 0"><strong>Name:</strong> ${escapeHtml(enquiry.name)}</p>`,
    enquiry.phone ? `    <p style="margin:6px 0"><strong>Mobile / WhatsApp:</strong> ${escapeHtml(enquiry.phone)}</p>` : '',
    `    <p style="margin:6px 0"><strong>Email:</strong> ${escapeHtml(enquiry.email)}</p>`,
    enquiry.service ? `    <p style="margin:6px 0"><strong>Service:</strong> ${escapeHtml(enquiry.service)}</p>` : '',
    enquiry.subject ? `    <p style="margin:6px 0"><strong>Subject:</strong> ${escapeHtml(enquiry.subject)}</p>` : '',
    `    <p style="margin:10px 0 0"><strong>Message:</strong><br>${escapeHtml(enquiry.message).replace(/\n/g, '<br>')}</p>`,
    '    <hr style="border:0;border-top:1px solid #ede6df;margin:18px 0">',
    `    <div style="font-size:13px;color:#4c5566">Direct Call / WhatsApp: 91+ ${escapeHtml(BUSINESS_CONFIG.whatsappNumber.replace(/^91/, ''))} &bull; ${escapeHtml(BUSINESS_CONFIG.contactEmail)}</div>`,
    '  </div>',
    '</div>',
  ].filter(Boolean).join('\n');
}

/** Minimal SMTP-over-TLS client (port 465) supporting plain text, HTML, and inline logo attachment. */
function sendSmtpEmail({ host, port, user, pass, to, replyTo, subject, text, html }) {
  return new Promise((resolve, reject) => {
    const socket = tls.connect({ host, port, servername: host }, () => {});
    socket.setTimeout(15000);

    let buffer = '';
    let step = 0;
    let settled = false;

    const finish = (err) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      if (err) reject(err);
      else resolve({ sent: true });
    };

    const sendLine = (cmd) => {
      socket.write(cmd + '\r\n');
    };

    const sanitizeHeader = (v) => String(v || '').replace(/[\r\n]+/g, ' ').trim();
    const safeSubject = sanitizeHeader(subject);
    const safeReplyTo = sanitizeHeader(replyTo);

    const dotStuff = (s) => String(s || '').replace(/\r?\n/g, '\r\n').replace(/^\./gm, '..');
    const logoPath = path.join(PUBLIC_DIR, 'images', 'logo.png');
    const hasLogo = html && fs.existsSync(logoPath);

    let mimeBodyLines = [];
    if (html) {
      const altBoundary = `alt_${crypto.randomBytes(8).toString('hex')}`;
      const relBoundary = `rel_${crypto.randomBytes(8).toString('hex')}`;
      if (hasLogo) {
        const logoB64 = fs.readFileSync(logoPath).toString('base64').replace(/.{1,76}/g, '$&\r\n').trimEnd();
        mimeBodyLines = [
          `Content-Type: multipart/related; boundary="${relBoundary}"`,
          '',
          `--${relBoundary}`,
          `Content-Type: multipart/alternative; boundary="${altBoundary}"`,
          '',
          `--${altBoundary}`,
          'Content-Type: text/plain; charset=utf-8',
          '',
          dotStuff(text),
          '',
          `--${altBoundary}`,
          'Content-Type: text/html; charset=utf-8',
          '',
          dotStuff(html),
          '',
          `--${altBoundary}--`,
          '',
          `--${relBoundary}`,
          'Content-Type: image/png; name="logo.png"',
          'Content-Transfer-Encoding: base64',
          'Content-ID: <sunshine-logo>',
          'Content-Disposition: inline; filename="logo.png"',
          '',
          logoB64,
          `--${relBoundary}--`,
        ];
      } else {
        mimeBodyLines = [
          `Content-Type: multipart/alternative; boundary="${altBoundary}"`,
          '',
          `--${altBoundary}`,
          'Content-Type: text/plain; charset=utf-8',
          '',
          dotStuff(text),
          '',
          `--${altBoundary}`,
          'Content-Type: text/html; charset=utf-8',
          '',
          dotStuff(html),
          '',
          `--${altBoundary}--`,
        ];
      }
    } else {
      mimeBodyLines = ['Content-Type: text/plain; charset=utf-8', '', dotStuff(text)];
    }

    const mimeMessage = [
      `From: "${BUSINESS_CONFIG.businessName}" <${user}>`,
      `To: <${to}>`,
      ...(safeReplyTo ? [`Reply-To: <${safeReplyTo}>`] : []),
      `Subject: ${safeSubject}`,
      'MIME-Version: 1.0',
      ...mimeBodyLines,
      '.',
    ].join('\r\n');

    socket.on('timeout', () => finish(new Error('SMTP connection timed out')));
    socket.on('error', (err) => finish(err));

    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split('\r\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line) continue;
        // Multi-line SMTP responses have '-' after the 3-digit code; wait for space ' '.
        if (line.length >= 4 && line[3] === '-') continue;
        const code = Number(line.slice(0, 3));

        if (step === 0 && code === 220) {
          step = 1;
          sendLine('EHLO localhost');
        } else if (step === 1 && code === 250) {
          step = 2;
          sendLine('AUTH LOGIN');
        } else if (step === 2 && code === 334) {
          step = 3;
          sendLine(Buffer.from(user, 'utf8').toString('base64'));
        } else if (step === 3 && code === 334) {
          step = 4;
          sendLine(Buffer.from(pass, 'utf8').toString('base64'));
        } else if (step === 4 && code === 235) {
          step = 5;
          sendLine(`MAIL FROM:<${user}>`);
        } else if (step === 5 && code === 250) {
          step = 6;
          sendLine(`RCPT TO:<${to}>`);
        } else if (step === 6 && (code === 250 || code === 251)) {
          step = 7;
          sendLine('DATA');
        } else if (step === 7 && code === 354) {
          step = 8;
          sendLine(mimeMessage);
        } else if (step === 8 && code === 250) {
          step = 9;
          sendLine('QUIT');
          finish(null);
          return;
        } else {
          finish(new Error(`SMTP error at step ${step}: ${line}`));
          return;
        }
      }
    });
  });
}

/** Attempt direct email delivery to both company and client via SMTP, with FormSubmit fallback. */
async function trySendEmail(enquiry, formattedText) {
  const user = process.env.SMTP_USER;
  const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');

  if (user && pass) {
    const host = process.env.SMTP_HOST || 'smtp.gmail.com';
    const port = Number(process.env.SMTP_PORT) || 465;
    const companySubject = `[${BUSINESS_CONFIG.groupName}] New Enquiry: ${enquiry.subject || enquiry.service || enquiry.name} (${enquiry.id})`;
    const companyHtml = buildBrandedEmailHtml({
      title: 'New Website Contact Request',
      subtitle: `${BUSINESS_CONFIG.groupName} • Ref: ${enquiry.id}`,
      intro: '',
      enquiry,
    });

    // 1. Send full request to company email, linked with Reply-To = client's email
    await sendSmtpEmail({
      host,
      port,
      user,
      pass,
      to: BUSINESS_CONFIG.contactEmail,
      replyTo: enquiry.email,
      subject: companySubject,
      text: formattedText,
      html: companyHtml,
    });

    // 2. Send confirmation copy to client's email, linked with Reply-To = company email
    let clientSent = false;
    if (enquiry.email) {
      const clientText = [
        `Hello ${enquiry.name},`,
        '',
        `Thank you for contacting ${BUSINESS_CONFIG.businessName} (${BUSINESS_CONFIG.groupName}).`,
        `We have received your request (Reference: ${enquiry.id}).`,
        '',
        'Your Submitted Details:',
        `Mobile / WhatsApp: ${enquiry.phone}`,
        `Email: ${enquiry.email}`,
        ...(enquiry.service ? [`Service: ${enquiry.service}`] : []),
        ...(enquiry.subject ? [`Subject: ${enquiry.subject}`] : []),
        `Message: ${enquiry.message}`,
        '',
        `Our team will reach out to you shortly.`,
        `Direct Call / WhatsApp: 91+ ${BUSINESS_CONFIG.whatsappNumber.replace(/^91/, '')}`,
        `Email: ${BUSINESS_CONFIG.contactEmail}`,
      ].join('\n');

      const clientHtml = buildBrandedEmailHtml({
        title: `Thank you, ${enquiry.name}!`,
        subtitle: `${BUSINESS_CONFIG.businessName} • Ref: ${enquiry.id}`,
        intro: `We have received your request and our solar team will get back to you shortly.`,
        enquiry,
      });

      try {
        await sendSmtpEmail({
          host,
          port,
          user,
          pass,
          to: enquiry.email,
          replyTo: BUSINESS_CONFIG.contactEmail,
          subject: `We received your enquiry (${enquiry.id}) - ${BUSINESS_CONFIG.businessName}`,
          text: clientText,
          html: clientHtml,
        });
        clientSent = true;
      } catch (err) {
        console.error('Client confirmation email failed:', err.message);
      }
    }

    return {
      sent: true,
      clientSent,
      note: clientSent
        ? `Sent to ${BUSINESS_CONFIG.contactEmail} and confirmation sent to ${enquiry.email}`
        : `Sent to ${BUSINESS_CONFIG.contactEmail}`,
    };
  }

  // Fallback relay via FormSubmit if SMTP_PASS is not configured yet
  try {
    const relayRes = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(BUSINESS_CONFIG.contactEmail)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Origin: 'https://sunshineelectricalsolar.com',
        Referer: 'https://sunshineelectricalsolar.com/contact.html',
      },
      body: JSON.stringify({
        name: enquiry.name,
        phone: enquiry.phone,
        email: enquiry.email,
        _replyto: enquiry.email,
        _subject: `[${BUSINESS_CONFIG.groupName}] New Enquiry: ${enquiry.subject || enquiry.service || enquiry.name} (${enquiry.id})`,
        _autoresponse: `Thank you for contacting ${BUSINESS_CONFIG.businessName} (${BUSINESS_CONFIG.groupName}). Your reference ID is ${enquiry.id}. Call/WhatsApp: +${BUSINESS_CONFIG.whatsappNumber}.`,
        message: formattedText,
      }),
    });
    const relayData = await relayRes.json().catch(() => ({}));
    if (relayRes.ok && (relayData.success === 'true' || relayData.success === true)) {
      return {
        sent: true,
        clientSent: true,
        note: `Relayed to ${BUSINESS_CONFIG.contactEmail} (connected with ${enquiry.email})`,
      };
    }
  } catch (err) {
    console.error('Email relay fallback failed:', err.message);
  }

  return { sent: false, clientSent: false, note: 'SMTP password not configured in .env yet' };
}

/** Handle POST /api/contact */
async function handleContactPost(req, res) {
  let body = {};
  if (req.body && typeof req.body === 'object') {
    body = req.body;
  } else {
    let rawBody = '';
    try {
      rawBody = await readRequestBody(req);
    } catch {
      return sendJson(res, 413, { ok: false, error: 'Request payload too large.' });
    }

    const contentType = String(req.headers['content-type'] || '').toLowerCase();
    try {
      if (contentType.includes('application/x-www-form-urlencoded')) {
        body = Object.fromEntries(new URLSearchParams(rawBody));
      } else if (rawBody.trim()) {
        body = JSON.parse(rawBody);
      }
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid request body.' });
    }
  }

  const name = String(body.name || body['Your name'] || '').trim();
  const rawPhone = String(body.phone || body['Phone number'] || '').trim();
  let phoneDigits = rawPhone.replace(/\D/g, '');
  if (phoneDigits.length === 12 && phoneDigits.startsWith('91')) {
    phoneDigits = phoneDigits.slice(2);
  }
  const phone = phoneDigits.length === 10 ? `91+ ${phoneDigits}` : '';
  const email = String(body.email || body['Your email'] || body.Email || '').trim();
  const subject = String(body.subject || body.Subject || '').trim();
  const service = String(body.service || body.Service || '').trim();
  const message = String(body.message || body.Message || '').trim();
  const sourcePage = String(body.sourcePage || 'website').trim().slice(0, 60);

  if (!name) {
    return sendJson(res, 400, { ok: false, error: 'Please enter your name.' });
  }
  if (phoneDigits.length !== 10) {
    return sendJson(res, 400, { ok: false, error: 'Please enter a valid 10-digit phone / WhatsApp number.' });
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return sendJson(res, 400, { ok: false, error: 'Please enter a valid email address.' });
  }
  if (!message && !service) {
    return sendJson(res, 400, { ok: false, error: 'Please enter your message.' });
  }

  const id = `SES-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const enquiry = {
    id,
    name,
    phone,
    email,
    subject,
    service,
    message: message || `Interested in ${service}`,
    sourcePage,
    createdAt: new Date().toISOString(),
  };

  try {
    saveEnquiry(enquiry);
  } catch (err) {
    console.error('Failed to save enquiry:', err);
    return sendJson(res, 500, { ok: false, error: 'Could not save your request. Please try again.' });
  }

  const formattedText = formatEnquiryMessage(enquiry);
  const mailSubject = `${BUSINESS_CONFIG.groupName} - Connecting with ${BUSINESS_CONFIG.businessName}: ${enquiry.subject || enquiry.service || enquiry.name} (${enquiry.id})`;
  const gmailBody = [
    formattedText,
    '',
    `Client Email: ${enquiry.email}`,
    `Company Email: ${BUSINESS_CONFIG.contactEmail}`,
  ].join('\n');
  const whatsappUrl = `https://wa.me/${BUSINESS_CONFIG.whatsappNumber}?text=${encodeURIComponent(formattedText)}`;
  const mailtoUrl = `mailto:${BUSINESS_CONFIG.contactEmail}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(gmailBody)}`;
  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1${enquiry.email ? `&authuser=${encodeURIComponent(enquiry.email)}&cc=${encodeURIComponent(enquiry.email)}` : ''}&to=${encodeURIComponent(BUSINESS_CONFIG.contactEmail)}&su=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(gmailBody)}`;

  let emailSent = false;
  let clientEmailSent = false;
  let emailNote = 'SMTP not configured';
  try {
    const mailResult = await trySendEmail(enquiry, formattedText);
    emailSent = mailResult.sent;
    clientEmailSent = Boolean(mailResult.clientSent);
    emailNote = mailResult.note;
  } catch (err) {
    console.error('Failed to send SMTP email:', err.message);
    emailNote = 'SMTP delivery failed; check .env settings';
  }

  return sendJson(res, 201, {
    ok: true,
    id: enquiry.id,
    createdAt: enquiry.createdAt,
    emailSent,
    clientEmailSent,
    emailNote,
    formattedText,
    whatsappUrl,
    mailtoUrl,
    gmailUrl,
  });
}

/** Handle POST /api/newsletter (mail-only inquiry / subscription) */
async function handleNewsletterPost(req, res) {
  let body = {};
  if (req.body && typeof req.body === 'object') {
    body = req.body;
  } else {
    let rawBody = '';
    try {
      rawBody = await readRequestBody(req);
    } catch {
      return sendJson(res, 413, { ok: false, error: 'Request payload too large.' });
    }

    try {
      if (rawBody.trim()) body = JSON.parse(rawBody);
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid request body.' });
    }
  }

  const email = String(body.email || '').trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return sendJson(res, 400, { ok: false, error: 'Please enter a valid email address.' });
  }

  ensureStorage();
  let list = [];
  try {
    if (fs.existsSync(NEWSLETTER_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(NEWSLETTER_FILE, 'utf8'));
      if (Array.isArray(parsed)) list = parsed;
    }
  } catch {
    list = [];
  }
  const record = {
    id: `NL-${Date.now().toString(36).toUpperCase()}`,
    email,
    createdAt: new Date().toISOString(),
  };
  list.unshift(record);
  fs.writeFileSync(NEWSLETTER_FILE, JSON.stringify(list, null, 2) + '\n', 'utf8');

  const subject = `${BUSINESS_CONFIG.groupName} - Newsletter & Mail Inquiry from ${email}`;
  const mailBody = [
    `Hello ${BUSINESS_CONFIG.groupName} (${BUSINESS_CONFIG.businessName}),`,
    '',
    'Please connect with me via email regarding solar energy solutions and updates.',
    `Subscriber / Client Email: ${email}`,
    `Company Email: ${BUSINESS_CONFIG.contactEmail}`,
  ].join('\n');

  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&authuser=${encodeURIComponent(email)}&cc=${encodeURIComponent(email)}&to=${encodeURIComponent(BUSINESS_CONFIG.contactEmail)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(mailBody)}`;

  let emailSent = false;
  const user = process.env.SMTP_USER;
  const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');
  if (user && pass) {
    try {
      await sendSmtpEmail({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: Number(process.env.SMTP_PORT) || 465,
        user,
        pass,
        to: BUSINESS_CONFIG.contactEmail,
        replyTo: email,
        subject,
        text: mailBody,
      });
      emailSent = true;
    } catch (err) {
      console.error('Newsletter SMTP failed:', err.message);
    }
  }

  return sendJson(res, 201, { ok: true, id: record.id, email, emailSent, gmailUrl });
}

/** Serve static website files safely without exposing server code or secrets. */
function serveStaticFile(req, res, reqPath) {
  let cleanPath = decodeURIComponent(reqPath);
  if (cleanPath === '/') cleanPath = '/html/index.html';

  const lower = cleanPath.toLowerCase();
  if (
    lower.includes('..') ||
    path.basename(lower).startsWith('.') ||
    BLOCKED_PREFIXES.some((prefix) => lower === prefix || lower.startsWith(prefix + '/'))
  ) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }

  let fullPath = path.resolve(PUBLIC_DIR, '.' + cleanPath);
  if (!fullPath.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  // Allow clean root-level HTML URLs (e.g., /contact.html -> public/html/contact.html)
  if (!fs.existsSync(fullPath) && cleanPath.toLowerCase().endsWith('.html') && !cleanPath.toLowerCase().startsWith('/html/')) {
    const htmlCandidate = path.resolve(PUBLIC_DIR, 'html', cleanPath.replace(/^\/+/, ''));
    if (htmlCandidate.startsWith(path.join(PUBLIC_DIR, 'html') + path.sep)) {
      fullPath = htmlCandidate;
    }
  }

  fs.stat(fullPath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }

    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const range = req.headers.range;

    if (range && ext === '.mp4') {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : stats.size - 1;
      if (Number.isNaN(start) || start >= stats.size || end >= stats.size) {
        res.writeHead(416, { 'Content-Range': `bytes */${stats.size}` });
        res.end();
        return;
      }
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${stats.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Content-Type': contentType,
      });
      fs.createReadStream(fullPath, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stats.size,
      'Accept-Ranges': 'bytes',
    });
    fs.createReadStream(fullPath).pipe(res);
  });
}

/** Handle GET /api/health */
function handleHealthGet(_req, res) {
  return sendJson(res, 200, {
    ok: true,
    businessName: BUSINESS_CONFIG.businessName,
    groupName: BUSINESS_CONFIG.groupName,
    whatsappNumber: `91+ ${BUSINESS_CONFIG.whatsappNumber.replace(/^91/, '')}`,
    contactEmail: BUSINESS_CONFIG.contactEmail,
    emailConfigured: Boolean(process.env.SMTP_USER && (process.env.SMTP_PASS || '').trim()),
  });
}

/** Handle GET /api/enquiries */
function handleEnquiriesGet(req, res) {
  const adminKey = process.env.ADMIN_KEY;
  if (adminKey) {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const provided = req.headers['x-admin-key'] || url.searchParams.get('key');
    if (provided !== adminKey) {
      return sendJson(res, 401, { ok: false, error: 'Unauthorized' });
    }
  }
  const enquiries = readEnquiries();
  return sendJson(res, 200, { ok: true, count: enquiries.length, enquiries });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (req.method === 'GET' && url.pathname === '/api/health') {
    return handleHealthGet(req, res);
  }

  if (req.method === 'POST' && url.pathname === '/api/contact') {
    return handleContactPost(req, res);
  }

  if (req.method === 'POST' && url.pathname === '/api/newsletter') {
    return handleNewsletterPost(req, res);
  }

  if (req.method === 'GET' && url.pathname === '/api/enquiries') {
    return handleEnquiriesGet(req, res);
  }

  if (req.method === 'GET' || req.method === 'HEAD') {
    return serveStaticFile(req, res, url.pathname);
  }

  sendJson(res, 405, { ok: false, error: 'Method not allowed' });
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`${BUSINESS_CONFIG.businessName} backend running at http://localhost:${PORT}`);
  });
}

module.exports = {
  server,
  sendJson,
  formatEnquiryMessage,
  handleHealthGet,
  handleContactPost,
  handleNewsletterPost,
  handleEnquiriesGet,
};
