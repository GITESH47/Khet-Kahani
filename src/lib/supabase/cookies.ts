const authTokenCookie = /^sb-.*-auth-token(?:\.\d+)?$/;

export function hasSupabaseAuthCookie(cookies: Iterable<{ name: string }>) {
  for (const cookie of cookies) {
    if (authTokenCookie.test(cookie.name)) return true;
  }
  return false;
}
