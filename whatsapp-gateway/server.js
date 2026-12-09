const express = require("express");
const pino = require("pino");
const QRCode = require("qrcode");
const fs = require("fs");
const path = require("path");
const {
  default: makeWASocket,
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} = require("@whiskeysockets/baileys");

const app = express();
app.use(express.json({ limit: "2mb" }));

const PORT = Number(process.env.PORT || 3001);
const API_SECRET = process.env.API_SECRET || "ambua-gateway-secret";
const SESSION_DIR = process.env.SESSION_DIR || "./auth_session";
const WEBHOOK_URL = process.env.WEBHOOK_URL || "";

let sock = null;
let connectionState = "connecting";
let latestQr = null;
const stats = {
  houseHuntingSent: 0,
  rentManagementSent: 0,
};

const outboundQueue = [];
let processingQueue = false;

function normalizeKenyanJid(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return null;
  let norm = digits;
  if (norm.startsWith("0") && norm.length >= 10) norm = "254" + norm.slice(1, 10);
  else if ((norm.startsWith("7") || norm.startsWith("1")) && norm.length >= 9) {
    norm = "254" + norm.slice(0, 9);
  } else if (norm.startsWith("254") && norm.length >= 12) {
    norm = norm.slice(0, 12);
  }
  return `${norm}@s.whatsapp.net`;
}

function requireApiKey(req, res, next) {
  const key = req.headers["x-api-key"];
  if (!key || key !== API_SECRET) {
    return res.status(401).json({ ok: false, error: "Unauthorized: Invalid x-api-key" });
  }
  next();
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function processQueue() {
  if (processingQueue) return;
  processingQueue = true;
  while (outboundQueue.length > 0) {
    const job = outboundQueue.shift();
    try {
      if (!sock || connectionState !== "open") {
        job.reject(new Error("WhatsApp socket is not connected"));
        continue;
      }
      const jid = normalizeKenyanJid(job.phone);
      if (!jid) {
        job.reject(new Error("Invalid Kenyan phone number"));
        continue;
      }
      const [exists] = await sock.onWhatsApp(jid);
      if (!exists?.exists) {
        job.reject(new Error(`Number ${job.phone} is not registered on WhatsApp`));
        continue;
      }
      const sent = await sock.sendMessage(jid, { text: job.message });
      if (job.category === "rent_management") stats.rentManagementSent += 1;
      else stats.houseHuntingSent += 1;

      job.resolve({
        ok: true,
        messageId: sent?.key?.id || null,
        to: jid,
        category: job.category,
      });

      const delayMs = 1500 + Math.floor(Math.random() * 1500);
      await sleep(delayMs);
    } catch (err) {
      job.reject(err);
    }
  }
  processingQueue = false;
}

function enqueueSend({ phone, message, category = "house_hunting" }) {
  return new Promise((resolve, reject) => {
    outboundQueue.push({ phone, message, category, resolve, reject });
    processQueue();
  });
}

async function startSocket() {
  fs.mkdirSync(path.resolve(SESSION_DIR), { recursive: true });
  const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: "silent" }),
    markOnlineOnConnect: false,
    browser: ["Ambua Nest Realty", "Chrome", "1.0.0"],
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) latestQr = qr;
    if (connection === "open") {
      connectionState = "open";
      latestQr = null;
    } else if (connection === "close") {
      connectionState = "closed";
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code === DisconnectReason.loggedOut) {
        fs.rmSync(path.resolve(SESSION_DIR), { recursive: true, force: true });
        latestQr = null;
      }
      setTimeout(startSocket, 3000);
    }
  });

  sock.ev.on("messages.upsert", async ({ messages }) => {
    if (!WEBHOOK_URL || !messages?.length) return;
    for (const msg of messages) {
      if (msg.key.fromMe) continue;
      const text =
        msg.message?.conversation ||
        msg.message?.extendedTextMessage?.text ||
        "";
      if (!text) continue;
      fetch(WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": API_SECRET },
        body: JSON.stringify({
          from: msg.key.remoteJid,
          pushName: msg.pushName || "",
          text,
          timestamp: msg.messageTimestamp,
        }),
      }).catch(() => {});
    }
  });
}

app.get(["/", "/status"], (_req, res) => {
  res.json({
    ok: true,
    service: "ambua-whatsapp-gateway",
    connectionState,
    qrAvailable: Boolean(latestQr),
    queueSize: outboundQueue.length,
    stats,
  });
});

app.get("/qr", async (_req, res) => {
  if (connectionState === "open") {
    return res.send(
      `<html><body style="font-family:sans-serif;text-align:center;padding:40px"><h2>WhatsApp Connected</h2><p>Ambua Nest Realty Gateway is online.</p></body></html>`
    );
  }
  if (!latestQr) {
    return res.send(
      `<html><head><meta http-equiv="refresh" content="3"></head><body style="font-family:sans-serif;text-align:center;padding:40px"><h3>Generating QR Code...</h3></body></html>`
    );
  }
  const img = await QRCode.toDataURL(latestQr);
  res.send(
    `<html><head><meta http-equiv="refresh" content="12"></head><body style="font-family:sans-serif;text-align:center;padding:30px"><h2>Scan with WhatsApp Linked Devices</h2><img src="${img}" style="max-width:300px"/><p>Auto-refreshes every 12 seconds.</p></body></html>`
  );
});

app.post("/send-message", requireApiKey, async (req, res) => {
  try {
    const { phone, message, category = "house_hunting" } = req.body || {};
    if (!phone || !message) {
      return res.status(400).json({ ok: false, error: "phone and message are required" });
    }
    const result = await enqueueSend({ phone, message, category });
    res.json(result);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/send-bulk", requireApiKey, async (req, res) => {
  const recipients = Array.isArray(req.body?.recipients) ? req.body.recipients : [];
  const category = req.body?.category || "house_hunting";
  const results = [];
  for (const item of recipients) {
    try {
      const r = await enqueueSend({
        phone: item.phone,
        message: item.message,
        category,
      });
      results.push(r);
    } catch (err) {
      results.push({ ok: false, phone: item.phone, error: err.message });
    }
  }
  res.json({ ok: true, results });
});

app.post("/logout", requireApiKey, async (_req, res) => {
  try {
    if (sock) await sock.logout();
    fs.rmSync(path.resolve(SESSION_DIR), { recursive: true, force: true });
    latestQr = null;
    res.json({ ok: true, message: "Logged out and session cleared" });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Ambua WhatsApp Gateway running on port ${PORT}`);
  startSocket();
});
