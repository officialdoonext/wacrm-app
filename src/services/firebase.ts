import 'react-native-url-polyfill/auto';
import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut as firebaseSignOut,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  Auth,
  User,
} from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  collection,
  query,
  where,
  onSnapshot,
  Firestore,
  QueryConstraint,
  Unsubscribe,
} from 'firebase/firestore';
import { API_CONFIG } from '../config/api';

let firebaseApp: FirebaseApp;
let firebaseAuth: Auth;
let firestoreDb: Firestore;

if (getApps().length === 0) {
  firebaseApp = initializeApp(API_CONFIG.FIREBASE_CONFIG);
  firestoreDb = initializeFirestore(firebaseApp, {
    experimentalForceLongPolling: true,
  });
} else {
  firebaseApp = getApp();
  firestoreDb = getFirestore(firebaseApp);
}

firebaseAuth = getAuth(firebaseApp);

export { firebaseApp, firebaseAuth, firestoreDb };

export interface UserProfile {
  id: string;
  user_id: string;
  account_id: string;
  account_role: 'owner' | 'admin' | 'agent' | 'viewer';
  full_name: string;
  email: string;
  avatar_url?: string;
  status: 'active' | 'inactive';
  expiry_date?: string | null;
}

export interface AccountAccessStatus {
  isAllowed: boolean;
  status?: string;
  expiryDate?: string | null;
  reason: 'unauthenticated' | 'inactive' | 'expired' | null;
  message: string;
  email: string | null;
}

export interface DbFilter {
  column?: string;
  op?: 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'like' | 'ilike' | 'is' | 'in' | 'contains' | 'not' | 'or';
  type?: 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'like' | 'ilike' | 'is' | 'in' | 'contains' | 'not' | 'or';
  value?: any;
  expr?: string;
}

export interface DbQueryRequest {
  kind: 'query' | 'rpc';
  table?: string;
  action?: 'select' | 'insert' | 'update' | 'upsert' | 'delete';
  select?: string;
  selectOptions?: { count?: 'exact' | 'planned' | 'estimated'; head?: boolean };
  filters?: DbFilter[];
  order?: { column: string; ascending?: boolean };
  orders?: Array<{ column: string; ascending?: boolean; nullsFirst?: boolean }>;
  limit?: number;
  range?: { from: number; to: number } | null;
  single?: boolean;
  maybeSingle?: boolean;
  singleMode?: 'single' | 'maybeSingle' | null;
  values?: any;
  onConflict?: string;
  mutationOptions?: { onConflict?: string; ignoreDuplicates?: boolean };
  // RPC
  fn?: string;
  args?: Record<string, any>;
}

/**
 * Parse Set-Cookie header(s) from Next.js responses in React Native
 * and store key=value pairs in an in-memory CookieJar.
 */
function parseSetCookieHeader(setCookieStr: string | null, jar: Record<string, string>) {
  if (!setCookieStr) return;
  const parts = setCookieStr.split(/,(?=\s*[a-zA-Z0-9_-]+=)/g);
  for (const part of parts) {
    const firstSegment = part.split(';')[0]?.trim();
    if (!firstSegment) continue;
    const eqIdx = firstSegment.indexOf('=');
    if (eqIdx > 0) {
      const name = firstSegment.slice(0, eqIdx).trim();
      const value = firstSegment.slice(eqIdx + 1).trim();
      if (value === '' || part.toLowerCase().includes('max-age=0')) {
        delete jar[name];
      } else {
        jar[name] = value;
      }
    }
  }
}

class AuthService {
  private currentProfile: UserProfile | null = null;
  private currentIdToken: string | null = null;
  private fallbackServerUser: { id: string; email: string | null } | null = null;
  private cookieJar: Record<string, string> = {};
  private lastAccessStatus: AccountAccessStatus | null = null;

  getCookieHeader(): string {
    return Object.entries(this.cookieJar)
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
  }

  captureCookies(response: Response) {
    const setCookie = response.headers.get('set-cookie');
    if (setCookie) {
      parseSetCookieHeader(setCookie, this.cookieJar);
    }
  }

