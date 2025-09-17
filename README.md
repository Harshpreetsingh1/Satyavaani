# Nayavaani Auth - Full-Stack Authentication System

A comprehensive, secure authentication web application built with Node.js, Express.js, and MongoDB. Features user registration, email verification, JWT-based authentication, and a modern responsive frontend.

## 🚀 Features

### Authentication & Security
- **User Registration** with email verification
- **Secure Login/Logout** with JWT tokens
- **Password Hashing** using bcryptjs
- **Email Verification** with Nodemailer
- **Password Reset** functionality
- **Account Lockout** after failed login attempts
- **Input Validation** and XSS protection
- **Rate Limiting** to prevent brute force attacks

### Frontend
- **Modern Responsive UI** with Bootstrap 5
- **Real-time Password Strength** indicator
- **Tabbed Interface** for Login/Register
- **Success/Error Messages** with auto-dismiss
- **Password Visibility Toggle**
- **Email Verification** handling
- **Password Reset** modals

### Backend
- **RESTful API** with Express.js
- **MongoDB** with Mongoose ODM
- **JWT Authentication** with httpOnly cookies
- **Email Service** with Nodemailer
- **Comprehensive Validation** with express-validator
- **Security Middleware** with Helmet
- **Error Handling** and logging

## 📋 Prerequisites

Before running this application, make sure you have the following installed:

- **Node.js** (v14 or higher)
- **MongoDB** (v4.4 or higher)
- **npm** or **yarn** package manager

## 🛠️ Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd Nayavaani
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   - Copy `config.env` and update the values:
   ```bash
   cp config.env .env
   ```
   
   Update the following variables in your `.env` file:
   ```env
   # Database Configuration
   MONGODB_URI=mongodb://localhost:27017/nayavaani_auth
   
   # JWT Configuration
   JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
   
   # Email Configuration (Gmail example)
   EMAIL_HOST=smtp.gmail.com
   EMAIL_PORT=587
   EMAIL_USER=your-email@gmail.com
   EMAIL_PASS=your-app-password
   EMAIL_FROM=your-email@gmail.com
   
   # Server Configuration
   PORT=3000
   NODE_ENV=development
   FRONTEND_URL=http://localhost:3000
   ```

4. **Set up MongoDB**
   - Make sure MongoDB is running on your system
   - The application will automatically create the database and collections

5. **Configure Email Service**
   - For Gmail: Enable 2-factor authentication and create an App Password
   - For other providers: Update the SMTP settings accordingly

## 🚀 Running the Application

### Development Mode
```bash
npm run dev
```

### Production Mode
```bash
npm start
```

The application will be available at `http://localhost:3000`

## 📁 Project Structure

```
Nayavaani/
├── models/
│   └── User.js                 # User schema and methods
├── routes/
│   ├── auth.js                 # Authentication routes
│   └── user.js                 # User management routes
├── middleware/
│   ├── auth.js                 # JWT authentication middleware
│   └── validation.js           # Input validation middleware
├── utils/
│   ├── jwt.js                  # JWT utility functions
│   └── email.js                # Email service utilities
├── public/
│   ├── index.html              # Main frontend page
│   └── js/
│       └── auth.js             # Frontend JavaScript
├── server.js                   # Main server file
├── package.json                # Dependencies and scripts
├── config.env                  # Environment configuration
└── README.md                   # This file
```

## 🔧 API Endpoints

### Authentication Routes (`/api/auth`)

| Method | Endpoint | Description | Access |
|--------|----------|-------------|---------|
| POST | `/register` | Register new user | Public |
| POST | `/login` | User login | Public |
| POST | `/logout` | User logout | Private |
| GET | `/verify-email` | Verify email with token | Public |
| POST | `/resend-verification` | Resend verification email | Public |
| POST | `/forgot-password` | Request password reset | Public |
| POST | `/reset-password` | Reset password with token | Public |
| GET | `/me` | Get current user info | Private |

### User Routes (`/api/user`)

| Method | Endpoint | Description | Access |
|--------|----------|-------------|---------|
| GET | `/profile` | Get user profile | Private |
| PUT | `/profile` | Update user profile | Private |
| POST | `/change-password` | Change password | Private |
| DELETE | `/account` | Delete user account | Private |

## 🔒 Security Features

