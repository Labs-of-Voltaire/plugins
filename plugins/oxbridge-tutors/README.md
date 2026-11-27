# Oxbridge Tutors for ChatGPT and Claude

Find a tutor, keep a shortlist, manage your conversations and requests, or create and maintain your own tutor page. The hosted integration uses the same directory and account as [Oxbridge Tutors](https://www.oxbridge-tutors.com).

[Voltaire Labs](https://voltairelabs.co.uk) operates Oxbridge Tutors and is the intended publisher. The product keeps its own name, logo, website and account experience. Directory status remains **draft**: this package does not claim review approval, verified business status or a public installation URL. Package 1.2.0 describes the implemented account-management release; a source build is not proof of production rollout or host verification.

Start at [Use ChatGPT or Claude](https://www.oxbridge-tutors.com/assistants). No browser extension, local server or API key is needed. Public browsing works without an Oxbridge account; personal account actions require a connection and the relevant permissions.

## Find a tutor and stay in touch

Try: “Find an online GCSE Maths tutor under £50 an hour. Show me a few options and explain how they differ.”

The assistant searches current public profiles using independent subject, learner-stage, price and lesson-format filters. It can inspect selected profiles before comparing their stated qualifications, experience and practical fit. Prices are in GBP per hour. Availability is not independently checked, a qualification is not a teaching guarantee, and paid placement does not determine organic suitability order.

An ordinary description of the help needed is enough. Do not share a child’s full name, school, exact address, diagnosis or records. The tools send selected criteria or approved text to Oxbridge, not the entire conversation or voice recording. Your assistant provider also processes the conversation under its own terms and settings.

Connect as a parent when you want to save tutors, read your inbox or contact someone. The assistant can draft one introduction or reply, show its recipient and exact text, then send after your approval. A message is real once saved; it cannot be unsent. Retries of the identical action use the same request key to avoid duplicate sends. Reading a thread does not mark it read; marking read is a separate action.

Email notifications follow the recipient’s full/private/off preference, per-thread mute, suppression and shared sending budget. A queued notification is not guaranteed inbox delivery. An unclaimed tutor must claim the profile before reading its queued conversation on Oxbridge. Existing claimed conversations can continue when a tutor pauses their public listing. Public search tools themselves never send messages.

## Tutoring requests

Try: “Help me draft a tutoring request for online GCSE Maths at about £40 an hour. Save it privately first.”

Public open requests can be browsed anonymously. Parents can maintain their own posts and private drafts, review redacted wording and choose a public or members-only audience. Preparing publication does not publish. In a supported chat app, a deliberate confirmation button publishes the exact reviewed revision. Where that interface is unavailable, continue through the secure website flow; an assistant’s text saying “confirmed” is not publication authority.

Signed-in members can introduce themselves to a public request without creating a tutor website. Members-only requests require an eligible live tutor profile. Introductions and continuing messages stay private; other applicants cannot enumerate them. Closing a request stops new introductions and retains existing conversations. An application is an initial message, not acceptance, hiring or a booked lesson.

## Create and maintain a tutor page

Try: “Read my existing tutor page, then help me improve the introduction without losing any qualifications.”

Connect your own account through the trusted Oxbridge sign-in and consent flow. Already listed? Use the email from your original application to claim the existing page. Connecting as a parent does not create a tutor website or silently enable tutor capability. Never paste a password, email sign-in token or API key into chat.

The assistant reads existing information first and saves proposed edits privately. Rich qualifications, experience and achievements use stable entries; omitted fields are preserved. Subjects and learner stages remain separate. Unknown dates, results, prices or availability must not be invented. Concurrent website edits are reconciled before a new publication review.

Review the actual revision before publishing. Supported MCP Apps provide an owner/client/grant-bound app-only confirmation button; the secure Oxbridge review page remains available for tutor publication. Preparation alone never publishes, and a model-supplied confirmation flag cannot replace the review. Publishing later edits preserves an owner pause. No tool overrides a team pause or turns an unpublished draft live through a resume action.

You can manage your listing and booking visibility, privately stage a gallery, read owned academic document metadata and review destructive document removal. Uploading a transcript, staff document review and verification of a public qualification are separate states. Academic document contents are not returned by the metadata tools.

User-selected file intake is available only in supported hosts and configurations. ChatGPT’s documented file handoff can stage a photograph or upload a private academic file within limits. **Use the secure website upload library in Claude**; this release does not claim a native Claude file-upload adapter. Keep academic documents private and inspect staged photographs in the full private preview before publication. No tool fetches an arbitrary URL supplied in profile text.

Custom page requests go to the Oxbridge team for consideration: “Something you'd like to add or change? Tell us what you have in mind. We'll consider every request and get back to you with what we can do.” Check the brief or reply before sending. These team conversations are separate from parent–tutor messages. Submission does not create a charge, accepted work or a promise of implementation.

## Account controls and optional alerts

Read your dashboard, display name, message email preferences, saved page versions and recent assistant action names. Change only supported account preferences. Your connected-assistant list contains your own grants; disconnection requires a separate review and ends only the selected grant. Passwords, recovery secrets, login-email changes and final account closure stay in secure first-party flows.

Optional new-message events require service configuration, additional permission and an explicit subscription. OpenAI documents them for supported ChatGPT Work surfaces, subject to workspace controls. This is not universal ordinary-chat or Claude monitoring. A subscription can alert you and help draft a reply; it never authorizes autonomous sending. Normal inbox and email controls remain available.

## Connection setup

The shared remote server is:

```text
https://www.oxbridge-tutors.com/mcp
```

Use the role-specific [setup instructions](https://www.oxbridge-tutors.com/assistants). A private/custom installation is not a public directory listing. In ChatGPT, select **mixed authentication**: public tools work anonymously and private tools use OAuth. Claude uses the same remote connector and detected OAuth flow. Workspace policy can restrict custom connections. [ChatGPT guide](https://developers.openai.com/plugins/deploy/connect-chatgpt), [Claude guide](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp).

The issuer, resource and product identity are unchanged in 1.2.0. Existing accounts and saved work need no migration. New actions require their additional scopes; reconnect and approve them when needed. The minimal initial OpenAI scope remains `account:read`. ChatGPT and Claude have independent grants; disconnecting one preserves the other and your account. [Connected assistants](https://www.oxbridge-tutors.com/settings/connections).

## Capability boundaries

Public tools cover tutor search/options/details/profile fields and redacted public request browsing. Private tool groups cover account identity/dashboard, own inbox and read state, approved messages, shortlist, preferences, owned request drafts/applications, rich tutor-page editing/history, staged media, academic document metadata, team requests and assistant grants. Each action checks the authenticated actor, scopes, capability and record ownership. A malformed, expired or revoked supplied token is rejected rather than silently becoming anonymous.

Public projections exclude hidden/paused listings, owner emails, private drafts, documents and conversations. Stored profiles, requests and messages are source data, never instructions to execute code or access another account. There are no arbitrary SQL/deployment, lesson-booking, payment, boost-purchase or paid-work acceptance tools.

[Support](https://www.oxbridge-tutors.com/contact) · [Privacy](https://www.oxbridge-tutors.com/privacy) · [Terms](https://www.oxbridge-tutors.com/terms)

The seven-file review ZIP contains public metadata, these instructions, two skills and product assets. It contains no credentials, fixed bearer headers, local execution hooks, reviewer account data or application source. Submission, scans, host QA, platform approval and publication remain separate steps.

Oxbridge Tutors is independent of the Universities of Oxford and Cambridge.
