#!/usr/bin/env python3
"""Quiz de subnetting chronométré pour l'entraînement CCNA (bibliothèque standard uniquement).

python tools/subnet_quiz.py            # 10 questions
python tools/subnet_quiz.py -n 20 --min 16 --max 30
"""
import argparse
import ipaddress
import random
import time


def random_network(min_prefix: int, max_prefix: int) -> ipaddress.IPv4Interface:
    prefix = random.randint(min_prefix, max_prefix)
    first = random.choice([10, 172, 192])
    if first == 10:
        addr = f"10.{random.randint(0, 255)}.{random.randint(0, 255)}.{random.randint(1, 254)}"
    elif first == 172:
        addr = f"172.{random.randint(16, 31)}.{random.randint(0, 255)}.{random.randint(1, 254)}"
    else:
        addr = f"192.168.{random.randint(0, 255)}.{random.randint(1, 254)}"
    return ipaddress.IPv4Interface(f"{addr}/{prefix}")


def ask(prompt: str, expected: str) -> bool:
    answer = input(f"  {prompt} : ").strip()
    if answer == expected:
        print("    ✅")
        return True
    print(f"    ❌ réponse : {expected}")
    return False


def main() -> None:
    parser = argparse.ArgumentParser(description="Quiz de subnetting CCNA")
    parser.add_argument("-n", type=int, default=10, help="nombre de questions")
    parser.add_argument("--min", type=int, default=17, dest="min_prefix")
    parser.add_argument("--max", type=int, default=30, dest="max_prefix")
    args = parser.parse_args()

    score, total = 0, 0
    start = time.time()
    for i in range(1, args.n + 1):
        iface = random_network(args.min_prefix, args.max_prefix)
        net = iface.network
        hosts = max(net.num_addresses - 2, 0)
        print(f"\nQuestion {i}/{args.n} : {iface}")
        checks = [
            ("Adresse réseau", str(net.network_address)),
            ("Broadcast", str(net.broadcast_address)),
            ("Masque décimal", str(net.netmask)),
            ("Wildcard", str(net.hostmask)),
            ("Nombre d'hôtes utilisables", str(hosts)),
        ]
        for prompt, expected in checks:
            total += 1
            score += ask(prompt, expected)
    elapsed = time.time() - start
    print(f"\nScore : {score}/{total} ({100 * score // total} %) en {elapsed:.0f} s "
          f"— {elapsed / args.n:.0f} s par question (objectif < 30 s)")


if __name__ == "__main__":
    main()
