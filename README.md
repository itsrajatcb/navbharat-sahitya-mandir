# Navbharat Sahitya Mandir: Shop App

A bookshop app for Navbharat Sahitya Mandir. It runs as a **website**, an **Android app** and an **iPhone app**:
Home, Categories, Search, My Books and Account tabs, banner slider, book shelves, and 2-per-row shopping cards with "Add to bag".
Your books, prices, stock, discount codes, checkout and payments all come from your **Shopify** store,
so you keep managing everything in Shopify as usual.

```
navbharat-sahitya-mandir/
  backend/     Small Python API (FastAPI) that talks to Shopify
  frontend/    The app (Expo / React Native): screens for home, browse, book, bag, wishlist, account
  render.yaml  One-click hosting setup for Render.com (backend + website)
```

How it fits together:

```
Customer (website / Android / iPhone)  →  backend (Render)  →  Shopify Storefront API
                                    Checkout button → Shopify's own secure checkout page
```

---

## Step 1: Get your Shopify details (about 10 minutes)

You need two things from Shopify:

1. **Store domain**, e.g. `navbharat-books.myshopify.com`
   (Shopify admin → Settings → Domains shows the `.myshopify.com` address.)
2. **Storefront API access token**
   - Easiest: install Shopify's free **Headless** sales channel from the Shopify App Store,
     create a storefront, and copy the **public access token**.
   - Or: Settings → Apps and sales channels → Develop apps → Create an app →
     Configure **Storefront API** scopes (product listings, checkouts, customers) → Install → copy the
     **Storefront API access token**.
   - Use the *Storefront* token. Never use the *Admin API* token here.

Also check, before going live:
- The store is on a **paid Shopify plan** and the **online store password is removed**, or checkout will not open for customers.
- **Payments** are set up (Settings → Payments), and **shipping rates** are set (Settings → Shipping).
- The free-shipping message and the "3 books" rule are in `backend/app_config.json` (see "Changing the app's home page").

## Step 2: Put the code on GitHub

Use Git or GitHub Desktop rather than the website's drag-and-drop upload. Drag-and-drop skips hidden files
like `.gitignore`, which is what keeps your secrets out of GitHub.

**Never upload a file named `.env`.** Only the `.env.example` templates belong on GitHub.

## Step 3: Put the backend and website online with Render (about 15 minutes)

1. Create a free account at **render.com** and connect your GitHub.
2. Click **New → Blueprint**, choose this repository, and click **Apply**. Render reads `render.yaml`
   and creates two services:
   - `navbharat-api`: the backend
   - `navbharat-web`: the website
3. When it asks for values, fill in:
   - `SHOPIFY_STORE_DOMAIN`: from Step 1
   - `SHOPIFY_STOREFRONT_ACCESS_TOKEN`: from Step 1
   - `EXPO_PUBLIC_BACKEND_URL`: put `https://navbharat-api.onrender.com` for now
4. When `navbharat-api` finishes, open its page and copy its real address (top of the page).
   Open `https://<that-address>/api/storefront/home` in a browser. You should see your books as text (JSON).
5. If the address is different from what you typed in step 3, go to **navbharat-web → Environment**,
   correct `EXPO_PUBLIC_BACKEND_URL` (no `/api` and no `/` at the end), then **Manual Deploy → Clear cache & deploy**.
6. Open the `navbharat-web` address. Your shop is live.

**Important about the free plan:** Render's free backend goes to sleep after 15 minutes with no visitors, and the next
visitor waits about a minute. That's fine for testing. For a real launch, change `navbharat-api` to the
**Starter** plan (paid, always on). The website itself stays free.

**Your own domain:** in `navbharat-web → Settings → Custom Domains`, add e.g. `app.navbharatsahitya.com` and
follow the DNS instructions. Once it works, set `ALLOWED_ORIGINS` on `navbharat-api` to that address (optional, tighter security).

## Step 4: Android and iPhone apps (when the website works)

Build with Expo's EAS service, from a computer with Node.js 22 installed:

