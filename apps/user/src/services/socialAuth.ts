type SocialProvider = 'Google' | 'Facebook';

declare global {
  interface Window {
    google?: any;
    FB?: any;
  }
}

const GOOGLE_CLIENT_ID = String(import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '').trim();
const FACEBOOK_APP_ID = String(import.meta.env.VITE_FACEBOOK_APP_ID ?? '').trim();
const FACEBOOK_GRAPH_VERSION = String(import.meta.env.VITE_FACEBOOK_GRAPH_VERSION ?? 'v22.0').trim();

const loadedScripts = new Map<string, Promise<void>>();

function loadScript(id: string, src: string): Promise<void> {
  const existing = loadedScripts.get(id);
  if (existing) return existing;
  const promise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.id = id;
    script.src = src;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Could not load the sign-in provider. Check your connection and try again.'));
    document.head.appendChild(script);
  });
  loadedScripts.set(id, promise);
  return promise;
}

async function googleIdToken(): Promise<string> {
  if (!GOOGLE_CLIENT_ID) {
    throw new Error('Google sign-in is unavailable without OAuth configuration. Please sign in with email and password above.');
  }
  await loadScript('google-gsi', 'https://accounts.google.com/gsi/client');
  const google = window.google;
  if (!google?.accounts?.id) throw new Error('Google sign-in could not start. Try again.');
  return new Promise<string>((resolve, reject) => {
    let settled = false;
    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      reject(new Error(message));
    };
    google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      cancel_on_tap_outside: true,
      callback: (response: any) => {
        if (response?.credential) {
          settled = true;
          resolve(String(response.credential));
        } else {
          fail('Google did not return a sign-in credential.');
        }
      },
    });
    google.accounts.id.prompt((notification: any) => {
      if (notification?.isNotDisplayed?.() || notification?.isSkippedMoment?.()) {
        fail('Google sign-in was blocked or dismissed. Allow third-party sign-in and try again.');
      }
    });
  });
}

async function facebookAccessToken(): Promise<string> {
  if (!FACEBOOK_APP_ID) {
    throw new Error('Facebook sign-in is unavailable without OAuth configuration. Please sign in with email and password above.');
  }
  await loadScript('facebook-jssdk', 'https://connect.facebook.net/en_US/sdk.js');
  const FB = window.FB;
  if (!FB?.login) throw new Error('Facebook sign-in could not start. Try again.');
  return new Promise<string>((resolve, reject) => {
    FB.init({
      appId: FACEBOOK_APP_ID,
      cookie: true,
      xfbml: false,
      version: FACEBOOK_GRAPH_VERSION,
    });
    FB.login(
      (response: any) => {
        const token = response?.authResponse?.accessToken;
        if (token) resolve(String(token));
        else reject(new Error('Facebook sign-in was cancelled.'));
      },
      { scope: 'email,public_profile' },
    );
  });
}

export async function getSocialAccessToken(provider: SocialProvider): Promise<string> {
  return provider === 'Google' ? googleIdToken() : facebookAccessToken();
}
