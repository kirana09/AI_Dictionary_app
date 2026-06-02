// API Configuration
// For mobile app: uses backend server URL from capacitor.config.json
// For web: uses relative path (same origin)
const isNativeApp = window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform();
const API_BASE = isNativeApp ? 'http://localhost:5000' : ''; // Change http://localhost:5000 to your production URL

// DOM Elements
const wordInput = document.getElementById('word');
const resultDiv = document.getElementById('result');
const chatInput = document.getElementById('chatInput');
const chatBox = document.getElementById('chatBox');
let lastMeaningText = '';

// 📘 Meaning - Matches your exact API response
async function getMeaning() {
    const word = wordInput.value.trim();
    if (!word) {
        alert('Please enter a word!');
        return;
    }

    showLoading(resultDiv);
    
    try {
        const res = await fetch(`${API_BASE}/meaning?word=${encodeURIComponent(word)}`);
        const data = await res.json();
        
        let output = `<div class="result-content">`;
        output += `<h3><i class="fas fa-book"></i> ${data.word || word}</h3>`;
        let meaningText = '';
        let hasMeaning = false;
        
        try {
            // Your API structure: data.data[0].meanings[...]
            if (data.data && data.data[0] && data.data[0].meanings) {
                data.data[0].meanings.forEach(m => {
                    m.definitions.forEach(d => {
                        output += `<p>📖 ${d.definition}</p>`;
                        meaningText += `${d.definition} `;
                        hasMeaning = true;
                    });
                });
            } else {
                output += "<p>❌ No meaning found for this word.</p>";
            }
        } catch (error) {
            output += "<p>❌ No meaning found</p>";
        }
        
        if (hasMeaning) {
            lastMeaningText = meaningText.trim();
            output += `<button class="btn btn-secondary btn-speak-result" onclick="speakMeaning()">
                <i class="fas fa-volume-up"></i> Speak Meaning
            </button>`;
        } else {
            lastMeaningText = '';
        }
        
        output += `</div>`;
        resultDiv.innerHTML = output;
        
    } catch (error) {
        console.error('Error:', error);
        resultDiv.innerHTML = `<div class="result-content"><p>❌ API Error. Make sure your backend is running.</p></div>`;
    }
}

// 🔤 Synonyms - Matches your exact API response
async function getSynonyms() {
    const word = wordInput.value.trim();
    if (!word) {
        alert('Please enter a word!');
        return;
    }

    showLoading(resultDiv);
    
    try {
        const res = await fetch(`${API_BASE}/synonyms?word=${encodeURIComponent(word)}`);
        const data = await res.json();
        
        // Your API returns array directly: data.join(", ")
        let output = `<div class="result-content">`;
        output += `<h3><i class="fas fa-code-branch"></i> Synonyms for "${word}"</h3>`;
        
        if (data && data.length > 0) {
            const synonymsText = data.join(', ');
            output += `<p>${synonymsText}</p>`;
            output += `<button class="btn btn-secondary btn-speak-result" onclick="speakMeaning()">
                <i class="fas fa-volume-up"></i> Speak Synonyms
            </button>`;
            lastMeaningText = `Synonyms for ${word}: ${synonymsText}`;
        } else {
            output += `<p>❌ No synonyms found for "${word}".</p>`;
            lastMeaningText = '';
        }
        
        output += `</div>`;
        resultDiv.innerHTML = output;
        
    } catch (error) {
        console.error('Error:', error);
        resultDiv.innerHTML = `<div class="result-content"><p>❌ API Error. Make sure your backend is running.</p></div>`;
    }
}

// 📊 Difficulty - Matches your exact API response
async function getDifficulty() {
    const word = wordInput.value.trim();
    if (!word) {
        alert('Please enter a word!');
        return;
    }

    showLoading(resultDiv);
    
    try {
        const res = await fetch(`${API_BASE}/difficulty?word=${encodeURIComponent(word)}`);
        const data = await res.json();
        
        // Your API returns: { difficulty: "Easy/Medium/Hard" }
        let output = `<div class="result-content">`;
        output += `<h3><i class="fas fa-chart-line"></i> Difficulty Level</h3>`;
        
        if (data.difficulty) {
            const badgeClass = `badge-${data.difficulty.toLowerCase()}`;
            output += `<p><strong>Word:</strong> "${word}"</p>`;
            output += `<p><strong>Level:</strong> <span class="result-badge ${badgeClass}">${data.difficulty}</span></p>`;
        } else {
            output += `<p>❌ Difficulty level not found for "${word}".</p>`;
        }
        
        output += `</div>`;
        resultDiv.innerHTML = output;
        
    } catch (error) {
        console.error('Error:', error);
        resultDiv.innerHTML = `<div class="result-content"><p>❌ API Error. Make sure your backend is running.</p></div>`;
    }
}