  resolveMediaUrl(rawUrl?: string | null): string | undefined {
    if (!rawUrl) return undefined;
    if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
      return rawUrl;
    }
    if (rawUrl.startsWith('/')) {
      return `${API_CONFIG.BACKEND_BASE_URL}${rawUrl}`;
    }
    return rawUrl;
  }

  getMediaHeaders(): Record<string, string> {
    const cookie = this.getCookieHeader();
    return cookie ? { Cookie: cookie } : {};
  }

  async getIdToken(forceRefresh = false): Promise<string | null> {
    const user = firebaseAuth.currentUser;
    if (!user) return this.currentIdToken;
    try {
      const token = await user.getIdToken(forceRefresh);
      this.currentIdToken = token;
      return token;
    } catch {
      return this.currentIdToken;
    }
  }

  getSessionToken(): string | null {
    return this.currentIdToken;
  }

  getCurrentUser(): User | { id: string; uid: string; email: string | null } | null {
    if (firebaseAuth.currentUser) return firebaseAuth.currentUser;
    if (this.fallbackServerUser) {
      return {
        id: this.fallbackServerUser.id,
        uid: this.fallbackServerUser.id,
        email: this.fallbackServerUser.email,
      };
    }
    return null;
  }

  getLastAccessStatus(): AccountAccessStatus | null {
    return this.lastAccessStatus;
  }

  async getAuthHeaders(): Promise<Record<string, string>> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const token = await this.getIdToken(false);
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const cookie = this.getCookieHeader();
    if (cookie) {
      headers.Cookie = cookie;
    }
    return headers;
  }

  async getSession(): Promise<{ user: { uid: string; email: string | null }; access_token?: string } | null> {
    const user = firebaseAuth.currentUser;
    if (user) {
      const token = await this.getIdToken(false);
      return {
        user: { uid: user.uid, email: user.email },
        access_token: token || undefined,
      };
    }

    // Fallback: check if server session cookie (wacrm_session) is still active in native CookieJar
    try {
      const headers = await this.getAuthHeaders();
      const res = await fetch(`${API_CONFIG.API_BASE_URL}/auth/session`, {
        method: 'GET',
        headers,
        credentials: 'include',
      });
      this.captureCookies(res);
      if (res.ok) {
        const json = await res.json();
        if (json?.user?.id) {
          this.fallbackServerUser = { id: json.user.id, email: json.user.email ?? null };
          return {
            user: { uid: json.user.id, email: json.user.email ?? null },
          };
        }
      }
    } catch {
      // ignore
    }

    return null;
  }

  /**
   * Exchange Firebase ID token for Next.js httpOnly session cookies (wacrm_session, wacrm_access_cache)
   */
  async createServerSession(idToken: string, fullName?: string): Promise<void> {
    const body: Record<string, string> = { idToken };
    if (fullName?.trim()) {
      body.fullName = fullName.trim();
    }

    const res = await fetch(`${API_CONFIG.API_BASE_URL}/auth/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      credentials: 'include',
    });
    this.captureCookies(res);

    const text = await res.text();
    let parsed: any = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }

    if (!res.ok) {
      throw new Error(parsed?.error || parsed?.message || `Session creation failed (${res.status})`);
    }
  }

  async ensureServerSession(): Promise<boolean> {
    if (!firebaseAuth.currentUser) return Boolean(this.fallbackServerUser);
    try {
      const freshToken = await this.getIdToken(true);
      if (!freshToken) return false;
      await this.createServerSession(freshToken);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Check account activation and subscription expiry gate: GET /api/account/status
   */
  async checkAccountStatus(): Promise<AccountAccessStatus> {
    try {
      const headers = await this.getAuthHeaders();
      let res = await fetch(`${API_CONFIG.API_BASE_URL}/account/status`, {
        method: 'GET',
        headers,
        credentials: 'include',
      });
      this.captureCookies(res);
      let data = (await res.json()) as AccountAccessStatus;

      if (data.reason === 'unauthenticated' && firebaseAuth.currentUser) {
        const synced = await this.ensureServerSession();
        if (synced) {
          const retryHeaders = await this.getAuthHeaders();
          res = await fetch(`${API_CONFIG.API_BASE_URL}/account/status`, {
            method: 'GET',
            headers: retryHeaders,
            credentials: 'include',
          });
          this.captureCookies(res);
          data = (await res.json()) as AccountAccessStatus;
        }
      }

      this.lastAccessStatus = data;
      return data;
    } catch (err: any) {
      return {
        isAllowed: false,
        reason: 'unauthenticated',
        message: err?.message || 'Unable to verify account status.',
        email: firebaseAuth.currentUser?.email || this.fallbackServerUser?.email || null,
      };
    }
  }

  /**
   * Query or mutate Firestore via Next.js POST /api/db.
   * Matches exact QueryPayload contract expected by wacrm-main/src/app/api/db/route.ts:
   *   { kind: 'query', payload: { table, action, select, filters, orders, limit, range, singleMode, values, mutationOptions } }
   *   { kind: 'rpc', fn, args }
   */
  async dbQuery<T = any>(
    req: DbQueryRequest,
    retried = false
  ): Promise<{ data: T | null; error: Error | null; count?: number | null }> {
    try {
      const headers = await this.getAuthHeaders();

      let wireBody: Record<string, any>;
      if (req.kind === 'rpc') {
        wireBody = {
          kind: 'rpc',
          fn: req.fn,
          args: req.args ?? {},
        };
      } else {
        const filters = (req.filters || []).map((f) => ({
          type: f.type || f.op || 'eq',
          column: f.column,
          value: f.value,
          expr: f.expr,
        }));
        const orders = req.orders
          ? req.orders
          : req.order
            ? [{ column: req.order.column, ascending: req.order.ascending ?? true }]
            : [];
        const singleMode =
          req.singleMode !== undefined
            ? req.singleMode
            : req.single
              ? 'single'
              : req.maybeSingle
                ? 'maybeSingle'
                : null;

        wireBody = {
          kind: 'query',
          payload: {
            table: req.table,
            action: req.action || 'select',
            select: req.select,
            selectOptions: req.selectOptions,
            filters,
            orders,
            limit: req.limit,
            range: req.range ?? null,
            singleMode,
            values: req.values,
            mutationOptions:
              req.mutationOptions ??
              (req.onConflict ? { onConflict: req.onConflict } : undefined),
          },
        };
      }

      const res = await fetch(`${API_CONFIG.API_BASE_URL}/db`, {
        method: 'POST',
        headers,
        body: JSON.stringify(wireBody),
        credentials: 'include',
      });
      this.captureCookies(res);

      // Re-sync session cookie and retry once on 401
      if (res.status === 401 && !retried && firebaseAuth.currentUser) {
        const synced = await this.ensureServerSession();
        if (synced) {
          return this.dbQuery<T>(req, true);
        }
      }

      const text = await res.text();
      let parsed: any = null;
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = text;
      }

      if (!res.ok || parsed?.error) {
        const errMsg =
          parsed?.error?.message ||
          (typeof parsed?.error === 'string' ? parsed.error : null) ||
          parsed?.message ||
          `DB request failed (${res.status})`;
        return {
          data: null,
          error: new Error(errMsg),
          count: null,
        };
      }

      return {
        data: (parsed?.data !== undefined ? parsed.data : parsed) as T,
        error: null,
        count: parsed?.count ?? null,
      };
    } catch (err: any) {
      return { data: null, error: new Error(err?.message || 'Network error'), count: null };
    }
  }

  async getProfile(forceRefresh = false): Promise<UserProfile | null> {
    if (!forceRefresh && this.currentProfile && this.currentProfile.account_id) {
      return this.currentProfile;
    }

    const fbUser = firebaseAuth.currentUser;
    const uid = fbUser?.uid || this.fallbackServerUser?.id;
    if (!uid) return null;

    try {
      const { data, error } = await this.dbQuery<UserProfile>({
        kind: 'query',
        table: 'profiles',
        action: 'select',
        select: '*',
        filters: [{ column: 'user_id', type: 'eq', value: uid }],
        singleMode: 'maybeSingle',
      });

      if (error) {
        console.warn('Error fetching profile:', error.message);
      }

      if (data) {
        this.currentProfile = data;
        return data;
      }
    } catch (err: any) {
      console.warn('Profile fetch exception:', err?.message);
    }

    return {
      id: uid,
      user_id: uid,
      account_id: '',
      account_role: 'owner',
      full_name: fbUser?.displayName || fbUser?.email?.split('@')[0] || this.fallbackServerUser?.email?.split('@')[0] || 'Agent',
      email: fbUser?.email || this.fallbackServerUser?.email || '',
      avatar_url: fbUser?.photoURL || undefined,
      status: 'inactive',
    };
  }

  async signIn(email: string, password: string): Promise<{
    user: User;
    accessStatus: AccountAccessStatus;
    profile: UserProfile | null;
  }> {
    const cleanEmail = email.trim().toLowerCase();
    const cred = await signInWithEmailAndPassword(firebaseAuth, cleanEmail, password);
    const idToken = await cred.user.getIdToken(true);
    this.currentIdToken = idToken;
    this.fallbackServerUser = { id: cred.user.uid, email: cred.user.email };

    await this.createServerSession(idToken);
    const accessStatus = await this.checkAccountStatus();
    const profile = await this.getProfile(true);

    return { user: cred.user, accessStatus, profile };
  }

  async signUp(email: string, password: string, fullName: string): Promise<{
    user: User;
    accessStatus: AccountAccessStatus;
    profile: UserProfile | null;
  }> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = fullName.trim();
    const cred = await createUserWithEmailAndPassword(firebaseAuth, cleanEmail, password);

    if (cleanName) {
      await updateProfile(cred.user, { displayName: cleanName });
    }

    const idToken = await cred.user.getIdToken(true);
    this.currentIdToken = idToken;
    this.fallbackServerUser = { id: cred.user.uid, email: cred.user.email };

    await this.createServerSession(idToken, cleanName);
    const accessStatus = await this.checkAccountStatus();
    const profile = await this.getProfile(true);

    return { user: cred.user, accessStatus, profile };
  }

  async sendPasswordResetCode(email: string): Promise<void> {
    const res = await fetch(`${API_CONFIG.API_BASE_URL}/auth/forgot-password/send-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim().toLowerCase() }),
      credentials: 'include',
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || data?.message || 'Failed to send verification code');
    }
  }

  async verifyAndResetPassword(email: string, code: string, newPassword: string): Promise<void> {
    const res = await fetch(`${API_CONFIG.API_BASE_URL}/auth/forgot-password/verify-and-reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        code: code.trim(),
        newPassword,
      }),
      credentials: 'include',
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || data?.message || 'Failed to verify code or reset password');
    }
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const user = firebaseAuth.currentUser;
    if (!user || !user.email) {
      throw new Error('Please sign in again before changing your password.');
    }
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
    await updatePassword(user, newPassword);
  }

  async revokeAllSessions(): Promise<void> {
    try {
      const headers = await this.getAuthHeaders();
      await fetch(`${API_CONFIG.API_BASE_URL}/auth/revoke`, {
        method: 'POST',
        headers,
        credentials: 'include',
      });
    } catch {
      // ignore
    }
    await this.signOut();
  }

  async signOut(): Promise<void> {
    try {
      const headers = await this.getAuthHeaders();
      await fetch(`${API_CONFIG.API_BASE_URL}/auth/session`, {
        method: 'DELETE',
        headers,
        credentials: 'include',
      });
    } catch {
      // ignore
    }
    this.currentProfile = null;
    this.currentIdToken = null;
    this.fallbackServerUser = null;
    this.lastAccessStatus = null;
    this.cookieJar = {};
    try {
      await firebaseSignOut(firebaseAuth);
    } catch {
      // ignore
    }
  }

  /**
   * Real-time Firestore listener filtered by account_id (mirrors wacrm-main/src/hooks/use-realtime.ts)
   * Note: Only queries `where('account_id', '==', accountId)` to comply with firestore.rules
   * without requiring composite indexes.
   */
  subscribeCollectionChanges(
    collectionName: string,
    accountId: string,
    onChange: (event: { eventType: 'INSERT' | 'UPDATE' | 'DELETE'; doc: Record<string, any> }) => void
  ): Unsubscribe {
    let initialized = false;
    const constraints: QueryConstraint[] = [where('account_id', '==', accountId)];
    const q = query(collection(firestoreDb, collectionName), ...constraints);

    return onSnapshot(
      q,
      (snapshot) => {
        if (!initialized) {
          initialized = true;
          return;
        }
        for (const change of snapshot.docChanges()) {
          const eventType =
            change.type === 'added'
              ? 'INSERT'
              : change.type === 'modified'
                ? 'UPDATE'
                : 'DELETE';
          onChange({
            eventType,
            doc: { id: change.doc.id, ...change.doc.data() },
          });
        }
      },
      (err) => {
        console.warn(`Firestore onSnapshot error (${collectionName}):`, err.message);
      }
    );
  }
}

export const authService = new AuthService();
