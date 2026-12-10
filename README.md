# Sunshine Electrical & Solar

Official website and enquiry backend for **Sunshine Electrical & Solar** (**Sunshine Group**), Nagpur, Maharashtra.

## Project Structure

```text
├── backend/
│   └── server.js          # Zero-dependency Node.js server, API & SMTP emailer
├── public/
│   ├── html/              # HTML pages (index, about, service, project, contact, terms)
│   ├── css/
│   │   └── style.css      # Website stylesheet
│   ├── js/
│   │   └── script.js      # Frontend interactions & form validation
│   ├── images/            # Logos, project photos, flyers & client portraits
│   └── videos/            # On-site installation walkthrough videos (.mp4)
├── .env.example           # Environment variable template
├── .gitignore             # Excludes .env, data/ & node_modules/
└── package.json           # Project metadata and start scripts
```

## Quick Start

1. Start the server (requires Node.js 18+):

   ```bash
   npm start
   ```

   Or run directly:

   ```bash
   node backend/server.js
   ```

2. Open `http://localhost:3000` in your browser.

## Optional Gmail SMTP Setup

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Add your 16-character Gmail App Password to `SMTP_PASS=` in `.env` and restart `npm start`.

## Contact

- **Phone / WhatsApp:** `91+ 9168508537`
- **Email:** `Sunshineelectricalandsolar358@gmail.com`
- **Address:** Aim High Institute Building, Beside Paul Bricks, Indora Square, Nagpur, Maharashtra 440017
