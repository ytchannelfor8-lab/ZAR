// Chat Management
let currentChatPartner = null;
let messagesRef = null;
let typingRef = null;
let typingTimeout = null;

// Initialize when page loads
document.addEventListener('DOMContentLoaded', function() {
    console.log("Chat.js loaded");
    
    // Initialize chat features after auth check
    setTimeout(() => {
        if (window.currentUser) {
            initializeChatFeatures();
        }
    }, 1000);
});

function initializeChatFeatures() {
    console.log("Initializing chat features");
    
    if (!window.currentUser) {
        console.log("No current user, cannot initialize chat");
        return;
    }
    
    // User Search
    const userSearch = document.getElementById('userSearch');
    if (userSearch) {
        userSearch.addEventListener('input', handleUserSearch);
    }
    
    const clearSearch = document.getElementById('clearSearch');
    if (clearSearch) {
        clearSearch.addEventListener('click', () => {
            if (userSearch) {
                userSearch.value = '';
                loadContacts();
            }
        });
    }
    
    // Message Input
    const messageInput = document.getElementById('messageInput');
    const sendBtn = document.getElementById('sendBtn');
    
    if (messageInput) {
        messageInput.addEventListener('input', handleTyping);
        messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
            }
        });
    }
    
    if (sendBtn) {
        sendBtn.addEventListener('click', sendMessage);
    }
    
    // Attachment Buttons
    const attachBtn = document.getElementById('attachBtn');
    const imageUpload = document.getElementById('imageUpload');
    const audioUpload = document.getElementById('audioUpload');
    const recordBtn = document.getElementById('recordBtn');
    const emojiBtn = document.getElementById('emojiBtn');
    
    if (attachBtn && imageUpload) {
        attachBtn.addEventListener('click', () => imageUpload.click());
    }
    
    if (imageUpload) {
        imageUpload.addEventListener('change', handleImageUpload);
    }
    
    if (audioUpload) {
        audioUpload.addEventListener('change', handleAudioUpload);
    }
    
    if (recordBtn) {
        recordBtn.addEventListener('click', toggleAudioRecording);
    }
    
    if (emojiBtn) {
        emojiBtn.addEventListener('click', () => {
            alert('Emoji picker coming soon!');
        });
    }
    
    // Call Buttons
    const voiceCallBtn = document.getElementById('voiceCallBtn');
    const videoCallBtn = document.getElementById('videoCallBtn');
    
    if (voiceCallBtn) {
        voiceCallBtn.addEventListener('click', () => {
            if (currentChatPartner) {
                alert('Voice call feature coming soon!');
            }
        });
    }
    
    if (videoCallBtn) {
        videoCallBtn.addEventListener('click', () => {
            if (currentChatPartner) {
                alert('Video call feature coming soon!');
            }
        });
    }
    
    // Load initial data
    setTimeout(() => {
        loadContacts();
        loadRecentChats();
    }, 1500);
}

// Load Contacts
async function loadContacts() {
    const searchQuery = document.getElementById('userSearch')?.value?.toLowerCase().trim() || '';
    const contactsList = document.getElementById('contactsList');
    
    if (!contactsList || !window.currentUser) {
        console.log("Cannot load contacts: missing elements or user");
        return;
    }
    
    try {
        const usersRef = firebaseDatabase.ref('users');
        const snapshot = await usersRef.once('value');
        
        if (!snapshot.exists()) {
            contactsList.innerHTML = '<div class="empty-state"><i class="fas fa-users"></i><p>No users found</p></div>';
            return;
        }
        
        const users = [];
        snapshot.forEach((childSnapshot) => {
            const user = childSnapshot.val();
            if (user.uid !== window.currentUser.uid) {
                users.push(user);
            }
        });
        
        // Filter by search query
        const filteredUsers = searchQuery ? 
            users.filter(user => 
                (user.username && user.username.toLowerCase().includes(searchQuery)) ||
                (user.name && user.name.toLowerCase().includes(searchQuery))
            ) : users;
        
        // Sort by online status
        filteredUsers.sort((a, b) => {
            if (a.online && !b.online) return -1;
            if (!a.online && b.online) return 1;
            return (a.name || a.username || '').localeCompare(b.name || b.username || '');
        });
        
        // Update online count
        const onlineCount = users.filter(u => u.online).length;
        const onlineCountEl = document.getElementById('onlineCount');
        if (onlineCountEl) {
            onlineCountEl.textContent = `${onlineCount} online`;
        }
        
        // Render contacts
        if (filteredUsers.length === 0) {
            contactsList.innerHTML = '<div class="empty-state"><i class="fas fa-search"></i><p>No users found matching your search</p></div>';
            return;
        }
        
        contactsList.innerHTML = '';
        filteredUsers.forEach(user => {
            const contactItem = createContactItem(user);
            contactsList.appendChild(contactItem);
        });
        
    } catch (error) {
        console.error('Error loading contacts:', error);
        contactsList.innerHTML = '<div class="empty-state"><i class="fas fa-exclamation-triangle"></i><p>Error loading contacts</p></div>';
    }
}

// Create Contact Item
function createContactItem(user) {
    const div = document.createElement('div');
    div.className = 'contact-item';
    div.dataset.userId = user.uid;
    div.dataset.username = user.username;
    
    const displayName = user.name || user.username || 'Anonymous';
    const avatarUrl = user.photo || generateAvatarUrl(displayName);
    
    let statusText = user.online ? 'Online' : 'Offline';
    let statusClass = user.online ? 'online' : 'offline';
    
    if (!user.online && user.lastSeen) {
        statusText = 'Last seen ' + formatTimestamp(user.lastSeen);
    }
    
    div.innerHTML = `
        <img src="${avatarUrl}" 
             alt="${displayName}"
             onerror="this.src='${generateAvatarUrl(displayName.charAt(0))}'">
        <div class="contact-info">
            <h4>${displayName}</h4>
            <p>@${user.username || 'user'}</p>
        </div>
        <div class="contact-status">
            <span class="status ${statusClass}">
                ${statusText}
            </span>
        </div>
    `;
    
    div.addEventListener('click', () => openChat(user));
    return div;
}

// Open Chat
async function openChat(partner) {
    if (!window.currentUser || !partner) {
        console.log("Cannot open chat: missing user or partner");
        return;
    }
    
    console.log("Opening chat with:", partner.username);
    
    currentChatPartner = partner;
    window.currentChatId = generateChatId(window.currentUser.uid, partner.uid);
    
    // Update UI
    updateChatHeader(partner);
    
    // Enable message input
    const messageInput = document.getElementById('messageInput');
    const sendBtn = document.getElementById('sendBtn');
    if (messageInput && sendBtn) {
        messageInput.disabled = false;
        sendBtn.disabled = false;
        messageInput.focus();
    }
    
    // Clear previous listeners
    if (messagesRef) {
        messagesRef.off();
        messagesRef = null;
    }
    
    if (typingRef) {
        typingRef.off();
        typingRef = null;
    }
    
    // Clear typing timeout
    if (typingTimeout) {
        clearTimeout(typingTimeout);
        typingTimeout = null;
    }
    
    // Clear messages container
    const messagesContainer = document.getElementById('messagesContainer');
    if (messagesContainer) {
        messagesContainer.innerHTML = '<div class="empty-state"><i class="fas fa-spinner fa-spin