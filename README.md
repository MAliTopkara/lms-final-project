# LMS Project

A comprehensive Learning Management System with Web, Mobile, and Desktop clients.

## Structure

- **backend/**: Node.js + Express API
- **web/**: Next.js Web Application
- **mobile/**: React Native + Expo Mobile Application
- **desktop/**: Electron Desktop Application
- **shared/**: Shared TypeScript types and constants

## Getting Started

### Prerequisites
- Node.js
- Docker & Docker Compose
- React Native / Expo CLI

### Running the Stack
```bash
docker-compose up --build
```

### Development

#### Backend
```bash
cd backend
npm install
npm run dev
```

#### Web
```bash
cd web
npm install
npm run dev
```

#### Mobile
```bash
cd mobile
npm install
npm start
```

#### Desktop
```bash
cd desktop
npm install
npm start
```
