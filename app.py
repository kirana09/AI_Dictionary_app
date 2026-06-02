from flask import Flask, request, jsonify, render_template, redirect, url_for, session, flash
import requests
import sqlite3
import pickle
import threading
import random


# NLP
from nltk.corpus import wordnet
from textblob import TextBlob
import nltk

# Voice
import speech_recognition as sr
import pyttsx3

# ML
from wordfreq import zipf_frequency
import pyphen

from werkzeug.security import generate_password_hash, check_password_hash

from googletrans import Translator




# ---------------- INIT ----------------
app = Flask(__name__)
app.secret_key = 'your_secret_key_here'  # Change this to a random secret key
try:
    wordnet.synsets("test")
except:
    nltk.download('wordnet')

# Voice engine
engine = pyttsx3.init()



# ML setup
dic = pyphen.Pyphen(lang='en')
with open("difficulty_model.pkl", "rb") as f:
    model = pickle.load(f)

# ---------------- DATABASE ----------------
def init_db():
    conn = sqlite3.connect('database.db')
    c = conn.cursor()
    c.execute('CREATE TABLE IF NOT EXISTS history (word TEXT)')  # Keep for backward compatibility
    c.execute('CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, name TEXT, email TEXT UNIQUE, password TEXT)')
    c.execute('CREATE TABLE IF NOT EXISTS user_history (id INTEGER PRIMARY KEY, user_id INTEGER, word TEXT, timestamp DATETIME DEFAULT CURRENT_TIMESTAMP, features TEXT)')
    c.execute('CREATE TABLE IF NOT EXISTS daily_stats (id INTEGER PRIMARY KEY, user_id INTEGER, date DATE, words_searched INTEGER DEFAULT 0, unique_words INTEGER DEFAULT 0, features_used INTEGER DEFAULT 0)')
    conn.commit()
    conn.close()

init_db()

# ---------------- HELPER FUNCTIONS ----------------
def update_user_activity(user_id, word, feature):
    from datetime import date
    conn = sqlite3.connect('database.db')
    c = conn.cursor()
    
    # Insert into user_history
    c.execute('INSERT INTO user_history (user_id, word, features) VALUES (?, ?, ?)', (user_id, word, feature))
    
    # Update daily_stats
    today = date.today()
    c.execute('SELECT id, words_searched, unique_words, features_used FROM daily_stats WHERE user_id = ? AND date = ?', (user_id, today))
    stat = c.fetchone()
    if stat:
        words_searched = stat[1] + 1
        # Check if word is unique today
        c.execute('SELECT COUNT(*) FROM user_history WHERE user_id = ? AND word = ? AND date(timestamp) = ?', (user_id, word, today))
        unique_count = c.fetchone()[0]
        unique_words = stat[2] + (1 if unique_count == 1 else 0)
        features_used = stat[3] + 1
        c.execute('UPDATE daily_stats SET words_searched = ?, unique_words = ?, features_used = ? WHERE id = ?', (words_searched, unique_words, features_used, stat[0]))
    else:
        c.execute('INSERT INTO daily_stats (user_id, date, words_searched, unique_words, features_used) VALUES (?, ?, 1, 1, 1)', (user_id, today))
    
    conn.commit()
    conn.close()

# ---------------- VOICE FUNCTION (FIXED) ----------------
def speak(text):
    def run():
        try:
            engine.say(text)
            engine.runAndWait()
        except Exception as e:
            print("TTS Error:", e)

    threading.Thread(target=run).start()

# ---------------- FEATURE FUNCTION ----------------
def extract_features(word):
    length = len(word)
    syllables = len(dic.inserted(word).split('-'))
    frequency = zipf_frequency(word, 'en')
    return [length, syllables, frequency]

# ---------------- ROUTES ----------------

@app.route('/')
def home():
    if 'user_id' not in session:
        return redirect(url_for('landing'))
    return render_template('index.html')

@app.route('/landing')
def landing():
    if 'user_id' in session:
        return redirect(url_for('home'))
    return render_template('home.html')

@app.route('/signin', methods=['GET', 'POST'])
def signin():
    if request.method == 'POST':
        email = request.form['email']
        password = request.form['password']
        conn = sqlite3.connect('database.db')
        c = conn.cursor()
        c.execute('SELECT id, password FROM users WHERE email = ?', (email,))
        user = c.fetchone()
        conn.close()
        if user and check_password_hash(user[1], password):
            session['user_id'] = user[0]
            return redirect(url_for('home'))
        flash('Invalid email or password')
    return render_template('signin.html')

