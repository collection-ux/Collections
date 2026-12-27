# Verification codes with EmailJS

Supabase creates and checks each code. It hands it to your site (`/api/auth/send-email`), which sends it
through EmailJS from the server. Nothing needs to be typed into the code: all five values go in Netlify.

## 1. EmailJS (emailjs.com)
1. **Email Services**: connect your email (for example Gmail). Copy the **Service ID**.
2. **Email Templates**: create one template and copy the **Template ID**.
   - To Email: `{{to_email}}`
   - Subject: `{{subject}}`
   - From Name: `{{store_name}}`
   - Content:
     ```
     <h2>{{heading}}</h2>
     <p>{{message}}</p>
     <p style="font-size:28px;letter-spacing:6px"><b>{{code}}</b></p>
     <p>{{store_name}}</p>
     ```
3. **Account > General**: copy the **Public Key** and **Private Key**.
4. **Account > Security**: turn on **Allow EmailJS API for non-browser applications**.

## 2. Netlify environment variables
`EMAILJS_SERVICE_ID`, `EMAILJS_TEMPLATE_ID`, `EMAILJS_PUBLIC_KEY`, `EMAILJS_PRIVATE_KEY`, `SEND_EMAIL_HOOK_SECRET`
(from step 3). Never prefix these with `NEXT_PUBLIC_`.

## 3. Supabase (live project)
1. Deploy this code first.
2. **Authentication > Hooks > Add hook > Send Email > HTTPS**.
   URL: `https://YOUR-SITE/api/auth/send-email`. Generate the secret and copy it (starts `v1,whsec_`).
3. Add it to Netlify as `SEND_EMAIL_HOOK_SECRET`, then **deploy again**.
4. Keep the Email provider and **Confirm email** switched on.

Do steps 2 and 3 together: between enabling the hook and the redeploy, sign-up emails will fail.

## 4. Test
Register with a new email, enter the code, log out, then try Forgot password.
If it fails: check the Netlify function log for `EmailJS` errors, and Supabase **Logs > Auth**.
To go back to Supabase's own emails, disable the hook (those emails contain links, and password reset then
needs the previous version of the site).

## Limits
EmailJS Free is 200 emails a month, one per second; above the quota, emails are dropped and nobody can register.
Watch usage and upgrade before launch. Consider enabling Supabase's rate limits to stop bots using your quota.
