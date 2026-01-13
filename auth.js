// Authentication Management
document.addEventListener('DOMContentLoaded', function() {
    console.log("Auth.js loaded");
    
    // Check which page we're on
    const isLoginPage = document.querySelector('.login-container') !== null;
    const isIndexPage = document.querySelector('.app-container') !== null;
    
    // Setup auth state observer
    setupAuthObserver(isLoginPage, isIndexPage);
    
    // Initialize login page if it exists
    if (isLoginPage) {
        initializeLoginPage();
    }
});

// Setup Auth Observer
function setupAuthObserver(isLoginPage, isIndexPage) {
    console.log("Setting up auth observer");
    
    firebaseAuth.onAuthStateChanged(async (user) => {
        console.log("Auth state changed:", user ? "User logged in" : "No user");
        
        if (user) {
            // User is signed in
            window.currentUser = user;
            
            try {
                // Check if username is set
                const userRef = firebaseDatabase.ref('users/' + user.uid);
                const snapshot = await userRef.once('value');
                
                if (snapshot.exists()) {
                    const userData = snapshot.val();
                    window.currentUsername = userData.username;
                    
                    if (isLoginPage) {
                        // Already logged in, redirect to chat
                        console.log("Redirecting to index.html");
                        setTimeout(() => {
                            window.location.href = 'index.html';
                        }, 500);
                    } else if (isIndexPage) {
                        // Initialize chat app
                        console.log("Initializing chat app");
                        initializeChatApp(userData);
                    }
                } else {
                    // New user - needs username
                    if (isIndexPage) {
                        showUsernameModal();
                    }
                }
            } catch (error) {
                console.error("Error checking user data:", error);
                if (isIndexPage) {
                    showError("Error loading user data. Please refresh.");
                }
            }
        } else {
            // User is signed out
            window.currentUser = null;
            window.currentUsername = null;
            
            if (isIndexPage) {
                // Not logged in, redirect to login
                console.log("Redirecting to login.html");
                setTimeout(() => {
                    window.location.href = 'login.html';
                }, 500);
            }
        }
    });
}

// Initialize Login Page
function initializeLoginPage() {
    console.log("Initializing login page");
    
    // Password toggle
    const togglePassword = document.getElementById('togglePassword');
    const passwordInput = document.getElementById('password');
    
    if (togglePassword && passwordInput) {
        togglePassword.addEventListener('click', function() {
            const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
            passwordInput.setAttribute('type', type);
            this.innerHTML = type === 'password' ? '<i class="fas fa-eye"></i>' : '<i class="fas fa-eye-slash"></i>';
        });
    }
    
    // Email Login
    const emailLoginBtn = document.getElementById('emailLoginBtn');
    if (emailLoginBtn) {
        emailLoginBtn.addEventListener('click', handleEmailLogin);
    }
    
    // Email Signup
    const emailSignupBtn = document.getElementById('emailSignupBtn');
    if (emailSignupBtn) {
        emailSignupBtn.addEventListener('click', handleEmailSignup);
    }
    
    // Google Login
    const googleLoginBtn = document.getElementById('googleLoginBtn');
    if (googleLoginBtn) {
        googleLoginBtn.addEventListener('click', handleGoogleLogin);
    }
    
    // Enter key support
    document.getElementById('email')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleEmailLogin();
    });
    
    document.getElementById('password')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleEmailLogin();
    });
}

// Email Login Handler
async function handleEmailLogin() {
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    
    if (!email || !password) {
        showMessage('Please enter email and password', 'error');
        return;
    }
    
    if (!validateEmail(email)) {
        showMessage('Please enter a valid email address', 'error');
        return;
    }
    
    showLoading(true);
    
    try {
        await firebaseAuth.signInWithEmailAndPassword(email, password);
        showMessage('Login successful!', 'success');
    } catch (error) {
        console.error("Email login error:", error);
        showMessage(getErrorMessage(error), 'error');
        showLoading(false);
    }
}

