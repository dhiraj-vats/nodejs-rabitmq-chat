const socket = io();
let token = null;
let currentUser = null;
let currentContact = null;

const loginScreen = document.getElementById('loginScreen');
const loginBtn = document.getElementById('loginBtn');
const usernameInput = document.getElementById('usernameInput');
const chatContainer = document.getElementById('chatContainer');

// ================== LOGIN ==================
loginBtn.onclick = async () => {
  const username = usernameInput.value.trim();
  if (!username) return alert('Enter username');

  const res = await fetch('/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username })
  });

  const data = await res.json();
  if (data.success) {
    token = data.token;
    currentUser = data.user;

    // ✅ Store token in localStorage
    localStorage.setItem('token', token);
    localStorage.setItem('currentUser', JSON.stringify(currentUser));

    loadUsers();
    // hide login, show chat UI
    loginScreen.style.display = 'none';
    chatContainer.style.display = 'flex';

    
  } else {
    alert(data.message);
  }
};


// ================== LOAD USERS ==================
async function loadUsers() {
  
  const token = localStorage.getItem('token');
  const currentUser = JSON.parse(localStorage.getItem('currentUser'));



  const res = await fetch('/users', {
    headers: { 'Authorization': 'Bearer ' + token }
  });
  const users = await res.json();

  const list = document.getElementById('userList');
  list.innerHTML = '';

  users.forEach(u => {
    if(u.id === currentUser.id) return; // skip self
    const li = document.createElement('li');
    li.textContent = u.name;
    li.onclick = () => openChat(u.id, u.name);
    list.appendChild(li);
  });
}

// ================== OPEN CHAT ==================
async function openChat(contactId, contactName) {
  currentContact = contactId;
 const token = localStorage.getItem('token');
  const currentUser = JSON.parse(localStorage.getItem('currentUser'));
  

  // update chat header
  document.getElementById('chatUserName').textContent = contactName;

  const res = await fetch(`/messages/${contactId}`, {
    headers: { 'Authorization': 'Bearer ' + token }
  });
  const messages = await res.json();

  const chatBox = document.getElementById('chatBox');
  chatBox.innerHTML = messages.map(m =>
    `<div class="${m.sender_id === currentUser.id ? 'sent' : 'received'}">${m.message}</div>`
  ).join('');
  chatBox.scrollTop = chatBox.scrollHeight;
}

// ================== SEND MESSAGE ==================
async function sendMessage() {
   const token = localStorage.getItem('token');
  const currentUser = JSON.parse(localStorage.getItem('currentUser'));

  const input = document.getElementById('messageInput');
  const msg = input.value.trim();
  if (!msg || !currentContact) return;

  await fetch('/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + token
    },
    body: JSON.stringify({ receiver_id: currentContact, message: msg })
  });

  input.value = '';
  openChat(currentContact); // refresh chat
}

// Send button
document.getElementById('sendBtn').onclick = sendMessage;

// Enter key send
document.getElementById('messageInput').addEventListener('keydown', (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

// ================== SOCKET.IO REALTIME ==================
socket.on('newMessage', (msg) => {
  // show message if related to current chat
  if (!currentContact) return;
  if (msg.sender_id === currentContact || msg.receiver_id === currentContact) {
    openChat(currentContact);
  }
});
