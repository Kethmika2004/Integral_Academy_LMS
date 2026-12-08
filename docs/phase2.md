# Accounts and enrollment

Phase 2 runs the Lovable TanStack Start application with a local Node server and PostgreSQL. Use synthetic data. No email or money leaves the machine. The local inbox is available to the machine operator through PowerShell.

## Start on Windows

Use Node 24, npm and the existing checkout. For a fresh installation restore the locked dependencies:

~~~powershell
Set-Location "$env:USERPROFILE\OneDrive\Desktop\integral-island-academy"
git switch phase2/accounts-enrollment
npm.cmd exec --yes --package=bun -- bun install --frozen-lockfile
~~~

In **terminal 1**, start PostgreSQL. Leave this terminal open. If the local database from the review is already running, reuse it.

~~~powershell
Set-Location "$env:USERPROFILE\OneDrive\Desktop\integral-island-academy"
node scripts/local.mjs db
~~~

In **terminal 2**, build and start the local web server. Open http://127.0.0.1:5180 in the browser.

~~~powershell
Set-Location "$env:USERPROFILE\OneDrive\Desktop\integral-island-academy"
npm.cmd run build
$env:NITRO_HOST = "127.0.0.1"
$env:NITRO_PORT = "5180"
node .output/server/index.mjs
~~~

Ctrl+C stops each service. Data persists under the current user’s profile in `.integral-academy-local`, outside the web root and repository. Use the same origin to keep your theme and language preferences. For a separate database folder set IA_LOCAL_DIR in both terminals and pick an unused IA_PG_PORT before the first initialization.

## Try the accounts

From the homepage choose **Log in**, then **Create account**. Use a synthetic email and a password of at least 12 characters. Read the test inbox in a third terminal from the repository folder:

~~~powershell
node scripts/local.mjs inbox river@example.test
~~~

Open the verification URL and confirm the signup password. The screen and a second inbox message give the academy-issued ID. Log in with that ID and password. **Resume verification** sends a fresh 30-minute link. **Forgot password?** offers password reset or ID reminder for verified addresses. Password reset invalidates existing sessions. If an account is still unverified, use its verification journey.

For a **new local installation**, privately bootstrap the first owner once. This command prints a random password and a TOTP setup key to your terminal. Store them privately and add the key to an authenticator app. Use the account ID OWNER at the common login, then enter the current six-digit code. Re-running the command preserves an existing owner. The owner can provision further staff inside the protected dashboard and hand over the credentials privately. Newly issued staff verify their email with their issued password before using MFA. The owner’s bootstrap email is supplied by the private machine operator.

~~~powershell
node scripts/local.mjs owner owner@example.test
~~~

The **synthetic review environment** uses a separate opt-in setup mode (`node scripts/local.mjs owner owner@example.test --review-kit` on a fresh database). It places the generated owner details in a local file for browser testing. The completed review writes the two synthetic student logins there too. These files are private to this local setup and contain credentials. Open them locally in PowerShell:

~~~powershell
Get-Content "$env:USERPROFILE\.integral-academy-local\review-students.json"
Get-Content "$env:USERPROFILE\.integral-academy-local\review-owner.json"
~~~

## Try the enrollment desk

1. As owner open **Course catalog**. Create a batch, its course, a priced month with start and end dates, synthetic payment instructions, and a lesson with its text.
2. As a verified student open **Enrollments**. Pick that month and upload a PNG under 2 MB and 4 megapixels. The review desk receives a pending request. Paper batches have no grant path in this phase.
3. As owner open the private slip. Review the submission and record a decision. A request for information or rejection needs a reason. A student can replace the slip after an information request. Approval grants access to the selected month. Only the student’s **My classes** page lists its lessons, within the inclusive Colombo dates.
4. Revoke an approval with a reason. Opening the lesson again rechecks access. Review history shows the actor, time and decision.

## Implementation and checks

The PostgreSQL cluster binds to loopback with SCRAM authentication. PNGs are dimension-checked, decoded and re-encoded, and stored as private PostgreSQL binary data. The slip endpoint checks ownership or staff access on each read. Approval locks the enrollment row and writes the review and unique student/month grant in one transaction. Repeated approval returns the same outcome. Email tokens and session tokens are random; the application stores their hashes for lookup. Passwords use salted scrypt. A pending staff session cannot read admin data until a fresh TOTP succeeds. Form submissions require a same-origin request. The local inbox intentionally stores verification and recovery messages, so access to the database and operator folder is privileged.

Build, type check and run the existing tests. With the local web server and synthetic review owner running, run the end-to-end check. It creates a fresh pair of test students and a uniquely named catalog on each run, and writes desktop and phone images to docs/review. It uses Google Chrome installed on Windows.

~~~powershell
node node_modules/typescript/bin/tsc --noEmit
npm.cmd test
node scripts/review.mjs
~~~

This release is for local review. The phone checks use a Chrome viewport and focus the Sinhala login field. A physical Android/iOS keyboard, delivered email, production storage retention and deployment operations require separate checks before launch.

## Five-Screen Visual Comparison

Open [the side-by-side HTML comparison gallery](review/index.html) or inspect each captured screen directly below:

| Screen | Desktop (1440 × 940) | Phone (390 × 844) |
| --- | --- | --- |
| Public Homepage (`/`) | ![Homepage desktop](review/homepage-desktop.jpg) | ![Homepage phone](review/homepage-phone.jpg) |
| Common Login (`/login`) | ![Common login desktop](review/login-desktop.jpg) | ![Common login phone](review/login-phone.jpg) |
| Create Account (`/signup`) | ![Create account desktop](review/signup-desktop.jpg) | ![Create account phone](review/signup-phone.jpg) |
| Student Home (`/student`) | ![Student home desktop](review/student-desktop.jpg) | ![Student home phone](review/student-phone.jpg) |
| Admin Dashboard (`/admin`) | ![Admin dashboard desktop](review/admin-desktop.jpg) | ![Admin dashboard phone](review/admin-phone.jpg) |
