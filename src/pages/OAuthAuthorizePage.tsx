import { useSearchParams } from 'react-router-dom';
import { McpAuthorizePage } from '@sudobility/mcp_pages';
import { useAuth } from '../auth/AuthContext';
import { useSignIn } from '../auth/SignInContext';
import { API_URL, APP_NAME } from '../config';

/**
 * Approval page for AI assistants connecting over MCP. The API sends the
 * browser here (`/oauth/authorize?request_id=…`) when an MCP client asks to act
 * for a user. The page body and its calls to the API come from
 * `@sudobility/mcp_pages`; this file supplies the app's auth state and its
 * sign-in modal, which opens over this page so the request is not lost.
 *
 * The route sits outside the `/:lang` prefix on purpose: the API redirects to
 * one fixed URL, and the language redirect would move the visitor off it.
 */
export function OAuthAuthorizePage() {
  const [params] = useSearchParams();
  const { user, loading, getToken, signOut } = useAuth();
  const { openSignIn } = useSignIn();

  return (
    <McpAuthorizePage
      apiUrl={API_URL}
      requestId={params.get('request_id')}
      productName={APP_NAME}
      isSignedIn={!!user}
      isAuthLoading={loading}
      userEmail={user?.email}
      getToken={() => getToken()}
      onSignIn={() => openSignIn()}
      onSwitchAccount={() => void signOut()}
      className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12 dark:bg-gray-950"
    />
  );
}
