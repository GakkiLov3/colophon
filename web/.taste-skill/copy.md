# Copy notes: Colophon

## Fact sheet
What it is: A personal website publishing platform that turns Markdown in a GitHub repository into a live site.
Category: personal website publishing platform
For whom: Anyone with a GitHub account who wants a personal site without a terminal.  Not for: teams needing a CMS or custom backend.
Instead today: Static site generators, hosted blog platforms, or hand-editing HTML.
True difference: Content stays as Markdown in the user's own repository; switching themes keeps content, links and settings; an AI agent can stage changes through MCP.
Numbers: 11 ready themes, 1 repository, 0 config lines, 16 MCP tools.
People: none
Odd true details: The studio and landing page are served from Cloudflare Pages; only a tiny OAuth token exchange function runs on a server.
Offer: Sign in with GitHub and publish for free on GitHub Pages.
Products: posts, projects, notes, themes, studio, MCP server.
Assumed: none

Asks:
- 了解上线流程 -> #how : show
- 了解编辑器 -> #editor : show
- 了解 AI Agent 接入 -> #agent : show
- 了解多语言 -> #languages : show
- 查看主题 -> #themes : show
- 查看仓库文件结构 -> #files : show

## Six questions, answered from the brief
1. Who switched to them from what, and why? not in the brief
2. The one number they would bet the business on? 11 ready themes
3. The objection buyers raise most? Do I have to use a terminal or give up my content?
4. What are they bad at, or not for? No database, no server-side comments or analytics, no visual page builder.
5. A strange true detail of how they work? The whole studio is static and talks directly to GitHub.
6. Three real customer messages? not in the brief

## Story
Shape: claim-proofs | One Markdown source becomes a personal site, with the studio, themes and repository as proofs.
Thread: One Markdown file in the user's repository travels through the studio to a live site and stays portable.
Turn: #themes | reveal | the same content takes a different theme | axis: fixed template → any skin
Bookend: The close returns to the first post and adds the GitHub sign-in action.
Spine:
- H1: One story, any skin | beat: claim | section: #hero
- Live in three steps | beat: mechanism | section: #how | joins the previous by: so
- Write directly, with no markup in sight | beat: proof | section: #editor | joins the previous by: then
- Bring your own AI agent | beat: second-scale | section: #agent | joins the previous by: then
- Every post speaks its language | beat: objection | section: #languages | joins the previous by: but
- Write and publish in one place | joins the previous by: then
- Pick one, switch themes any time | joins the previous by: then
- Posts are files, in your own hands | joins the previous by: so
- Close: Start with your first post today | beat: ask | section: #closing

## Voice card
Register: 3 — plain, direct and practical.
Hero form: 1 — statement of what the product does for the visitor.
Admission: You need a GitHub account, and publishing runs through GitHub Actions.
Enemy: Giving up ownership of your content.
Customer words: own website, write and publish.
Pairs: plain, not cold; useful, not loud.
Person: you for the visitor, we for Colophon.
Humour: none in the hero or pricing; none needed elsewhere.
House words: studio, theme, publish, repository.
Never: invent customer stories, use hype adjectives, hide the GitHub requirement.
Five seconds: A personal website built from Markdown in your own GitHub repository.

## Draft
H1: One story, any skin
Lead: One Markdown source in your repository, published as a personal website you can reshape.
Button: Sign in with GitHub
H2: Live in three steps
Body: Sign in with GitHub, choose a theme, then write and publish from the studio.
H2: Write directly, with no markup in sight
Body: The editor shows the finished layout while you write Markdown, images and math.
H2: Bring your own AI agent
Body: Connect Colophon MCP so an agent can stage, preview and validate changes before you confirm a publish.
Agent steps: Read the site (get_site) → Stage edits and translations (upsert_post · upsert_project) → Preview and validate (preview_changes · validate) → Publish after you confirm (publish · confirm: true).
H2: Every post speaks its language
Body: Add translations beside the primary Markdown file; missing languages fall back to the primary entry.
H2: Write and publish in one place
Body: Editing, theme settings, publishing and SEO live in one studio.
H2: Pick one, switch themes any time
Body: Fuwari, Firefly, Cactus, Sphere and seven more themes all read the same content, links and settings.
H2: Posts are files, in your own hands
Body: Your repository holds plain Markdown, images and site settings you can take anywhere.
H2: Start with your first post today
Body: Sign in with GitHub and publish your first post.
Button: Sign in with GitHub
Footer: Colophon · MIT · GitHub Pages

## Client must supply
- none
