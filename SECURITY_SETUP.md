# Private contact access

The public profile no longer includes the phone number or email address. Recruiters can request access, and the Worker sends the request to the notification address. After reviewing it, send an approved recruiter the shared access code.

## Configure Cloudflare

In Cloudflare, open **Workers & Pages > profile > Settings > Variables and Secrets**. Add the following as production secrets, then deploy the latest GitHub commit:

- `RESEND_API_KEY`: an API key from Resend. Verify the notification address in Resend; the Worker uses Resend's onboarding sender.
- `NOTIFICATION_EMAIL`: the inbox that should receive access requests.
- `CONTACT_ACCESS_CODE`: a random code of at least 24 characters. Share it only with approved recruiters. Changing it revokes the old code for everyone.
- `PRIVATE_CONTACT_EMAIL`: the email address to reveal after code verification.
- `PRIVATE_CONTACT_PHONE`: the phone number to reveal after code verification.

Do not put these values in GitHub, the public HTML, or a chat message. The request notification sends the recruiter's name, email, and optional message to the configured inbox. Requests are limited to five per IP per minute.

The access code is shared rather than individual or one-time. Anyone with the current code can view the contact details until you rotate it.

## Repository history

Earlier commits may still contain the former public contact details. Removing them from the current site does not remove them from Git history; purging that history would require a coordinated rewrite of the GitHub repository.