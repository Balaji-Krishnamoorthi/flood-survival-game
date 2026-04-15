# 🌊 Flood Rescue

A browser-based 2D platformer game where you rescue survivors before the rising flood swallows them.

## 🎮 Play

Open `index.html` in any modern browser — no build step needed.

To host on **GitHub Pages**:
1. Push all three files to your repository
2. Go to **Settings → Pages**
3. Set source to `main` branch / root folder
4. Your game will be live at `https://<your-username>.github.io/<repo-name>/`

## 📁 File Structure

```
├── index.html   # Game markup & screens
├── style.css    # All styles & layout
└── game.js      # Game engine & logic
```

## 🕹️ Controls

| Action | Desktop         | Mobile       |
|--------|-----------------|--------------|
| Move   | Arrow / WASD    | D-pad        |
| Jump   | Space / W / ↑   | Jump button  |
| Pause  | P               | ⏸ button    |

## ⚙️ Difficulty

| Mode   | Timer | Health | Flood Speed |
|--------|-------|--------|-------------|
| Easy   | 120s  | 250    | Slow        |
| Normal | 90s   | 200    | Medium      |
| Hard   | 75s   | 150    | Fast        |

## 🏆 Scoring

- Normal survivor → **1 pt**
- Child survivor  → **2 pts**
- VIP survivor    → **3 pts**
- Rescue quickly for **combo bonuses**!
- Final score = `rescued×10 + combo×5 + time×2 + remaining health`

## 💊 Power-ups

| Icon | Name  | Effect                       |
|------|-------|------------------------------|
| 👟   | Speed | +3 movement speed (3 sec)    |
| 🦺   | Vest  | 90% flood damage reduction   |
| 🪖   | Tank  | 90% flood damage reduction   |
