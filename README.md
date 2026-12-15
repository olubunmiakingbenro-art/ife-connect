# IFE CONNECT

Plain HTML/CSS/JS. No build step. Supabase + Novac + EmailJS.

## Setup

1. **Database**: Supabase > SQL Editor > paste ALL of `supabase/setup.sql` > Run (one go). It ends with the schema reload.
2. **Pay function**: Edge Functions > `pay` > replace code with `supabase/functions/pay/index.ts` > Deploy. Secret `NOVAC_KEY` must exist. Verify JWT OFF.
3. **OTP function**: create Edge Function `otp` with `supabase/functions/otp/index.ts` > Deploy. Verify JWT OFF.
   Add secret `EMAILJS_PRIVATE` (EmailJS > Account > API keys > Private Key).
   In EmailJS > Account > Security, turn ON "Allow EmailJS API for non-browser applications".
4. **Turn OFF Supabase email confirmation**: Authentication > Sign In / Providers > Email > Confirm email OFF.
5. **Keys**: `js/config.js` > anon / publishable key is already set.
6. **Admin**: sign up, then run: `update public.profiles set role='admin' where id=(select id from auth.users where email='YOU@EMAIL');`
7. **Host**: drag the folder to Netlify Drop.

## v3 update
1. Supabase > SQL Editor > paste `supabase/v3.sql` > Run (one time).
2. Redeploy Edge Function `pay` with `supabase/functions/pay/index.ts`.
3. Create Edge Function `quiz` with `supabase/functions/quiz/index.ts`. Verify JWT OFF. Secret `GEMINI_API_KEY` must exist (optional `GEMINI_MODEL`).
4. Put your customer care number in `js/config.js` (SUPPORT).
5. Upload the whole folder to your host again.

## Fees
Market post ₦100, hostel listing ₦500, question generator ₦100 per PDF. Paid with Novac, post goes live after payment.
