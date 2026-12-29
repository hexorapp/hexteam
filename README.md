# HEX TEAM website

## 1. Create the Discord app (https://discord.com/developers/applications)
1. New Application, name it HEX TEAM.
2. OAuth2: copy Client ID and Client Secret. Add redirect: http://localhost:3000/auth/callback
3. Bot: Reset Token and copy it. Turn ON "Presence Intent" and "Server Members Intent".
4. Invite the bot (replace YOUR_ID):
   https://discord.com/oauth2/authorize?client_id=YOUR_ID&scope=bot&permissions=1024
5. In Discord: Settings > Advanced > Developer Mode, then right-click your server > Copy Server ID.

## 2. Run
Install Node.js 18 or newer, then in this folder:

    copy .env.example .env      (Mac/Linux: cp .env.example .env)
    (fill in .env)
    npm install
    npm start

Open http://localhost:3000

## 3. Put it online
Use a host that runs Node all the time (Railway, Render, a VPS). Static hosts like
GitHub Pages will NOT work. Set the .env values there, set BASE_URL to your https
address, and add BASE_URL/auth/callback to the Discord redirects.

Never share your .env file, bot token or client secret.
