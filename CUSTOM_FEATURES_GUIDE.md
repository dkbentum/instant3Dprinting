# Triple Dimension — Custom Features & Developer Reference Guide

This guide documents the customized features, responsive UX adaptations, and structural changes implemented in this 3D Printing Hub & Quotation Engine. Use this as a reference whenever you need to migrate, deploy, or extend this application.

---

## 🚀 1. Adaptive Mobile Layout Enhancements
To ensure a fully responsive layout on narrow viewports (such as mobile devices), several layout adjustments were made in the main header (`src/App.tsx`):
*   **Flexible Logo Title**: The sidebar branding text (`Triple Dimension`) is hidden on screens smaller than `540px` via `hidden min-[540px]:flex`, keeping the minimalist SVG 3D block icon visible to maximize header navigation space.
*   **Adaptive Navigation Padding**: Adjusted padding (`px-2 py-1.5 sm:px-3 sm:py-1.5`) across all top navigation tabs to prevent word-wrapping or overflowing elements.
*   **Responsive Tab Labels**:
    *   The `Track Order` label dynamically shrinks to `Track` on small screens via standard Tailwind responsive utilities (`hidden sm:inline` for "Order" and `sm:hidden` for "Track").
    *   The `Pay Quote` button (labeled with a credit card icon) adapts dynamically: the label text is hidden below `480px` (`hidden min-[480px]:inline`), displaying only the elegant card icon on ultra-narrow phones.

---

## 🎨 2. Horizontally Scrollable Gallery Filters
The top category filters on the browse catalog page are designed to be mobile-friendly and touch-optimized:
*   Instead of wrapping awkwardly onto multiple vertical lines on mobile, the categories (e.g., *Engineering, Art & Toys, Architectural, Prototyping, Medical*) are arranged in a **single, horizontally-scrollable line**.
*   **Technical Implementation Details**:
    *   Utilizes a flex container with overflow controls: `flex gap-2 overflow-x-auto pb-2 md:pb-0 w-full md:w-auto -mx-4 px-4 md:mx-0 md:px-0`.
    *   Applies standard momentum scrolling behavior with custom scroll snapping: `snap-x whitespace-nowrap scroll-smooth`.
    *   Added custom utility classes to hide browser-native scrollbars (`scrollbar-none`) for a native-app-like horizontal feel, while restoring normal grid structures on medium/large desktop viewports.

---

## 🛠️ 3. Catalog "Customize" & Bypass File Upload Workflow
When a visitor wants to order or customize an existing item from the Triple Dimension catalog gallery instead of uploading a brand new raw 3D design file:

### Workflow Details
1.  **Triggering Customization**:
    *   The user browses the gallery and clicks **"Customize"** on any catalog item.
    *   The system saves the selected item state inside React (`customizingProject`).
    *   The user is automatically navigated to the **"Get Quote"** tab (`#/quote`), and the system pre-clears any previous raw file selections.
2.  **File Upload Bypass**:
    *   Ordinarily, submitting a quotation request requires uploading at least one 3D file (`.STL`, `.OBJ`, etc.) to prevent empty orders.
    *   When a catalog item is being customized, **the file upload requirement is completely bypassed** because the fabricator already possesses the catalog 3D model template.
    *   The file drag-and-drop widget is replaced with a clear success message: **"Custom File Upload Bypassed"**, displaying details of the selected item template.
3.  **Appended Identifier System**:
    *   To prevent users from accidentally editing or deleting the catalog item reference, a locked preview box is displayed under the instructions panel displaying:
        *   The catalog item title.
        *   The secure template unique ID.
        *   A **"Cancel Customization"** button to go back to custom raw file uploads.
    *   When the quotation request is submitted, the frontend automatically appends a locked system footer containing the ID to the description field:
        ```text
        [SELECTED GALLERY CUSTOMIZATION ITEM ID: {id} ({title})]
        ```
    *   This guarantees the administrator receives the correct model pairing on the admin dashboard, while allowing the user to freely write custom notes (such as scale, wall thickness, or quantity).

---

## 🌐 4. Hosting & Deployment Guidelines (e.g., Render, VPS, Vercel)
This full-stack application utilizes a unified, node-based layout. If you host the application on standard persistent container environments like **Render** or **Railway**, please verify the following:

