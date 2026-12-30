# Centensor

**Centensor** is a modern multi-currency personal finance and general ledger expense tracking application, engineered as a multi-tenant service (SaaS). It features a month-view worksheet matrix, multi-currency account books (e.g. INR, AED, USD), double-entry GL ledger reconciliation, and rich category analytics.

## Features

- **Multi-Tenant SaaS Architecture**: Complete user isolation with private account books, ledger accounts, transactions, and categories per user.
- **Secure Authentication**: Built-in credential authentication with bcrypt password hashing and JWT sessions via NextAuth / Auth.js v5.
- **Instant Workspace Provisioning**: Newly registered users automatically receive pre-configured account books (INR, AED, USD), default cash & bank accounts, and standard general ledger category taxonomy.
- **Multi-Currency Account Books**: Manage separate country or account books with automated master base currency conversions.
- **Monthly Worksheet Matrix**: Interactive daily expense grid with live category head and subcategory rollups.
- **Double-Entry General Ledger**: Settle transactions with real-time balance calculations across bank, cash, and credit card accounts.
- **Analytics & Visual Dashboards**: Monthly burn rate, category breakdowns, and exportable reports.
- **Embedded SQLite Backend**: Zero-config, low-latency local database storage with WAL mode enabled.

## Getting Started

1. Install dependencies:

```bash
npm install
```

2. Copy the environment variables template:

```bash
cp .env.example .env.local
```

3. Run the development server:

```bash
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000) in your browser (or [http://localhost:18667](http://localhost:18667) when running the production launcher).

### Default Demo Credentials

- **Email**: `demo@centensor.com`
- **Password**: `Password123!`

Or click **Create an Account** to register a new user with instant isolated workspace provisioning.

---

## Running Centensor as a Native macOS Desktop App

You can launch Centensor directly like an installed macOS desktop application (from Spotlight, Launchpad, or your Dock in a standalone Chrome window) without manually typing CLI commands each time.

### Initial Setup (Automator Launcher)

1. **Pre-build the application**:
   ```bash
   npm run build
   ```
2. **Open Automator**:
   - Press `Cmd + Space`, search for **Automator**, and press Enter.
   - Click **New Document** → choose **Application** → click **Choose**.
3. **Add the Run Shell Script action**:
   - Search for **Run Shell Script** in the top-left actions search bar and drag it into the canvas on the right.
   - Set **Shell** to `/bin/zsh`.
   - Paste the following script into the text area:

   ```bash
   # Ensure system tools, Node, and Homebrew are in PATH
   export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:~/.nvm/versions/node/$(ls ~/.nvm/versions/node 2>/dev/null | tail -n 1)/bin:$PATH"

   PROJECT_DIR="/Users/jobindaniel/DEV/Jobin Daniel Inc/Centensor"
   PORT=18667

   cd "$PROJECT_DIR" || exit 1

   # 1. Check if the app is already listening on port 18667
   if ! /usr/sbin/lsof -i :$PORT >/dev/null 2>&1; then
     PORT=$PORT npm run start &

     # Wait up to 10 seconds for the server to bind to port 18667
     for i in {1..10}; do
       if /usr/sbin/lsof -i :$PORT >/dev/null 2>&1; then
         break
       fi
       sleep 1
     done
   fi

   # 2. Launch Chrome directly in standalone window mode (frameless app window)
   CHROME_BIN="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
   USER_CHROME_BIN="$HOME/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

   if [ -f "$CHROME_BIN" ]; then
     "$CHROME_BIN" --app="http://localhost:$PORT" >/dev/null 2>&1 &
   elif [ -f "$USER_CHROME_BIN" ]; then
     "$USER_CHROME_BIN" --app="http://localhost:$PORT" >/dev/null 2>&1 &
   else
     open "http://localhost:$PORT"
   fi
   ```

4. **Save the app to Applications**:
   - Press `Cmd + S`.
   - Name it `Centensor.app` and choose your local **/Applications** folder (*do not save in iCloud Drive*).
5. **(Optional) Add a custom icon**:
   - Open any icon/image in **Preview**, press `Cmd + A` then `Cmd + C`.
   - In Finder, go to `/Applications`, right-click `Centensor.app`, and choose **Get Info** (`Cmd + I`).
   - Click the small app icon in the top-left corner until highlighted blue, and press `Cmd + V`.
6. **Add to Dock**:
   - Drag `Centensor.app` from `/Applications` into your macOS Dock.

---

## How to Update the App When Code Changes Are Made

Since the desktop launcher runs `npm run start` (the optimized production build on port `18667`), newly edited code will not reflect until the production bundle is rebuilt and the running process restarted.

### 1. Stop the currently running background server
Check if the app is currently running on port 18667 and kill it:
```bash
kill -9 $(lsof -t -i:18667)
```
*(If nothing is listening on that port, the command will simply exit).*

### 2. Pull / Apply your code changes and rebuild
In the project directory:
```bash
# If using git:
git pull

# Install dependencies if package.json changed:
npm install

# Rebuild the production Next.js build:
npm run build
```

### 3. Re-launch the App
Simply click your **Centensor.app** in the Dock, Launchpad, or Spotlight. The launcher will automatically start the newly compiled build.

---

## Hosting Centensor as a Service

Centensor is designed for deployment on persistent servers or containers (e.g. Docker, Coolify, Railway, Render, DigitalOcean, AWS EC2):

1. **Persistent Volume**: Mount `/app/data` to a persistent disk volume to retain the SQLite database (`centensor.db`).
2. **Environment Variable**: Set `AUTH_SECRET` to a strong random string (e.g. generated via `openssl rand -base64 32`).

## Tech Stack

- **Framework**: [Next.js 16](https://nextjs.org/) (App Router, Turbopack)
- **Authentication**: [Auth.js / NextAuth v5](https://authjs.dev/) with `bcryptjs`
- **Language**: TypeScript
- **Styling**: Vanilla CSS Variables & Design System
- **Icons**: [lucide-react](https://lucide.dev/)
- **Database**: SQLite (`node:sqlite`) with WAL mode
