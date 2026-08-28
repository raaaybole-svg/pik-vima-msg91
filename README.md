# पिक विमा - MSG91 OTP + Payment

## Included
- public/index.html
- server.js
- package.json
- render.yaml
- .env.example
- README.md

## MSG91
Environment variables:
- MSG91_AUTHKEY
- MSG91_TEMPLATE_ID

Flow मध्ये `OTP` variable असावा.

## Payment
₹250 साठी UPI ID `7039775776@ptyes` वापरले आहे.
हा code UPI app उघडतो. UPI payment ची वास्तविक server-side confirmation/verification वेगळी जोडणे आवश्यक आहे; फक्त app उघडणे म्हणजे payment successful झाले असे समजू नये.

## Google Sheet
`GOOGLE_WEB_APP_URL` मध्ये तुमच्या Google Apps Script Web App ची URL द्या. त्याला POST JSON स्वीकारून sheet मध्ये save/search करणे आवश्यक आहे.

## Render
GitHub repo जोडून:
Build: npm install
Start: npm start
Environment Variables वरून values सेट करा.