### Build & Start Scripts
Confirm that your `package.json` contains:
```json
"scripts": {
  "dev": "tsx server.ts",
  "build": "vite build && esbuild server.ts --bundle --platform=node --format=cjs --packages=external --sourcemap --outfile=dist/server.cjs",
  "start": "node dist/server.cjs"
}
```
*   **Vite Build**: Compiles client-side static files to `dist/`.
*   **Esbuild Bundler**: Packages `server.ts` into a fast, compiled CommonJS module `dist/server.cjs` while safely leaving heavy external npm packages outside of the compiled bundle.

### Database & File Upload Persistence (Crucial for Render Deployments)
The application stores its active datasets (orders, customized items, color catalogs) inside a lightweight JSON file database at `/data/db.json` and stores uploaded STL/design files in the `/uploads/` directory.

Because **Render web services** operate on an **ephemeral filesystem** (which wipes any newly created or modified files whenever the server restarts, redeploys, or sleeps):
1. **You MUST mount a Persistent Disk** (Volume) to prevent database resets and data/file loss.
2. In your Render Dashboard, go to your Web Service settings, select **Disks** (or **Volumes**), and click **Add Disk**.
3. Set up the disk with the following specifications:
   * **Name**: `triple-dimension-data` (or any custom name)
   * **Mount Path**: `/data` (This is where `db.json` lives)
   * **Size**: `1 GB` (or more, depending on your usage of uploads)
4. *Recommendation for Design Files*: To also persist user-uploaded 3D model files (`.stl`, `.obj`, etc.), you should also mount a persistent disk for the `/uploads` folder, or use a cloud object storage service like AWS S3 or Cloudinary if you expect high volumes of customer file uploads. If mounting a second disk on Render is restricted under your plan, you can bundle both by changing the application's default uploads path to `/data/uploads` so both live on the same mounted disk.

This configuration guarantees that all quote requests, catalog modifications, and orders persist permanently across redeploys, server restarts, or free-tier sleeping states.

### ⚠️ Render Free Tier Workarounds (Zero-Cost Cloud Persistence)
If you are deploying this application on the **Render Free Tier**, Render does not allow you to attach persistent disks. Whenever your app goes to sleep (after 15 minutes of inactivity) or restarts, any newly created orders or uploaded files on the local filesystem are lost.

To achieve **100% free and permanent persistence** on Render's free tier, we have implemented the following:

#### A. Database Solution: Integrated Firebase Firestore (DONE ✅)
We have fully integrated **Firebase Firestore** as the central database manager:
1. **Generous Free Tier**: Google Firestore offers up to 50,000 reads and 20,000 writes per day for free, which never expires.
2. **Zero-Latency In-Memory Cache**: To keep HTTP responses sub-millisecond, the backend boots up by loading your existing Firestore data into a fast, synchronous memory cache (`dbInitialized`). 
3. **Smart Change-Diffing**: When orders, catalog updates, or colors are edited, the application automatically diffs changes and runs asynchronous Firestore updates in the background. It only writes changed items (e.g. creating 1 order consumes 1 single write quota instead of rewriting the whole database).
4. **Local Fallback Protection**: If there is ever an issue reaching Firebase networks, the backend seamlessly falls back to saving your database to `data/db.json` locally, ensuring uninterrupted uptime.

#### B. File Uploads Workaround: Use Free Cloud Storage
Instead of saving custom `.STL` or `.OBJ` design models directly inside `/uploads/` (which get wiped upon server sleep), you can configure the upload endpoint in `server.ts` to stream files to a cloud file hosting bucket:
1. **Cloudinary (Recommended for ease)**: Offers a generous free tier (25 GB storage or 25,000 monthly transformations). You can easily configure an upload preset, stream files directly via API, and store their public links in the database.
2. **Supabase Storage or Firebase Storage**: Both offer completely free cloud buckets (up to 1 GB - 5 GB) to hold user-uploaded model files.

*Need help setting up a cloud database or Cloudinary integration? Simply ask the AI Assistant to write the integration adapter for you!*

---
*Document created on June 28, 2026. Keep this file updated as features evolve.*