@app.route('/signup', methods=['GET', 'POST'])
def signup():
    if request.method == 'POST':
        name = request.form['name']
        email = request.form['email']
        password = generate_password_hash(request.form['password'])
        conn = sqlite3.connect('database.db')
        c = conn.cursor()
        try:
            c.execute('INSERT INTO users (name, email, password) VALUES (?, ?, ?)', (name, email, password))
            conn.commit()
            session['user_id'] = c.lastrowid
            conn.close()
            return redirect(url_for('home'))
        except sqlite3.IntegrityError:
            flash('Email already exists')
            conn.close()
    return render_template('signup.html')

@app.route('/logout')
def logout():
    session.pop('user_id', None)
    return redirect(url_for('landing'))

# 📘 Meaning
@app.route('/meaning')
def meaning():
    try:
        word = request.args.get('word')
        corrected = str(TextBlob(word).correct())

        url = f"https://api.dictionaryapi.dev/api/v2/entries/en/{corrected}"
        res = requests.get(url)
        data = res.json()
        if not word:
            return jsonify({"error": "No word provided"})

        # Save user history
        user_id = session.get('user_id')
        if user_id:
            update_user_activity(user_id, corrected, 'meaning')

        # Voice output
        try:
            definition = data[0]['meanings'][0]['definitions'][0]['definition']
            speak(definition)
        except Exception as e:
            print("Meaning error:", e)
            speak("No meaning found")

        return jsonify({"word": corrected, "data": data})

    except Exception as e:
        print("API Error:", e)
        return jsonify({"error": "Something went wrong"})

# 🔤 Synonyms
@app.route('/synonyms')
def synonyms():
    try:
        word = request.args.get('word')
        synonyms = set()

        for syn in wordnet.synsets(word):
            for lemma in syn.lemmas():
                synonyms.add(lemma.name())

        # Update user activity
        user_id = session.get('user_id')
        if user_id:
            update_user_activity(user_id, word, 'synonyms')

        return jsonify(list(synonyms))

    except Exception as e:
        print("Synonym error:", e)
        return jsonify([])

# 📊 Difficulty (ML)
@app.route('/difficulty')
def difficulty():
    try:
        word = request.args.get('word')
        features = extract_features(word)
        prediction = model.predict([features])[0]

        # Update user activity
        user_id = session.get('user_id')
        if user_id:
            update_user_activity(user_id, word, 'difficulty')

        return jsonify({
            "word": word,
            "difficulty": prediction
        })

    except Exception as e:
        print("ML error:", e)
        return jsonify({"error": "ML failed"})

# 🎤 Voice Input
@app.route('/voice-input')
def voice_input():
    recognizer = sr.Recognizer()

    with sr.Microphone() as source:
        try:
            audio = recognizer.listen(source, timeout=5)
            text = recognizer.recognize_google(audio)
            return jsonify({"text": text})
        except Exception as e:
            print("Voice error:", e)
            return jsonify({"text": "Could not understand"})

# 🤖 AI Chatbot
@app.route('/chat', methods=['POST'])
def chat():
    try:
        import urllib.parse

        user_input = request.json['message']
        lang = request.json.get('lang', 'English')

        # ✅ DEFINE prompt FIRST
        prompt = f"""
        Explain the word or question: {user_input}

        Give:
        1. Meaning
        2. 2 synonyms
        3. 1 simple example sentence

        IMPORTANT: Reply completely in {lang}.
        Keep it short and clear.
        """

        # ✅ THEN encode it
        encoded_prompt = urllib.parse.quote(prompt)

        # ✅ Pollinations API
        url = f"https://text.pollinations.ai/{encoded_prompt}"
        res = requests.get(url)

        reply = res.text

        # Voice output
        speak(reply)

        # Update user activity
        user_id = session.get('user_id')
        if user_id:
            update_user_activity(user_id, user_input, 'chat')

        return jsonify({"response": reply})

    except Exception as e:
        print("Pollinations error:", e)
        return jsonify({"response": "AI error"})


# 📜 History
@app.route('/history')
def history():
    try:
        conn = sqlite3.connect('database.db')
        c = conn.cursor()
        c.execute("SELECT * FROM history")
        data = c.fetchall()
        conn.close()
        return jsonify(data)

    except Exception as e:
        print("History error:", e)
        return jsonify([])

