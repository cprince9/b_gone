# Project Overview

**b_gone** (also called `bg-remover` in the database connection) is a full-stack web app that removes the background from any image. Users sign in, upload a photo, and get back a version with the background removed. Each background removal uses 1 credit. New users get 5 free credits when they sign up, and they can buy more credits using Razorpay.

- **Who it is for:** Everyday users, designers, e-commerce sellers, or anyone who wants a quick way to remove photo backgrounds without using heavy software like Photoshop.
- **Main value:** Fast, one-click background removal in the browser with a simple credit system.
- **Current stage:** Early-stage / MVP (Minimum Viable Product) or portfolio project. It has the core features working end-to-end, but it is missing production safeguards like proper JWT signature verification, automated tests, and temporary file cleanup.

---

## 1. Executive Summary

This project is a **credit-based SaaS web application** built with React on the frontend and Node.js + Express on the backend. When a user uploads an image, the frontend sends it to the Express backend, which forwards the image to the **Clipdrop API** (`clipdrop-api.co/remove-background/v1`) to do the actual AI background removal. The backend then sends the processed image back to the browser as a Base64 string and subtracts 1 credit from the user's balance in MongoDB.

For user accounts, the app uses **Clerk** (`@clerk/clerk-react`) on the frontend and **Svix webhooks** on the backend to sync user data (like email, name, and profile photo) into MongoDB. For payments, it uses **Razorpay** with three fixed credit plans: Basic, Advanced, and Business.

The biggest strength of this project is its **simplicity and clean separation**: the frontend handles UI and auth, the backend handles business rules and third-party API keys, and external services (Clerk, Clipdrop, Razorpay) do the heavy lifting.

However, there are **important limitations** in the current code:
1. `server/middlewares/auth.js` uses `jwt.decode(token)` instead of verifying the JWT signature, which is a security risk.
2. Uploaded files saved by `multer` are never deleted from the server disk.
3. Payment verification in `verifyRazorpay` checks order status via Razorpay's API instead of verifying the cryptographic `razorpay_signature`.
4. There are no automated tests in either `client/` or `server/`.

---

## 2. Problem Statement

Removing the background from a photo is a common need for profile pictures, product listings, and social media posts. Without a tool like this, users have to:
- Use complex desktop software (like Photoshop or GIMP) and manually trace around objects.
- Pay for expensive monthly subscriptions even if they only need to edit a few photos.

**How this project removes friction:**
- It works directly in the web browser with zero installation.
- It uses a **pay-as-you-go credit model** (5 free credits on signup, plus one-time credit packs) instead of a recurring subscription.
- It gives a side-by-side preview of the original and background-removed image, with a one-click download button.

**Assumptions about users:**
- Users have a modern web browser and an internet connection.
- Users are comfortable signing in with Clerk and paying with Razorpay (if they run out of free credits).

---

## 3. Target Users and Use Cases

### Verified Use Cases (Directly in Code)
- **Primary Users (Image Editors):** Sign in via Clerk, upload an image, view the original vs. background-removed result, and download the output.
- **Credit Buyers:** View the three pricing plans (`Basic`, `Advanced`, `Business`) on `/buy`, pay via Razorpay, and receive credits in their account.

### Inferred Use Cases
- **E-commerce Sellers / Content Creators:** Quickly cleaning up product photos or thumbnails.
- **Admin / Operational Users:** None exist in the codebase today. There is no admin dashboard or role-based access control.

---

## 4. Core User Journey

Here is what happens step by step when a signed-in user removes a background:

```mermaid
sequenceDiagram
    participant User
    participant Client as React Frontend (AppContext)
    participant API as Express Backend (imageRoutes)
    participant Auth as authUser Middleware
    participant DB as MongoDB (userModel)
    participant Clipdrop as Clipdrop API

    User->>Client: Selects an image to upload
    Client->>Client: Navigates to /result & shows spinner
    Client->>API: POST /api/image/remove-bg (FormData + token)
    API->>Auth: Decodes JWT token to get clerkId
    Auth->>API: Attaches clerkId to req.body
    API->>DB: Finds user by clerkId & checks creditBalance
    DB-->>API: Returns user (creditBalance > 0)
    API->>Clipdrop: POST image_file with x-api-key
    Clipdrop-->>API: Returns binary image (arraybuffer)
    API->>DB: Decrements creditBalance by 1
    API-->>Client: Returns Base64 resultImage + new creditBalance
    Client-->>User: Displays result image & Download button
```

