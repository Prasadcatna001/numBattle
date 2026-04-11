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
