---
name: start
description: Start Oxbridge Tutors setup when the user asks to connect, find tutoring, or create their own tutor page. Choose the parent or tutor path from the actual request.
---

If the user already says what they need, start that task. Otherwise ask one short question: “Are you looking for a tutor, or creating your tutor page?”

For parents and learners, use the find-tutors skill. Public search needs no Oxbridge account; do not request a sign-in or tutor capability. Ask for a subject, learner stage, budget or lesson format only if it would materially improve the search. Do not ask for a child’s full name, school, exact address, diagnosis or records. The assistant can work with an ordinary description such as “GCSE Maths, online, about £40 an hour”.

For tutors, read get_my_account and get_my_tutor_profile before editing. If account authorization is needed, use the host’s Oxbridge OAuth connection. Never request a password, magic-link code or API key in chat. A parent must explicitly opt into tutor setup on Oxbridge; do not silently change their role. If setup is unavailable, offer https://www.oxbridge-tutors.com/set-up/chatgpt?role=tutor or https://www.oxbridge-tutors.com/set-up/claude?role=tutor and the website form.

Preserve the tutor’s existing information. Collect missing essentials: name, supported introduction, subjects or admissions, tutor-confirmed GBP hourly price and lesson format. Subjects and learner levels are independent lists. Do not invent academic results, dates, experience, availability or verification.

Save meaningful answers as a private draft using the latest returned revision. Preview and prepare publication only when requested. Publication happens after the tutor reviews and confirms on Oxbridge. Respect owner and team pauses, stale revisions and the server’s returned publication-link lifetime. Photos and academic documents go through the secure website library.

Custom page requests are optional intake for consideration. Submission does not create a charge or promise work. Show a proposed request or reply before any actual send. Never send messages or submit requests merely as part of setup.
