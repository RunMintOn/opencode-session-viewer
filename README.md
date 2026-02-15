# OpenCode Chat Viewer

A lightweight web application for visualizing OpenCode chat history with real-time updates.

## Features

- 📁 **Project Browser**: Browse projects organized by Git root commit
- 💬 **Session Hierarchy**: View sessions in a tree structure (parent-child relationships)
- 📝 **Message Viewer**: Read chat messages with agent/user distinction
- 🔄 **Code Diff Highlighting**: Visualize code changes with green/red highlighting
- ⚡ **Real-time Updates**: WebSocket-powered live updates when files change
- 🎨 **Industrial Dark Theme**: Professional dark UI design

## Architecture

```
Frontend (Svelte 5 + Vite)  ← WebSocket →  Backend (Node.js + Express)
     ↓                                             ↓
  Three-panel UI                          File Scanner (chokidar)
  - Project Sidebar                       Data Parser
  - Session Tree                          WebSocket Server
  - Message Viewer
```

## Installation

```bash
# Clone or navigate to the project
cd opencode-chat-viewer

# Install dependencies
npm install
```

## Usage

```bash
# Start both backend and frontend
npm start

# Or start them separately:
npm run server  # Backend on port 3000
npm run dev     # Frontend on port 5173
```

Open your browser to `http://localhost:5173`

## Development

```bash
# Run tests
npm test

# Build for production
npm run build

# Preview production build
npm run preview
```

## Data Structure

The application reads from `~/.local/share/opencode/storage/`:

- **Projects**: `storage/project/*.json`
- **Sessions**: `storage/session/{projectID}/*.json`
- **Messages**: `storage/message/{sessionID}/*.json`

## Tech Stack

- **Frontend**: Svelte 5, Vite, TailwindCSS
- **Backend**: Node.js, Express, WebSocket (ws)
- **File Watching**: chokidar
- **Testing**: Vitest

## License

MIT
