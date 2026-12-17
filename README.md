# MASJID AL-NOOR (مسجد النور)

A modular Masjid Management & Information System built on the MERN stack.

## Tech Stack

- **Frontend:** React (Vite, JavaScript), Tailwind CSS v4 (`@tailwindcss/vite`), React Router, Axios
- **Backend:** Node.js, Express (ES Modules), Mongoose, dotenv, cors, cookie-parser, helmet, morgan, nodemon
- **Database:** MongoDB Atlas

## Folder Structure

```text
masjid-al-noor/
├── client/
│   ├── public/
│   ├── src/
│   │   ├── api/            # Axios instance (withCredentials: true)
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── ui/
│   │   │   ├── public/
│   │   │   └── dashboard/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/        # PublicLayout, AuthLayout, DashboardLayout
│   │   ├── pages/
│   │   │   ├── public/     # Home, PrayerTimes, Announcements, About, Contact
│   │   │   ├── auth/       # Login, Register
│   │   │   └── dashboard/  # admin, imam, member
│   │   ├── routes/         # AppRouter
│   │   ├── utils/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── .env.example
│   ├── index.html
│   └── package.json
├── server/
│   ├── src/
│   │   ├── config/         # db.js, env.js
│   │   ├── controllers/
│   │   ├── middleware/     # errorHandler.js, notFound.js
│   │   ├── models/
│   │   ├── routes/         # index.js (/api/health)
│   │   ├── services/
│   │   ├── utils/          # ApiError.js, asyncHandler.js
│   │   ├── validators/
│   │   ├── seed/
│   │   ├── app.js
│   │   └── server.js
│   ├── .env.example
│   └── package.json
├── .gitignore
└── README.md
```

## Getting Started

### 1. Backend (`server/`)

1. Navigate to the `server` directory and install dependencies:
   ```bash
   cd server
   npm install
   ```
2. Update `server/.env` (copied from `server/.env.example`) with your MongoDB Atlas connection string:
   ```env
   MONGODB_URI=your_mongodb_atlas_connection_string_here
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
   The API will run at `http://localhost:5000` with health check at `GET http://localhost:5000/api/health`.

### 2. Frontend (`client/`)

1. Navigate to the `client` directory and install dependencies:
   ```bash
   cd client
   npm install
   ```
2. Ensure `client/.env` (copied from `client/.env.example`) contains:
   ```env
   VITE_API_URL=http://localhost:5000/api
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
   The app will run at `http://localhost:5173`.

## Phase Roadmap

- **Phase 0:** Project Setup & Monorepo Foundation
- **Phase 1:** Core Models, Seeding & Database Layer
- **Phase 2:** Authentication & Role-Based Access Control (Admin, Imam, Member)
- **Phase 3:** Prayer Times & Iqamah Schedule Management
- **Phase 4:** Announcements, Events & Jumu'ah Khutbah Info
- **Phase 5:** Donations & Zakat/Sadaqah Tracking
- **Phase 6:** Financial Ledger & Expense Reporting
- **Phase 7:** Madrasa (Classes, Students, Attendance & Teachers)
- **Phase 8:** Notifications & Community Messaging
- **Phase 9:** Testing, Hardening & Production Deployment