// Email Signup Handler
async function handleEmailSignup() {
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    
    if (!email || !password) {
        showMessage('Please enter email and password', 'error');
        return;
    }
    
    if (!validateEmail(email)) {
        showMessage('Please enter a valid email address', 'error');
        return;
    }
    
    if (password.length < 6) {
        showMessage('Password must be at least 6 characters', 'error');
        return;
    }
    
    showLoading(true);
    
    try {
        const userCredential = await firebaseAuth.createUserWithEmailAndPassword(email, password);
        showMessage('Account created successfully!', 'success');
        
        // Send email verification
        await userCredential.user.sendEmailVerification();
        
    } catch (error) {
        console.error("Email signup error:", error);
        showMessage(getErrorMessage(error), 'error');
        showLoading(false);
    }
}

// Google Login Handler
async function handleGoogleLogin() {
    showLoading(true);
    
    const googleProvider = new firebase.auth.GoogleAuthProvider();
    
    try {
        await firebaseAuth.signInWithPopup(googleProvider);
        showMessage('Google login successful!', 'success');
    } catch (error) {
        console.error("Google login error:", error);
        
        if (error.code === 'auth/popup-blocked') {
            showMessage('Popup blocked by browser. Please allow popups.', 'error');
        } else if (error.code === 'auth/popup-closed-by-user') {
            showMessage('Login cancelled', 'error');
        } else {
            showMessage(getErrorMessage(error), 'error');
        }
        
        showLoading(false);
    }
}

// Show Username Modal
function showUsernameModal() {
    const modal = document.getElementById('usernameModal');
    if (modal) {
        modal.style.display = 'flex';
        
        const saveBtn = document.getElementById('saveUsernameBtn');
        const usernameInput = document.getElementById('usernameInput');
        
        if (usernameInput) usernameInput.focus();
        
        if (saveBtn) {
            saveBtn.onclick = saveUsername;
        }
        
        // Enter key support
        usernameInput?.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') saveUsername();
        });
        
        document.getElementById('displayNameInput')?.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') saveUsername();
        });
    }
}

// Save Username
async function saveUsername() {
    const usernameInput = document.getElementById('usernameInput');
    const displayNameInput = document.getElementById('displayNameInput');
    const errorEl = document.getElementById('usernameError');
    const saveBtn = document.getElementById('saveUsernameBtn');
    
    if (!usernameInput || !saveBtn) return;
    
    const username = usernameInput.value.trim();
    const displayName = displayNameInput ? displayNameInput.value.trim() : '';
    
    // Validate
    const validationError = validateUsername(username);
    if (validationError) {
        if (errorEl) {
            errorEl.textContent = validationError;
            errorEl.style.display = 'block';
        }
        return;
    }
    
    saveBtn.disabled = true;
    saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
    
    try {
        // Check if username exists
        const usernameRef = firebaseDatabase.ref('usernames/' + username);
        const snapshot = await usernameRef.once('value');
        
        if (snapshot.exists()) {
            if (errorEl) {
                errorEl.textContent = 'Username already taken';
                errorEl.style.display = 'block';
            }
            saveBtn.disabled = false;
            saveBtn.innerHTML = '<i class="fas fa-check-circle"></i> Continue to Chat';
            return;
        }
        
        // Create user data
        const userData = {
            uid: window.currentUser.uid,
            email: window.currentUser.email,
            name: displayName || username,
            username: username,
            photo: window.currentUser.photoURL || generateAvatarUrl(displayName || username),
            online: true,
            createdAt: Date.now()
        };
        
        // Save to database
        const updates = {};
        updates['users/' + window.currentUser.uid] = userData;
        updates['usernames/' + username] = window.currentUser.uid;
        
        await firebaseDatabase.ref().update(updates);
        
        // Hide modal and initialize app
        const modal = document.getElementById('usernameModal');
        if (modal) modal.style.display = 'none';
        
        window.currentUsername = username;
        initializeChatApp(userData);
        
    } catch (error) {
        console.error("Error saving username:", error);
        if (errorEl) {
            errorEl.textContent = 'Error: ' + error.message;
            errorEl.style.display = 'block';
        }
        saveBtn.disabled = false;
        saveBtn.innerHTML = '<i class="fas fa-check-circle"></i> Continue to Chat';
    }
}

