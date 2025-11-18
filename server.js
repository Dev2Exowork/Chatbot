// server.js
const express = require("express");
const http = require("http");
const path = require("path");
const bodyParser = require("body-parser");
const cors = require("cors");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Middlewares
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, "public")));

// In-memory conversation store (simple)
const conversations = []; // each item: { id, from, text, time }

// Utility: add message
function addMessage(from, text) {
  const msg = {
    id: conversations.length + 1,
    from,
    text,
    time: new Date().toISOString(),
  };
  conversations.push(msg);
  return msg;
}

// Simple rule-based reply generator
function generateReply(text) {
  if (!text || !text.trim()) {
    return "Hey there! Could you please type something so I can respond?";
  }

  const t = text.toLowerCase();

  // Greetings
  if (/(hi|hello|hey|good morning|good afternoon|good evening)\b/.test(t)) {
    return "Hi there! 😊 How are you doing today?";
  }

  // Ask name
  if (/\bwhat(?:'s| is) your name\b/.test(t) || /\bwho are you\b/.test(t)) {
    return "I'm your friendly Node.js chatbot 🤖 — you can call me *Chatty*!";
  }

  // Time
  if (/\btime\b/.test(t)) {
    return `Right now, it's ${new Date().toLocaleTimeString()}.`;
  }

  // Date
  if (/\bdate\b/.test(t)) {
    return `Today’s date is ${new Date().toDateString()}.`;
  }

  // Simple math: add two numbers
  const addMatch = t.match(
    /(-?\d+(?:\.\d+)?)\s*(?:\+|plus|add|and)\s*(-?\d+(?:\.\d+)?)/
  );
  if (addMatch) {
    const a = parseFloat(addMatch[1]),
      b = parseFloat(addMatch[2]);
    const sum = a + b;
    return `Let me do the math for you 🧮 — the answer is *${sum}*!`;
  }

  // Small talk
  if (/\bhow are you\b/.test(t)) {
    return "I’m doing great, thanks for asking! I’m just happy to chat with you 😄 How about you?";
  }

  // Help or assistance
  if (/\b(help|assist|support)\b/.test(t)) {
    return "Sure! I can chat, tell you the time or date, solve simple math, or just keep you company 💬 Try asking: “What’s your name?” or “What’s 5 + 7?”";
  }

  // Thank you
  if (/\b(thanks|thank you|thx|ty)\b/.test(t)) {
    return "You're very welcome! 😊 Happy to help anytime.";
  }

  // Goodbye
  if (/\b(bye|goodbye|see you|take care)\b/.test(t)) {
    return "Goodbye! 👋 It was nice chatting with you. Hope to talk again soon!";
  }

  // Fallback: friendly echo
  return `Hmm... you said: “${text}”. I might not know that one yet 😅 — but I’m learning! Try asking about the *time*, *date*, or some *math*.`;
}

// Socket.io chat handling
io.on("connection", (socket) => {
  console.log("Client connected:", socket.id);

  // Send existing conversation to the newly connected client
  socket.emit("conversation_history", conversations);

  socket.on("user_message", (payload) => {
    const userText = String(payload?.text || "");
    const userMsg = addMessage("user", userText);
    io.emit("message", userMsg); // broadcast user's message to all clients

    // generate reply
    const replyText = generateReply(userText);
    const botMsg = addMessage("bot", replyText);

    // simulate slight typing delay (not async background work — immediate)
    setTimeout(() => {
      io.emit("message", botMsg);
    }, 400); // small delay to feel natural
  });

  socket.on("disconnect", () => {
    console.log("Client disconnected:", socket.id);
  });
});

// Simple REST endpoints
app.get("/api/conversations", (req, res) => {
  return res.json({ conversations });
});

app.post("/api/send", (req, res) => {
  const { text } = req.body;
  if (!text) return res.status(400).json({ error: "text is required" });

  const userMsg = addMessage("user", text);
  const replyText = generateReply(text);
  const botMsg = addMessage("bot", replyText);

  // emit via socket (if clients connected)
  io.emit("message", userMsg);
  setTimeout(() => io.emit("message", botMsg), 300);

  return res.json({ user: userMsg, bot: botMsg });
});

// Serve index.html on root
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Chatbot server running at http://localhost:${PORT}`);
});
