// Loaded only on the Community origin. The hosted SDK owns PKCE and session refresh.
let client,
  providers = [],
  init,
  external = false;
export function configureLogin() {
  return (init ??= (async () => {
    try {
      const res = await fetch("/api/login-options", { cache: "no-store" });
      if (!res.ok) return;
      const cfg = await res.json();
      if (!cfg?.providers?.length) return;
      const { AuthClient } = await import("./auth-sdk.mjs");
      const instance = new AuthClient({
        url: cfg.url + "/auth/v1",
        headers: { apikey: cfg.key },
        flowType: "pkce",
        storage: sessionStorage,
        storageKey: "sb-" + new URL(cfg.url).hostname,
        detectSessionInUrl: false,
        persistSession: true,
        autoRefreshToken: true,
      });
      await instance.initialize();
      providers = cfg.providers;
      client = instance;
    } catch {
      /* A missing optional service must not break the platform sign-in. */
    }
  })());
}
export async function finishOAuth() {
  await configureLogin();
  const query = new URLSearchParams(location.search);
  if (query.get("login") !== "return") return false;
  history.replaceState(null, "", location.pathname);
  const code = query.get("code");
  if (!client || !code) throw Error("Authorization did not complete.");
  const { data, error } = await client.exchangeCodeForSession(code);
  if (error || !data.session) throw Error("Sign-in expired. Please retry.");
  return true;
}
export async function sessionHeaders() {
  await configureLogin();
  if (!client) return {};
  const { data, error } = await client.getSession();
  if (error) throw Error("Session unavailable. Please sign in again.");
  external = Boolean(data.session);
  return external ? { "X-SB-Session": data.session.access_token } : {};
}
export function isExternal() {
  return external;
}
export async function endLogin() {
  const { error } = await client.signOut({ scope: "local" });
  if (error) throw error;
  location.replace("/");
}
export async function addProviders(container, notify) {
  await configureLogin();
  if (!client || !container.isConnected) return;
  const labels = {
    google: "Google",
    facebook: "Facebook",
    x: "X",
    email: "email",
  };
  function control(label, fn) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.onclick = async () => {
      b.disabled = true;
      notify("");
      try {
        await fn();
      } catch {
        notify("Unable to sign in. Check the details and try again.");
      } finally {
        b.disabled = false;
      }
    };
    return b;
  }
  for (const provider of providers) {
    const name = "Continue with " + labels[provider];
    if (provider !== "email") {
      container.append(
        control(name, async () => {
          const { error } = await client.signInWithOAuth({
            provider,
            options: { redirectTo: location.origin + "/?login=return" },
          });
          if (error) throw error;
        }),
      );
    } else {
      container.append(
        control(name, () => {
          const email = document.createElement("input");
          email.type = "email";
          email.autocomplete = "email";
          email.required = true;
          email.placeholder = "Email address";
          email.setAttribute("aria-label", "Email address");
          const send = control("Send sign-in code", async () => {
            if (!email.reportValidity()) return;
            const address = email.value.trim();
            const { error } = await client.signInWithOtp({ email: address });
            if (error) throw error;
            const code = document.createElement("input");
            code.type = "text";
            code.autocomplete = "one-time-code";
            code.inputMode = "numeric";
            code.placeholder = "Email code";
            code.setAttribute("aria-label", "Email code");
            const check = control("Verify code", async () => {
              if (!/^\d{6,10}$/.test(code.value.trim()))
                return notify("Enter the code from your email.");
              const { data, error } = await client.verifyOtp({
                email: address,
                token: code.value.trim(),
                type: "email",
              });
              if (error || !data.session)
                return notify(
                  "The code is invalid or expired. Try a new code.",
                );
              location.replace("/?login=done");
            });
            container.replaceChildren(
              code,
              check,
              control("Use another email", () => {
                container.replaceChildren(email, send);
                email.focus();
              }),
            );
            notify("Check your inbox for your one-time code.");
            code.focus();
          });
          container.replaceChildren(email, send);
          email.focus();
        }),
      );
    }
  }
  const note = document.createElement("small");
  note.textContent =
    "These options use Supabase. Your ChatGPT account remains separate. Use the same sign-in method to find your results.";
  container.append(note);
}