// � Translation - Translate word and meaning to selected language
async function translateWord(language) {
    const word = wordInput.value.trim();
    if (!word) {
        alert('Please enter a word first!');
        return;
    }

    showLoading(resultDiv);
    
    try {
        const res = await fetch(`${API_BASE}/translate?word=${encodeURIComponent(word)}&lang=${language}`);
        const data = await res.json();
        
        let output = `<div class="result-content">`;
        output += `<h3><i class="fas fa-language"></i> Translation to ${language === 'hi' ? 'Hindi' : 'Kannada'}</h3>`;
        
        if (data.translated_word && data.translated_meaning) {
            output += `<p><strong>Word:</strong> "${word}" → "${data.translated_word}"</p>`;
            output += `<p><strong>Meaning:</strong> ${data.translated_meaning}</p>`;
        } else {
            output += `<p>❌ Translation failed. Please try again.</p>`;
        }
        
        output += `</div>`;
        resultDiv.innerHTML = output;
        
    } catch (error) {
        console.error('Translation error:', error);
        resultDiv.innerHTML = `<div class="result-content"><p>❌ Translation API Error. Make sure your backend is running.</p></div>`;
    }
}

// 🗣️ Speak translated text
function speakTranslated(word, meaning, language) {
    const text = `Word: ${word}. Meaning: ${meaning}`;
    const langName = language === 'hi' ? 'Hindi' : language === 'kn' ? 'Kannada' : 'English';
    
    // Check if voices are available
    const voices = window.speechSynthesis.getVoices();
    const hasLangVoice = voices.some(v => v.lang.startsWith(language === 'hi' ? 'hi' : language === 'kn' ? 'kn' : 'en'));
    
    if (!hasLangVoice && language !== 'en') {
        alert(`⚠️  ${langName} voices are not available on your system.\n\nPlease install ${langName} language package in Windows Settings > Time & language > Language & region.`);
        console.warn(`${langName} voice not available. System languages:`, voices.map(v => v.lang));
        return;
    }
    
    speak(text, language);
}

// �🎤 Voice Input - Enhanced version matching your requirements
function startVoice() {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
        alert('❌ Your browser does not support voice recognition! Try Chrome or Edge.');
        return;
    }
    
    const recognition = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
    
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    
    // Show listening state
    const voiceBtn = document.querySelector('.btn-voice');
    const originalText = voiceBtn.innerHTML;
    voiceBtn.innerHTML = '<i class="fas fa-microphone-slash"></i> Listening...';
    voiceBtn.style.opacity = '0.7';
    
    recognition.start();
    
    recognition.onresult = function(event) {
        const text = event.results[0][0].transcript;
        wordInput.value = text;
        
        // Automatically fetch meaning (as in your original)
        getMeaning();
        
        // Optional: Speak the meaning after fetching
        setTimeout(() => {
            const resultText = resultDiv.innerText;
            if (resultText && !resultText.includes('Loading')) {
                speak(`Meaning of ${text} is ${resultText.substring(0, 100)}`);
            }
        }, 1000);
    };
    
    recognition.onerror = function(event) {
        console.error('Voice error:', event.error);
        alert("❌ Voice recognition failed. Please try again.");
    };
    
    recognition.onend = function() {
        voiceBtn.innerHTML = originalText;
        voiceBtn.style.opacity = '1';
    };
}

// 🗣️ Text to Speech function (as in your original)
function speak(text, language = 'en') {
    if (!text) return;
    
    // Cancel any ongoing speech
    window.speechSynthesis.cancel();
    
    const speech = new SpeechSynthesisUtterance(text);
    
    // Map language codes to language tags
    let langTag = "en-US";
    if (language === 'hi') {
        langTag = "hi-IN"; // Hindi
    } else if (language === 'kn') {
        langTag = "kn-IN"; // Kannada
    }
    
    speech.lang = langTag;
    speech.rate = 0.9;
    speech.pitch = 1;
    
    // Get available voices and select appropriate one
    const voices = window.speechSynthesis.getVoices();
    const matchingVoices = voices.filter(v => v.lang.startsWith(language));
    
    if (matchingVoices.length > 0) {
        speech.voice = matchingVoices[0];
        console.log(`🎤 Using voice: ${matchingVoices[0].name} (${matchingVoices[0].lang})`);
    } else {
        console.warn(`⚠️  No voice found for language: ${langTag}`);
    }
    
    window.speechSynthesis.speak(speech);
}

