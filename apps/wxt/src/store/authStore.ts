import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { jwtDecode } from 'jwt-decode';

interface UserProfile {
  name: string;
  email: string;
  vcn_id?: string;
  [key: string]: any;
}

interface AuthState {
  token: string | null;
  user: UserProfile | null;
  isAuthenticated: boolean;
  login: () => Promise<void>;
  logout: () => void;
  checkAuthentication: () => void;
}

// Configuration typically injected via environment variables (e.g., import.meta.env in WXT)
// Ensure you have these configured in your .env file
const IDP_URL = import.meta.env.VITE_IDP_URL || "https://login.microsoftonline.com/common/v2.0/";
const CLIENT_ID = import.meta.env.VITE_CLIENT_ID || "missing-client-id";
const SCOPE = import.meta.env.VITE_SCOPE || "openid profile email";

// Endpoint construction
// Microsoft Entra ID uses /oauth2/v2.0/authorize, whereas Keycloak uses /protocol/openid-connect/auth
const AUTHORIZE_URL = IDP_URL.includes('microsoftonline') 
  ? IDP_URL.replace(/\/v2\.0\/?$/, '/oauth2/v2.0/authorize') 
  : `${IDP_URL}protocol/openid-connect/auth`;

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      isAuthenticated: false,

      login: async () => {
        // 1. Frontend: Browser Extension SSO Login Flow using chrome.identity
        
        // In an extension, we must use chrome.identity.getRedirectURL() to get the proper callback URL
        // It generally looks like: https://<extension-id>.chromiumapp.org/
        const redirectUri = chrome.identity.getRedirectURL();

        // Construct the OAuth2 authorization URL 
        // Note: For browser extensions (public clients), it's highly recommended to use 
        // Authorization Code Flow with PKCE or Implicit Flow.
        const authUrl = new URL(AUTHORIZE_URL);
        authUrl.searchParams.append('client_id', CLIENT_ID);
        authUrl.searchParams.append('response_type', 'id_token'); // Just request ID token for authentication
        authUrl.searchParams.append('redirect_uri', redirectUri);
        authUrl.searchParams.append('scope', SCOPE);
        // Add a random state for security
        authUrl.searchParams.append('state', Math.random().toString(36).substring(7));
        // Add nonce
        authUrl.searchParams.append('nonce', Math.random().toString(36).substring(7));

        try {
          const callbackUrl = await new Promise<string | undefined>((resolve, reject) => {
            chrome.identity.launchWebAuthFlow(
              {
                url: authUrl.toString(),
                interactive: true,
              },
              (url) => {
                if (chrome.runtime.lastError) {
                  reject(chrome.runtime.lastError);
                } else {
                  resolve(url);
                }
              }
            );
          });

          if (!callbackUrl) {
            throw new Error("No callback URL returned from auth flow");
          }

          // Parse the token from the # hash fragment in the callback URL
          const urlObj = new URL(callbackUrl);
          
          // Entra ID might return errors or tokens in the hash OR search params
          const hashParams = new URLSearchParams(urlObj.hash.substring(1));
          const searchParams = urlObj.searchParams;
          
          const error = hashParams.get('error') || searchParams.get('error');
          const errorDesc = hashParams.get('error_description') || searchParams.get('error_description');
          
          if (error) {
             throw new Error(`Entra ID Error: ${error}\nDescription: ${errorDesc ? decodeURIComponent(errorDesc).replace(/\+/g, ' ') : 'No description'}`);
          }

          const idToken = hashParams.get('id_token') || searchParams.get('id_token');
          const accessToken = hashParams.get('access_token') || searchParams.get('access_token');
          
          const tokenToUse = idToken || accessToken;

          if (tokenToUse) {
            // Decode the JSON Web Token (JWT) provided by the SSO server
            const decodedToken = jwtDecode<UserProfile>(tokenToUse);
            
            set({
              token: tokenToUse,
              user: {
                name: decodedToken.name || decodedToken.preferred_username,
                email: decodedToken.email,
                vcn_id: decodedToken.vcn_id || decodedToken.sub
              },
              isAuthenticated: true,
            });
          } else {
             throw new Error("Tokens missing from callback URL");
          }

        } catch (error: any) {
          console.error("Login failed:", error);
          // Show the error to the user so they aren't left wondering why it failed
          let errorMessage = "An unknown error occurred during login.";
          if (error?.message) {
             errorMessage = error.message;
          } else if (typeof error === "string") {
             errorMessage = error;
          } else {
             errorMessage = JSON.stringify(error, null, 2);
          }
          
          const urlString = authUrl ? authUrl.toString().substring(0, 150) : "Unknown URL";
          alert(`Authentication failed: \n\n${errorMessage}\n\nAttempted URL: \n${urlString}\n\nCheck console for more details.`);
          
          set({ isAuthenticated: false, token: null, user: null });
        }
      },

      logout: () => {
        set({ token: null, user: null, isAuthenticated: false });
      },

      // 2. Frontend: Authentication Check / Guard logic
      checkAuthentication: () => {
        const { token, isAuthenticated } = get();
        if (!isAuthenticated || !token) {
          console.warn("User needs to log in.");
          // To implement guards in UI components, you would use this store 
          // state to render a Login screen vs the Main App.
        } else {
           // Optionally: Check if the token is expired via jwtDecode and logout if it is
        }
      },
    }),
    {
      name: 'agentix-auth-storage', // Persistent standard cache (like localStorage)
    }
  )
);