### Password Security
- **Bcrypt Hashing** with salt rounds of 12
- **Password Strength** validation (uppercase, lowercase, numbers)
- **Password Confirmation** matching
- **Account Lockout** after 5 failed attempts (2-hour lock)

### Input Validation
- **Email Format** validation
- **Username** format validation (alphanumeric + underscore)
- **XSS Protection** with input sanitization
- **SQL Injection** prevention through parameterized queries

### Authentication Security
- **JWT Tokens** with expiration
- **HttpOnly Cookies** for token storage
- **CSRF Protection** with same-site cookies
- **Rate Limiting** (100 requests per 15 minutes)

### Email Security
- **Email Verification** required for account activation
- **Token Expiration** (24 hours for verification, 10 minutes for reset)
- **Secure Token Generation** using crypto.randomBytes

## 🎨 Frontend Features

### User Interface
- **Responsive Design** that works on all devices
- **Modern Bootstrap 5** styling
- **Tabbed Interface** for Login/Register
- **Real-time Feedback** with loading states
- **Password Strength** visual indicator

### User Experience
- **Auto-dismissing Alerts** for better UX
- **Form Validation** with helpful error messages
- **Password Visibility Toggle** for convenience
- **Smooth Animations** and transitions

## 🧪 Testing the Application

1. **Start the application**
   ```bash
   npm run dev
   ```

2. **Open your browser** and go to `http://localhost:3000`

3. **Test Registration**
   - Click on "Sign Up" tab
   - Fill in username, email, and password
   - Check your email for verification link
   - Click the verification link

4. **Test Login**
   - Click on "Sign In" tab
   - Use your registered credentials
   - You should see the dashboard

5. **Test Password Reset**
   - Click "Forgot Password?" on login form
   - Enter your email address
   - Check your email for reset link
   - Follow the reset process

## 🔧 Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `MONGODB_URI` | MongoDB connection string | `mongodb://localhost:27017/nayavaani_auth` |
| `JWT_SECRET` | Secret key for JWT signing | Required |
| `JWT_EXPIRES_IN` | JWT token expiration | `24h` |
| `EMAIL_HOST` | SMTP server host | Required |
| `EMAIL_PORT` | SMTP server port | `587` |
| `EMAIL_USER` | SMTP username | Required |
| `EMAIL_PASS` | SMTP password | Required |
| `EMAIL_FROM` | From email address | Required |
| `PORT` | Server port | `3000` |
| `NODE_ENV` | Environment mode | `development` |
| `FRONTEND_URL` | Frontend URL for email links | `http://localhost:3000` |

### Email Configuration

For Gmail:
1. Enable 2-factor authentication
2. Generate an App Password
3. Use the App Password in `EMAIL_PASS`

For other providers, update the SMTP settings in `config.env`.

## 🚀 Deployment

### Production Checklist

1. **Update Environment Variables**
   - Set `NODE_ENV=production`
   - Use strong `JWT_SECRET`
   - Configure production email service
   - Set secure `FRONTEND_URL`

2. **Database Security**
   - Use MongoDB Atlas or secure MongoDB instance
   - Enable authentication
   - Use SSL/TLS connections

3. **Server Security**
   - Use HTTPS in production
   - Set up proper CORS policies
   - Configure rate limiting
   - Use environment-specific configurations

4. **Email Service**
   - Use production email service (SendGrid, AWS SES, etc.)
   - Configure proper SPF/DKIM records
   - Monitor email delivery

## 🐛 Troubleshooting

### Common Issues

1. **MongoDB Connection Error**
   - Ensure MongoDB is running
   - Check connection string in `config.env`
   - Verify database permissions

2. **Email Not Sending**
   - Check email credentials
   - Verify SMTP settings
   - Check spam folder
   - Ensure 2FA is enabled for Gmail

3. **JWT Token Issues**
   - Verify `JWT_SECRET` is set
   - Check token expiration
   - Clear browser cookies

4. **CORS Issues**
   - Update `FRONTEND_URL` in environment
   - Check CORS configuration in `server.js`

## 📝 License

This project is licensed under the ISC License.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📞 Support

If you encounter any issues or have questions, please:
1. Check the troubleshooting section
2. Search existing issues
3. Create a new issue with detailed information

---

**Happy Coding! 🎉**
