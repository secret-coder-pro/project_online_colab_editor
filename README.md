# Real-time Collaborative Code Editor

A real-time collaborative code editor with chat functionality, similar to Jupyter notebooks, where multiple users can work on the same code simultaneously with change tracking and history.

## Features

- **Real-time Collaboration**: Multiple users can edit the same notebook simultaneously
- **Notebook-style Interface**: Code and text cells with execution capabilities
- **Live Chat**: Real-time messaging between collaborators
- **User Presence**: See who's online, away, or offline
- **Change History**: Track all changes with user attribution and timestamps
- **Code Execution**: Run code cells and see outputs in real-time
- **Responsive Design**: Modern dark theme with intuitive UI

## Project Structure

```
project_editor/
├── server.js              # WebSocket server
├── package.json           # Server dependencies
├── client/                # React frontend
│   ├── src/
│   │   ├── components/    # React components
│   │   ├── styles/        # CSS styles
│   │   ├── App.js         # Main app component
│   │   └── index.js       # Entry point
│   └── package.json       # Client dependencies
└── README.md
```

## Setup Instructions

### Prerequisites
- Node.js (v14 or higher)
- npm

### Installation

1. **Install server dependencies:**
   ```bash
   npm install
   ```

2. **Install client dependencies:**
   ```bash
   cd client
   npm install
   cd ..
   ```

### Running the Application

1. **Start the server:**
   ```bash
   npm start
   ```
   The server will run on `http://localhost:3001`

2. **Start the client (in a new terminal):**
   ```bash
   cd client
   npm start
   ```
   The client will run on `http://localhost:3000`

3. **Open multiple browser tabs/windows** to `http://localhost:3000` to test collaboration

## Usage

1. **Join a Session**: Enter your username when prompted
2. **Edit Code**: Click on code cells to edit JavaScript code
3. **Execute Code**: Click the "Run" button or use Ctrl/Cmd + Enter
4. **Chat**: Use the chat panel to communicate with other users
5. **Track Changes**: View the history tab to see all changes made by users
6. **User Status**: Change your status between online/away in the left panel

## Features in Detail

### Real-time Synchronization
- All changes are synchronized in real-time across all connected users
- WebSocket connections ensure low-latency updates
- Conflict resolution for simultaneous edits

### Notebook Interface
- **Code Cells**: Execute JavaScript code with real-time output
- **Text Cells**: Add markdown-style documentation
- **Cell History**: Track who made what changes and when

### Collaboration Features
- **User Presence**: See all connected users with their status
- **Live Chat**: Real-time messaging with user avatars
- **Change Attribution**: Every change is attributed to the user who made it
- **Status Indicators**: Online (green), Away (orange), Offline (gray)

### UI Components
- **Left Panel**: User list and file navigation
- **Middle Panel**: Notebook editor with cells
- **Right Panel**: Chat, history, and output tabs

## Technical Stack

### Backend
- **Node.js** with Express
- **Socket.io** for WebSocket connections
- **UUID** for unique identifiers
- **Moment.js** for timestamp handling

### Frontend
- **React** for UI components
- **Socket.io-client** for real-time communication
- **CSS3** for styling with dark theme
- **Monaco Editor** integration ready

## Development

### Adding New Features
1. **Backend**: Add new socket events in `server.js`
2. **Frontend**: Handle events in `App.js` and pass to components
3. **Components**: Update UI components as needed

### Customization
- **Themes**: Modify colors in `client/src/styles/index.css`
- **Languages**: Add support for more programming languages
- **Features**: Extend with file management, version control, etc.

## Browser Support
- Chrome (recommended)
- Firefox
- Safari
- Edge

## Contributing
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test with multiple browser sessions
5. Submit a pull request

## License
MIT License - feel free to use and modify as needed.









