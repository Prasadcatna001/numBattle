import re

def validate_secret(num_str: str) -> bool:
    if len(num_str) != 4:
        return False
    if not num_str.isdigit():
        return False
    if '0' in num_str:
        return False
    if len(set(num_str)) != 4:
        return False
    return True

def detect_secret_leak(secret: str, msg: str) -> bool:
    if not secret:
        return False
        
    msg_clean = re.sub(r'[^a-z0-9]', '', msg.lower())
    
    # 1. Exact digit occurrence (catches "1234" and "1 2 3 4") 
    if secret in msg_clean:
        return True
        
    # 2. Verbal forms (catches "onetwothreefour", etc.)
    words = {"0":"zero", "1":"one", "2":"two", "3":"three", "4":"four", "5":"five", "6":"six", "7":"seven", "8":"eight", "9":"nine"}
    secret_words = "".join([words[d] for d in secret])
    if secret_words in msg_clean:
        return True
        
    # 3. Acronym format (catches "ottf")
    first_letters = "".join([words[d][0] for d in secret])
    
    # Acronyms might accidentally trigger if they are extremely short, but since secrets are 4 digits, 
    # it corresponds to 4-letter contiguous strings of those specific start characters.
    if first_letters in msg_clean:
        return True
        
    return False

def calculate_result(secret: str, guess: str):
    p = 0
    n = 0
    for i in range(4):
        if guess[i] in secret:
            n += 1
        if guess[i] == secret[i]:
            p += 1
    return p, n

def calculate_points(p: int, n: int) -> int:
    n_w = n - p # Convert total matches to wrong-position matches for scoring algorithm
    if p == 4:
        return 13
    if p == 3:
        return 6
    if p == 2 and n_w == 1:
        return 4
    if p == 1 and n_w == 2:
        return 4
    return (p * 2) + n_w
