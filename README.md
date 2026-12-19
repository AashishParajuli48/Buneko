# Buneko - A Business Kickstarter Platform

Node.js + Express + SQLite backend with a vanilla HTML/CSS/JS frontend and Chart.js charts.

## Run locally
1. Install Node.js 18 or newer.
2. In this folder run: `npm install`
3. Start the server: `npm start`
4. Open http://localhost:3000

The SQLite database (`database/buneko.db`) and its tables are created automatically on first start, and data persists across restarts.

## Folder structure
```
Buneko/
├── welcome.html  features.html  signup.html  login.html
├── home.html  inventory.html  sales.html  news.html
├── css/styles.css
├── js/script.js
├── server.js
├── database/buneko.db   (created on first run)
├── package.json
└── README.md
```

## Notes
- Passwords are hashed with bcrypt (the `bcryptjs` package, same algorithm, no native build). Login uses server-side sessions with HttpOnly cookies. Every inventory and sales query is filtered by the logged-in user's id.
- Sessions are kept in memory, so you are logged out when the server restarts. For production use a persistent session store, set `SESSION_SECRET`, `NODE_ENV=production` and serve over HTTPS.
- Business News shows clearly labelled sample articles. To use a real news service, change the `getNews()` function in `server.js` to return `{ sample: false, articles: [...] }` with `category`, `title`, `summary`, `date` and `url`.
- "Forgot password" shows a message only; email-based reset needs an email service and is not included.
- Currency is shown as Rs. Change the `money()` helper in `js/script.js` to use another currency.
