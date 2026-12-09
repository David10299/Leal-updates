# Leal Updates

A simple page showing what you're working on, with times, for your boss to check from their phone.

- **lealupdates.com** is the read-only page for your boss.
- **lealupdates.com/post** is where you post. It asks for your passcode once on each phone.

## Put it on Netlify

Netlify's drag-and-drop upload doesn't run the part that saves updates (`netlify/functions`). Deploy from GitHub or with the Netlify command-line tool instead.

1. **Put these files in a GitHub repository.** Upload everything in this folder except `node_modules`, keeping the folders as they are.
2. **Connect it in Netlify.** Add a new project, choose *Import an existing project*, pick GitHub, then pick the repository and deploy. `netlify.toml` fills in all the settings, so leave them as they are.
3. **Set your passcode.** In the project's settings, open *Environment variables* and add one with key `LEAL_PASSCODE`. Its value is a passcode only you know, 8 or more characters. Then start a new deploy from the *Deploys* page. A changed passcode only takes effect after a new deploy.
4. **Add your domain.** Under *Domain management*, add `lealupdates.com`. You can buy it there, or follow Netlify's DNS steps if you bought it somewhere else. HTTPS turns on by itself.

With the command-line tool, run `npm install`, then `npx netlify-cli deploy --prod` from this folder. Steps 3 and 4 still apply.

## Using it

- On your phone, open **lealupdates.com/post**, enter your passcode, then use *Share → Add to Home Screen*. The icon opens straight to the posting screen.
- Type what you're doing and tap **Post**. The time is added automatically.
- Forgot to log something? Tap **Set a different time** before posting.
- Tap **Edit** on any update to fix the text or time, or to delete it.
- Your boss's page checks for new updates every minute and whenever they switch back to it.
- The page shows the last 30 days of updates.

## Good to know

- Anyone who has the address can read the page. It's hidden from search engines. Don't post private details such as drivers' phone numbers.
- To change the passcode, change `LEAL_PASSCODE` in Netlify and redeploy. Phones still signed in with the old one will be asked for the new one.
- Updates are stored in Netlify Blobs, Netlify's built-in storage, under the store name `leal-updates`. No other account is needed.

## Files

- `public/index.html` is the page.
- `netlify/functions/updates.mjs` saves and returns updates.
- `netlify.toml` holds the Netlify settings.
