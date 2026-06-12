import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, setPersistence, browserLocalPersistence } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Explicitly set browserLocalPersistence to ensure login session survives page refreshes
setPersistence(auth, browserLocalPersistence)
  .then(() => {
    console.log("Firebase browserLocalPersistence set successfully");
  })
  .catch((err) => {
    console.error("Firebase setPersistence error:", err);
  });

export const googleAuthProvider = new GoogleAuthProvider();
export default auth;
