const express = require("express");
const path = require("path");

const app = express();

app.use(express.json({ limit: "1mb" }));

const PORT = process.env.PORT || 3000;

const AUTH = process.env.MSG91_AUTHKEY;
const TEMPLATE = process.env.MSG91_TEMPLATE_ID;
const SHEET_URL = process.env.GOOGLE_WEB_APP_URL || "";

const otpStore = new Map();

function mobile(v) {
  return String(v || "").replace(/\D/g, "");
}

function id(prefix) {
  return (
    prefix +
    "-" +
    Date.now().toString(36).toUpperCase() +
    "-" +
    Math.floor(1000 + Math.random() * 9000)
  );
}

/* =========================
   HOME PAGE
========================= */

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

/* =========================
   STATIC FILES
========================= */

app.use(express.static(__dirname));

/* =========================
   GOOGLE SHEET
========================= */

async function sheet(data) {

  if (!SHEET_URL) {
    return {
      success: true,
      skipped: true
    };
  }

  try {

    const r = await fetch(SHEET_URL, {
      method: "POST",

      headers: {
        "Content-Type": "text/plain;charset=utf-8"
      },

      body: JSON.stringify(data)
    });

    return await r.json().catch(() => ({
      success: r.ok
    }));

  } catch (e) {

    return {
      success: false,
      message: e.message
    };

  }
}

/* =========================
   SEND OTP - MSG91
========================= */

app.post("/api/send-otp", async (req, res) => {

  const m = mobile(req.body.mobile);

  if (!/^[6-9]\d{9}$/.test(m)) {

    return res.status(400).json({
      success: false,
      message: "योग्य 10 अंकी मोबाइल नंबर टाका."
    });

  }

  if (!AUTH || !TEMPLATE) {

    return res.status(500).json({
      success: false,
      message:
        "MSG91_AUTHKEY किंवा MSG91_TEMPLATE_ID सेट केलेले नाही."
    });

  }

  const otp = String(
    Math.floor(100000 + Math.random() * 900000)
  );

  otpStore.set(m, {
    otp: otp,
    expires: Date.now() + 300000,
    attempts: 0
  });

  try {

    const r = await fetch(
      "https://control.msg91.com/api/v5/flow",
      {
        method: "POST",

        headers: {
          accept: "application/json",
          authkey: AUTH,
          "content-type": "application/json"
        },

        body: JSON.stringify({
          template_id: TEMPLATE,
          short_url: "0",

          recipients: [
            {
              mobiles: "91" + m,
              OTP: otp
            }
          ]
        })
      }
    );

    const d = await r.json().catch(() => ({}));

    console.log("MSG91 Response:", d);

    if (!r.ok) {

      otpStore.delete(m);

      return res.status(502).json({
        success: false,
        message:
          "MSG91 कडून OTP SMS पाठवता आला नाही."
      });

    }

    res.json({
      success: true,
      message:
        "OTP तुमच्या मोबाइलवर पाठवला आहे."
    });

  } catch (e) {

    console.error("MSG91 Error:", e);

    otpStore.delete(m);

    res.status(500).json({
      success: false,
      message: "MSG91 connection error."
    });

  }

});

/* =========================
   VERIFY OTP
========================= */

app.post("/api/verify-otp", (req, res) => {

  const m = mobile(req.body.mobile);
  const o = String(req.body.otp || "");

  const x = otpStore.get(m);

  if (!x) {

    return res.status(400).json({
      success: false,
      message:
        "OTP सापडला नाही. नवीन OTP मागवा."
    });

  }

  if (Date.now() > x.expires) {

    otpStore.delete(m);

    return res.status(400).json({
      success: false,
      message:
        "OTP ची मुदत संपली आहे."
    });

  }

  x.attempts++;

  if (x.attempts > 5) {

    otpStore.delete(m);

    return res.status(429).json({
      success: false,
      message:
        "खूप चुकीचे प्रयत्न. नवीन OTP मागवा."
    });

  }

  if (x.otp !== o) {

    return res.status(400).json({
      success: false,
      message:
        "OTP चुकीचा आहे."
    });

  }

  otpStore.delete(m);

  res.json({
    success: true,
    message:
      "Login यशस्वी!"
  });

});

/* =========================
   REGISTER
========================= */

app.post("/api/register", async (req, res) => {

  const d = req.body;

  const m = mobile(d.mobile);

  const memberID =
    "MEM-" +
    m.slice(-4) +
    "-" +
    new Date().getFullYear();

  const applicationNumber = id("PVM");

  const out = {
    ...d,
    memberID,
    applicationNumber,
    status: "Submitted",
    createdAt: new Date().toISOString()
  };

  const s = await sheet(out);

  if (!s.success) {

    return res.status(502).json({
      success: false,
      message:
        "Google Sheet मध्ये अर्ज सेव्ह झाला नाही."
    });

  }

  res.json({
    success: true,
    memberID,
    applicationNumber,
    status: "Submitted"
  });

});

/* =========================
   CLAIM
========================= */

app.post("/api/claim", async (req, res) => {

  const d = req.body;

  const claimNumber = id("CLM");

  const memberID =
    "MEM-" +
    mobile(d.mobile).slice(-4) +
    "-" +
    new Date().getFullYear();

  const out = {
    ...d,
    memberID,
    claimNumber,
    status: "Claim Submitted",
    createdAt: new Date().toISOString()
  };

  const s = await sheet(out);

  if (!s.success) {

    return res.status(502).json({
      success: false,
      message:
        "Google Sheet मध्ये दावा सेव्ह झाला नाही."
    });

  }

  res.json({
    success: true,
    memberID,
    claimNumber,
    status: "Claim Submitted"
  });

});

/* =========================
   SEARCH
========================= */

app.post("/api/search", async (req, res) => {

  if (!SHEET_URL) {

    return res.json({
      success: true,
      member: null
    });

  }

  const r = await sheet({
    action: "search",
    mobile: mobile(req.body.mobile)
  });

  res.json(r);

});

/* =========================
   HEALTH CHECK
========================= */

app.get("/health", (req, res) => {

  res.json({
    ok: true,
    message: "Pik Vima server is running"
  });

});

/* =========================
   START SERVER
========================= */

app.listen(PORT, () => {

  console.log(
    "Server running on " + PORT
  );

});
