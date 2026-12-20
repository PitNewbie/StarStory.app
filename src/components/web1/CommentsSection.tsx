import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { Heart, MessageSquare, Send, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { db, handleFirestoreError, OperationType } from '../../firebase.ts';
import { formatRelativeDate } from '../../lib/storage.ts';
import { sendCommentCountDelta } from '../../lib/web1Api.ts';

interface CommentDoc {
  id: string;
  slug: string;
  userId: string;
  userName: string;
  userPhoto?: string;
  text: string;
  likesCount: number;
  createdAt: string;
}

interface CommentsSectionProps {
  slug: string;
  apiBaseUrl: string;
  onCountChange?: (delta: number) => void;
}

const ADMIN_EMAIL = 'starpitdev@gmail.com';

export function CommentsSection({ slug, apiBaseUrl, onCountChange }: CommentsSectionProps) {
  const { user, signInWithGoogle } = useAuth();
  const [comments, setComments] = useState<CommentDoc[]>([]);
  const [likedCommentIds, setLikedCommentIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadComments = async () => {
      setLoading(true);
      setError(null);
      const path = `novels/${slug}/comments`;
      try {
        const q = query(
          collection(db, path),
          where('slug', '==', slug),
          orderBy('createdAt', 'desc'),
          limit(50)
        );
        const snap = await getDocs(q);
        if (!active) return;
        const rows: CommentDoc[] = snap.docs.map((d) => {
          const data = d.data();
          const ts = data.createdAt as Timestamp | undefined;
          return {
            id: d.id,
            slug: String(data.slug),
            userId: String(data.userId),
            userName: String(data.userName || 'Pembaca'),
            userPhoto: typeof data.userPhoto === 'string' ? data.userPhoto : '',
            text: String(data.text || ''),
            likesCount: Number(data.likesCount || 0),
            createdAt: ts?.toDate?.()?.toISOString?.() || new Date().toISOString(),
          };
        });
        setComments(rows);

        if (user && user.emailVerified && rows.length > 0) {
          const likeChecks = await Promise.all(
            rows.slice(0, 25).map(async (c) => {
              try {
                const likeSnap = await getDoc(doc(db, 'novels', slug, 'comments', c.id, 'likes', user.uid));
                return likeSnap.exists() ? c.id : null;
              } catch {
                return null;
              }
            })
          );
          if (active) {
            setLikedCommentIds(new Set(likeChecks.filter((id): id is string => Boolean(id))));
          }
        } else {
          setLikedCommentIds(new Set());
        }
      } catch (err) {
        if (!active) return;
        // Surface friendly empty message if index is still building or permission denied
        console.error('Comments load error:', err);
        setError('Komentar belum dapat dimuat saat ini.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadComments();
    return () => {
      active = false;
    };
  }, [slug, user]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const trimmed = text.trim();
    if (!trimmed) return;
    if (trimmed.length > 1000) {
      setError('Komentar maksimal 1.000 karakter.');
      return;
    }

    setSubmitting(true);
    setError(null);
    const commentId = `c_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const path = `novels/${slug}/comments/${commentId}`;
    try {
      const safePhoto =
        user.photoURL && user.photoURL.length <= 500 && /^(https?:\/\/|\/).+$/.test(user.photoURL)
          ? user.photoURL
          : '';
      await setDoc(doc(db, path), {
        slug,
        userId: user.uid,
        userName: (user.displayName || 'Pembaca').slice(0, 80),
        userPhoto: safePhoto,
        text: trimmed,
        likesCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setComments((prev) => [
        {
          id: commentId,
          slug,
          userId: user.uid,
          userName: (user.displayName || 'Pembaca').slice(0, 80),
          userPhoto: safePhoto,
          text: trimmed,
          likesCount: 0,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setText('');
      onCountChange?.(1);
      void sendCommentCountDelta(apiBaseUrl, slug, 'add');
    } catch (err) {
      setError('Gagal mengirim komentar. Pastikan akun Google sudah terverifikasi.');
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleCommentLike = async (comment: CommentDoc) => {
    if (!user) {
      await signInWithGoogle();
      return;
    }
    const already = likedCommentIds.has(comment.id);
    const nextSet = new Set(likedCommentIds);
    if (already) nextSet.delete(comment.id);
    else nextSet.add(comment.id);
    setLikedCommentIds(nextSet);
    setComments((prev) =>
      prev.map((c) =>
        c.id === comment.id
          ? { ...c, likesCount: Math.max(0, c.likesCount + (already ? -1 : 1)) }
          : c
      )
    );

    const commentRef = doc(db, 'novels', slug, 'comments', comment.id);
    const likeRef = doc(db, 'novels', slug, 'comments', comment.id, 'likes', user.uid);
    try {
      const batch = writeBatch(db);
      if (already) {
        batch.delete(likeRef);
        batch.update(commentRef, {
          likesCount: increment(-1),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(likeRef, {
          userId: user.uid,
          createdAt: serverTimestamp(),
        });
        batch.update(commentRef, {
          likesCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (err) {
      // Revert optimistic UI
      setLikedCommentIds(likedCommentIds);
      setComments((prev) =>
        prev.map((c) => (c.id === comment.id ? { ...c, likesCount: comment.likesCount } : c))
      );
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `novels/${slug}/comments/${comment.id}`
      );
    }
  };

  const handleDelete = async (comment: CommentDoc) => {
    if (!user) return;
    const isAdmin = user.emailVerified && user.email === ADMIN_EMAIL;
    if (comment.userId !== user.uid && !isAdmin) return;
    const path = `novels/${slug}/comments/${comment.id}`;
    try {
      await deleteDoc(doc(db, path));
      setComments((prev) => prev.filter((c) => c.id !== comment.id));
      onCountChange?.(-1);
      void sendCommentCountDelta(apiBaseUrl, slug, 'remove');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  return (
    <section className="pt-8 border-t border-slate-200 dark:border-slate-800 space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
          Komentar Pembaca
        </h2>
        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          {comments.length} komentar
        </span>
      </div>

      {user ? (
        <form onSubmit={handleSubmit} className="space-y-3">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
            rows={3}
            placeholder="Tulis pendapatmu tentang novel ini..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/50 resize-none"
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {text.length}/1000
            </span>
            <button
              type="submit"
              disabled={submitting || !text.trim()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 disabled:opacity-40 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Mengirim...' : 'Kirim Komentar'}</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              Masuk untuk ikut berkomentar
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Login Google dibutuhkan agar komentar dan like tersimpan aman.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            Login Google
          </button>
        </div>
      )}

      {error && (
        <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="space-y-2 py-3 border-b border-slate-100 dark:border-slate-800">
              <div className="h-3.5 w-32 rounded skeleton-box" />
              <div className="h-4 w-full rounded skeleton-box" />
            </div>
          ))}
        </div>
      ) : comments.length === 0 ? (
        <div className="py-10 text-center space-y-2">
          <MessageSquare className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-600" />
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Belum ada komentar. Jadilah yang pertama mengulas cerita ini.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
          {comments.map((comment) => {
            const isLiked = likedCommentIds.has(comment.id);
            const canDelete =
              user &&
              (comment.userId === user.uid ||
                (user.emailVerified && user.email === ADMIN_EMAIL));
            return (
              <article key={comment.id} className="py-4 flex gap-3">
                {comment.userPhoto ? (
                  <img
                    src={comment.userPhoto}
                    alt={comment.userName}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full object-cover shrink-0 bg-slate-200 dark:bg-slate-800"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                    {comment.userName.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {comment.userName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="whitespace-nowrap shrink-0">
                      {formatRelativeDate(comment.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words">
                    {comment.text}
                  </p>
                  <div className="flex items-center gap-4 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleToggleCommentLike(comment)}
                      className={`inline-flex items-center gap-1.5 text-xs font-medium min-h-[32px] transition-colors ${
                        isLiked
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-current' : ''}`} />
                      <span className="tabular-nums">{comment.likesCount}</span>
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(comment)}
                        className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 min-h-[32px] transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
