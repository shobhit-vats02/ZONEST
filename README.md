# ZONEST

### Find your home. Find your people.

**ZONEST** is a modern, broker-free rental marketplace and intelligent roommate discovery platform designed to simplify shared housing. It connects people looking for accommodation with compatible roommates, available rental properties, and groups searching for homes together.

Instead of treating property discovery and roommate searching as separate activities, ZONEST brings them together in one connected ecosystem.

\<p align="center">   \<a href="[https://zonest.vercel.app](https://zonest.vercel.app)">     \<strong>🌐 Explore Live Prototype\</strong>   \</a> \</p>

---

## Overview

Finding suitable accommodation is more than just finding an available room. People also need compatible roommates, affordable rental options, reliable property information, and a convenient way to coordinate with others.

Traditional rental platforms often focus primarily on property listings, while roommate discovery happens through disconnected platforms and informal networks.

ZONEST addresses this gap through an integrated housing platform that combines:

- Property discovery.
- Intelligent roommate matching.
- Group-based housing discovery.
- Rental coordination.
- Privacy and trust-oriented features.

Our initial focus is on students and young professionals around Vadodara, Gujarat, with scope for expansion to other cities.

---

## Key Features

### 1. Rental Marketplace

Discover rental properties through a centralized marketplace.

- Browse available rental properties.
- Explore property details, photographs, rent and deposits.
- Filter listings based on housing preferences.
- Discover furnished and semi-furnished accommodation.
- Save properties for later.
- Connect with property owners and manage enquiries.
- Coordinate property visits and availability.

### 2. Intelligent Roommate Discovery

Find roommates based on lifestyle compatibility rather than budget alone.

The matching system considers:

- Budget compatibility.
- Sleep schedules.
- Cleanliness preferences.
- Study and work habits.
- Food preferences.
- Social lifestyle.
- Guest preferences.

Users can explore compatible profiles and discover people whose living preferences align with theirs.

### 3. Group Housing

ZONEST enables people to search for accommodation collectively.

- Create or join housing groups.
- Discover people with similar housing requirements.
- Compare combined budgets.
- Explore properties suitable for the entire group.
- Coordinate housing preferences and requirements.
- Evaluate group compatibility.

### 4. Compatibility Matching Engine

ZONEST uses a two-stage matching approach:

**Stage 1 — Hard Constraint Filtering**

Eliminates incompatible matches based on mandatory requirements.

**Stage 2 — Weighted Compatibility Scoring**

Evaluates lifestyle compatibility using the following weighted model:

| Compatibility factor |   Weight |
| -------------------- | -------: |
| Sleep schedule       |      20% |
| Budget               |      20% |
| Cleanliness          |      15% |
| Study / Work habits  |      15% |
| Food preferences     |      10% |
| Social lifestyle     |      10% |
| Guest preferences    |      10% |
| **Total**            | **100%** |

Group matching also considers pairwise compatibility between members.

### 5. Trust and Safety

Designed with privacy and user protection in mind.

- User profiles and preference management.
- Consent-based connection requests.
- Messaging and coordination.
- User blocking and reporting.
- Verification-related workflows.
- Protected backend access through Supabase Row Level Security.

### 6. Additional Platform Capabilities

- User authentication and onboarding.
- Profile editing.
- Saved properties.
- Enquiry management.
- Visit and availability management.
- Notifications.
- Administrative functionality.
- Account management features.

---

## Technology Stack

| Layer                 | Technology       |
| --------------------- | ---------------- |
| Mobile framework      | React Native     |
| Application framework | Expo             |
| Navigation            | Expo Router      |
| Language              | TypeScript       |
| Backend               | Supabase         |
| Database              | PostgreSQL       |
| Authentication        | Supabase Auth    |
| Storage               | Supabase Storage |
| Intelligence API      | Python + FastAPI |
| Server state          | TanStack Query   |
| Client state          | Zustand          |
| Validation            | Zod              |
| Forms                 | React Hook Form  |
| Web deployment        | Vercel           |
| Version control       | Git and GitHub   |

