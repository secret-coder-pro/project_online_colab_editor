# 🚀 Quick Start - Deploy in 5 Minutes!

## What You Need:
- ✅ GitHub account (free)
- ✅ Render.com account (free, no credit card)

## Steps:

### 1. Push to GitHub (2 minutes)
```bash
git init
git add .
git commit -m "Ready for deployment"
git remote add origin https://github.com/YOUR_USERNAME/REPO_NAME.git
git push -u origin main
```

### 2. Deploy on Render (3 minutes)
1. Go to https://render.com
2. Sign up (use GitHub)
3. Click "New +" → "Web Service"
4. Connect your GitHub repo
5. Settings:
   - **Build Command:** `npm install && cd client && npm install && npm run build && cd ..`
   - **Start Command:** `npm start`
   - **Environment Variable:** `NODE_ENV=production`
6. Click "Create Web Service"
7. Wait 5-10 minutes
8. Done! 🎉

### 3. Share Your URL
Your app will be at: `https://your-app-name.onrender.com`

---

## That's It! 

Your app is now live on the internet! 

**Need more details?** See `DEPLOYMENT.md` for full instructions.

---

## Troubleshooting

**App not working?**
- Wait 1-2 minutes after deployment (first start is slow)
- Check Render logs (click "Logs" in dashboard)
- Free tier apps sleep after 15 mins - first request wakes them up (~30 seconds)

**Build failed?**
- Check build command is exactly: `npm install && cd client && npm install && npm run build && cd ..`
- Check Render logs for errors

**Socket not connecting?**
- Your code handles this automatically! No config needed.
- Make sure `NODE_ENV=production` is set

---

## Next Steps

1. ✅ Test your deployed app
2. ✅ Share with friends
3. ✅ Enjoy your live collaborative editor!