// Initialize Chat App
function initializeChatApp(userData) {
    console.log("Initializing chat app for:", userData.username);
    
    const appContainer = document.getElementById('appContainer');
    if (appContainer) {
        appContainer.style.display = 'flex';
        updateUserInfo(userData);
        setUserOnline();
        initializeEventListeners();
    }
}

// Update User Info
function updateUserInfo(userData) {
    const userNameEl = document.getElementById('userName');
    const userPhotoEl = document.getElementById('userPhoto');
    const userStatusEl = document.getElementById('userStatus');
    
    if (userNameEl) {
        userNameEl.textContent = userData.name || userData.username || 'Anonymous';
    }
    
    if (userPhotoEl) {
        userPhotoEl.src = userData.photo || generateAvatarUrl(userData.name || userData.username);
        userPhotoEl.onerror = function() {
            this.src = generateAvatarUrl('User');
        };
    }
    
    if (userStatusEl) {
        userStatusEl.textContent = 'Online';
        userStatusEl.className = 'status online';
    }
}

// Set User Online
function setUserOnline() {
    if (!window.currentUser) return;
    
    const userStatusRef = firebaseDatabase.ref('users/' + window.currentUser.uid + '/online');
    const lastSeenRef = firebaseDatabase.ref('users/' + window.currentUser.uid + '/lastSeen');
    
    userStatusRef.set(true);
    userStatusRef.onDisconnect().set(false);
    lastSeenRef.onDisconnect().set(firebase.database.ServerValue.TIMESTAMP);
}

// Initialize Event Listeners
function initializeEventListeners() {
    // Logout button
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }
    
    // New chat button
    const newChatBtn = document.getElementById('newChatBtn');
    if (newChatBtn) {
        newChatBtn.addEventListener('click', () => {
            const searchInput = document.getElementById('userSearch');
            if (searchInput) searchInput.focus();
        });
    }
    
    // Load initial data
    setTimeout(() => {
        if (typeof loadContacts === 'function') loadContacts();
        if (typeof loadRecentChats === 'function') loadRecentChats();
    }, 1000);
}

// Logout Handler
async function handleLogout() {
    if (!confirm('Are you sure you want to logout?')) return;
    
    try {
        // Set offline status
        await firebaseDatabase.ref('users/' + window.currentUser.uid).update({
            online: false,
            lastSeen: Date.now()
        });
        
        // Sign out
        await firebaseAuth.signOut();
        window.location.href = 'login.html';
        
    } catch (error) {
        console.error("Logout error:", error);
        alert('Logout failed. Please try again.');
    }
}

// Helper Functions
function validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

function getErrorMessage(error) {
    switch (error.code) {
        case 'auth/invalid-email': return 'Invalid email address';
        case 'auth/user-disabled': return 'Account disabled';
        case 'auth/user-not-found': return 'No account found';
        case 'auth/wrong-password': return 'Incorrect password';
        case 'auth/email-already-in-use': return 'Email already in use';
        case 'auth/weak-password': return 'Password too weak (min 6 chars)';
        case 'auth/operation-not-allowed': return 'Login method not allowed';
        case 'auth/network-request-failed': return 'Network error';
        case 'auth/too-many-requests': return 'Too many attempts';
        case 'auth/popup-blocked': return 'Popup blocked';
        case 'auth/popup-closed-by-user': return 'Login cancelled';
        default: return error.message || 'Authentication failed';
    }
}

function showMessage(message, type) {
    const messageEl = document.getElementById('loginMessage');
    if (messageEl) {
        messageEl.textContent = message;
        messageEl.className = `message ${type}`;
        messageEl.style.display = 'block';
    }
}

function showLoading(show) {
    const loadingEl = document.getElementById('loading');
    if (loadingEl) {
        loadingEl.style.display = show ? 'flex' : 'none';
    }
}

function showError(message) {
    alert(message);
}

// Export functions
window.handleEmailLogin = handleEmailLogin;
window.handleEmailSignup = handleEmailSignup;
window.handleGoogleLogin = handleGoogleLogin;
window.handleLogout = handleLogout;