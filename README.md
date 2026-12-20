# Red vs Blue - 3D Sphere Strategy Game

### ▶️ [Play it now in your browser](https://polynicolaas.github.io/RedvsBlue/)

A turn-based territory game on a 3D sphere: grow, enclose empty space, and let each capture echo across to the far side.

## 🎮 Game Overview

Red vs Blue is a strategy game played on various 3D polyhedra (sphere approximations). Players take turns growing their territory one tile at a time. Enclosing empty space captures it, and every captured tile punches a hole on the opposite side of the sphere.

## ✨ Features

- **Multiple Sphere Types**: Goldberg (Hexagonal), Triangular, Quad Sphere, Dodecahedron, and Octahedron
- **Computer Opponents**: Random, Greedy, Planner (2 moves ahead) and Expert (4 moves ahead)
- **3D Visualization**: Fully interactive 3D sphere using Three.js
- **Dynamic Scaling**: Sphere automatically scales to fit any window size or device
- **Responsive Layout**: Optimized UI with sidebar and prominent sphere display
- **Smooth Animations**: Color transitions, pulse effects, and particle systems
- **Sound Effects**: Audio feedback for moves, captures, and eliminations
- **Customizable Settings**: Sphere shape, size and starting tiles
- **Auto-Focus Camera**: Turns the sphere to show where the current player can grow

## 🚀 Getting Started

### Prerequisites

You need to have **Node.js** and **npm** installed on your computer.

- Download from [nodejs.org](https://nodejs.org/) (LTS version recommended)
- Verify installation: `node --version` and `npm --version`

### Installation

1. **Navigate to the project directory:**
   ```bash
   cd RedvsBlue
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

### Running the Game

**Start the development server:**
```bash
npm run dev
```

The game will open in your default browser at `http://localhost:5173` (or similar).

### Play Online (GitHub Pages)

The game is deployed automatically to GitHub Pages by `.github/workflows/deploy.yml` on every push to `main`:

**https://polynicolaas.github.io/RedvsBlue/**

One-time setup: in the repo go to **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.

### Building for Production

**Create a production build:**
```bash
npm run build
```

**Preview the production build:**
```bash
npm run preview
```

## 🎯 How to Play

### Game Rules

1. **Setup**: Each player starts with 3 tiles, Red at the top and Blue at the bottom. Red goes first.
2. **Grow**: On your turn, claim one empty tile next to any of your tiles. That's the only move.
3. **Capture**: Any empty area that touches only your tiles becomes yours. Eliminated tiles don't count as touching anyone.
4. **Echo**: Every tile you capture eliminates the empty tile directly opposite it on the sphere. Eliminated tiles are permanent holes.
5. **End**: When the player to move has nowhere to grow, the game ends. Most tiles wins; Blue wins a tie, since Red moved first.

### Controls

- **Mouse**: Click and drag to rotate the sphere; hover a green tile to preview it, click to grow
- **Touch**: Swipe to rotate; tap a green tile to preview, tap again to grow
- **Keyboard**: Use arrow keys or WASD to rotate
- **Undo**: Takes back your last move
- **Views**: Switch between **Globe** (3D), **Map** (the whole sphere unrolled into one oval) and **Halves** (each side's half of the sphere as a disc). You can play in any view.

### Game Settings

- **Opponent**: The computer or a friend on the same device
- **Sphere Type** and **Size**: Choose the shape and number of tiles
- **Starting Tiles**: Number of initial tiles per player (1-8)
- **Sound** and **Auto-Focus**: Toggle in game

### Computer Opponents

- **Random**: Grows anywhere
- **Greedy**: Takes whatever gains most right now
- **Planner**: Looks 2 moves ahead
- **Expert**: Looks 4 moves ahead

## 🛠️ Technology Stack

- **React** - UI framework
- **Three.js** - 3D graphics rendering with dynamic viewport scaling
- **Vite** - Build tool and dev server
- **Tailwind CSS** - Styling with responsive design
- **ResizeObserver API** - Real-time container size monitoring

## 📁 Project Structure

```
RedvsBlue/
├── src/
│   ├── App.jsx          # Main game component (3D view, menus)
│   ├── rules.js         # Game rules and computer opponents
│   ├── MapView.jsx      # Flat Map and Halves views
│   └── main.jsx         # React entry point
├── index.html           # HTML template
├── package.json         # Dependencies and scripts
├── vite.config.js       # Vite configuration
└── README.md            # This file
```

## 🎨 Color Legend

- **Red**: Red player tiles
- **Blue**: Blue player tiles
- **Gray**: Empty tiles
- **Green**: Where you can grow
- **Light red / light blue**: Tiles the hovered move would capture
- **Orange**: Tiles the hovered move's echo would eliminate
- Missing tiles are holes (eliminated)

## 🐛 Troubleshooting

### Common Issues

**Port already in use:**
- Kill the process on port 5173 or Vite will automatically use a different port

**Dependencies not installing:**
- Try deleting `node_modules` folder and running `npm install` again
- Clear npm cache: `npm cache clean --force`

**3D rendering issues:**
- Make sure your browser supports WebGL
- Try updating your graphics drivers
- Test in a different browser (Chrome, Firefox, Safari recommended)
- Try resizing your browser window - the sphere should scale automatically

**Audio not working:**
- Some browsers require user interaction before playing audio
- Check if sound is enabled in the game settings

## 🎮 Strategy Tips

1. **Enclose early**: Small pockets are quick to close off and capture
2. **Watch the echo**: A capture near you removes empty tiles near your opponent's side, which can shrink their space
3. **Don't leave gaps**: An empty area that touches both colours belongs to nobody, so close it off before your opponent touches it
4. **Think ahead**: The Expert looks 4 moves ahead, so set up enclosures it can't block in time

## 📝 License

This project is open source and available for personal and educational use.

## 🤝 Contributing

Feel free to fork the project and submit pull requests with improvements!

## 🎉 Enjoy the Game!

Have fun playing Red vs Blue! Try different sphere types and AI opponents to find your favorite strategy.