# 🧠 Quiz
@app.route('/quiz')
def quiz():
    if 'user_id' not in session:
        return redirect(url_for('landing'))
    return render_template('quiz.html')

@app.route('/quiz-data')
def quiz_data():
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({"error": "Not logged in"})
    
    # Generate quiz questions based on user's history
    conn = sqlite3.connect('database.db')
    c = conn.cursor()
    c.execute('SELECT DISTINCT word FROM user_history WHERE user_id = ? ORDER BY timestamp DESC LIMIT 10', (user_id,))
    words = [row[0] for row in c.fetchall()]
    conn.close()

    if not words:
        words = ["curious", "creative", "brave", "gentle", "discover"]

    def shuffle_sentence(sentence):
        parts = sentence.split(' ')
        random.shuffle(parts)
        return ' '.join(parts)

    questions = []
    for word in words[:5]:
        synsets = wordnet.synsets(word)
        synonyms = set()
        for syn in synsets:
            for lemma in syn.lemmas():
                synonyms.add(lemma.name().replace('_', ' '))
        synonyms.discard(word)
        synonyms = list(synonyms)

        definition = synsets[0].definition() if synsets else f"Something related to {word}."
        pos = synsets[0].pos() if synsets else 'n'
        question_type = random.choice(['scenario', 'picture', 'sentence'])

        if question_type == 'scenario':
            distractors = synonyms.copy()
            if len(distractors) < 3:
                other_words = [w for w in words if w != word]
                distractors += random.sample(other_words, min(3 - len(distractors), len(other_words)))
            options = [word] + distractors[:3]
            random.shuffle(options)
            questions.append({
                "type": "scenario",
                "question": "Read the situation and choose the best word.",
                "scenario": f"Imagine this: {definition}",
                "options": options,
                "correct": word
            })
            continue

        if question_type == 'picture':
            distractors = synonyms.copy()
            if len(distractors) < 3:
                other_words = [w for w in words if w != word]
                distractors += random.sample(other_words, min(3 - len(distractors), len(other_words)))
            options = [word] + distractors[:3]
            random.shuffle(options)
            questions.append({
                "type": "picture",
                "question": "Choose the word that best fits this picture.",
                "image_url": f"https://dummyimage.com/640x360/667eea/ffffff.png&text={word.replace(' ', '+')}",
                "options": options,
                "correct": word
            })
            continue

        # Sentence formation question
        if pos == 'v':
            correct_sentence = f"They will {word} the task clearly."
        elif pos == 'a':
            correct_sentence = f"Her ideas were {word} and easy to follow."
        elif pos == 'r':
            correct_sentence = f"She spoke {word} during the presentation."
        else:
            correct_sentence = f"The {word} made the example easy to understand."

        wrong_sentences = []
        while len(wrong_sentences) < 2:
            shuffled = shuffle_sentence(correct_sentence)
            if shuffled != correct_sentence and shuffled not in wrong_sentences:
                wrong_sentences.append(shuffled)

        options = [correct_sentence] + wrong_sentences
        random.shuffle(options)
        questions.append({
            "type": "sentence",
            "question": "Select the sentence with the correct word order.",
            "options": options,
            "correct": correct_sentence
        })

    return jsonify({"questions": questions})

# 🌐 Translation
translator = Translator()

@app.route('/translate')
def translate():
    try:
        word = request.args.get('word')
        lang = request.args.get('lang', 'hi')  # Default to Hindi
        
        if not word:
            return jsonify({"error": "No word provided"})
        
        # Translate the word
        word_translation = translator.translate(word, dest=lang).text
        
        # Get meaning and translate it
        url = f"https://api.dictionaryapi.dev/api/v2/entries/en/{word}"
        res = requests.get(url)
        data = res.json()
        
        meaning_translation = ""
        if data and isinstance(data, list) and data[0]['meanings']:
            original_meaning = data[0]['meanings'][0]['definitions'][0]['definition']
            meaning_translation = translator.translate(original_meaning, dest=lang).text
        
        # Update user activity
        user_id = session.get('user_id')
        if user_id:
            update_user_activity(user_id, word, f'translate_{lang}')
        
        return jsonify({
            "word": word,
            "translated_word": word_translation,
            "original_meaning": original_meaning if 'original_meaning' in locals() else "",
            "translated_meaning": meaning_translation,
            "language": lang
        })
        
    except Exception as e:
        print("Translation error:", e)
        return jsonify({"error": "Translation failed"})

# ---------------- RUN ----------------
if __name__ == "__main__":
    app.run(debug=True)