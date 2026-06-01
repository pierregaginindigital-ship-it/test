import { getStore } from '@netlify/blobs';

// --- Stockage Netlify Blobs (remplace les fichiers JSON) ---
// getStore doit être appelé À L'INTÉRIEUR du handler (exigence Netlify en production).
function store() {
  return getStore({ name: 'call-logger', consistency: 'strong' });
}
async function getCalls(s) {
  return (await s.get('calls', { type: 'json' })) || [];
}
async function getConfig(s) {
  return (await s.get('config', { type: 'json' })) || { forwardTo: '', recordCalls: false };
}

// Validation d'un numéro au format international E.164 (+ puis 7 à 15 chiffres)
function isValidNumber(n) {
  return typeof n === 'string' && /^\+[1-9]\d{6,14}$/.test(n.trim());
}

// --- Construction des réponses TwiML (XML lu par Twilio) ---
const XML_HEADER = '<?xml version="1.0" encoding="UTF-8"?>';

function twimlIncoming(cfg) {
  if (!cfg.forwardTo) {
    return `${XML_HEADER}<Response><Say language="fr-FR">Aucun numéro de redirection n'est configuré.</Say><Hangup/></Response>`;
  }
  const announce = cfg.recordCalls
    ? `<Say language="fr-FR">Cet appel est susceptible d'être enregistré.</Say>`
    : '';
  const record = cfg.recordCalls ? 'record-from-answer-dual' : 'do-not-record';
  const recCb = cfg.recordCalls ? ' recordingStatusCallback="/voice/recording"' : '';
  return `${XML_HEADER}<Response>${announce}<Dial action="/voice/completed" method="POST" timeout="25" record="${record}"${recCb}><Number>${cfg.forwardTo}</Number></Dial></Response>`;
}
function twimlHangup() {
  return `${XML_HEADER}<Response><Hangup/></Response>`;
}

// --- Réponses utilitaires ---
function xml(body) {
  return new Response(body, { headers: { 'content-type': 'text/xml' } });
}
function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

// --- Handler principal (Netlify Functions v2) ---
export default async (req) => {
  const url = new URL(req.url);
  const pathname = url.pathname;
  const method = req.method;
  const s = store();
  const raw = method === 'GET' ? '' : await req.text();

  // ===== Webhooks Twilio =====
  if (pathname === '/voice/incoming' && method === 'POST') {
    const p = new URLSearchParams(raw);
    const calls = await getCalls(s);
    calls.unshift({
      sid: p.get('CallSid'),
      from: p.get('From'),
      to: p.get('To'),
      receivedAt: new Date().toISOString(),
      status: 'en cours',
      durationSec: null,
      recordingUrl: null,
    });
    await s.setJSON('calls', calls);

    // Numéro de redirection : priorité au paramètre ?forwardTo=... dans l'URL
    // (pratique pour avoir un numéro de destination différent par numéro Twilio),
    // sinon on retombe sur le numéro configuré dans les réglages.
    const cfg = await getConfig(s);
    let override = url.searchParams.get('forwardTo');
    if (override) {
      // Dans une URL, un "+" peut arriver décodé en espace : on normalise
      override = override.replace(/\s/g, '');
      if (override && !override.startsWith('+')) override = '+' + override;
    }
    const effective = {
      forwardTo: override && isValidNumber(override) ? override : cfg.forwardTo,
      recordCalls: cfg.recordCalls,
    };
    return xml(twimlIncoming(effective));
  }

  if (pathname === '/voice/completed' && method === 'POST') {
    const p = new URLSearchParams(raw);
    const calls = await getCalls(s);
    const call = calls.find((c) => c.sid === p.get('CallSid'));
    if (call) {
      call.status = p.get('DialCallStatus') || 'terminé';
      const d = p.get('DialCallDuration');
      call.durationSec = d ? Number(d) : 0;
      await s.setJSON('calls', calls);
    }
    return xml(twimlHangup());
  }

  if (pathname === '/voice/recording' && method === 'POST') {
    const p = new URLSearchParams(raw);
    const calls = await getCalls(s);
    const call = calls.find((c) => c.sid === p.get('CallSid'));
    if (call) {
      call.recordingUrl = p.get('RecordingUrl');
      await s.setJSON('calls', calls);
    }
    return new Response('', { status: 200 });
  }

  // ===== API du dashboard / réglages =====
  if (pathname === '/api/calls' && method === 'GET') {
    return json(await getCalls(s));
  }

  if (pathname === '/api/settings' && method === 'GET') {
    return json(await getConfig(s));
  }

  if (pathname === '/api/settings' && method === 'POST') {
    let body = {};
    try { body = JSON.parse(raw || '{}'); } catch { /* ignore */ }
    if (!isValidNumber(body.forwardTo)) {
      return json({ error: 'Numéro invalide. Utilise le format international, ex : +351912345678' }, 400);
    }
    const cfg = { forwardTo: body.forwardTo.trim(), recordCalls: body.recordCalls === true };
    await s.setJSON('config', cfg);
    return json({ ok: true, config: cfg });
  }

  return json({ error: 'Route inconnue' }, 404);
};

// Routes prises en charge par cette fonction
export const config = {
  path: ['/api/calls', '/api/settings', '/voice/incoming', '/voice/completed', '/voice/recording'],
};
