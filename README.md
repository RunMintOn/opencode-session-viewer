# OpenCode Chat Viewer

A lightweight web application for visualizing OpenCode chat history with real-time updates.

## Features

- 📁 **Project Browser**: Browse projects organized by Git root commit.
- 💬 **Session Hierarchy**: View sessions in a tree structure with parent-child relationships.
- 📝 **Message Viewer**: Read chat messages with clear agent and user distinction.
- 🔄 **Code Diff Highlighting**: Visualize code changes with intuitive green and red highlighting.
- ⚡ **Real-time Updates**: WebSocket-powered live updates that reflect file changes instantly.
- 🎨 **Industrial Dark Theme**: Professional, high-contrast dark UI designed for focus.

## Architecture

The application follows a simple client-server architecture:

- **Frontend**: Built with Svelte 5 and Vite, styled with TailwindCSS.
- **Backend**: Node.js and Express server.
- **Real-time**: WebSocket (ws) for pushing file system events.
- **File Watching**: Chokidar monitors the OpenCode storage directory.

## Prerequisites

- **Node.js**: Version 18 or higher recommended.
- **npm**: Standard package manager.

## Installation

```bash
# Navigate to the project directory
cd opencodeSessionViewer

# Install dependencies
npm install
```

## Usage

### Start the Application

The simplest way to run the application is using the start script:

```bash
npm start
```

This command uses `concurrently` to run both the backend server (port 3000) and the Vite development server (port 5173).

Once started, open your browser to:
`http://localhost:5173`

### Development Commands

- `npm run dev`: Start only the frontend development server.
- `npm run server`: Start only the backend server with nodemon.
- `npm test`: Run the test suite using Vitest.
- `npm run build`: Create a production build in the `dist/` directory.

## Data Source

The application reads data from the default OpenCode storage path:
`~/.local/share/opencode/storage/`

It expects the following structure:
- `project/*.json`: Project metadata.
- `session/{projectID}/*.json`: Session information.
- `message/{sessionID}/*.json`: Chat messages and diffs.

## Tech Stack

- **Frontend**: Svelte 5, Vite, TailwindCSS
- **Backend**: Node.js, Express, WebSocket (ws)
- **Monitoring**: Chokidar
- **Testing**: Vitest

## License

MIT
