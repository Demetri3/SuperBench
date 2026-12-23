# Enable direct sign-in on SuperBench Community

The browser edition sends account actions to [SuperBench Community](https://superbench-community.shinygrain16.chatgpt.site/#account). ChatGPT sign-in works independently. The optional direct providers are disabled until the owner configures a Supabase project. No password, client secret or service role key belongs in the public repository.

## Configure a dedicated Supabase project

1. In [Supabase](https://supabase.com/dashboard), open the project’s Authentication URL configuration. Set the site URL to `https://superbench-community.shinygrain16.chatgpt.site/` and allow the exact redirect `https://superbench-community.shinygrain16.chatgpt.site/?login=return`. Use the Community origin for this redirect. GitHub Pages only opens Community.
2. Under Authentication → Providers, enable Email and keep email confirmation on. Include `{{ .Token }}` in both the **Confirm signup** and **Magic Link or OTP** email templates. Configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) before opening signups to the public. Test delivery to an address outside the project team. See [Supabase OTP instructions](https://supabase.com/docs/guides/auth/auth-email-passwordless).
3. Register each social application using the callback URL shown in Supabase, typically `https://PROJECT_REF.supabase.co/auth/v1/callback`. Enter the client ID and secret in the corresponding Supabase provider settings only. Configure [Google](https://supabase.com/docs/guides/auth/social-sign-in/auth-google), [Facebook](https://supabase.com/docs/guides/auth/social-sign-in/auth-facebook) and [X OAuth 2.0](https://supabase.com/docs/guides/auth/social-sign-in/auth-twitter). Complete any required app review or production access steps before enabling a public button.
4. Keep anonymous users disabled. Configure email rate limits and restrict redirects to the intended site. SuperBench uses Supabase Auth only. No SuperBench results tables or database credentials are required in Supabase.

## Enable each tested provider

Set these runtime variables on the **SuperBench Community** deployment. All three values are public configuration returned by the Community service. Never supply a privileged key.

| Variable | Value |
| --- | --- |
| `SB_AUTH_URL` | Project origin, e.g. `https://PROJECT_REF.supabase.co`, without a trailing slash |
| `SB_AUTH_PUBLISHABLE_KEY` | The project’s `sb_publishable_…` key |
| `SB_AUTH_PROVIDERS` | Comma-separated enabled providers. Start with `email`, then add `google,facebook,x` after configuration. |

Open Community in a fresh tab after activating the variables. Check that only enabled choices appear. Test a new account, returning account, failed code, sign-out, and a private device save. A pending benchmark must still require explicit publication approval after login. To disable direct sign-in, clear the provider list. Removing a provider can interrupt access for existing users.

## Identity and storage

Community uses the official Supabase Auth client with PKCE and tab-scoped session storage. It sends the access token to the same-origin Worker, which checks it with the configured project's user endpoint before accessing account records. The verified project and user ID identify the owner. A matching email or handle never links a ChatGPT account. To access existing results, use the original account. Deleting Community data does not delete the Supabase identity or browser history.
