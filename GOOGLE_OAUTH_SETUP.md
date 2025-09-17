# Google OAuth Setup Guide

## 🔧 **Step 1: Create Google Cloud Project**

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Enable the Google+ API (or Google Identity API)

## 🔑 **Step 2: Configure OAuth Consent Screen**

1. In the Google Cloud Console, go to **APIs & Services** > **OAuth consent screen**
2. Choose **External** user type (unless you have a Google Workspace)
3. Fill in the required information:
   - **App name**: Nayavaani Auth
   - **User support email**: Your email
   - **Developer contact information**: Your email
4. Add scopes: `../auth/userinfo.email` and `../auth/userinfo.profile`
5. Add test users (your email) for testing

## 🔐 **Step 3: Create OAuth 2.0 Credentials**

1. Go to **APIs & Services** > **Credentials**
2. Click **Create Credentials** > **OAuth 2.0 Client IDs**
3. Choose **Web application**
4. Set **Authorized JavaScript origins**:
   - `http://localhost:3000`
   - `https://yourdomain.com` (for production)
5. Set **Authorized redirect URIs**:
   - `http://localhost:3000/api/auth/google/callback`
   - `https://yourdomain.com/api/auth/google/callback` (for production)
6. Copy the **Client ID** and **Client Secret**

## ⚙️ **Step 4: Update Environment Variables**

Update your `config.env` file with the credentials:

```env
# Google OAuth Configuration
GOOGLE_CLIENT_ID=your-actual-client-id-here
GOOGLE_CLIENT_SECRET=your-actual-client-secret-here
GOOGLE_CALLBACK_URL=http://localhost:3000/api/auth/google/callback
```

## 🚀 **Step 5: Test the Application**

1. Start the server: `npm start`
2. Open `http://localhost:3000`
3. Click "Sign up with Google" or "Sign in with Google"
4. Complete the OAuth flow

## 🔍 **Troubleshooting**

### Common Issues:

1. **"Error 400: redirect_uri_mismatch"**
   - Check that the redirect URI in Google Console matches exactly
   - Ensure no trailing slashes or extra characters

2. **"Error 403: access_denied"**
   - Check OAuth consent screen configuration
   - Ensure test users are added if using external user type

3. **"Error 401: invalid_client"**
   - Verify Client ID and Client Secret are correct
   - Check that the OAuth client is enabled

### Debug Steps:

1. Check browser console for JavaScript errors
2. Check server logs for authentication errors
3. Verify environment variables are loaded correctly
4. Test with the debug page: `http://localhost:3000/debug.html`

## 📱 **Production Deployment**

For production deployment:

1. Update OAuth consent screen with production domain
2. Add production redirect URIs
3. Update environment variables with production URLs
4. Ensure HTTPS is enabled
5. Update CORS settings if needed

## 🔒 **Security Notes**

- Keep your Client Secret secure
- Use environment variables, never commit secrets to code
- Regularly rotate credentials
- Monitor OAuth usage in Google Cloud Console
- Use HTTPS in production