**What can fail at each step:**
- **Not signed in:** `removeBg` in `client/src/context/appContext.jsx` stops and calls `openSingIn()`.
- **No credits left:** `removeBgImage` returns `{ success: false, message: 'No credit Balanace', creditBalance: 0 }`, and the frontend redirects the user to `/buy`.
- **User not synced in MongoDB:** `removeBgImage` returns `'User Not found'`.
- **Clipdrop API failure or timeout:** Caught by `try/catch` in `imageController.js`, returning `{ success: false, message: error.message }` without deducting credits.

---

## 5. Feature Breakdown

| Feature | Status | How It Works | Key Files | Constraints / Limitations |
| :--- | :--- | :--- | :--- | :--- |
| **User Authentication & Sync** | Fully Implemented | Clerk handles login on the frontend; Svix webhooks sync `user.created`, `user.updated`, and `user.deleted` to MongoDB. | `client/src/context/appContext.jsx`, `server/controllers/UserControlers.js` | `authUser` only decodes the JWT instead of verifying its signature. |
| **Background Removal** | Fully Implemented | `multer` saves the uploaded file; `imageController.js` sends it to Clipdrop API and returns a Base64 image. | `server/controllers/imageController.js`, `client/src/pages/Result.jsx` | Uploaded temp files are never deleted from disk; Base64 increases payload size. |
| **Credit System** | Fully Implemented | Users start with 5 credits. Each removal subtracts 1 credit. | `server/models/userModels.js`, `server/controllers/imageController.js` | `userCredits` crashes if `userData` is `null` (e.g., if webhook hasn't fired yet). |
| **Credit Purchase (Razorpay)** | Fully Implemented | `paymentRazorpay` creates a transaction & Razorpay order; `verifyRazorpay` checks order status and adds credits. | `client/src/pages/Buycredit.jsx`, `server/controllers/UserControlers.js` | `verifyRazorpay` does not verify `razorpay_signature` and is not behind `authUser`. |
| **Before/After Slider & UI** | Fully Implemented | Landing page with hero, steps, interactive `BgSlider`, testimonials, and upload section. | `client/src/pages/home.jsx`, `client/src/components/BgSlider.jsx` | Static marketing content. |

---

## 6. Technology Stack

| Layer | Technology | Where It Is Used | Why It Fits | Trade-Offs |
| :--- | :--- | :--- | :--- | :--- |
| **Frontend** | React 19, Vite 7, Tailwind CSS 4, React Router 7 | `client/src/` | Fast development, modern UI styling, simple SPA routing. | Client-side rendering only (no SSR/SEO optimization). |
| **Authentication** | Clerk (`@clerk/clerk-react`) & Svix | `client/src/context/appContext.jsx`, `server/controllers/UserControlers.js` | Saves time by handling login, signup, and session UI out of the box. | Adds external dependency; requires webhook sync to keep MongoDB updated. |
| **Backend** | Node.js, Express 5 | `server/server.js`, `server/routes/` | Lightweight, fast to build REST APIs in JavaScript. | Single-process unless scaled; Express 5 is newer with fewer legacy examples. |
| **Database** | MongoDB + Mongoose 8 | `server/configs/mongodb.js`, `server/models/` | Flexible JSON-like documents, easy to model users and transactions. | No strict SQL joins or built-in multi-document ACID transactions used here. |
| **AI / Image Processing** | Clipdrop API | `server/controllers/imageController.js` | High-quality background removal without training or hosting an ML model. | Costs money per API call; external latency and rate limits. |
| **Payments** | Razorpay | `server/controllers/UserControlers.js`, `client/src/pages/Buycredit.jsx` | Popular payment gateway with easy checkout modal. | Requires careful server-side signature verification for security. |
| **File Upload** | Multer | `server/middlewares/multer.js` | Standard Express middleware for `multipart/form-data`. | Saves to local disk by default, which is risky on serverless platforms. |
| **Deployment** | Vercel (`vercel.json`) | `client/vercel.json`, `server/vercel.json` | Easy zero-config deployment for both React and Node/Express. | Serverless functions have ephemeral filesystems and execution timeouts. |

---

## 7. High-Level Architecture

The system follows a **classic Client-Server (Monorepo-style) architecture** with two separate folders: `client/` and `server/`.

```mermaid
flowchart LR
    User([User Browser]) --> Client[React + Vite Frontend]
    Client -->|Clerk Auth| Clerk[Clerk Service]
    Client -->|Razorpay Checkout| Razorpay[Razorpay Gateway]
    Client -->|REST API + JWT| Server[Express.js Backend]
    Clerk -->|Svix Webhooks| Server
    Server --> DB[(MongoDB)]
    Server -->|Image File| Clipdrop[Clipdrop AI API]
    Server -->|Create/Fetch Order| Razorpay
```

- **Client (`client/`):** Renders the UI, manages local state (`credit`, `image`, `resultImage`) in `AppContext`, and talks to Clerk, Razorpay, and the Express backend.
- **Server (`server/`):** Exposes `/api/user/*` and `/api/image/*` endpoints, talks to MongoDB, calls Clipdrop, and creates/verifies Razorpay orders.

---

## 8. Module and Folder Map

| Path | Responsibility | Important Notes |
| :--- | :--- | :--- |
| `client/src/App.jsx` | Main router (`/`, `/result`, `/buy`) and layout (`Navbar`, `Footer`, `ToastContainer`). | Entry point for UI routes. |
| `client/src/context/appContext.jsx` | Global state (`credit`, `image`, `resultImage`) and API calls (`loadCreditsData`, `removeBg`). | Core frontend logic lives here. |
| `client/src/pages/home.jsx` | Landing page combining `Header`, `Steps`, `BgSlider`, `Testimonials`, `Upload`. | Marketing + upload entry point. |
| `client/src/pages/Result.jsx` | Shows original image, loading spinner, and Base64 result with download button. | Uses `URL.createObjectURL(image)` for preview. |
| `client/src/pages/Buycredit.jsx` | Displays 3 credit plans and opens Razorpay checkout. | Calls `/api/user/pay-razor` and `/api/user/verify-razor`. |
| `server/server.js` | Express app setup, CORS, JSON parsing, DB connection, and route mounting. | Starts server on `process.env.PORT || 4000`. |
| `server/configs/mongodb.js` | Connects Mongoose to `${process.env.MONGODB_URI}/bg-remover`. | Single DB connection at startup. |
| `server/models/userModels.js` | User schema (`clerkId`, `email`, `photo`, `firstName`, `lastName`, `creditBalance`). | Default `creditBalance` is `5`. |
| `server/models/transactionModels.js` | Transaction schema (`clerkId`, `plan`, `amount`, `credits`, `payment`, `date`). | Tracks credit purchases. |
| `server/middlewares/auth.js` | Reads `token` header and decodes JWT to set `req.body.clerkId`. | Uses `jwt.decode` (no signature verification). |
| `server/middlewares/multer.js` | Configures `multer.diskStorage` for image uploads. | Writes files to disk without cleanup. |
| `server/controllers/imageController.js` | Checks credits, calls Clipdrop API, deducts 1 credit, returns Base64 image. | Core product feature. |
| `server/controllers/UserControlers.js` | Clerk webhooks, `userCredits`, `paymentRazorpay`, `verifyRazorpay`. | Handles auth sync and payments. |

---

## 9. Data Model

There are two MongoDB collections defined with Mongoose:

```mermaid
erDiagram
    USER {
        string clerkId PK
        string email
        string photo
        string firstName
        string lastName
        number creditBalance
    }
    TRANSACTION {
        objectId _id PK
        string clerkId FK
        string plan
        number amount
        number credits
        boolean payment
        number date
    }
    USER ||--o{ TRANSACTION : "has"
```

- **User (`userModels.js`):** Linked to Clerk via `clerkId` (unique) and `email` (unique). Starts with `creditBalance: 5`.
- **Transaction (`transactionModels.js`):** Created when a user starts a Razorpay payment (`payment: false`). Once verified, `payment` is updated to `true` and `credits` are added to the user's `creditBalance`.

---

## 10. API and Interface Design

- `GET /` — Health check (`"API Working"`).
- `POST /api/user/webhooks` — Receives Clerk user events (`user.created`, `user.updated`, `user.deleted`), verified with Svix.
- `GET /api/user/credits` — Protected by `authUser`. Returns `{ success: true, credits }`.
- `POST /api/user/pay-razor` — Protected by `authUser`. Takes `planId` (`Basic`, `Advanced`, `Business`), creates a `transactionModel` record, and returns a Razorpay `order`.
- `POST /api/user/verify-razor` — Takes `razorpay_order_id`, fetches the order from Razorpay, and if `status === 'paid'`, marks the transaction `payment: true` and adds credits.
- `POST /api/image/remove-bg` — Protected by `authUser` and `upload.single('image')`. Calls Clipdrop, deducts 1 credit, and returns `{ success: true, resultImage, creditBalance }`.

**Conventions:** Responses use `{ success: true/false, message, ... }`. There is no API versioning, no rate limiting, and no formal request validation library (like Zod or Joi).

---

## 11. Authentication and Authorization

- **Identity:** Managed by **Clerk** on the frontend. When a user signs in, Clerk provides a JWT token via `getToken()`.
- **Backend Check:** `authUser` in `server/middlewares/auth.js` reads `req.headers.token` and runs `jwt.decode(token)` to extract `clerkId`.
- **Critical Security Gap:** `jwt.decode()` **does not verify the token's signature**. Anyone could craft a fake JWT with another user's `clerkId` and use their credits. In production, this must be replaced with `jwt.verify()` using Clerk's public key or Clerk's official Express SDK.
- **Authorization:** There are no admin roles. Users can only access their own credits and transactions based on `clerkId`.

---

## 12. Important Engineering Decisions

### 1. Using Clipdrop API instead of hosting an AI model
- **Evidence:** `server/controllers/imageController.js` posts to `https://clipdrop-api.co/remove-background/v1`.
- **Likely Reason:** Faster to build, no need for GPU servers or Python ML pipelines.
- **Benefit:** High-quality results with minimal backend code.
- **Cost:** Per-image API cost and dependency on an external service.
- **When to Reconsider:** At high volume where API costs exceed the cost of self-hosting an open-source model (like `rembg` or `U-2-Net`).

### 2. Using Clerk + Webhooks instead of custom auth
- **Evidence:** `@clerk/clerk-react` in `client/package.json` and `svix` webhook handler in `UserControlers.js`.
- **Likely Reason:** Avoids building password hashing, email verification, and OAuth from scratch.
- **Benefit:** Fast setup and secure frontend login UI.
- **Cost:** User data is split between Clerk and MongoDB; if a webhook fails, the user won't exist in MongoDB.
- **When to Reconsider:** If you need full control over user data or want to avoid Clerk's pricing at scale.

### 3. Returning Base64 images instead of using Object Storage (S3/Cloudinary)
- **Evidence:** `imageController.js` converts the Clipdrop `arraybuffer` to `data:${req.file.mimetype};base64,${base64Image}`.
- **Likely Reason:** Simple to implement—no need to set up S3 buckets or signed URLs.
- **Benefit:** The frontend can immediately display and download the image.
- **Cost:** Base64 strings are ~33% larger than binary files, increasing JSON response size and memory usage.
- **When to Reconsider:** When supporting large images, image history, or high traffic.

### 4. Credit-based pricing with Razorpay
- **Evidence:** `Buycredit.jsx` and `paymentRazorpay` in `UserControlers.js`.
- **Likely Reason:** Users prefer paying per use for occasional background removal.
- **Benefit:** Simple integer `creditBalance` field in MongoDB.
- **Cost:** Requires careful atomic updates to prevent race conditions.

### 5. Monorepo-style `client/` and `server/` deployed on Vercel
- **Evidence:** `client/vercel.json` and `server/vercel.json`.
- **Likely Reason:** Free/easy hosting for React and Node.js.
- **Benefit:** Quick deployments.
- **Cost:** `multer.diskStorage` writes to disk, which is ephemeral and limited in serverless environments.

---

## 13. Reliability and Failure Handling

- **Error Handling:** Controllers wrap logic in `try/catch` and return `{ success: false, message: error.message }`.
- **Credit Deduction Timing:** In `imageController.js`, `creditBalance` is only decremented **after** Clipdrop succeeds. This is good because failed API calls don't charge the user.
- **Missing Safeguards:**
  - No file size or file type validation in `multer.js`.
  - No timeout set on the Axios call to Clipdrop.
  - `userCredits` does not check if `userData` is `null` before reading `userData.creditBalance`.
  - Race condition: If a user sends two `/remove-bg` requests at the exact same time with 1 credit, both could pass the `creditBalance === 0` check before either updates the database.

---

## 14. Performance and Scalability

- **Bottlenecks:**
  - **Clipdrop API latency:** Image processing happens synchronously inside the HTTP request. Large images could hit Vercel's serverless timeout.
  - **Base64 responses:** Sending large Base64 strings in JSON slows down network transfer and uses more server memory.
  - **Disk writes:** `multer.diskStorage` writes every upload to disk and never deletes it.
- **What to measure first:** Average image upload size, Clipdrop API response time, and server memory usage.

---

## 15. Security and Privacy Review

### Observed Issues in the Repository
1. **Unverified JWT (`server/middlewares/auth.js`):** `jwt.decode(token)` does not check the signature.
2. **Unprotected Payment Verification (`server/routes/userRoutes.js`):** `/verify-razor` has no `authUser` middleware and does not verify `razorpay_signature` with HMAC-SHA256.
3. **Open CORS (`server/server.js`):** `app.use(cors())` allows requests from any origin.
4. **No File Upload Limits (`server/middlewares/multer.js`):** No `limits` (max file size) or `fileFilter` (only allow images).

### General Production Recommendations
- Use `jwt.verify()` or `@clerk/express` to validate tokens.
- Verify Razorpay's `razorpay_signature` on the server.
- Restrict CORS to the actual frontend domain.

---

## 16. Testing and Quality Strategy

- **Current State:** There are **no test files** in `client/` or `server/`. `client/package.json` only has `eslint` for linting.
- **Recommended Testing Pyramid:**
  1. **Unit Tests:** Test credit calculation, plan selection, and webhook payload parsing.
  2. **Integration Tests:** Test `/api/image/remove-bg` and `/api/user/pay-razor` with mocked Clipdrop and Razorpay responses.
  3. **End-to-End (E2E) Tests:** Use Playwright or Cypress to test the upload -> result -> download flow.

---

## 17. Deployment and Operations

- **Local Development:** `client` runs on Vite (`npm run dev`), `server` runs on Node (`npm start` or `nodemon`).
- **Deployment:** Both `client/vercel.json` and `server/vercel.json` are configured for **Vercel**.
- **Missing Operational Features:** No CI/CD pipeline (no `.github/workflows`), no structured logging (only `console.log`), no monitoring/alerting, and no database backup configuration visible in the repo.

---

## 18. Current Strengths

1. **Clean, easy-to-read codebase:** Clear separation between `routes/`, `controllers/`, `models/`, and `middlewares/`.
2. **Smart credit-deduction order:** Credits are only subtracted after Clipdrop returns a valid image.
3. **Webhook signature verification:** `clerkWebhooks` properly uses `svix` to verify Clerk webhook signatures.
4. **Good UX on the frontend:** `Result.jsx` shows a loading spinner while processing and redirects to `/buy` if credits are 0.

---

## 19. Current Limitations and Technical Debt

- **Critical:** `jwt.decode()` in `auth.js` does not verify token signatures. **Fix:** Use `jwt.verify()` or Clerk's backend SDK.
- **Critical:** `verifyRazorpay` does not verify `razorpay_signature`. **Fix:** Add HMAC-SHA256 signature verification.
- **High:** `multer` saves files to disk and never deletes them. **Fix:** Use `multer.memoryStorage()` and stream buffers directly to Clipdrop.
- **High:** Race condition on `creditBalance` (check-then-update). **Fix:** Use atomic MongoDB `$inc: { creditBalance: -1 }` with a `creditBalance: { $gt: 0 }` filter.
- **Medium:** No file size/type validation on uploads. **Fix:** Add `limits` and `fileFilter` in `multer.js`.
- **Low:** Typos in code (e.g., `UserControlers.js`, `openSingIn` in `appContext.jsx`, `No credit Balanace`). **Fix:** Clean up naming for maintainability.

---

## 20. Production Readiness Gap

To make this app production-ready, it needs:
- **Security:** Real JWT verification, Razorpay signature verification, strict CORS, and rate limiting.
- **Reliability:** Atomic credit updates, `multer.memoryStorage()` (or temp file cleanup), and Axios timeouts.
- **Testing:** Automated unit and integration tests for payment and image routes.
- **Observability:** Structured logging (e.g., Pino/Winston) and error tracking (e.g., Sentry).

---

## 21. Improvement Roadmap

### Immediate: Next 1–2 Weeks
- Replace `jwt.decode()` with proper JWT verification.
- Switch `multer` to `memoryStorage()` so no temp files are left on disk.
- Add `razorpay_signature` verification in `verifyRazorpay`.
- Fix `userCredits` null check.

### Near Term: Next 1–2 Months
- Use atomic MongoDB updates (`$inc`) to prevent double-spending credits.
- Add file size/type validation and rate limiting.
- Add basic integration tests for API routes.

### Medium Term: Next 3–6 Months
- Store processed images in S3/Cloudinary so users can view their **past history**.
- Move heavy image processing to a background queue if supporting batch uploads.
- Add monitoring and alerting for Clipdrop API failures.

---

## 22. Metrics That Should Be Tracked

- **Product:** Daily active users, images processed per day, free-to-paid conversion rate.
- **Reliability:** Clipdrop API success/error rate, Razorpay payment verification failure rate.
- **Performance:** Average response time of `/api/image/remove-bg`.
- **Cost:** Clipdrop API cost per image vs. revenue per credit.

---

## 23. Key Project Stories for Interviews

1. **Choosing Clipdrop API over self-hosting ML:** Explains how using a third-party API let the project ship fast without managing GPUs.
2. **Handling credit deduction safely:** Explains why credits are only deducted *after* Clipdrop succeeds, and how to improve it further with atomic `$inc`.
3. **Syncing Clerk users with MongoDB via Svix webhooks:** Explains how external auth is kept in sync with the local database.
4. **Switching from disk storage to memory storage:** A great discussion on why `multer.diskStorage` causes issues on serverless platforms like Vercel.
5. **Fixing JWT verification:** Shows security awareness by identifying `jwt.decode` vs `jwt.verify`.

---

## 24. Facts, Inferences, and Assumptions

### Verified from the Repository
- Frontend uses React 19, Vite 7, Tailwind CSS 4, Clerk, Axios, and React Router.
- Backend uses Express 5, Mongoose 8, Multer 2, Razorpay, Svix, and `jsonwebtoken`.
- Background removal uses `https://clipdrop-api.co/remove-background/v1`.
- New users get `5` free credits; paid plans are `Basic` (100 credits / 10), `Advanced` (500 credits / 50), and `Business` (5000 credits / 250).

### Strongly Inferred
- The project is an MVP or portfolio project built for learning and demonstration.
- It is intended to be deployed on Vercel (`client/vercel.json` and `server/vercel.json` exist).

### Assumptions Requiring Confirmation
- Whether the app is currently live in production or only run locally.
- What currency `process.env.CURRENCY` is set to (e.g., `INR` or `USD`).
