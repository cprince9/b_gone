# Three-Minute Project Introduction

## Why
People often need to remove the background from a photo—for a profile picture, a product listing, or a social media post. Usually, they either have to use heavy software like Photoshop and trace things manually, or pay for expensive monthly subscriptions even if they only need to edit a few images. I built **b_gone** to make background removal as fast and simple as possible: you open the website, upload a photo, and download the clean result in seconds, paying only for what you use with a simple credit system.

## What
**b_gone** is a full-stack web application where users can sign in, upload an image, and get back a version with the background removed. Every new user gets **5 free credits** when they sign up. Each background removal costs **1 credit**. Once the image is processed, the user sees the original and the edited image side by side, and can download it with one click. If they run out of credits, they can buy more using one of three credit packs—Basic, Advanced, or Business—through Razorpay.

## How
On the frontend, I used **React**, **Vite**, and **Tailwind CSS**, with **Clerk** handling user login and **AppContext** managing global state like the user's credit balance and uploaded image. On the backend, I built a **Node.js and Express** REST API connected to **MongoDB** using Mongoose.

When a user signs up in Clerk, a **Svix webhook** sends their details to my `/api/user/webhooks` endpoint so their account and 5 free credits are saved in MongoDB. When they upload an image, `multer` receives it on the server, and `imageController` sends it to the **Clipdrop API** to do the AI background removal. Clipdrop returns the processed image, and my server converts it to Base64, sends it back to the browser, and subtracts 1 credit.

One key decision I made was using the **Clipdrop API** instead of hosting my own machine learning model. That saved me from managing GPU servers and let me ship the product much faster, though the trade-off is a per-image API cost. Another important detail is that I only subtract the credit *after* Clipdrop returns a successful result, so users never lose a credit if the external API fails.

## What Now
Right now, the project is a working MVP with the core upload, credit, and payment flows in place. The biggest limitation I'd fix before going to production is security and file handling: right now, my auth middleware uses `jwt.decode` instead of verifying the JWT signature, and `multer` saves uploaded files to disk without deleting them. My next step would be switching to proper JWT verification, using `multer.memoryStorage()`, and adding Razorpay signature verification.

I'd be happy to walk through any part of the architecture, the credit flow, or how I'd scale this for production.

---

## Thirty-Second Version
**b_gone** is a full-stack web app that removes backgrounds from images using a credit-based system. Users sign in with Clerk, get 5 free credits, and upload a photo. The React frontend sends the image to an Express backend, which forwards it to the Clipdrop AI API, returns the cleaned image, and deducts 1 credit in MongoDB. Users can also buy more credits through Razorpay. I built it as a fast, simple MVP, and my next priorities for production are proper JWT signature verification and switching file uploads to memory storage.

---

## Key Points to Remember
- **Problem:** Removing backgrounds is slow in Photoshop and expensive with monthly subscriptions.
- **Stack:** React + Vite + Tailwind + Clerk (frontend) | Express + MongoDB + Multer + Razorpay + Clipdrop API (backend).
- **Auth Sync:** Clerk handles login; Svix webhooks sync users to MongoDB with 5 free credits.
- **Safe Credit Flow:** Credits are deducted *only after* Clipdrop succeeds.
- **Main Trade-off:** Used Clipdrop API for speed instead of hosting an ML model (faster to build, but costs per image).
- **Honest Limitations:** `jwt.decode` instead of `jwt.verify`, temp files not deleted from disk, no automated tests yet.