// 🤖 Chatbot - Matches your exact API response
async function chat() {
    const msg = chatInput.value.trim();
    if (!msg) return;
    
    // Add user message to chat
    addChatMessage(msg, 'user');
    chatInput.value = '';
    
    // Show typing indicator
    const typingId = addTypingIndicator();
    
    try {
        const res = await fetch(`${API_BASE}/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: msg })
        });
        
        const data = await res.json();
        
        removeTypingIndicator(typingId);
        
        // Your API returns: { response: "..." }
        const botResponse = data.response || "Sorry, I couldn't process that.";
        
        addChatMessage(botResponse, 'bot');
        
        // Optional: Speak the response
        speak(botResponse);
        
    } catch (error) {
        console.error('Chat error:', error);
        removeTypingIndicator(typingId);
        addChatMessage("❌ API Error. Make sure your backend is running.", 'bot');
    }
}

// Helper: Add message to chat box with styling
function addChatMessage(text, sender) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `chat-message ${sender}`;
    messageDiv.innerHTML = `
        <i class="fas ${sender === 'user' ? 'fa-user' : 'fa-robot'}"></i>
        <div class="message-content">${escapeHtml(text)}</div>
    `;
    chatBox.appendChild(messageDiv);
    chatBox.scrollTop = chatBox.scrollHeight;
}

// Helper: Show loading indicator
function showLoading(container) {
    container.innerHTML = `
        <div class="result-content" style="text-align: center;">
            <div class="loading"></div>
            <p style="margin-top: 10px;">Loading...</p>
        </div>
    `;
}

// Helper: Add typing indicator
function addTypingIndicator() {
    const id = 'typing-' + Date.now();
    const typingDiv = document.createElement('div');
    typingDiv.id = id;
    typingDiv.className = 'chat-message bot';
    typingDiv.innerHTML = `
        <i class="fas fa-robot"></i>
        <div class="message-content">
            <div class="loading"></div>
            <span style="margin-left: 5px;">Bot is typing...</span>
        </div>
    `;
    chatBox.appendChild(typingDiv);
    chatBox.scrollTop = chatBox.scrollHeight;
    return id;
}

// Helper: Remove typing indicator
function removeTypingIndicator(id) {
    const element = document.getElementById(id);
    if (element) element.remove();
}

// Helper: Escape HTML to prevent XSS
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Chatbot Toggle
const chatToggleBtn = document.getElementById('chatToggleBtn');
const chatCloseBtn = document.getElementById('chatCloseBtn');
const chatSidebar = document.getElementById('chatSidebar');

if (chatToggleBtn) {
    chatToggleBtn.addEventListener('click', () => {
        chatSidebar.classList.toggle('open');
    });
}

if (chatCloseBtn) {
    chatCloseBtn.addEventListener('click', () => {
        chatSidebar.classList.remove('open');
    });
}

// Keyboard shortcuts
wordInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') getMeaning();
});

chatInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') chat();
});

// Speak the current meaning text from the meaning card
function speakMeaning() {
    if (lastMeaningText) {
        speak(lastMeaningText);
    } else {
        speak("No meaning available to read. Please search for a word first.");
    }
}

// Optional: Add speak button to read result
function speakResult() {
    const resultText = resultDiv.innerText;
    if (resultText && !resultText.includes('Loading')) {
        speak(resultText);
    } else {
        speak("No result to read. Please search for a word first.");
    }
}

// Console ready message
console.log('✅ AI Dictionary Assistant Ready! API endpoints expected:');
console.log('   GET  /meaning?word=...');
console.log('   GET  /synonyms?word=...');
console.log('   GET  /difficulty?word=...');
console.log('   POST /chat');
console.log('   POST /translate');

// Check available voices for speech synthesis
window.addEventListener('load', () => {
    setTimeout(() => {
        const voices = window.speechSynthesis.getVoices();
        console.log('🎤 Available Speech Voices:');
        const availableLanguages = {};
        voices.forEach(voice => {
            const lang = voice.lang.split('-')[0];
            if (!availableLanguages[lang]) {
                availableLanguages[lang] = [];
            }
            availableLanguages[lang].push(voice.name);
        });
        
        console.log('Languages available:', Object.keys(availableLanguages));
        console.log('Hindi (hi) voices:', availableLanguages['hi'] ? availableLanguages['hi'].length : '❌ Not available');
        console.log('Kannada (kn) voices:', availableLanguages['kn'] ? availableLanguages['kn'].length : '❌ Not available');
        console.log('English (en) voices:', availableLanguages['en'] ? availableLanguages['en'].length : '❌ Not available');
        
        if (!availableLanguages['hi']) {
            console.warn('⚠️  Hindi voices not available. Install language packs on your system.');
        }
        if (!availableLanguages['kn']) {
            console.warn('⚠️  Kannada voices not available. Install language packs on your system.');
        }
    }, 500);
});