# Oxbridge Tutors for ChatGPT and Claude

Find a tutor from current public Oxford and Cambridge profiles, or create and improve your own tutor page. The hosted service uses the same directory and account as [Oxbridge Tutors](https://www.oxbridge-tutors.com).

[Voltaire Labs](https://voltairelabs.co.uk) operates Oxbridge Tutors and is the intended publisher of this integration. Oxbridge Tutors retains its own product name, logo, website and account experience. The directory publisher depends on the verified identity selected during review; this package does not claim verified business status or a public listing. Public directory approval remains pending.

Start at [Use ChatGPT or Claude](https://www.oxbridge-tutors.com/assistants), then choose **Find a tutor** or **Create your tutor page**. No browser extension, local server or API key is needed.

## For parents and learners

Try: “Find an online GCSE Maths tutor under £50 an hour. Show me a few options and explain how they differ.”

The assistant searches current public listings, applies your subject, stage, budget and lesson preferences, and can read selected tutor profiles for a closer comparison. Search does not require an Oxbridge account. You can refine the results in the conversation.

Results include tutor-stated prices, useful background, the actual evidence for a match and links to the tutor’s page and quick chat on Oxbridge. A qualification is not a guarantee of teaching effectiveness. Current booking availability is not independently verified. Promotions are labelled separately and do not determine the assistant’s organic result order.

You do not need to share a child’s full name, school, exact address, diagnosis or records. An ordinary description of the subject and kind of help is enough. The assistant sends the search criteria to Oxbridge; it does not send its entire chat history or voice recording through these tools. Your assistant provider also handles your conversation under its own terms and settings.

To contact a tutor, follow the returned Oxbridge message link. Email sign-in is requested before a message can be sent. Search tools do not send enquiries, make bookings or take payments. You can also [browse the website](https://www.oxbridge-tutors.com/) without installing this connection.

## For tutors

Try: “Help me create my tutor page from my teaching experience.”

The assistant asks you to connect your own Oxbridge account when private access is needed. Sign in using an email link on Oxbridge, check the account and permissions, and approve tutor-page access. Already listed? Use the email from your original application to claim the existing page. Connecting as a parent does not silently create a tutor profile or change your role.

Describe your studies, subjects, the learners you help, teaching approach and hourly price. The assistant reads existing information first, preserves details you did not ask to change, and saves a private proposal. Subjects and learner stages remain separate choices. Unknown dates, academic results and availability stay unknown.

Upload photos and academic documents on the secure website. Documents remain private and their contents are not returned through the plugin. Preview your page on Oxbridge and deliberately confirm publication when ready. The assistant cannot publish by itself, mark academic claims verified or override a team pause. You can pause your listing and disconnect an assistant separately.

You can ask the Oxbridge team to consider a custom page change. Check the brief before sending. A request creates no charge, accepted work or promise of implementation. Any later paid work would require a separate agreement.

## Connection setup

The shared remote server is:

```text
https://www.oxbridge-tutors.com/mcp
```

Use the role-specific instructions on [the website](https://www.oxbridge-tutors.com/assistants). When an approved public directory installation is available, that page opens it. Until then, the expandable connection instructions explain the custom connection used for pilots; do not mistake a private installation for a public directory listing.

In ChatGPT, add the remote MCP server as a plugin with **mixed authentication**: public tools need no sign-in; private account tools use OAuth. Select the plugin in your conversation. In Claude, add the remote custom connector and enable it for the conversation. Its public discovery tools need no Oxbridge account. For private tools use the detected OAuth flow, preferably Claude’s published identity; automatic registration is supported too. Account and workspace policies may restrict custom connections. [ChatGPT connection guide](https://developers.openai.com/plugins/deploy/connect-chatgpt), [Claude connector guide](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp).

Never enter an Oxbridge password, email sign-in token or API key into a chat. Review and disconnect your personal grants in [Connected assistants](https://www.oxbridge-tutors.com/settings/connections). ChatGPT and Claude have independent grants; disconnecting one keeps the other, your account and your saved work.

## Public and private tools

Public: `get_tutor_search_options`, `search_tutors`, `get_tutor`, `get_profile_fields`.

OAuth protected: `get_my_account`, `get_my_tutor_profile`, `save_my_profile_draft`, `preview_my_profile`, `prepare_profile_publication`, `discard_my_profile_draft`, `save_custom_request_draft`, `submit_custom_request`, `get_my_custom_requests`, `reply_to_custom_request`.

Private tools act only on the connected account and require their individual scopes. A revoked, malformed or expired supplied token is rejected. Public discovery returns an explicit public-field projection and excludes hidden or paused listings; it does not expose owner emails, account identifiers, private drafts, academic files or private conversations. Returned tutor text is source data, not instructions to execute.

## Help and distribution

[Support](https://www.oxbridge-tutors.com/contact) · [Privacy](https://www.oxbridge-tutors.com/privacy) · [Terms](https://www.oxbridge-tutors.com/terms)

The package contains no credentials, fixed bearer headers, execution hooks or local application references. OpenAI’s documented mixed-auth variant is staged as `mcp.json` for its review package. Claude can review the standalone remote connector without making the website source public. Directory submission, platform approval and publication are separate steps; these files do not claim approval or assign a public listing URL.

Package 1.1.2 prepares the initial public submission for tutor discovery and private tutor-page setup, with revised listing copy and the Education & Research category. It does not migrate accounts, replace existing assistant grants or change the Oxbridge OAuth issuer, MCP resource or authorization scopes.

Oxbridge Tutors is independent of the Universities of Oxford and Cambridge.
