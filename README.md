# ResumeMake AI (ResumeIQ)

An AI-powered resume builder, analyzer, and instant portfolio generator built with **React, Vite, Express, and Recharts**.

## Overview

ResumeMake AI helps candidates craft ATS-friendly resumes, visualize resume/job match analytics, and publish shareable HTML portfolios via a built-in Express backend.

## Key Features

- **Interactive Resume Builder & Analyzer:** Real-time editing, ATS score feedback, and AI-assisted improvement suggestions.
- **Visual Analytics:** Match score and skill breakdown charts powered by `recharts` and `lucide-react`.
- **Instant Portfolio Hosting:** Generates and serves live HTML portfolios via `POST /api/portfolio` and `GET /portfolio/:id`.
- **Smooth UI Transitions:** Responsive interface with `motion` animations.

## Tech Stack

- **Frontend:** React 18, Vite, Recharts, Lucide React, Motion
- **Backend:** Node.js, Express 5

## Installation & Usage

```bash
# 1. Clone the repository
git clone https://github.com/Abhishek-code-ops/Resume-Make-AI.git
cd Resume-Make-AI

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env

# 4. Start the development server (runs Express + Vite middleware on port 3000)
npm run dev
```

Open `http://localhost:3000` in your browser. For production:

```bash
npm run build
npm start
```