### Architecture

ZONEST follows a pragmatic monorepo structure, allowing the application and backend resources to be maintained within a unified repository.

---

## Project Structure

```text
ZONEST/
│
├── apps/
│   └── mobile/
│       ├── app/                 # Expo Router screens and routes
│       ├── src/                 # Application logic and components
│       ├── assets/              # Images, icons and visual assets
│       ├── .env.example         # Environment configuration example
│       └── package.json
│
├── packages/                    # Shared packages, where applicable
│
├── supabase/
│   ├── migrations/              # Database migrations
│   └── seed/                    # Database seed resources
│
├── docs/                        # Project documentation
│
├── vercel.json                  # Vercel routing configuration
├── pnpm-workspace.yaml
├── package.json
├── pnpm-lock.yaml
└── README.md
```

---

## Getting Started

Follow these instructions to run ZONEST locally.

### Prerequisites

Install the following:

- Node.js
- pnpm
- Git
- Expo-compatible development environment

### 1. Clone the repository

```bash
git clone https://github.com/shobhit-vats02/ZONEST.git
```

### 2. Navigate to the project

```bash
cd ZONEST
```

### 3. Install dependencies

```bash
pnpm install
```

### 4. Configure environment variables

Create an `.env` file inside:

```text
apps/mobile/
```

Add your Supabase project configuration:

```env
EXPO_PUBLIC_SUPABASE_URL=your_supabase_project_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_publishable_or_anon_key
```

Use the appropriate public client key supported by your Supabase configuration.

**Important:** Never commit environment files, secret API keys, database credentials or Supabase service-role keys to GitHub.

### 5. Configure Supabase

Create a Supabase project and configure its URL and public client key.

Apply the database migrations in the following order:

```text
20261221000000_phase1_profiles.sql
20261222000000_phase2_marketplace.sql
20261223000000_phase3_roommates.sql
20261223000001_phase4_groups.sql
20261224000000_phase5_trust.sql
```

Refer to the project documentation for the complete backend setup procedure.

### 6. Start the application

```bash
pnpm start
```

Use the Expo development server to open the application in a supported development environment.

### 7. Run on Android

```bash
pnpm android
```

### 8. Run on iOS

```bash
pnpm ios
```

### 9. Run quality checks

```bash
pnpm typecheck
pnpm lint
pnpm test
```

---

## Live Deployment

The ZONEST web prototype is deployed using Vercel.

**Live Website:** [https://zonest.vercel.app](https://zonest.vercel.app)

**GitHub Repository:** [https://github.com/shobhit-vats02/ZONEST](https://github.com/shobhit-vats02/ZONEST)

The web application is built using Expo's web export capabilities and deployed through Vercel.

---

## Target Users

ZONEST is designed primarily for:

- College and university students.
- Young working professionals.
- People relocating to new cities.
- Individuals looking for compatible roommates.
- Property owners looking to connect with potential tenants.
- Groups searching for shared accommodation.

### Initial Market

The initial target market includes Vadodara, Gujarat, with particular attention to student accommodation around Parul University and nearby localities.

---

## Vision

Our vision is to make finding accommodation more transparent, convenient and compatible.

ZONEST aims to move beyond conventional property searching by creating a connected ecosystem where people can discover homes, find compatible roommates and coordinate shared housing with greater confidence.

**Find your home. Find your people.**

---

## Team

| Team member         | Role        |
| ------------------- | ----------- |
| Shobhit Vats        | Team Leader |
| Piyush Kumar Makode | Team Member |
| Swastik Malke       | Team Member |
| Pawan Kumar Rana    | Team Member |

---

## Project Information

**Project:** ZONEST
**Category:** Rental Marketplace / Housing Technology
**Platform:** Web and Mobile
**Initial Market:** Vadodara, Gujarat, India
**Development:** Ongoing

---

\<p align="center">
&#x20; \<strong>ZONEST\</strong>\<br/>
&#x20; Find your home. Find your people.
\</p>
