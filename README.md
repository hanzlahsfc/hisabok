# Hisabok

A point-of-sale and inventory app for small shops. It runs as an installable web app and as an Android app, stores data on the device, and syncs with Supabase when connected.

## Stack

- React, TypeScript and Vite
- Tailwind CSS and Zustand
- IndexedDB for local storage
- Supabase for authentication and synchronization
- Capacitor for Android
- ZXing and JsBarcode for barcode scanning and labels

## Features

- Billing with cash, QR and credit payments, plus bill history
- Product and inventory management with stock values and low-stock levels
- Barcode scanning and label printing
- Thermal receipt printing
- English and Urdu interface
- Offline operation with automatic synchronization

## Local development

```bash
npm install
cp .env.example .env.local
npm run dev
```

Fill in the Supabase URL and public anon key in `.env.local`, and apply the migrations in `supabase/migrations` to your Supabase project.

Build the web app with `npm run build`.
