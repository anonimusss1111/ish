# Qulay Ish - Job Board Platform

A modern job board platform for connecting workers and employers in Uzbekistan, built with React, TypeScript, Firebase, and Tailwind CSS.

## 🚀 Quick Start

### Demo Mode (Easy Testing)

1. Clone and install:
```bash
git clone <repo-url>
cd uznip
npm install
```

2. Start development server:
```bash
npm run dev
```

3. Test the platform:
   - Go to http://localhost:5173/auth
   - Click "Telefon bilan kirish"
   - Enter ANY phone number: `+998 90 123 4567`
   - Enter demo OTP: `111111`
   - Select role: Ishchi (Worker) or Ish beruvchi (Employer)
   - Done! ✅

### Production Mode

1. Create `.env.local` file:
```bash
VITE_FIREBASE_API_KEY="your-api-key"
VITE_FIREBASE_AUTH_DOMAIN="your-project.firebaseapp.com"
VITE_FIREBASE_PROJECT_ID="your-project-id"
VITE_FIREBASE_STORAGE_BUCKET="your-project.firebasestorage.app"
VITE_FIREBASE_MESSAGING_SENDER_ID="your-sender-id"
VITE_FIREBASE_APP_ID="your-app-id"
```

2. Build and deploy:
```bash
npm run build
npm run preview  # Test production build
firebase deploy  # Deploy to Firebase Hosting
```

## ✨ Features

- **Job Listings**: Browse and post job opportunities
- **Worker Profiles**: Showcase skills and experience
- **Contracts**: Secure employment agreements with digital signing
- **Chat System**: Direct communication between workers and employers
- **Verification**: ID verification system for trust and safety
- **Admin Panel**: Comprehensive platform management
- **Multi-language**: Support for Uzbek, Russian, and English
- **Demo Mode**: Universal OTP `111111` for easy testing

## 🛠️ Tech Stack

- **Frontend**: React 19, TypeScript, Vite
- **Styling**: Tailwind CSS, Framer Motion
- **Database**: Firebase + Firestore
- **Authentication**: Firebase Auth (Phone, Email)
- **Internationalization**: i18next

## 📁 Project Structure

```
src/
├── components/      # Reusable UI components
├── pages/          # Page components (organized by role)
│   ├── admin/      # Admin dashboard pages
│   ├── employer/   # Employer dashboard pages
│   ├── worker/     # Worker dashboard pages
│   └── super-admin/# Super admin pages
├── services/       # Business logic services
├── hooks/          # Custom React hooks
├── context/        # React Context providers
├── firebase.ts     # Firebase configuration
├── constants/      # Constants and configurations
├── locales/        # Translation files (uz, ru, en)
├── types/          # TypeScript type definitions
└── lib/            # Utility functions
```

## 🔧 Development

```bash
npm run dev      # Start Vite dev server
npm run build    # Build for production
npm run preview  # Preview production build
npm run lint     # Run TypeScript checks
```

## 🎯 Demo Mode

### Universal OTP: `111111`

For easy testing, the platform accepts `111111` as a universal OTP code for ANY phone number:

1. Enter any phone number (e.g., `+998 90 123 4567`)
2. Click "SMS Kod Yuborish"
3. Enter `111111` as the OTP
4. Select your role (Worker or Employer)
5. Start using the platform!

**How it works:**
- Creates demo account: `demo{phoneNumber}@test.com`
- All data is saved to Firestore (persistent)
- Works exactly like real accounts
- Can be disabled for production

### Disabling Demo Mode

To use only real Firebase OTP in production:

1. Open `src/lib/authService.ts`
2. Remove the demo OTP block:
```typescript
// Remove this entire block:
if (code === '111111') {
  // Demo mode logic...
}
```

## 🌍 Localization

The platform supports 3 languages:
- **Uzbek** (uz) - Default
- **Russian** (ru)
- **English** (en)

Translations are in `src/locales/` directory.

## 🔒 Security

### Firestore Rules
- Users can only create `worker` or `employer` profiles
- `admin` and `super_admin` roles are protected
- Data access restricted by ownership
- All operations validated at database level

### Authentication
- Phone OTP via Firebase Auth
- Email link authentication
- Secure session management
- Role-based access control

## 📊 User Roles

1. **Worker** (Ishchi)
   - Browse jobs
   - Apply to jobs
   - Create service posts
   - Manage contracts
   - Chat with employers

2. **Employer** (Ish beruvchi)
   - Post jobs
   - Review applications
   - Create contracts
   - Browse worker services
   - Chat with workers

3. **Admin**
   - Manage users
   - Manage jobs
   - Handle disputes
   - View statistics
   - System settings

4. **Super Admin**
   - Full platform access
   - User management
   - System configuration
   - Analytics dashboard

## 🚀 Deployment

### Firebase Hosting

```bash
# Install Firebase CLI
npm install -g firebase-tools

# Login to Firebase
firebase login

# Initialize project
firebase init

# Deploy
firebase deploy
```

### Environment Variables

Create `.env.local` with your Firebase config:

```bash
VITE_FIREBASE_API_KEY="your-api-key"
VITE_FIREBASE_AUTH_DOMAIN="your-project.firebaseapp.com"
VITE_FIREBASE_PROJECT_ID="your-project-id"
VITE_FIREBASE_STORAGE_BUCKET="your-project.firebasestorage.app"
VITE_FIREBASE_MESSAGING_SENDER_ID="your-sender-id"
VITE_FIREBASE_APP_ID="your-app-id"
VITE_FIRESTORE_DATABASE_ID="(default)"
```

## 📝 License

MIT

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📞 Support

For issues and questions, please open an issue on GitHub.

---

**Made with ❤️ for Samarkand, Uzbekistan**
