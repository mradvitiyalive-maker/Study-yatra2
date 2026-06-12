import { signInWithPopup, signOut, onAuthStateChanged, User } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';

export async function loginWithGoogle() {
  try {
    const result = await signInWithPopup(auth, googleAuthProvider);
    const token = await result.user.getIdToken();
    
    // Register the user on our server side
    const res = await fetch('/api/users/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        name: result.user.displayName,
        email: result.user.email
      })
    });
    
    if (!res.ok) {
      console.error('Failed to sync user to server database');
    }
    
    return result.user;
  } catch (error) {
    console.error('Google Sign-In Failed:', error);
    throw error;
  }
}

export async function logoutUser() {
  await signOut(auth);
}

export { onAuthStateChanged };
export type { User };
