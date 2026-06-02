import pandas as pd
from sklearn.ensemble import RandomForestClassifier
import pickle

from wordfreq import zipf_frequency
import pyphen

# Initialize syllable dictionary
dic = pyphen.Pyphen(lang='en')

# Feature extraction function
def extract_features(word):
    length = len(word)
    syllables = len(dic.inserted(word).split('-'))
    frequency = zipf_frequency(word, 'en')  # higher = common word

    return [length, syllables, frequency]

# Load dataset
df = pd.read_csv("words_dataset.csv")

# Convert words to features
X = df['word'].apply(extract_features).tolist()
y = df['label']

# Train model
model = RandomForestClassifier(n_estimators=100)
model.fit(X, y)

# Save model
with open("difficulty_model.pkl", "wb") as f:
    pickle.dump(model, f)

print("✅ Model trained and saved!")