export const support = {
  phone: "08095159779",
  tel: "tel:+2348095159779",
  facebook: "https://web.facebook.com/ProjectPilotNG"
};

export const pages = {
  pricing: {
    title: "Free beta for 25 students",
    description: "₦0 during the beta. We’re inviting 25 final-year students to try ProjectPilot and help shape it. New accounts join the waiting list for AI access. Contact support to check availability.",
    steps: [
      ["What can I use?", "Explore topic ideas, organise research materials, draft and revise chapters, track supervisor comments and prepare Word or PDF exports. Sign in for AI tools and cloud saving."],
      ["What are the limits?", "Use up to three supporting documents per project, plus a separate department guideline. Each file can be up to 4 MB. To continue an existing project, import one file for each of Chapters 1–3. AI requests depend on service capacity and may be temporarily limited."],
      ["What happens after the beta?", "Post-beta pricing has not been announced. Keep local copies of your sources and export your work regularly."]
    ]
  },
  about: {
    title: "About ProjectPilot",
    description: "ProjectPilot helps final-year students in Nigeria move from a broad research interest to a draft they can discuss with their supervisor.",
    steps: [
      ["Why we built it", "Helping students with their projects revealed a recurring problem. Research papers, chapter drafts and supervisor comments were scattered across different places. We built a workspace to bring them together."],
      ["How we work", "Start with a question, use your department’s requirements and check every claim against a source. AI can help organise the draft. You make the research decisions."],
      ["Help shape the beta", "Our first group of 25 students is helping us learn where the writing process gets difficult. Use Give feedback in the workspace to tell us what would help."]
    ]
  },
  contact: {
    title: "Contact ProjectPilot",
    description: "Call us or message ProjectPilotNG on Facebook about beta places, account access or a problem with your project.",
    steps: [
      ["Getting help", "Tell us which feature you tried, what happened and the device you used. You can also use Give feedback in the workspace to attach a cropped screenshot."],
      ["Keep your account safe", "Never share passwords, verification codes, API keys, matric numbers or private research in a message or public comment. For account requests, contact us privately."]
    ]
  },
  faq: {
    title: "Student questions",
    description: "A quick guide to getting started with ProjectPilot.",
    steps: [
      ["Can I start without a topic?", "Yes. Select Generate project topics and sign up or sign in. Enter your department and an interest to request three suggestions without uploading files."],
      ["Can I bring an existing project?", "Select Start a project, then Continue an existing project. Upload Chapters 1–3 and at least one source. A department guideline is optional for this route."],
      ["Why was my PDF rejected?", "Check that it is under the 4 MB per-file limit and you can select the text. For scans, use text recognition first. DOCX, TXT and Markdown are also supported."],
      ["Can I submit a generated chapter?", "Treat it as a draft. Check your institution’s rules, review the cited works, replace unsupported claims and discuss it with your supervisor."],
      ["How much does it cost?", "The 25-person beta is free. Contact support for availability."]
    ]
  },
  privacy: {
    title: "Privacy notice",
    description: "This notice explains how ProjectPilot handles information while you use the student beta.",
    steps: [
      ["Accounts and projects", "Neon Auth handles registration and sign-in. Your account can include your name and email. Saved projects can include your student details, institution, research topic, drafts, supervisor comments and extracted document text. Neon provides database storage."],
      ["Processing services", "Vercel hosts the application. AI features send relevant material to Google Gemini when you choose to use them. Source searches send search terms to OpenAlex or, when selected, Crossref. Related searches can include terms from document names."],
      ["Usage and feedback", "We use page visits, feature activity, performance information and AI usage to understand the beta. Admins can see account details, project titles and progress, usage and feedback. Feedback can include your device, browser, current page, message and optional screenshot."],
      ["Your choices", "Call support or send a private Facebook message to request access, correction or deletion. We may need to verify your account. Export work you want to keep before requesting deletion. Separately submitted feedback may remain after account deletion. No fixed retention period is published for the beta."]
    ]
  },
  "data-protection": {
    title: "How uploads are handled",
    description: "Use only material you have permission to share. Remove participant names, contact details and confidential records before uploading.",
    steps: [
      ["When you upload", "The server reads your file and extracts text. Saved projects can contain filenames and extracts. Long documents may be shortened and some sections may be omitted."],
      ["When you generate", "Relevant passages, project details, earlier drafts and any attached feedback may be sent to Gemini for the requested task. Verify the output against your original files."],
      ["When you leave", "Keep original documents and independent backups of your work. Contact support privately if you need account or project data removed."]
    ]
  },
  "academic-integrity": {
    title: "Academic integrity",
    description: "You are responsible for the work you submit. Check your department’s handbook and your supervisor’s expectations before using AI.",
    steps: [
      ["Use evidence", "Read the original research. Cite the authors and distinguish their findings from your own. Never submit invented interviews, data or references."],
      ["Follow your institution’s rules", "Check headings, citation style, permitted assistance and disclosure requirements with your department. If the tool suggests a different structure, follow your current handbook."],
      ["Before submitting", "Explain your method in your own words, compare conclusions with your results and disclose AI assistance where required."]
    ]
  },
  "responsible-ai": {
    title: "Using AI responsibly",
    description: "AI suggestions can contain errors even when based on uploaded sources.",
    steps: [
      ["Topic ideas", "Confirm that the question is original enough for your programme, that data is available and that your supervisor agrees with the scope."],
      ["Chapters and citations", "Check each citation, quotation, calculation and factual claim against the original work. A search result alone does not establish evidence."],
      ["Visuals", "Inspect every diagram, label and table. Replace anything that misrepresents your actual method or results."]
    ]
  },
  cookies: {
    title: "Cookies and device storage",
    description: "ProjectPilot uses browser storage for sign-in, local work, recovery and visit measurement.",
    steps: [
      ["Sessions", "Session cookies help keep you signed in. Blocking cookies can interfere with account access."],
      ["Local work", "Local and session storage can hold guest projects and unsaved changes. Export or sync your work before clearing site data. Sign out when using a shared computer."],
      ["Visit measurement", "We count visits and estimate unique visitors to understand how the site is used. You can manage site data through your browser settings."]
    ]
  },
  terms: {
    title: "Beta terms of use",
    description: "ProjectPilot is a research and writing workspace for students. The free beta is limited to a group of 25 testers.",
    steps: [
      ["Account use", "Keep login details private. Use the service for authorised academic work and upload only materials you are allowed to process."],
      ["Review your work", "You choose what to submit. Check sources, calculations and AI output. ProjectPilot cannot guarantee originality, approval or a particular grade."],
      ["Service availability", "Features and capacity may change during testing. Keep your own copies of documents and drafts. Contact support for help or to request account closure."]
    ]
  }
};
