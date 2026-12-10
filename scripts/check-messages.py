#!/usr/bin/env python3
"""Verifies that every t('key') used in src/ exists in all three message files (and that the files have identical keys)."""
import json, re, pathlib, sys

root = pathlib.Path(__file__).resolve().parent.parent
msgs = {l: json.load(open(root / 'messages' / f'{l}.json', encoding='utf-8')) for l in ('en', 'sq', 'it')}

def flat(d, p=''):
    for k, v in d.items():
        if isinstance(v, dict): yield from flat(v, p + k + '.')
        else: yield p + k
keys = {l: set(flat(m)) for l, m in msgs.items()}
bad = False
for l in ('sq', 'it'):
    diff = keys['en'] ^ keys[l]
    if diff: bad = True; print(f'[{l}] key mismatch vs en:', sorted(diff))

decl = re.compile(r"(?:const|let)\s+(\w+)\s*=\s*(?:await\s+)?(?:useTranslations|getTranslations)\(\s*(?:'(\w+)'|\{[^}]*namespace:\s*'(\w+)'[^}]*\})?\s*\)")
missing = []
for path in list((root / 'src').rglob('*.ts*')):
    text = path.read_text(encoding='utf-8')
    vars_ = {}
    for m in decl.finditer(text):
        vars_.setdefault(m.group(1), set()).add(m.group(2) or m.group(3))
    for var, nss in vars_.items():
        for call in re.finditer(rf"\b{var}(?:\.has)?\(\s*(['`])([^'`$]+)\1", text):
            key = call.group(2)
            if not any((f'{ns}.{key}' in keys['en']) for ns in nss if ns):
                missing.append((str(path.relative_to(root)), var, sorted(n for n in nss if n), key))
dyn = []
for path in list((root / 'src').rglob('*.ts*')):
    text = path.read_text(encoding='utf-8')
    for m in re.finditer(r"\bt\(`([^`]*\$\{[^`]*)`\)", text): dyn.append((path.name, m.group(1)))

if missing:
    bad = True
    print('Missing keys:')
    for m in missing: print('  ', m)
print('dynamic keys to eyeball:', dyn)
print('OK' if not bad else 'PROBLEMS FOUND')
sys.exit(1 if bad else 0)
