# PesaQuest

PesaQuest is a React budgeting app with a dashboard, a customizable monthly budget planner, and a searchable transaction list. The month picker controls all three pages. Use **Add transaction** to record income or expenses, and **Budgeting** to add categories or adjust spending limits and savings targets for the selected month. Select **Edit plan** and move the Needs, Wants, and Savings sliders to adjust the split. Each slider moves independently. Select **Save plan** when the total reaches 100%. Months without a saved split use 50/30/20.

## Run locally

```sh
npm install
npm run dev
```

Without Supabase environment variables, select **Open demo** from the login page to use the November 2026 demo. Demo changes are stored in the current browser. Amounts are displayed and entered in Kenyan shillings (KSh).

## Connect to Supabase

1. Open your Supabase project's **SQL Editor** and run [supabase/schema.sql](supabase/schema.sql).
2. In **Authentication**, enable the Email provider. In **URL Configuration**, set your Site URL and allow both the app URL and the same URL with `?reset-password=1` appended (for example, `http://localhost:5173/` and `http://localhost:5173/?reset-password=1`). Use the corresponding deployed URLs in production.
3. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` using the project URL and publishable key. Keep the service-role key and secret keys out of the frontend.
4. Restart the dev server. A new account starts with two empty accounts and eight starter categories. Demo records stay in the local demo.

To reset a password, choose **Forgot password?** on the login page. Keep the **Reset password** email template's confirmation link, and configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) to deliver reset emails to users outside the Supabase project team. Test the flow with a test account by requesting a link, setting a new password, then signing out and signing in with it.

For an existing database, run [the monthly budget plans migration](supabase/migrations/20261127000000_monthly_budget_plans.sql) in the SQL Editor to enable custom plans.

For an existing project, run the [user profiles migration](supabase/migrations/20261130000000_user_profiles.sql) in the SQL Editor. It backfills existing users and keeps profile emails in sync as users register or change their email. View profiles in **Table Editor → user_profiles**, or open **Authentication → Users** to manage login identities. The profile user ID is the same UUID used to identify the owner of transactions, budgets, and financial accounts. Supabase Auth manages password hashes. Guest profiles can have no email.

Row-level security scopes the tables to the signed-in account. Existing anonymous sessions can open their guest workspace from the login page while that guest session is still present. Signing in with email or confirming a new account can replace the guest session. Guest data belongs to the guest user ID and is separate from email accounts. Account balances reflect manually entered transactions. Adding money toward a savings category counts toward its target and as money allocated out in cash flow, following the reference design.

| Table | Purpose |
| --- | --- |
| `user_profiles` | User ID, login email, and account creation timestamp |
| `accounts` | Account names, optional last four digits, and opening balances |
| `categories` | Needs, Wants, or Savings categories and default limits |
| `transactions` | Dated income and expenses linked to an account and, for expenses, a category |
| `budget_limits` | Per-month category limits or savings targets |
| `budget_plans` | Saved Needs, Wants, and Savings percentages per month |

Run `npm run build` to create the production bundle and `npm run lint` to check the source.
