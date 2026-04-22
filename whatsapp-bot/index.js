const express = require("express");
const bodyParser = require("body-parser");
const { MessagingResponse } = require("twilio").twiml;

const app = express();
app.use(bodyParser.urlencoded({ extended: false }));

const sessions = {};
const GREETINGS = ["hi", "hello", "hey"];

const LANG = {
  en: {
    menu: `How can I help you?
1. Raise Complaint
2. Check Complaint Status
3. Previous Complaints
4. Contact Department
5. Exit`,

    issue: `Select issue type:
1. Garbage / Wastage
2. Water Issue
3. Polluted Water
4. Pipeline Leakage
5. Cancel`,
  },
};

app.post("/whatsapp", (req, res) => {
  const from = req.body.From;
  const rawMsg = req.body.Body || "";
  const msg = rawMsg.trim().toLowerCase();

  const latitude = req.body.Latitude;
  const longitude = req.body.Longitude;
  const numMedia = parseInt(req.body.NumMedia || "0");
  const mediaUrl = req.body.MediaUrl0;

  const twiml = new MessagingResponse();

  if (!sessions[from]) {
    sessions[from] = { step: "START" };
  }

  const session = sessions[from];

  // ✅ GLOBAL EXIT
  if (msg === "exit") {
    delete sessions[from];
    twiml.message("✅ Session ended. Thank you.");
    return send(res, twiml);
  }

  // ✅ GLOBAL GREETING
  if (GREETINGS.includes(msg)) {
    sessions[from] = { step: "LANGUAGE" };
    twiml.message(`Please select language:
1. Hindi
2. English
3. Marathi`);
    return send(res, twiml);
  }

  // ✅ LANGUAGE
  if (session.step === "LANGUAGE") {
    session.language = msg === "1" ? "hi" : msg === "2" ? "en" : "mr";
    session.step = "MENU";
    twiml.message(LANG.en.menu);
    return send(res, twiml);
  }

  // ✅ MENU
  if (session.step === "MENU") {
    if (msg === "1") {
      session.step = "ISSUE";
      twiml.message(LANG.en.issue);
    } else if (msg === "5") {
      delete sessions[from];
      twiml.message("✅ Session closed.");
    } else {
      twiml.message("Feature coming soon. Type hi to restart.");
    }
    return send(res, twiml);
  }

  // ✅ ISSUE
  if (session.step === "ISSUE") {
    if (msg === "5") {
      delete sessions[from];
      twiml.message("❌ Cancelled.");
      return send(res, twiml);
    }

    session.issueType = msg;
    session.step = "DETAILS";
    twiml.message("✍️ Please describe your complaint.");
    return send(res, twiml);
  }

  // ✅ DETAILS
  if (session.step === "DETAILS") {
    session.description = rawMsg;
    session.step = "ADDRESS";
    twiml.message("📍 Please send your address.");
    return send(res, twiml);
  }

  // ✅ ADDRESS
  if (session.step === "ADDRESS") {
    session.address = rawMsg;
    session.step = "LOCATION";
    twiml.message("📌 Please share your location using WhatsApp location feature.");
    return send(res, twiml);
  }

  // ✅ LOCATION RECEIVED
  if (session.step === "LOCATION") {
    if (latitude && longitude) {
      session.latitude = latitude;
      session.longitude = longitude;
      session.step = "CONFIRM_LOCATION";

      twiml.message(
        `📍 Location received:
Latitude: ${latitude}
Longitude: ${longitude}

Is this your correct location?
1. Yes
2. No (Send again)`
      );
      return send(res, twiml);
    }

    twiml.message("❌ Please share location using WhatsApp location option.");
    return send(res, twiml);
  }

  // ✅ LOCATION CONFIRMATION
  if (session.step === "CONFIRM_LOCATION") {
    if (msg === "1") {
      session.step = "IMAGE";
      twiml.message("📷 Please upload an image for reference (optional) or type skip.");
    } else if (msg === "2") {
      session.step = "LOCATION";
      twiml.message("📌 Please share your location again.");
    } else {
      twiml.message("Please select 1 or 2.");
    }
    return send(res, twiml);
  }

  // ✅ IMAGE
  if (session.step === "IMAGE") {
    if (numMedia > 0) {
      session.image = mediaUrl;
    }

    twiml.message(
      `✅ Complaint registered successfully!

📌 Issue Type: ${session.issueType}
📍 Address: ${session.address}
🧭 Location: ${session.latitude}, ${session.longitude}

Our team will contact you shortly.
Type hi to start again.`
    );

    delete sessions[from];
    return send(res, twiml);
  }

  // ✅ FALLBACK
  twiml.message("Please choose a valid option or type hi to restart.");
  send(res, twiml);
});

function send(res, twiml) {
  res.type("text/xml");
  res.send(twiml.toString());
}

app.listen(3000, () => {
  console.log("✅ WhatsApp bot running on port 3000");
});