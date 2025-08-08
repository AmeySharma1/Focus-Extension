Focus Mode Chrome Extension
A professional focus timer with session tracking and ambient music to boost your productivity.

Features
🎯 Customizable focus timer with precision up to seconds
📊 Session tracking and statistics
🎵 Built-in ambient music player with 5 relaxing tracks
📱 Modern, responsive UI with dark theme
💾 Automatic session history recording
🔔 Smart notifications to keep you focused
🔄 Daily reset of statistics

Installation
Download or clone this repository
Open Chrome and navigate to chrome://extensions/
Enable "Developer mode" in the top right
Click "Load unpacked" and select the extension folder

Usage
Timer Controls
Set your desired focus duration (supports decimal minutes)
Click "Start Focus" to begin your session
Use "Stop" to end the session early if needed

Music Player
Choose from 5 relaxing ambient tracks
Separate play/pause controls
Adjustable volume slider
Music continues playing in background

Session Tracking
View completed and interrupted sessions
Track total focus time
Session history with timestamps
Expandable history view

Technical Details
Built with Manifest V3
Uses Chrome Extension APIs:
Storage
Alarms
Notifications
Offscreen
Tabs
Background service worker for timer management
Offscreen document for audio playback
Local storage for settings and history

Permissions
storage: Save settings and session history
alarms: Timer management
notifications: Session alerts
offscreen: Background music playback
tabs: Focus tracking

Development
To modify or enhance the extension:
Make changes to the source files
Reload the extension in chrome://extensions/
Click the reload icon on the extension card
License
This project includes royalty-free music tracks. Please check individual track licenses for commercial use.
