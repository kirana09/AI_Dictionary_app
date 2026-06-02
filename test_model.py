import pickle
from wordfreq import zipf_frequency
import pyphen

dic = pyphen.Pyphen(lang='en')

def extract_features(word):
    return [
        len(word),
        len(dic.inserted(word).split('-')),
        zipf_frequency(word, 'en')
    ]

# Load model
with open("difficulty_model.pkl", "rb") as f:
    model = pickle.load(f)

# Test
word = input("Enter word: ")

features = extract_features(word)
prediction = model.predict([features])[0]

print(f"Word: {word}")
print(f"Difficulty: {prediction}")