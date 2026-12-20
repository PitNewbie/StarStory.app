import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { auth, db, googleProvider, handleFirestoreError, OperationType, testConnection } from '../firebase.ts';
import {
  loadLocalBookmarks,
  loadLocalLikes,
  saveLocalBookmarks,
  saveLocalLikes,
  type StoredBookmarkItem,
} from '../lib/storage.ts';
import { sendBookmarkDelta, sendNovelLike } from '../lib/web1Api.ts';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  authError: string | null;
  bookmarks: StoredBookmarkItem[];
  likedSlugs: string[];
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  toggleBookmark: (
    item: Omit<StoredBookmarkItem, 'createdAt'>,
    apiBaseUrl: string
  ) => Promise<boolean>;
  toggleLike: (
    item: { slug: string; judul: string; cover: string; genre: string },
    apiBaseUrl: string
  ) => Promise<{ liked: boolean; serverLikes: number | null }>;
  isBookmarked: (slug: string) => boolean;
  isLiked: (slug: string) => boolean;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function sanitizePhotoUrl(url: string | null | undefined): string {
  if (!url) return '';
  if (url.length <= 500 && /^(https?:\/\/|\/).+$/.test(url)) return url;
  return '';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [bookmarks, setBookmarks] = useState<StoredBookmarkItem[]>(() => loadLocalBookmarks());
  const [likedSlugs, setLikedSlugs] = useState<string[]>(() => loadLocalLikes());

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);

      if (currentUser && currentUser.emailVerified) {
        try {
          // Sync public non-PII profile
          const profileRef = doc(db, 'users', currentUser.uid, 'public', 'profile');
          await setDoc(
            profileRef,
            {
              userId: currentUser.uid,
              displayName: (currentUser.displayName || 'Pembaca').slice(0, 80),
              photoURL: sanitizePhotoUrl(currentUser.photoURL),
              updatedAt: serverTimestamp(),
            },
            { merge: false }
          );
        } catch {
          // Non-fatal on profile upsert
        }

        // Load user's cloud bookmarks
        try {
          const bmPath = `users/${currentUser.uid}/bookmarks`;
          const bmQuery = query(
            collection(db, bmPath),
            where('userId', '==', currentUser.uid),
            limit(100)
          );
          const bmSnap = await getDocs(bmQuery);
          const cloudBms: StoredBookmarkItem[] = bmSnap.docs.map((d) => {
            const data = d.data();
            return {
              slug: String(data.slug || d.id),
              judul: String(data.judul || d.id),
              cover: String(data.cover || ''),
              author: String(data.author || ''),
              genre: String(data.genre || ''),
              createdAt: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
            };
          });
          setBookmarks(cloudBms);
          saveLocalBookmarks(cloudBms);
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, `users/${currentUser.uid}/bookmarks`);
        }

        // Load user's liked novels
        try {
          const lkPath = `users/${currentUser.uid}/likedNovels`;
          const lkQuery = query(
            collection(db, lkPath),
            where('userId', '==', currentUser.uid),
            limit(100)
          );
          const lkSnap = await getDocs(lkQuery);
          const cloudLikes = lkSnap.docs.map((d) => String(d.data().slug || d.id));
          setLikedSlugs(cloudLikes);
          saveLocalLikes(cloudLikes);
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, `users/${currentUser.uid}/likedNovels`);
        }
      }
    });
    return () => unsub();
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal login dengan Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Login Google gagal atau dibatalkan. Silakan coba lagi.');
      }
    }
  }, []);

  const logout = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  const isBookmarked = useCallback(
    (slug: string) => bookmarks.some((b) => b.slug === slug),
    [bookmarks]
  );

  const isLiked = useCallback(
    (slug: string) => likedSlugs.includes(slug),
    [likedSlugs]
  );

  const toggleBookmark = useCallback(
    async (item: Omit<StoredBookmarkItem, 'createdAt'>, apiBaseUrl: string): Promise<boolean> => {
      const exists = bookmarks.some((b) => b.slug === item.slug);
      const nextList = exists
        ? bookmarks.filter((b) => b.slug !== item.slug)
        : [{ ...item, createdAt: new Date().toISOString() }, ...bookmarks];

      setBookmarks(nextList);
      saveLocalBookmarks(nextList);

      if (user && user.emailVerified) {
        const docPath = `users/${user.uid}/bookmarks/${item.slug}`;
        try {
          const ref = doc(db, docPath);
          if (exists) {
            await deleteDoc(ref);
          } else {
            await setDoc(ref, {
              userId: user.uid,
              slug: item.slug,
              judul: item.judul.slice(0, 160),
              cover: sanitizePhotoUrl(item.cover),
              author: (item.author || '').slice(0, 100),
              genre: (item.genre || '').slice(0, 60),
              createdAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, exists ? OperationType.DELETE : OperationType.CREATE, docPath);
        }
      }

      void sendBookmarkDelta(apiBaseUrl, item.slug, exists ? 'remove' : 'add');
      return !exists;
    },
    [bookmarks, user]
  );

  const toggleLike = useCallback(
    async (
      item: { slug: string; judul: string; cover: string; genre: string },
      apiBaseUrl: string
    ): Promise<{ liked: boolean; serverLikes: number | null }> => {
      const alreadyLiked = likedSlugs.includes(item.slug);
      const nextLikes = alreadyLiked
        ? likedSlugs.filter((s) => s !== item.slug)
        : [...likedSlugs, item.slug];

      setLikedSlugs(nextLikes);
      saveLocalLikes(nextLikes);

      if (user && user.emailVerified) {
        const novelLikeRef = doc(db, 'novels', item.slug, 'likes', user.uid);
        const userLikeRef = doc(db, 'users', user.uid, 'likedNovels', item.slug);
        try {
          const batch = writeBatch(db);
          if (alreadyLiked) {
            batch.delete(novelLikeRef);
            batch.delete(userLikeRef);
          } else {
            batch.set(novelLikeRef, {
              userId: user.uid,
              slug: item.slug,
              createdAt: serverTimestamp(),
            });
            batch.set(userLikeRef, {
              userId: user.uid,
              slug: item.slug,
              judul: item.judul.slice(0, 160),
              cover: sanitizePhotoUrl(item.cover),
              genre: (item.genre || '').slice(0, 60),
              createdAt: serverTimestamp(),
            });
          }
          await batch.commit();
        } catch (err) {
          handleFirestoreError(
            err,
            alreadyLiked ? OperationType.DELETE : OperationType.CREATE,
            `novels/${item.slug}/likes/${user.uid}`
          );
        }
      }

      const serverLikes = await sendNovelLike(
        apiBaseUrl,
        item.slug,
        alreadyLiked ? 'unlike' : 'like',
        user?.uid
      );
      return { liked: !alreadyLiked, serverLikes };
    },
    [likedSlugs, user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        authError,
        bookmarks,
        likedSlugs,
        signInWithGoogle,
        logout,
        toggleBookmark,
        toggleLike,
        isBookmarked,
        isLiked,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
