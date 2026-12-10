# Deploy: GitHub, then Cloudflare Pages

## A. Put the code on GitHub (no terminal needed)
1. Unzip `lastminute-ai.zip` on your computer. You get a folder called `lastminute-ai`.
2. Sign in at github.com. Click the **+** (top right), then **New repository**.
3. Name it `lastminute-ai`. Choose **Private**. Do NOT tick "Add a README". Click **Create repository**.
4. On the next page click the link **uploading an existing file**.
5. Open the unzipped folder, select EVERYTHING inside it (the files and the `src`, `public`, `docs` folders) and drag them into the browser window.
   - Upload the contents of the folder, not the folder itself. `package.json` must be at the top level of the repository.
6. Wait for the upload to finish, then click **Commit changes**.

## B. Deploy on Cloudflare Pages
1. Sign in at dash.cloudflare.com (create a free account if needed).
2. Go to **Workers & Pages**, click **Create**, then the **Pages** tab, then **Connect to Git**.
3. Authorise GitHub and select the `lastminute-ai` repository. Click **Begin setup**.
4. Enter these settings:
   - Framework preset: **Vite** (or None)
   - Build command: `npm run build`
   - Build output directory: `dist`
5. Open **Environment variables** and add: `NODE_VERSION` = `22`
6. Click **Save and Deploy**. After 1-2 minutes you get a link like `lastminute-ai.pages.dev`.

Every time you upload changed files to GitHub, Cloudflare redeploys automatically.

## C. If the build fails
Open the failed deployment, copy the red error text from the build log and paste it into the chat.

## D. Custom domain (later)
In your Pages project: **Custom domains**, then **Set up a custom domain**, and follow the prompts.

## Note: Workers vs Pages
Cloudflare may deploy this project through "Workers Builds" (deploy command `npx wrangler deploy`). That is supported:
`wrangler.jsonc` in the project root tells it to publish the `dist` folder and handle page refreshes (single-page app).
Do not add a `public/_redirects` file with `/* /index.html 200`. Workers rejects it as an infinite loop.
