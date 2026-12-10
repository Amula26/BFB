export interface CurriculumLesson {
  title: string;
  description: string;
  topics: string[];
}

export const CURRICULUM_LESSONS: CurriculumLesson[] = [
  {
    "title": "How to learn and think like a creator",
    "description": "Build the mindset and learning habits needed to take a digital product from idea to launch.",
    "topics": [
      "What design, business, products, services and technology mean.",
      "Difference between an idea, problem, solution, product, service and business.",
      "How to learn independently: observe, ask, research, practise, reflect and improve.",
      "Critical thinking, curiosity, creative confidence and decision-making.",
      "How to document learning and build a portfolio of evidence.",
      "How to use free learning resources responsibly and verify information.",
      "The complete product and business lifecycle, and how the lessons connect."
    ]
  },
  {
    "title": "Observation, people and human behaviour",
    "description": "Understand people, their needs and the context around the problems worth solving.",
    "topics": [
      "Observation skills and attention to detail.",
      "Human needs, goals, motivations and behaviour.",
      "Psychology fundamentals relevant to everyday decisions.",
      "Cognitive science: perception, attention, memory, learning and decision-making.",
      "Mental models, habits, biases and cognitive load.",
      "Human-computer interaction (HCI) and human-centred design.",
      "Context, environment, culture and accessibility.",
      "Qualitative versus quantitative evidence.",
      "Research ethics, consent, privacy and avoiding assumptions."
    ]
  },
  {
    "title": "Business foundations and opportunity discovery",
    "description": "Understand how value is created and how a problem can become a viable product opportunity.",
    "topics": [
      "What a business is and how businesses create, deliver and capture value.",
      "Business models: product, service, marketplace, subscription, ecommerce and platform.",
      "Customers, users, buyers, beneficiaries and stakeholders.",
      "Market research, industry analysis and market sizing.",
      "Customer segments, needs, behaviour and willingness to pay.",
      "Competitor and alternative analysis.",
      "Problem validation and opportunity assessment.",
      "Value proposition and differentiation.",
      "Business Model Canvas and Lean Canvas as thinking tools.",
      "Revenue models, pricing, costs, margins, cash flow and unit economics.",
      "Basic finance, budgeting, profitability and risk.",
      "Business operations, processes and service experience.",
      "Legal structures, contracts, intellectual property, taxes and compliance: an awareness-level overview.",
      "Responsible business, sustainability, privacy and trust."
    ]
  },
  {
    "title": "Visual literacy and visual design",
    "description": "Learn the visual foundations used to make clear, usable and consistent digital products.",
    "topics": [
      "Observation, visual perception and visual communication.",
      "Elements of design: point, line, shape, form, space, texture, colour and value.",
      "Principles of design: hierarchy, contrast, balance, alignment, proximity, repetition, rhythm, scale, proportion and unity.",
      "Gestalt principles and perceptual grouping.",
      "Composition, grids, spacing and layout.",
      "Typography: anatomy, classification, readability, hierarchy and pairing.",
      "Colour theory, palettes, contrast and colour meaning in context.",
      "Product imagery, illustration, icons and digital visual assets.",
      "Data visualisation and information design for interfaces.",
      "Landing-page, presentation, social and marketing design for digital products.",
      "Accessibility, legibility and inclusive communication.",
      "Critique, iteration, consistency and visual quality.",
      "Responsible AI-assisted visual exploration and asset creation."
    ]
  },
  {
    "title": "UX research and problem definition",
    "description": "Move from assumptions to evidence about users and their needs.",
    "topics": [
      "Research goals, questions and planning.",
      "Primary and secondary research.",
      "Interviews, surveys, observation and contextual inquiry.",
      "Desk research, competitor reviews and review mining.",
      "Sampling, bias, consent and research ethics.",
      "Qualitative synthesis, affinity mapping and insight generation.",
      "Quantitative basics and interpreting behavioural data.",
      "Personas and evidence-based user profiles, used appropriately.",
      "Jobs to Be Done.",
      "Empathy maps and customer journey maps, with clear evidence boundaries.",
      "Problem statements, How Might We questions and opportunity framing.",
      "Prioritisation and evidence strength.",
      "Testing assumptions before committing to solutions."
    ]
  },
  {
    "title": "Product thinking and product strategy",
    "description": "Decide what to build, for whom, why and how success will be measured.",
    "topics": [
      "Product versus feature versus service.",
      "Product vision, strategy and principles.",
      "User value, business value and feasibility.",
      "Product discovery and opportunity solution trees.",
      "Jobs to Be Done and value proposition design.",
      "Product-market fit: meaning, evidence and limits of early signals.",
      "Product requirements, use cases and user stories.",
      "Feature prioritisation and trade-offs.",
      "MVP thinking and experiment design.",
      "Roadmaps, release planning and product lifecycle.",
      "Stakeholder alignment and decision records.",
      "Product metrics: activation, engagement, retention, conversion, satisfaction and revenue.",
      "Product risks, assumptions and validation plans.",
      "Responsible product strategy and avoiding dark patterns."
    ]
  },
  {
    "title": "UX architecture and interaction design",
    "description": "Structure a product so people can understand it and complete their goals.",
    "topics": [
      "Information architecture and content structure.",
      "Navigation models and taxonomies.",
      "User flows, task flows and service blueprints where relevant.",
      "Screen inventories and application structure.",
      "Wireframing from low to high fidelity.",
      "Interaction patterns, affordances and feedback.",
      "Forms, search, filtering, sorting and data entry.",
      "Onboarding, empty states, loading, errors, success and recovery.",
      "UX writing, microcopy and content design.",
      "Responsive behaviour and multi-device experiences.",
      "Accessibility: keyboard, focus, semantics, screen readers and inclusive interaction.",
      "Heuristic evaluation and usability principles.",
      "Usability testing, task design, observation and iteration."
    ]
  },
  {
    "title": "UI design, design systems and prototyping",
    "description": "Turn structure and interaction into a consistent, usable visual interface.",
    "topics": [
      "UI foundations and component anatomy.",
      "Layout systems, grids, spacing and responsive rules.",
      "Typography systems, colour systems and design tokens.",
      "Components, variants, properties and states.",
      "Design systems, libraries and documentation.",
      "Buttons, forms, navigation, cards, tables, modals and common patterns.",
      "Responsive web and mobile interface design.",
      "High-fidelity screens and realistic content.",
      "Interactive prototypes and interface motion.",
      "Accessibility and design quality checks.",
      "Developer handoff and design-to-build communication.",
      "Design critique and iterative refinement.",
      "Figma and other tools as implementation environments, not the subject itself."
    ]
  },
  {
    "title": "Brand strategy, identity and experience",
    "description": "Build a recognisable, trustworthy brand aligned with the product and business.",
    "topics": [
      "Brand versus logo; identity versus reputation.",
      "Audience, category, competitors and brand research.",
      "Purpose, mission, vision, values and personality.",
      "Positioning, differentiation and brand promise.",
      "Naming, architecture and naming checks.",
      "Verbal identity: voice, tone, messaging and storytelling.",
      "Visual identity: logo, colour, typography, imagery and graphic language.",
      "Brand guidelines and asset systems.",
      "Brand application across product UI, website, social, packaging, presentations and support.",
      "Brand experience and consistency across touchpoints.",
      "Trust, reputation, community and brand equity.",
      "Brand measurement and evolution.",
      "Copyright, trademarks, licensing, originality and AI-generated asset risks."
    ]
  },
  {
    "title": "Technical literacy and AI foundations",
    "description": "Understand enough technology and AI to make informed product-building decisions.",
    "topics": [
      "How the web works: browser, client, server, frontend and backend.",
      "HTML for structure, CSS for presentation and JavaScript for behaviour.",
      "Responsive design in the browser.",
      "Domains, DNS, hosting, deployment and environments.",
      "APIs, HTTP, requests, responses, webhooks and JSON.",
      "Databases, tables, relationships, queries and storage.",
      "Authentication, authorisation, roles and permissions.",
      "Git, GitHub, version control and project ownership.",
      "AI fundamentals: models, tokens, context windows, multimodal systems and limitations.",
      "Prompting and context engineering.",
      "Structured outputs, task decomposition and verification.",
      "Hallucinations, bias, privacy, security and copyright.",
      "How to assess AI output instead of accepting it blindly.",
      "No-code, low-code and code-assisted approaches: when each is appropriate."
    ]
  },
  {
    "title": "AI-assisted product development",
    "description": "Turn a validated design into a functional digital application.",
    "topics": [
      "Selecting a build approach: no-code, low-code, AI coding or developer collaboration.",
      "Writing a product build brief from validated requirements and design references.",
      "Planning features, pages, user flows, application structure and data.",
      "Setting up AI development environments and project repositories.",
      "Generating and refining layouts and responsive interfaces.",
      "Dynamic pages, navigation, search, filters and interactions.",
      "Frontend and backend integration.",
      "Database design, tables, relationships and storage.",
      "Authentication, user roles and permissions.",
      "Admin panels, settings and operational workflows.",
      "Real-time data and status updates where needed.",
      "Integrations and APIs.",
      "Payments, checkout, transaction states, refunds and webhooks.",
      "Email, messaging and notifications.",
      "Analytics and event instrumentation.",
      "Debugging, code review and AI-generated code verification.",
      "Documentation, backups and maintainability.",
      "Knowing when specialist development help is necessary."
    ]
  },
  {
    "title": "Testing, security, deployment and publishing",
    "description": "Make the product reliable, safe, accessible and available to real users.",
    "topics": [
      "Functional testing and acceptance criteria.",
      "Usability testing on the working application.",
      "Responsive, browser and device testing.",
      "Accessibility testing and remediation.",
      "Edge cases, empty states, errors and recovery.",
      "Performance, reliability and monitoring.",
      "Security fundamentals, permissions, secrets and data protection.",
      "Privacy notices, consent and data lifecycle.",
      "Payment testing and transaction reconciliation.",
      "Analytics, event tracking and dashboards.",
      "Hosting, domains, SSL, production environments and deployment.",
      "Backups, rollback, incident response and maintenance.",
      "PWA versus hybrid versus native app decisions.",
      "Android build and device testing.",
      "iOS build, device testing and native capability decisions.",
      "Google Play Console: listing, policy, testing and release.",
      "Apple App Store Connect: certificates, TestFlight, review and release.",
      "App updates, support and ongoing compliance.",
      "Ownership and handover of source code, domains, accounts and data."
    ]
  },
  {
    "title": "AI agents and business automation",
    "description": "Design useful, controlled systems that perform multi-step product and business work.",
    "topics": [
      "AI assistant, chatbot, automation and agent: differences and appropriate uses.",
      "AI fundamentals and agentic system architecture.",
      "Agent cycle: input, context, planning, tool use, feedback and completion.",
      "Task decomposition and workflow mapping.",
      "Tool calling, APIs, webhooks and integrations.",
      "Context engineering, memory and knowledge retrieval.",
      "Retrieval-augmented generation (RAG), embeddings and knowledge bases.",
      "Single-agent and multi-agent patterns.",
      "Orchestration, delegation, routing and evaluation.",
      "Human-in-the-loop approval and escalation.",
      "Guardrails, permissions, prompt injection and data leakage.",
      "Testing, evaluation, reliability, observability and cost control.",
      "Workflow automation using appropriate platforms.",
      "Business use cases: research, customer support, sales operations, marketing operations, reporting and product support.",
      "Agent ownership, maintenance and responsible deployment."
    ]
  },
  {
    "title": "Sales and commercial delivery",
    "description": "Communicate product value and build a sustainable commercial model.",
    "topics": [
      "What selling means and how buyers make decisions.",
      "Customer discovery and consultative selling.",
      "Ideal customer profiles and lead qualification.",
      "Positioning and value communication.",
      "Portfolio, case studies and proof of work.",
      "Prospecting, outreach and relationship building.",
      "Discovery calls, pitching and product demonstrations.",
      "Proposal writing, scope, deliverables and contracts.",
      "Pricing models, estimates, margins and negotiation.",
      "Objection handling and ethical persuasion.",
      "CRM and sales pipeline management.",
      "Client onboarding, feedback, change requests and approvals.",
      "Delivery, handover, support and retention.",
      "Freelancing, consulting, productised services and agency models.",
      "Product sales, subscriptions, licensing and other revenue models.",
      "Invoicing, payment collection, taxes and record keeping."
    ]
  },
  {
    "title": "Marketing, communication and growth",
    "description": "Reach the right audience, build trust and turn attention into meaningful product growth.",
    "topics": [
      "Marketing principles, audience research and segmentation.",
      "Positioning, messaging and differentiation.",
      "Customer journey and funnel design.",
      "Content strategy and editorial planning.",
      "Storytelling, copywriting and creative direction.",
      "Website and landing-page strategy.",
      "Social media strategy and platform-native content.",
      "Content formats and YouTube strategy for digital-product growth.",
      "Email marketing, newsletters and lifecycle messaging.",
      "Community building, partnerships and referrals.",
      "Organic and paid acquisition fundamentals.",
      "Campaign planning, budgeting and measurement.",
      "Conversion rate optimisation and experimentation.",
      "Customer retention, loyalty and advocacy.",
      "Marketing analytics, attribution and reporting.",
      "AI-assisted research, content workflows and campaign operations.",
      "Ethics, disclosure, consent and avoiding manipulative marketing."
    ]
  },
  {
    "title": "SEO, GEO and AEO",
    "description": "Make digital products and their content discoverable through search engines and AI-powered answers.",
    "topics": [
      "Search behaviour, intent and keyword/topic research.",
      "Site structure, information architecture and crawl paths.",
      "On-page content, titles, headings, metadata and internal linking.",
      "Technical SEO: crawlability, indexability, performance, mobile usability and canonicalisation.",
      "Structured data and appropriate schema.",
      "Content quality, helpfulness, authority and reputation.",
      "Image and accessible content optimisation.",
      "Search Console, analytics, indexing and performance diagnosis.",
      "Ethical link earning and avoiding manipulative tactics.",
      "How generative search and AI answer experiences retrieve and cite sources.",
      "Entity clarity and consistent brand/product information.",
      "Creating useful, original, attributable and well-supported content.",
      "Clear explanations, evidence, expert perspectives and source references.",
      "Content structure that can be accurately interpreted and represented.",
      "Monitoring visibility and citations in relevant AI experiences.",
      "Distinguishing verified platform guidance from emerging research and speculative tactics.",
      "Understanding direct-answer behaviour and question intent.",
      "Designing content around real user questions.",
      "Concise definitions, useful explanations and step-by-step answers.",
      "FAQs only when they genuinely help users.",
      "Semantic structure, headings and appropriate structured data.",
      "Featured snippets and conversational answer experiences.",
      "Accuracy, freshness and trustworthy sourcing.",
      "Measuring qualified discovery rather than chasing vanity impressions."
    ]
  },
  {
    "title": "Analytics, operations and scaling",
    "description": "Use evidence to improve the product, retain customers and operate sustainably.",
    "topics": [
      "Product analytics and business KPIs.",
      "North Star metrics, input metrics and guardrail metrics.",
      "Funnel analysis, cohorts, retention and churn.",
      "Customer feedback, support and complaint analysis.",
      "Experimentation and A/B testing.",
      "Revenue, costs, cash flow and unit economics.",
      "Service operations, process documentation and quality.",
      "Customer success, onboarding and retention.",
      "Product roadmap and prioritisation from evidence.",
      "Reliability, security, privacy and compliance maintenance.",
      "Team collaboration, outsourcing and specialist partnerships.",
      "Scaling acquisition, delivery and infrastructure responsibly.",
      "Business reviews and continuous improvement."
    ]
  }
];
