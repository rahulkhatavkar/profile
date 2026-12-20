# Private contact access

The public profile no longer includes the phone number or email address. Recruiters submit requests through the linked Google Form. Enable **Get email notifications for new responses** in its Responses menu. After reviewing a request, send an approved recruiter the shared access code by email.

## Configure Cloudflare

In Cloudflare, open **Workers & Pages > profile > Settings > Variables and Secrets**. Add the following as production secrets, then deploy the latest GitHub commit:

- `CONTACT_ACCESS_CODE`: a random code of at least 24 characters. Share it only with approved recruiters. Changing it revokes the old code for everyone.
- `PRIVATE_CONTACT_EMAIL`: the email address to reveal after code verification.
- `PRIVATE_CONTACT_PHONE`: the phone number to reveal after code verification.

Do not put these values in GitHub, the public HTML, or a chat message. Google Forms stores the request details and sends notifications to the form owner's account when response notifications are enabled. The Worker limits access-code attempts to five per IP per minute.

The access code is shared rather than individual or one-time. Anyone with the current code can view the contact details until you rotate it.

## Repository history

Earlier commits may still contain the former public contact details. Removing them from the current site does not remove them from Git history; purging that history would require a coordinated rewrite of the GitHub repository.