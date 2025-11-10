# Demo Guide: Real-time Collaborative Code Editor

## Quick Start

1. **Start the application:**
   - Windows: Double-click `start.bat`
   - Linux/Mac: Run `chmod +x start.sh && ./start.sh`
   - Manual: Run `npm start` in root, then `cd client && npm start` in another terminal

2. **Open multiple browser tabs** to `http://localhost:3000`

## Demo Scenarios

### Scenario 1: Basic Collaboration
1. Open 2 browser tabs to `http://localhost:3000`
2. Enter different usernames (e.g., "Alice" and "Bob")
3. Watch the left panel show both users online
4. Try editing the same code cell in both tabs
5. See real-time synchronization

### Scenario 2: Chat and Communication
1. With multiple users connected
2. Use the chat panel on the right
3. Send messages and see them appear in real-time
4. Notice user avatars and timestamps

### Scenario 3: Code Execution
1. Edit the Fibonacci function in the first code cell
2. Click "Run" to execute the code
3. See the output appear below the cell
4. Other users see the execution result in real-time

### Scenario 4: Change History
1. Make changes to different cells
2. Switch to the "History" tab in the right panel
3. See how changes are tracked with user attribution
4. Each cell shows its own history in the cell itself

### Scenario 5: User Status
1. Change your status between "online" and "away"
2. Other users see your status change in real-time
3. Notice the color-coded status indicators

## Key Features to Test

### Real-time Synchronization
- ✅ Edit code in one tab, see changes in another
- ✅ Chat messages appear instantly
- ✅ User presence updates in real-time
- ✅ Code execution results shared

### Notebook Interface
- ✅ Code cells with syntax highlighting
- ✅ Text cells for documentation
- ✅ Run individual cells or all cells
- ✅ Output display below code cells

### Collaboration Features
- ✅ User avatars with initials
- ✅ Color-coded user identification
- ✅ Status indicators (online/away/offline)
- ✅ Change attribution in history

### UI/UX
- ✅ Dark theme similar to VS Code
- ✅ Three-panel layout (users, editor, chat)
- ✅ Responsive design
- ✅ Intuitive navigation

## Troubleshooting

### Connection Issues
- Ensure server is running on port 3001
- Check browser console for WebSocket errors
- Try refreshing the page

### Real-time Issues
- Verify both server and client are running
- Check network connectivity
- Look for CORS errors in browser console

### Performance
- Limit to 5-10 concurrent users for optimal performance
- Close unused browser tabs
- Monitor server console for errors

## Advanced Testing

### Multiple Sessions
1. Open 3-5 browser tabs
2. Use different usernames
3. Edit different cells simultaneously
4. Test chat with multiple users
5. Change statuses and observe updates

### Code Collaboration
1. Have one user write a function
2. Have another user call that function
3. See real-time code execution
4. Test error handling and output

### History Tracking
1. Make multiple changes to the same cell
2. Check the history section in each cell
3. Verify user attribution and timestamps
4. Test with different cell types (code vs text)

This demo showcases a fully functional real-time collaborative code editor with all the features shown in the original UI mockup!





