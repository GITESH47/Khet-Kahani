# Local setup

Install Node.js 22 or later and npm. Run `npm ci` and `npm run dev`, then open http://localhost:3000. Home, About, and Contact work without external credentials. Your language choice persists in the browser.

Run the quality checks listed in the README. Playwright can use an installed Edge browser on Windows by setting `$env:PLAYWRIGHT_BROWSER_CHANNEL = 'msedge'` in PowerShell. Without that setting, install Playwright Chromium.

See [Supabase setup](SUPABASE_SETUP.md) to connect an existing database project.