```bash
cd frontend
yarn install
npx eas-cli login                 # free Expo account
npx eas-cli build:configure
npx eas-cli env:create --name EXPO_PUBLIC_BACKEND_URL --value https://YOUR-API.onrender.com --environment production
npx eas-cli build --platform android --profile production    # gives an .aab file for Google Play
npx eas-cli build --platform ios --profile production        # needs an Apple Developer account
```

- **Google Play:** needs a Google Play Console account (one-time fee). Upload the `.aab`, add screenshots, a privacy
  policy link and the store listing, then submit for review.
- **Apple App Store:** needs an Apple Developer Program membership (yearly fee) and App Store review.
- The app ID is `com.navbharatsahitya.books` (in `frontend/app.json`). **Change it now if you want a different one.**
  It can't be changed after the first upload to either store.
- The app icon, splash screen and favicon use the Navbharat logo (`frontend/assets/images/`). They were made from a
  512px file. For the sharpest store icons, replace `icon.png` with a 1024×1024 version of the logo if you have one.

## Changing the app's home page (no coding needed)

Everything on the home page and Categories tab comes from **`backend/app_config.json`**. Edit it on GitHub
(open the file → ✏️ pencil → **Commit changes**). Render redeploys in a few minutes, and the app shows the
change within about 2 minutes after that.

- **`banners`**: the sliding pictures. `image` is the phone version, `imageWide` the computer version
  (copy the image address from Shopify → Content → Files). A banner opens a search (`"search": "Jay Vasavda"`)
  or a collection (`"collection": "new-releases"`).
- **`shelves`**: the rows of books, in order. Each is a Shopify collection; `collection` is the last part
  of its link, e.g. `navbharatonline.com/collections/new-releases` → `new-releases`. The books, and their order,
  come from that collection in Shopify.
- **`categoryGroups`**: "Shop by Subject" and "Shop by Language". Each entry is a collection; `icon` is
  an [Ionicons](https://icons.expo.fyi) name. If a collection has an image in Shopify, the app shows that instead.
- **`announcement`**: the free-shipping strip at the top.

A collection that doesn't exist (or is empty) is skipped automatically, so a typo won't break the app.

Colors are in `frontend/src/theme.ts` (Navbharat logo green). The logo and icons are in `frontend/assets/images/`.

## Customer accounts

The **Account** tab opens your store's own sign-in page (`account.navbharatonline.com`): inside the app as a
sheet on phones, in a new tab on the website. Customers use the same account and see the same orders as
on navbharatonline.com. **My Books** (wishlist and Want to read / Reading / Read) is saved on the customer's own phone or browser.

## Running it on your own computer (optional)

```bash
# Backend (Python 3.11+)
cd backend
cp .env.example .env          # then fill in your Shopify values
pip install -r requirements.txt
uvicorn server:app --port 8001 --reload

# App (Node.js 22, in a second terminal)
cd frontend
cp .env.example .env          # set EXPO_PUBLIC_BACKEND_URL=http://localhost:8001 (web only)
yarn install
yarn web                      # opens the website version
```

## What was changed from the Emergent export

- Removed `emergentintegrations` and unused packages from `backend/requirements.txt` (they only exist inside Emergent and stopped installation anywhere else).
- Pages load much faster: product images now come straight from Shopify's image servers instead of every image being downloaded and converted on each request (the home page took about 12 seconds before).
- The backend no longer freezes for everyone while one Shopify request is in progress.
- Fixed `yarn install` failing because the install-check script lost its permission during upload.
- Fixed a struck-through "₹ 0" showing next to books that have no compare-at price.
- Fixed the empty-bag icon (invalid icon name) and the search box firing a request on every keystroke.
- Redesigned as a shopping app: bottom tabs, banners, category tiles, collection shelves, My Books, Shopify sign-in.
- Replaced Emergent's logo with the Navbharat logo in the app icon, splash screen and favicon; set the app name, page title and app ID to Navbharat's own.
- Shopify API version updated to `2026-10`. Shopify supports each version for about a year; update `SHOPIFY_API_VERSION` once a year.
- Added `render.yaml`, `.env.example` files, and made `.gitignore` block `.env` secrets.
