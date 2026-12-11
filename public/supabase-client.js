(function () {
  let client;
  const ready = (async () => {
    if (!window.supabase?.createClient) throw new Error('Supabase client library did not load.');
    const response = await fetch('/api/config', { cache: 'no-store' });
    const config = await response.json();
    if (!response.ok) throw new Error(config.error || 'Supabase configuration is unavailable.');
    client = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    window.supabaseClient = client;
    return client;
  })();

  const withClient = async fn => fn(await ready);
  window.hatchable = window.hatchable || {};
  window.hatchable.auth = {
    getSession: () => withClient(async c => (await c.auth.getSession()).data.session),
    signOut: () => withClient(async c => {
      const { error } = await c.auth.signOut();
      if (error) throw error;
      return true;
    }),
    startLogin: ({ email }) => withClient(async c => {
      const { error } = await c.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: true, emailRedirectTo: location.origin + '/login' }
      });
      if (error) throw error;
      return { has_passkey: false };
    }),
    verifyCode: ({ email, code }) => withClient(async c => {
      const { data, error } = await c.auth.verifyOtp({ email, token: code, type: 'email' });
      if (error) throw error;
      return data;
    }),
    signInWithOAuth: ({ provider, options = {} }) => withClient(async c => {
      const { data, error } = await c.auth.signInWithOAuth({
        provider,
        options: { redirectTo: location.origin + '/login', ...options }
      });
      if (error) throw error;
      return data;
    }),
    supportsPasskeys: () => false,
    attachPasskeyAutofill: async () => null,
    signInWithPasskey: async () => null,
    registerPasskey: async () => false
  };
  window.orgConnectSupabaseReady = ready;
})();
